import type Konva from "konva";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Layer } from "react-konva";
import {
  duneMask,
  autoCeiling,
  gestureResolution,
  RESOLUTION_STEPS,
  strainedMap,
  LIGHT_PRESETS,
  BIG_SCREEN_STEPS,
  bigScreenGovernor,
  GROUND_FRAME_MS,
  qualityResolution,
  ResolutionGovernor,
  type Bridge,
  SHIP_KINDS,
  type House,
  type Ship,
  type Stair,
  type FloorChunks,
  reliefAffected,
  ReliefQueue,
  STREET_MATERIALS,
  TERRAINS,
  wallPieces,
  type MapConfig,
  type MapProp,
  type ReliefChunks,
  type TerrainChunks,
  type Wall,
  type WallStyle,
  type WaterCurrent,
  type WeatherState,
  windOf,
} from "@rpg/shared";
import { IS_BIG_SCREEN, ON_TABLE_COMPUTER } from "../../bigscreen/bigScreenMode";
import { useApp } from "../../store";
import { IS_PHOTO_WINDOW } from "../../photo/photoMode";
import { filteredWatercolor, loadTerrainImages, TERRAIN_ART } from "../terrain/terrainArt";
import type { GroundView } from "./glKit";
import { FollowDraw } from "./followDraw";
import { GroundRenderer, MAX_PIXEL_RATIO, TerrainTooLarge } from "./GroundRenderer";
import { useWindStalled, watchFrame } from "../windStall";
import { IS_PHONE } from "../../phone";
import { recordGroundPaint } from "../frameStats";
import { loadPropDetails } from "../props/propDetails";
import { usePropDrag } from "../props/propDrag";
import { isDragged, useEffectDrag, useTokenDrag } from "../dragFollow";
import { useSkyDraft } from "../skyDraft";
import { useIconWarmup } from "../iconWarmup";
import { AHEAD_DELAY_MS, GESTURE_STRIPS, PREPARE_LIMIT_MS, SETTLED_STRIPS } from "./paintStrips";
import type { TokenCaster } from "./shadowCasters";
import { setDrawnView, useGroundOutputs, type DrawnView } from "./groundOutputs";
import { bandAnchorName, BandScreens, type GroundBand } from "./groundBands";
import type { WeatherInput } from "../weather/weatherPass";
import type { FrameInput } from "./framePass";
import type { MapEffect } from "@rpg/shared";
import type { FogInput } from "./fogPass";
import type { LightingInput } from "./lightPass";
import type { ReliefJob, ReliefResult } from "./reliefTypes";
import { addTime, groundDiagnostics, timed } from "./groundDiagnostics";
import { sceneLightAt } from "./sceneLight";
import type { WaterJob, WaterResult, WaterRock } from "./waterTypes";

/**
 * Marca o lugar de um bloco do chão no palco (B-20, docs/design/saidas.md): uma camada vazia e escondida; a tela do
 * bloco entra logo depois dela.
 */
export function BandAnchor({ band }: { band: GroundBand }) {
  return <Layer name={bandAnchorName(band)} visible={false} listening={false} />;
}

/**
 * O chão do mapa (docs/design/renderizador-chao.md): terreno pintado e água animada num renderizador WebGL só, numa
 * camada própria entre a mesa/imagem e o grid. O canvas do tamanho da tela aparece aqui como uma imagem presa à tela
 * (desfaz o pan e o zoom do palco). O terreno sobe pedaço a pedaço quando muda (a passada do pincel aparece na hora);
 * as contas da água vão para um Worker quando a água pintada, as linhas de correnteza ou as pedras mudam.
 */

/** Pixels por casa das contas da água (distância e rio). */
const PER_CELL = 20;
/** O que o regulador decidiu: a resolução do chão; no telão, também o intervalo dos quadros da água (B-94). */
const paceOf = (governor: ResolutionGovernor) => (IS_BIG_SCREEN ? BIG_SCREEN_STEPS[governor.step] : { resolution: governor.scale, frameMs: GROUND_FRAME_MS });
/** A melhor resolução da Automática neste aparelho. O telão tem os degraus dele: nunca conta como placa no limite (B-106). */
const BEST_RESOLUTION = IS_BIG_SCREEN ? 0 : RESOLUTION_STEPS[autoCeiling(IS_PHONE, window.devicePixelRatio || 1)];
/** Um desenho há menos que isto (ms) foi neste mesmo quadro da tela. */
const SAME_FRAME_MS = 6;
/**
 * Zoom provisório (docs/design/desempenho.md): durante o gesto as imagens prontas só esticam com o palco; o desenho
 * completo, na escala nova, sai este tempo depois do último passo.
 */
export const ZOOM_SETTLE_MS = 150;
/** Relevo vazio (a água sem mar não depende do relevo). */
const NO_RELIEF: ReliefChunks = {};
/** Espera depois do último traço de relevo antes de refazer as margens da água (pintar relevo não refaz a água a cada traço). */
const RELIEF_SETTLE_MS = 600;
/** Passo da hora (minutos) em que a sombra do relevo acompanha o sol (B-31). */
const RELIEF_SUN_STEP = 30; /** Folga do desenho no meio do afastamento e do arraste: cobre 1,4× a tela (uns três passos da rodinha; 20% de cada lado). */
const ZOOM_OUT_MARGIN = 1.4;

/** As imagens desenhadas na visão `drawn` cobrem a tela inteira na visão atual. */
function coversView(drawn: DrawnView, view: { x: number; y: number; scale: number }, size: { width: number; height: number }): boolean {
  const drawnLeft = -drawn.x / drawn.scale;
  const drawnTop = -drawn.y / drawn.scale;
  const left = -view.x / view.scale;
  const top = -view.y / view.scale;
  const slack = 0.5 / view.scale;
  return (
    drawnLeft <= left + slack &&
    drawnTop <= top + slack &&
    drawnLeft + drawn.width / drawn.scale >= left + size.width / view.scale - slack &&
    drawnTop + drawn.height / drawn.scale >= top + size.height / view.scale - slack
  );
}

/** As duas visões dão as mesmas camadas do chão (mesmo lugar, tamanho e pixels). */
function sameView(first: GroundView, second: GroundView): boolean {
  return (
    first.stageX === second.stageX &&
    first.stageY === second.stageY &&
    first.scale === second.scale &&
    first.width === second.width &&
    first.height === second.height &&
    first.pixelRatio === second.pixelRatio &&
    first.offsetX === second.offsetX &&
    first.offsetY === second.offsetY &&
    first.cellPx === second.cellPx
  );
}

/** A mesma tela numa escala `ZOOM_OUT_MARGIN` vezes menor, com o mesmo centro: a área desenhada fica maior. */
function widerView(view: GroundView): GroundView {
  const scale = view.scale / ZOOM_OUT_MARGIN;
  const centerX = (view.width / 2 - view.stageX) / view.scale;
  const centerY = (view.height / 2 - view.stageY) / view.scale;
  return { ...view, scale, stageX: view.width / 2 - centerX * scale, stageY: view.height / 2 - centerY * scale };
}
/** Espera depois da última mudança antes de recalcular a água (o mestre pintando em sequência). */
const SETTLE_MS = 150;

/** Objetos que viram pedra no rio, e o raio (em casas, no tamanho 1). */
const ROCK_RADIUS: Partial<Record<MapProp["kind"], number>> = { stones: 0.3, boulder: 0.4 };

interface StageView {
  x: number;
  y: number;
  scale: number;
}

/** Pedaços diferentes entre dois terrenos (o objeto do pedaço muda quando ele muda). */
function changedChunks<Chunk>(before: Record<string, Chunk>, after: Record<string, Chunk>): string[] {
  const keys = new Set<string>();
  for (const key of Object.keys(after)) if (before[key] !== after[key]) keys.add(key);
  for (const key of Object.keys(before)) if (!(key in after)) keys.add(key);
  return [...keys];
}

export const GroundLayer = memo(function GroundLayer({
  committed,
  epoch,
  currents,
  props,
  grid,
  view,
  size,
  lighting,
  reliefEpoch,
  smallScreen,
  offscreen,
  walls,
  sceneStyle,
  gm,
  dust,
  confirmedFloors,
  bridges,
  ships,
  houses,
  stairs,
  bridgeDraft,
  stairDraft,
  confirmedRelief,
  fadedProps,
  weather,
  tokenCasters,
  fog,
  effects,
  weatherInput,
  frameInput,
}: {
  /** Moldura da cena (docs/design/moldura.md); `null` = sem moldura. */
  frameInput: FrameInput | null;
  /** Clima vivendo no mapa (docs/design/clima.md); `null` = sem clima ou a película de hoje. */
  weatherInput: WeatherInput | null;
  /** Efeitos de área pela placa (docs/design/efeitos.md); `null` = desenhados pelo Konva. */
  effects: MapEffect[] | null;
  /** Névoa de guerra pela placa (docs/design/nevoa.md); `null` = desligada ou desenhada pelo Konva. */
  fog: FogInput | null;
  /** Tokens que fazem sombra (docs/design/sombras.md), em casas; o arrasto é aplicado aqui. */
  tokenCasters: TokenCaster[];
  /** Copas com token embaixo (docs/design/objetos.md): meio transparentes e paradas. */
  fadedProps: ReadonlySet<string>;
  /** Clima da cena: o vento nas plantas. */
  weather: WeatherState;
  /** Pontes da cena (docs/design/pontes.md). */
  bridges: Bridge[];
  /** Navios da cena (docs/design/navio.md). */
  ships: Ship[];
  houses: House[];
  /** Escadas da cena (docs/design/escadas.md). */
  stairs: Stair[];
  /** Ponte e escada sendo postas (B-12): meio transparentes por cima; `null` = nenhuma. */
  bridgeDraft: Omit<Bridge, "id"> | null;
  stairDraft: Omit<Stair, "id"> | null;
  /**
   * Relevo confirmado, sem a prévia da pincelada: o perfil das escadas é refeito só quando ele muda (a conta da altura
   * roda no processador; a cada movimento do pincel travaria). A prévia (`reliefPreview`, no estado do app) este
   * componente assina sozinho (B-10): assinada pelo mapa, cada passo do pincel redesenhava o mapa inteiro no React.
   */
  confirmedRelief: ReliefChunks;
  /** Piso confirmado pelo servidor, sem a prévia da passada (esta o componente assina sozinho, como a do relevo). */
  confirmedFloors: FloorChunks;
  /** Vento do clima para a poeira das dunas: 0 = nada, 1 = vento, 2 = tempestade de areia; direção 1 = direita. */
  dust: { level: 0 | 1 | 2; direction: 1 | -1 };
  /** Paredes, portas e janelas (com a prévia de *Trocar desenho* já aplicada): desenhadas na placa de vídeo. */
  walls: Wall[];
  sceneStyle: WallStyle;
  /** Mestre vê a marca de trancada e de secreta. */
  gm: boolean;
  /** Tela pequena (celular, tablet): o relevo guardado começa com menos detalhe (vale ao criar o motor). */
  smallScreen: boolean;
  /** Fora da vista (celular em outra aba): sem animação; o que muda na cena continua sendo desenhado uma vez. */
  offscreen: boolean;
  /** Sobe a cada relevo inteiro novo (outra cena, arquivo carregado). */
  reliefEpoch: number;
  /** Paredes, luzes e luz da cena (docs/design/luz.md); `null` = sem luz na placa (fica a película de antes). */
  lighting: LightingInput | null;
  /**
   * O terreno confirmado pelo servidor (o que a água usa). A prévia da passada (`terrainPreview`, no estado do app) o
   * componente assina sozinho (B-22), como a do relevo.
   */
  committed: TerrainChunks;
  /** Sobe a cada terreno inteiro novo (outra cena, arquivo carregado): tudo sobe de novo. */
  epoch: number;
  currents: WaterCurrent[];
  props: MapProp[];
  grid: Pick<MapConfig, "cellPx" | "offsetX" | "offsetY" | "feetPerCell" | "grid" | "showGrid" | "gridColor">;
  view: StageView;
  size: { width: number; height: number };
}) {
  // Canvas, renderizador e Worker nascem e morrem juntos, dentro do efeito (no modo estrito do React o efeito roda,
  // limpa e roda de novo: cada vez com os seus).
  const [engine, setEngine] = useState<{ renderer: GroundRenderer; worker: Worker; reliefWorker: Worker } | null>(null);
  const renderer = engine?.renderer ?? null;
  const worker = engine?.worker ?? null;
  const reliefWorker = engine?.reliefWorker ?? null;
  // Relevo a desenhar: a prévia da pincelada, se houver, senão o confirmado.
  const reliefPreview = useApp((state) => state.reliefPreview);
  const relief = reliefPreview ?? confirmedRelief;
  // Terreno e piso a desenhar: a prévia da passada, se houver (assinadas aqui, não no mapa: B-22).
  const terrainPreview = useApp((state) => state.terrainPreview);
  const chunks = terrainPreview ?? committed;
  const draft = terrainPreview !== null;
  const floorPreview = useApp((state) => state.floorPreview);
  const floors = floorPreview ?? confirmedFloors;
  // Relevo: um pedido ao Worker por vez (o que muda durante ele vai junto no próximo), sempre com o relevo mais novo.
  const reliefQueue = useRef(new ReliefQueue());
  const reliefLatest = useRef(relief);
  reliefLatest.current = relief;
  const reliefSent = useRef<{ chunks: ReliefChunks; epoch: number } | null>(null);
  /** Quando cada pedido saiu e com quantos pedaços (só com os cronômetros do diagnóstico ligados). */
  const reliefJobStarts = useRef(new Map<number, { started: number; pieces: number }>());
  const smallScreenRef = useRef(smallScreen);
  smallScreenRef.current = smallScreen;
  // a camada vazia que marca o lugar do bloco do chão no palco (B-20); as telas dos blocos ficam no palco dela
  const layerRef = useRef<Konva.Layer>(null);
  const screensRef = useRef<BandScreens | null>(null);
  useEffect(() => () => screensRef.current?.detach(), []);
  const [version, setVersion] = useState(0);
  // Peça arrastada: a sombra e a luz dela vão no próximo quadro da animação, em vez de um desenho por passo do mouse.
  const [followDraw] = useState(() => new FollowDraw(() => setVersion((value) => value + 1), GROUND_FRAME_MS));
  useEffect(() => () => followDraw.dispose(), [followDraw]);
  const animatingRef = useRef(false);
  // Sobe quando o navegador devolve o contexto WebGL perdido: o motor é refeito do zero.
  const [generation, setGeneration] = useState(0);
  const jobId = useRef(0);
  const uploaded = useRef<{ chunks: TerrainChunks; epoch: number } | null>(null);
  // Água pedida ao Worker e ainda não chegou: o terreno mostra a aquarela da água (sem buraco ao soltar o pincel).
  const [waterPending, setWaterPending] = useState(true);
  const waterPendingRef = useRef(waterPending);
  waterPendingRef.current = waterPending;
  // O chão desligou por terreno grande demais (não por falha do WebGL): volta sozinho se o terreno passar a caber.
  const tooLarge = useRef(false);

  // Pedras: só os objetos que podem virar pedra; a lista só muda quando uma delas muda.
  const rocksKey = props
    .filter((prop) => ROCK_RADIUS[prop.kind])
    .map((prop) => `${prop.col},${prop.row},${prop.size},${prop.kind}`)
    .join("|");
  const rocks = useMemo<WaterRock[]>(
    () => props.filter((prop) => ROCK_RADIUS[prop.kind]).map((prop) => ({ col: prop.col, row: prop.row, radius: (ROCK_RADIUS[prop.kind] ?? 0) * prop.size })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a chave já resume o que importa das pedras
    [rocksKey],
  );

  // Se o WebGL falha (shader que não compila, contexto recusado, terreno grande demais para as texturas do aparelho)
  // ou se perde (driver reiniciado, notebook acordando), `groundFailed` liga: o mapa volta ao desenho de antes.
  // Contexto devolvido: o motor volta.
  useEffect(() => {
    const fail = () => useApp.setState({ groundFailed: true });
    const canvas = new OffscreenCanvas(1, 1);
    let created: GroundRenderer;
    try {
      created = new GroundRenderer(canvas, smallScreenRef.current);
      screensRef.current ??= new BandScreens();
    } catch {
      fail();
      return;
    }
    const createdWorker = new Worker(new URL("./waterWorker.ts", import.meta.url), { type: "module" });
    createdWorker.onmessage = (event: MessageEvent<WaterResult>) => {
      // Resposta de um pedido que já foi substituído: ignora.
      if (event.data.id !== jobId.current) return;
      try {
        created.setWaterFields(event.data.fields);
        created.setFalls(event.data.falls);
      } catch {
        fail();
        return;
      }
      setWaterPending(false);
      setVersion((value) => value + 1);
    };
    createdWorker.onerror = fail;
    // Relevo: a altura de cada pedaço é calculada no Worker (7 a ~35 ms por pedaço).
    const createdReliefWorker = new Worker(new URL("./reliefWorker.ts", import.meta.url), { type: "module" });
    const queue = new ReliefQueue();
    reliefQueue.current = queue;
    createdReliefWorker.onmessage = (event: MessageEvent<ReliefResult>) => {
      measureReliefJob(event.data);
      // Resposta de antes de recomeçar (outra cena, aplainar tudo): não vale, mas destrava o próximo pedido.
      if (queue.accept(event.data.id)) timed("reliefAccept", () => created.setReliefWindows(event.data.windows));
      sendRelief(createdReliefWorker, queue);
      setVersion((value) => value + 1);
    };
    createdReliefWorker.onerror = fail;
    reliefSent.current = null;
    const lost = (event: Event) => {
      // Sem isso o navegador nunca devolve o contexto.
      event.preventDefault();
      fail();
    };
    const restored = () => {
      useApp.setState({ groundFailed: false });
      setGeneration((value) => value + 1);
    };
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    uploaded.current = null;
    useGroundOutputs.setState({
      propIcon: (kind, side, seed) => created.propIcon(kind, side, seed),
      shipPicture: (ship) => created.shipPicture(ship),
      housePicture: (house) => created.housePicture(house),
      houseArtComplete: () => created.houseArtComplete,
      swatch: (sample, width, height, cellPx) => created.swatch(sample, width, height, cellPx),
    });
    // Motor novo, sem água: a próxima conta deixa a água pendente de novo (aquarela até chegar).
    lastCommitted.current = null;
    useApp.setState({ groundFailed: false });
    setEngine({ renderer: created, worker: createdWorker, reliefWorker: createdReliefWorker });
    return () => {
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      createdWorker.terminate();
      createdReliefWorker.terminate();
      created.dispose();
      useGroundOutputs.setState({
        drawnView: null,
        propIcon: null,
        shipPicture: null,
        housePicture: null,
        houseArtComplete: null,
        swatch: null,
        sceneLoading: false,
      });
      screensRef.current?.clear();
      setEngine(null);
    };
  }, [generation]);

  // Aquarelas (com o ajuste de cor), ladrilhos de detalhe e a terra do barranco: uma vez por motor.
  const loadingRef = useRef({ art: true, details: true });
  useEffect(() => {
    if (!renderer) return;
    loadingRef.current = { art: true, details: true };
    let alive = true;
    let attempt = 0;
    let retry = 0;
    // As aquarelas: se falharem (rede caiu, servidor reiniciando), tenta de novo duas vezes antes de desligar o chão.
    const load = () =>
      loadTerrainImages()
        .then((images) => {
          if (!alive) return;
          const watercolors = TERRAINS.map((terrain) => filteredWatercolor(terrain, images[TERRAIN_ART[terrain].image]));
          renderer.setArt(watercolors, images.dirt_01);
          loadingRef.current.art = false;
          setVersion((value) => value + 1);
        })
        .catch(() => {
          if (!alive) return;
          attempt++;
          if (attempt < 3) retry = window.setTimeout(load, 2000);
          else useApp.setState({ groundFailed: true });
        });
    load();
    // fotos de detalhe dos objetos (B-28): sem elas os objetos saem como antes, então falhar só deixa sem a foto
    loadPropDetails()
      .then((images) => {
        if (!alive) return;
        renderer.setPropDetails(images);
        setVersion((value) => value + 1);
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) loadingRef.current.details = false;
      });
    return () => {
      alive = false;
      window.clearTimeout(retry);
    };
  }, [renderer]);

  // Terreno: sobe só o que mudou (terreno inteiro novo, tudo de novo).
  useEffect(() => {
    if (!renderer) return;
    const before = uploaded.current;
    try {
      // Depois de terreno grande demais, tenta de novo do zero (pode ter diminuído).
      renderer.setTerrain(chunks, !before || before.epoch !== epoch || tooLarge.current ? "all" : changedChunks(before.chunks, chunks));
    } catch (error) {
      tooLarge.current = error instanceof TerrainTooLarge;
      useApp.setState({ groundFailed: true });
      return;
    }
    if (tooLarge.current) {
      tooLarge.current = false;
      useApp.setState({ groundFailed: false });
    }
    uploaded.current = { chunks, epoch };
    setVersion((value) => value + 1);
  }, [renderer, chunks, epoch]);

  /** Manda o próximo pedido da fila (se não há um em andamento), com o relevo mais novo. */
  function sendRelief(target: Worker, queue: ReliefQueue) {
    const next = queue.take();
    if (!next) return;
    const job: ReliefJob = { id: next.id, chunks: reliefLatest.current, keys: next.keys };
    if (groundDiagnostics.timers) reliefJobStarts.current.set(next.id, { started: performance.now(), pieces: next.keys.length });
    target.postMessage(job);
  }

  /** Cronômetro do Worker do relevo (B-10): do pedido à resposta, e por pedaço. */
  function measureReliefJob(result: ReliefResult) {
    const start = reliefJobStarts.current.get(result.id);
    if (!start) return;
    reliefJobStarts.current.delete(result.id);
    const elapsed = performance.now() - start.started;
    addTime("reliefWorkerJob", elapsed);
    addTime("reliefWorkerPerPiece", elapsed / Math.max(1, start.pieces));
  }

  // Relevo: marca os pedaços afetados pelo que mudou (relevo inteiro novo: recomeça do zero e redesenha na hora).
  useEffect(() => {
    if (!renderer || !reliefWorker) return;
    timed("reliefChanged", () => {
      const queue = reliefQueue.current;
      const before = reliefSent.current;
      const fresh = !before || before.epoch !== reliefEpoch;
      if (fresh) {
        queue.reset();
        renderer.forgetRelief("all");
        setVersion((value) => value + 1);
      }
      const changed = fresh ? Object.keys(relief) : changedChunks(before.chunks, relief);
      reliefSent.current = { chunks: relief, epoch: reliefEpoch };
      if (changed.length > 0) queue.mark(reliefAffected(changed));
      sendRelief(reliefWorker, queue);
    });
  }, [renderer, reliefWorker, relief, reliefEpoch]);

  // Paredes: peças novas a cada mudança (porta aberta, desenho trocado, parede nova); a camada é refeita no desenho.
  const pieces = useMemo(() => wallPieces(walls, sceneStyle, { gm }), [walls, sceneStyle, gm]);
  useEffect(() => {
    if (!renderer) return;
    renderer.setWalls(pieces);
    setVersion((value) => value + 1);
  }, [renderer, pieces]);

  // Pré-compilar o que a ferramenta escolhida vai desenhar (a primeira compilação trava a placa um instante): ao
  // escolher o desenho de parede, o material de piso ou o terreno do pincel, não no meio do traço. Na frente do preparo
  // em segundo plano: é o que o mestre está esperando.
  const tool = useApp((state) => state.tool);
  const wallDrawStyle = useApp((state) => state.wallDrawStyle);
  const floorMaterial = useApp((state) => state.floorBrush.material);
  const bridgeKind = useApp((state) => state.bridgeBrush.kind);
  const stairShape = useApp((state) => state.stairBrush.shape);
  const shipKind = useApp((state) => state.shipBrush.kind);
  const brushTerrain = useApp((state) => TERRAINS.find((terrain) => terrain === state.terrainBrush.terrain));
  const brushStreet = useApp((state) => STREET_MATERIALS.find((street) => street === state.terrainBrush.terrain));
  useEffect(() => {
    if (!renderer) return;
    renderer.rush(() => {
      if (tool === "walls") renderer.warm({ wall: wallDrawStyle ?? sceneStyle });
      if (tool === "walls") renderer.warm({ wall: "opening" });
      if (tool === "floor") renderer.warm({ floor: floorMaterial });
      if (tool === "terrain" && brushTerrain) renderer.warm({ terrain: brushTerrain });
      if (tool === "terrain" && brushStreet) renderer.warm({ floor: brushStreet });
      if (tool === "bridge") renderer.warm({ bridge: bridgeKind });
      // o navio escolhido primeiro; os outros atrás, porque cada um leva alguns segundos
      if (tool === "ship") for (const kind of [shipKind, ...SHIP_KINDS.filter((other) => other !== shipKind)]) renderer.warm({ ship: kind });
      if (tool === "house") renderer.warm({ house: true });
      if (tool === "stair") renderer.warm({ stair: stairShape });
      if (tool === "props") renderer.warm({ props: true });
    });
  }, [renderer, tool, wallDrawStyle, sceneStyle, floorMaterial, brushTerrain, brushStreet, bridgeKind, stairShape, shipKind]);

  // a janela da foto (B-69) só desenha uma cena: sem painéis para aquecer
  const warmsPanels = gm && !IS_PHOTO_WINDOW;
  // Objetos (B-14): o mestre compila logo que o mapa abre, para os ícones do painel Objetos já virem no desenho da
  // placa na primeira vez (com a compilação em paralelo, não trava a página; sem ela, `warm` não faz nada). A moldura
  // também (B-26): compilar na hora de ligar travava a página ~4 s no notebook.
  useEffect(() => {
    if (renderer && warmsPanels) renderer.warm({ props: true, frame: true });
  }, [renderer, warmsPanels]);
  // B-23: as imagens do painel Construir (amostras e ícones) prontas antes de o mestre abrir o painel.
  useIconWarmup(warmsPanels, renderer);

  // Pontes: com o relevo (nível das pontas); a camada é refeita no próximo desenho.
  useEffect(() => {
    if (!renderer) return;
    timed("reliefBridges", () => renderer.setBridges(bridges, relief));
    setVersion((value) => value + 1);
  }, [renderer, bridges, relief]);

  // Navios: o casco na camada das pontes e a mastreação na dos objetos.
  useEffect(() => {
    if (!renderer) return;
    renderer.setShips(ships);
    setVersion((value) => value + 1);
  }, [renderer, ships]);

  // Casas de telhado: na camada das pontes, com a sombra no mapa de luz.
  useEffect(() => {
    if (!renderer) return;
    renderer.setHouses(houses);
    setVersion((value) => value + 1);
  }, [renderer, houses]);

  // Escadas: com o relevo confirmado (o perfil segue o chão); a camada é refeita no próximo desenho.
  useEffect(() => {
    if (!renderer) return;
    renderer.setStairs(stairs, confirmedRelief);
    setVersion((value) => value + 1);
  }, [renderer, stairs, confirmedRelief]);

  // Ponte e escada sendo postas (B-12): só o rascunho muda, a camada das pontes e o terreno ficam.
  useEffect(() => {
    if (!renderer) return;
    renderer.setDrafts(bridgeDraft, stairDraft, confirmedRelief);
    setVersion((value) => value + 1);
  }, [renderer, bridgeDraft, stairDraft, confirmedRelief]);

  // Objetos (docs/design/objetos.md): com o relevo confirmado (a base de cada um) e o terreno gravado (barco na água
  // boia); as imagens são refeitas no desenho.
  useEffect(() => {
    if (!renderer) return;
    renderer.setProps(props, confirmedRelief, committed);
    setVersion((value) => value + 1);
  }, [renderer, props, confirmedRelief, committed]);

  // Objeto arrastado ou mexido pelas alças: o desenho acompanha (só o que muda; o resto do chão fica).
  const propDrag = usePropDrag();
  useEffect(() => {
    if (!renderer) return;
    renderer.setPropDrag(propDrag.id, propDrag.drag);
    setVersion((value) => value + 1);
  }, [renderer, propDrag]);

  useEffect(() => {
    if (!renderer) return;
    renderer.setPropFaded(fadedProps);
    setVersion((value) => value + 1);
  }, [renderer, fadedProps]);

  // Tokens no mapa de alturas: o arrastado anda junto (só o chão redesenha, não o mapa inteiro).
  const tokenDrag = useTokenDrag();
  useEffect(() => {
    if (!renderer) return;
    const shifted = tokenDrag.id
      ? tokenCasters.map((caster) =>
          isDragged(tokenDrag, caster.id) ? { ...caster, x: caster.x + tokenDrag.dx / grid.cellPx, y: caster.y + tokenDrag.dy / grid.cellPx } : caster,
        )
      : tokenCasters;
    renderer.setTokenCasters(shifted);
    if (tokenDrag.id !== null) followDraw.ask(animatingRef.current);
    else setVersion((value) => value + 1);
  }, [renderer, tokenCasters, tokenDrag, grid.cellPx, followDraw]);

  // Vento nas plantas: parado com a ferramenta Objetos, com Reduzir efeitos e no aparelho que não aguenta.
  const windStalled = useWindStalled();
  const propWindOff = useApp((state) => state.tool === "props" || state.reduceFx) || windStalled;
  useEffect(() => {
    if (!renderer) return;
    const wind = windOf(weather);
    renderer.setPropWind(propWindOff ? null : { strength: wind.strength, direction: [wind.direction * 0.95, 0.31] });
    setVersion((value) => value + 1);
  }, [renderer, weather, propWindOff]);

  // Pisos: a camada é refeita no próximo desenho.
  useEffect(() => {
    if (!renderer) return;
    renderer.setFloors(floors);
    setVersion((value) => value + 1);
  }, [renderer, floors]);

  // Poeira das dunas: onde há duna (do relevo, com a prévia) e o vento do clima; parada com a animação desligada.
  const reduceDust = useApp((state) => state.reduceFx) || windStalled;
  // sem vento (ou com a animação desligada) não há poeira: a máscara nem é montada (o pincel do relevo muda a toda hora)
  const blowing = dust.level > 0 && !reduceDust;
  const dunes = useMemo(() => (blowing ? timed("reliefDunes", () => duneMask(relief)) : null), [relief, blowing]);
  useEffect(() => {
    if (!renderer) return;
    renderer.setDust(dunes, reduceDust ? 0 : dust.level, dust.direction);
    setVersion((value) => value + 1);
  }, [renderer, dunes, dust.level, dust.direction, reduceDust]);

  // O relevo só vai para a água com água na cena (a costa do mar e a margem de lago e rio junto a relevo mais alto
  // viram pedra); sem água, pintar relevo não refaz as contas dela. Com água, a margem acompanha o relevo só quando o
  // pincel para.
  const hasWater = useMemo(
    () => Object.values(committed).some((chunk) => chunk.sea !== undefined || chunk.water !== undefined || chunk.waterDark !== undefined),
    [committed],
  );
  const [waterRelief, setWaterRelief] = useState<ReliefChunks>(() => (hasWater ? relief : NO_RELIEF));
  const waterReliefEpoch = useRef(reliefEpoch);
  useEffect(() => {
    if (!hasWater) return void setWaterRelief(NO_RELIEF);
    // Outra cena: o relevo dela já, senão o da anterior viraria margem de pedra e cachoeira na água nova por um instante.
    if (waterReliefEpoch.current !== reliefEpoch) {
      waterReliefEpoch.current = reliefEpoch;
      return void setWaterRelief(relief);
    }
    const timer = setTimeout(() => setWaterRelief(relief), RELIEF_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [hasWater, relief, reliefEpoch]);

  // A moldura entra nas contas da água (fora dela, sem pintura): só o tamanho, para não refazer à toa.
  const frameCols = frameInput?.frame.cols;
  const frameRows = frameInput?.frame.rows;
  const waterFrame = useMemo(() => (frameCols !== undefined && frameRows !== undefined ? { cols: frameCols, rows: frameRows } : null), [frameCols, frameRows]);

  // Água: as contas no Worker, só com o terreno confirmado (a prévia do pincel não conta).
  const lastCommitted = useRef<TerrainChunks | null>(null);
  useEffect(() => {
    if (!worker) return;
    // Só a forma da água (o terreno) deixa a água pendente; correnteza e pedras não mudam onde há água.
    if (lastCommitted.current !== committed) {
      lastCommitted.current = committed;
      setWaterPending(true);
    }
    const timer = window.setTimeout(() => {
      jobId.current += 1;
      const job: WaterJob = { id: jobId.current, chunks: committed, currents, rocks, perCell: PER_CELL, relief: waterRelief, frame: waterFrame };
      worker.postMessage(job);
    }, SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [worker, committed, currents, rocks, waterRelief, waterFrame]);

  // Resolução dinâmica (docs/design/desempenho.md): o regulador vive com o mapa; a fração atual fica nas saídas do chão
  // (o medidor de fps mostra).
  const [resolutionGovernor] = useState(() =>
    IS_BIG_SCREEN ? bigScreenGovernor(ON_TABLE_COMPUTER) : new ResolutionGovernor(autoCeiling(IS_PHONE, window.devicePixelRatio || 1)),
  );
  const resolution = useGroundOutputs((state) => state.resolution);
  // Qualidade do mapa (Configurações): Automática segue o regulador; Nítida e Leve fixam a resolução
  const mapQuality = useApp((state) => state.mapQuality);
  const mapQualityRef = useRef(mapQuality);
  mapQualityRef.current = mapQuality;
  useEffect(() => {
    useGroundOutputs.setState({ resolution: qualityResolution(mapQuality, paceOf(resolutionGovernor).resolution) });
  }, [mapQuality, resolutionGovernor]);
  const strainedRef = useRef(false);
  strainedRef.current = strainedMap(mapQuality, resolution, BEST_RESOLUTION);
  const groundView: GroundView = {
    offsetX: grid.offsetX,
    offsetY: grid.offsetY,
    cellPx: grid.cellPx,
    stageX: view.x,
    stageY: view.y,
    scale: view.scale,
    width: size.width,
    height: size.height,
    // resolução dinâmica: o chão desenha com menos pixels em aparelho que não aguenta (1 = a da tela)
    pixelRatio: Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO) * resolution,
  };
  const viewRef = useRef(groundView);
  viewRef.current = groundView;
  // Desenho do meio de um arraste ou zoom (B-08, fase 1): com folga e com os pixels da Leve (na Nítida, os de sempre);
  // o nítido vem ao soltar.
  const gestureView = (frameView: GroundView): GroundView => ({
    ...widerView(frameView),
    pixelRatio: Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO) * gestureResolution(mapQuality, resolution, BEST_RESOLUTION),
  });
  const gestureViewRef = useRef(gestureView);
  gestureViewRef.current = gestureView;
  // Zoom provisório: a escala do último desenho completo, o gesto em andamento e o desenho agendado para depois dele.
  const paintedScaleRef = useRef<number | null>(null);
  const zoomingRef = useRef(false);
  // a visão do último desenho completo (os desenhos parciais seguem o tamanho e a visão dele)
  const paintedViewRef = useRef<GroundView | null>(null);
  // arrastando a visão: o chão fica no desenho com folga até soltar (animando nele, B-09)
  const panning = useGroundOutputs((state) => state.panning);
  const panningRef = useRef(panning);
  panningRef.current = panning;
  const zoomTimerRef = useRef(0);
  useEffect(() => () => window.clearTimeout(zoomTimerRef.current), []);
  // Terreno confirmado novo que o efeito da água ainda não viu: já é pendente (no quadro logo depois de soltar o pincel,
  // nem a prévia nem o pendente estariam ligados, e a água sumiria até o Worker responder).
  const waterDraft = draft || waterPending || lastCommitted.current !== committed;
  const waterDraftRef = useRef(waterDraft);
  waterDraftRef.current = waterDraft;
  // Tempo da água: contínuo (não volta a zero quando algo muda); parada, fica no último instante.
  const timeRef = useRef(performance.now() / 1000);
  const reduceFx = useApp((state) => state.reduceFx);
  const groundFailed = useApp((state) => state.groundFailed);
  const animate = !reduceFx && !windStalled && !offscreen;

  /**
   * Um desenho do chão: a camada da imagem, as outras saídas e, se mudou, a das paredes. `gesture`: o desenho do meio
   * de um arraste ou zoom (desenha num canto do canvas, sem mudar o tamanho dele).
   */
  const paint = (target: GroundRenderer, frameView: GroundView, time: number, frameDraft: boolean, gesture = false) => {
    // Chão já desligado: o mapa usa o desenho de antes (não insiste num programa que não compila).
    if (useApp.getState().groundFailed) return;
    const started = performance.now();
    try {
      target.render(frameView, time, { waterDraft: frameDraft, keepCanvas: gesture });
      recordGroundPaint(performance.now() - started);
      addTime("groundRender", performance.now() - started);
    } catch {
      // Programa das paredes que o aparelho recusou (compilado tarde, no desenho): volta tudo ao desenho de antes.
      useApp.setState({ groundFailed: true });
      return;
    }
    followDraw.drawn();
    // as imagens ficam presas ao mapa na visão deste desenho
    paintedViewRef.current = frameView;
    lastPaintRef.current = performance.now();
    setDrawnView({ x: frameView.stageX, y: frameView.stageY, scale: frameView.scale, width: frameView.width, height: frameView.height });
    present(target);
  };

  /** Os blocos que mudaram vão para as telas deles, presos à visão do último desenho (B-20, docs/design/saidas.md). */
  const present = (target: GroundRenderer) => {
    const sceneLoading = target.sceneLoading || loadingRef.current.art;
    if (sceneLoading !== useGroundOutputs.getState().sceneLoading) useGroundOutputs.setState({ sceneLoading });
    const screens = screensRef.current;
    const drawn = useGroundOutputs.getState().drawnView;
    if (!screens || !drawn) return;
    const stage = layerRef.current?.getStage();
    if (stage) screens.attach(stage);
    screens.present(target.takeBands(), drawn);
  };
  const paintRef = useRef(paint);
  paintRef.current = paint;

  // Visão em preparo (docs/design/desempenho.md): o desenho de antes ainda cobre a tela, então o novo sai em faixas,
  // uma por quadro, e só então vai para a tela. Refazer tudo de uma vez travava o mapa ao soltar e no meio do arraste.
  const upcomingRef = useRef<{ view: GroundView; gesture: boolean; since: number } | null>(null);
  const upcomingFrameRef = useRef(0);
  const lastPaintRef = useRef(0);
  const aheadTimerRef = useRef(0);
  const cancelUpcoming = () => {
    window.clearTimeout(aheadTimerRef.current);
    window.cancelAnimationFrame(upcomingFrameRef.current);
    upcomingRef.current = null;
  };
  useEffect(() => cancelUpcoming, [renderer]);
  const coveredNow = () => {
    const drawn = useGroundOutputs.getState().drawnView;
    const stage = layerRef.current?.getStage();
    return drawn !== null && stage !== undefined && stage !== null && coversView(drawn, { x: stage.x(), y: stage.y(), scale: stage.scaleX() }, size);
  };
  // Mapa parado: o desenho com folga do próximo arraste fica pronto no outro jogo de camadas. O primeiro passo do arraste
  // já sai do desenho nítido (que não tem folga), e não dá tempo de fazer em faixas.
  const stepAhead = (target: GroundRenderer) => {
    if (upcomingRef.current || panningRef.current || zoomingRef.current || target.layersStale) return;
    const next = gestureViewRef.current(viewRef.current);
    const sameFrame = performance.now() - lastPaintRef.current <= SAME_FRAME_MS;
    if (!sameFrame && target.prepareView(next, { waterDraft: waterDraftRef.current }, SETTLED_STRIPS)) return;
    if (performance.now() - aheadSinceRef.current > PREPARE_LIMIT_MS) return;
    upcomingFrameRef.current = requestAnimationFrame(() => stepAheadRef.current(target));
  };
  const stepAheadRef = useRef(stepAhead);
  stepAheadRef.current = stepAhead;
  const aheadSinceRef = useRef(0);
  const scheduleAhead = (target: GroundRenderer) => {
    window.clearTimeout(aheadTimerRef.current);
    aheadTimerRef.current = window.setTimeout(() => {
      aheadSinceRef.current = performance.now();
      stepAheadRef.current(target);
    }, AHEAD_DELAY_MS);
  };
  const stepUpcoming = (target: GroundRenderer) => {
    const upcoming = upcomingRef.current;
    if (!upcoming) return;
    const strips = upcoming.gesture ? GESTURE_STRIPS : SETTLED_STRIPS;
    const options = { waterDraft: waterDraftRef.current };
    // o chão mudou no meio (terreno pintado, luz): sai já, sem esperar as faixas
    const late = target.layersStale || performance.now() - upcoming.since > PREPARE_LIMIT_MS;
    let ready = false;
    // a folga acabou: as faixas que faltam saem agora (o que já está pronto não se perde)
    if (!coveredNow()) for (let strip = 0; strip < strips && !ready; strip++) ready = target.prepareView(upcoming.view, options, strips);
    // neste quadro a animação já desenhou: a faixa fica para o próximo
    else if (performance.now() - lastPaintRef.current > SAME_FRAME_MS) ready = target.prepareView(upcoming.view, options, strips);
    if (!ready && !late && coveredNow()) {
      upcomingFrameRef.current = requestAnimationFrame(() => stepUpcomingRef.current(target));
      return;
    }
    upcomingRef.current = null;
    paint(target, upcoming.view, timeRef.current, waterDraft, upcoming.gesture);
    if (!upcoming.gesture) scheduleAhead(target);
  };
  const stepUpcomingRef = useRef(stepUpcoming);
  stepUpcomingRef.current = stepUpcoming;
  /** Desenha `target` em `next`: em faixas, se só a visão mudou e o desenho de antes ainda cobre a tela; senão, já. */
  const paintNext = (target: GroundRenderer, next: GroundView, gesture: boolean) => {
    const painted = paintedViewRef.current;
    const since = upcomingRef.current?.since ?? performance.now();
    cancelUpcoming();
    if (painted && !sameView(painted, next) && !target.layersStale && coveredNow()) {
      upcomingRef.current = { view: next, gesture, since };
      upcomingFrameRef.current = requestAnimationFrame(() => stepUpcomingRef.current(target));
      return;
    }
    paint(target, next, timeRef.current, waterDraft, gesture);
    if (!gesture) scheduleAhead(target);
  };
  const paintNextRef = useRef(paintNext);
  paintNextRef.current = paintNext;
  const presentRef = useRef(present);
  presentRef.current = present;
  // a camada marca entra no palco depois do primeiro desenho: as telas dos blocos se ligam a ele quando ela aparece
  useEffect(() => {
    const stage = layerRef.current?.getStage();
    if (stage) screensRef.current?.attach(stage);
  });

  // Pronto para a foto (B-69): só quem pergunta paga a conta. O tempo desde o último desenho cobre o que ainda vem por
  // espera marcada (a margem da água que segue o relevo).
  useEffect(() => {
    if (!renderer) return;
    const settledFor = () => {
      const { art, details } = loadingRef.current;
      const working = art || details || renderer.busy || renderer.layersStale || reliefQueue.current.working || waterDraftRef.current;
      return working || paintedViewRef.current === null ? null : performance.now() - lastPaintRef.current;
    };
    useGroundOutputs.setState({ settledFor });
    return () => useGroundOutputs.setState({ settledFor: null });
  }, [renderer]);

  // Efeitos de área (docs/design/efeitos.md): as máscaras de quem mudou são refeitas.
  useEffect(() => {
    if (!renderer) return;
    renderer.setEffects(effects, { feetPerCell: grid.feetPerCell, grid: grid.grid });
    setVersion((value) => value + 1);
  }, [renderer, effects, grid.feetPerCell, grid.grid]);

  // Grid da cena (B-20, etapa 3b): desenhado pela placa no bloco do chão.
  useEffect(() => {
    if (!renderer) return;
    renderer.setGrid(grid.showGrid ? { kind: grid.grid ?? "square", color: grid.gridColor } : null);
    setVersion((value) => value + 1);
  }, [renderer, grid.showGrid, grid.grid, grid.gridColor]);

  // Moldura da cena (docs/design/moldura.md): desenhada a cada desenho completo.
  useEffect(() => {
    if (!renderer) return;
    renderer.setFrame(frameInput);
    setVersion((value) => value + 1);
  }, [renderer, frameInput]);

  // Clima vivendo no mapa (docs/design/clima.md): o telhado é refeito quando os cômodos mudam.
  useEffect(() => {
    if (!renderer) return;
    renderer.setWeather(weatherInput);
    setVersion((value) => value + 1);
  }, [renderer, weatherInput]);

  // Cena fechada: a água escurece (B-35, caverna).
  useEffect(() => {
    if (!renderer) return;
    renderer.setIndoorWater(weather.indoor === true);
    setVersion((value) => value + 1);
  }, [renderer, weather.indoor]);

  // Efeito que acompanha um token: anda junto no arrasto (em casas).
  useEffect(() => {
    if (!renderer) return;
    renderer.setEffectFollow(tokenDrag.id, tokenDrag.dx / grid.cellPx, tokenDrag.dy / grid.cellPx, tokenDrag.followers);
  }, [renderer, tokenDrag, grid.cellPx]);

  // Efeito arrastado pela alça (B-60): o mesmo caminho, sem refazer a máscara.
  const effectDrag = useEffectDrag();
  useEffect(() => {
    if (!renderer) return;
    renderer.setEffectDrag(effectDrag.id, effectDrag.dx / grid.cellPx, effectDrag.dy / grid.cellPx);
  }, [renderer, effectDrag, grid.cellPx]);

  // Névoa (docs/design/nevoa.md): as máscaras são refeitas no próximo desenho.
  useEffect(() => {
    if (!renderer) return;
    renderer.setFog(fog);
    setVersion((value) => value + 1);
  }, [renderer, fog]);

  // Luz: paredes, tochas e luz da cena (a geometria só é refeita, e o chão redesenhado, quando algo muda de fato).
  // Girando o relógio do céu (B-38), vale a hora local de quem gira; cena fechada fica escura a qualquer hora.
  const skyDraft = useSkyDraft((draft) => draft.minutes);
  const litLighting = useMemo(
    () => (lighting && skyDraft !== null && !weather.indoor ? { ...lighting, minutes: skyDraft } : lighting),
    [lighting, skyDraft, weather.indoor],
  );
  useEffect(() => {
    if (!renderer || !litLighting) return;
    if (!renderer.setLighting(litLighting, animate)) return;
    // tocha, ou token com tocha, sendo arrastado: a luz anda junto com a sombra
    if (useTokenDrag.getState().id !== null) followDraw.ask(animatingRef.current);
    else setVersion((value) => value + 1);
  }, [renderer, litLighting, animate, followDraw]);

  // Qualidade do mapa no desenho do terreno (B-19): Leve sem relevo nem sombra, Nítida com grão e brilho.
  useEffect(() => {
    if (!renderer) return;
    renderer.setTerrainQuality(mapQuality);
    setVersion((value) => value + 1);
  }, [renderer, mapQuality]);

  // Sombra do relevo: segue a luz da cena (sem luz na placa, fica a de dia). Recalcular a sombra do relevo pesa: ela
  // anda em passos de meia hora do jogo (girar o relógio não refaz a cada minuto), a luz geral acompanha minuto a minuto.
  // Girando o relógio (hora local), a sombra do relevo espera soltar (B-38): refeita a cada meia hora no meio do giro,
  // ela somava ao desenho da luz e derrubava o mapa para 15–30 fps. Uma espera por tempo não serve: um quadro lento no
  // meio do giro a deixava passar, e a sombra refeita puxava mais quadros lentos.
  const reliefMinutes = Math.round((litLighting?.minutes ?? LIGHT_PRESETS.day.minutes) / RELIEF_SUN_STEP) * RELIEF_SUN_STEP;
  const reliefMoon = litLighting?.moon ?? false;
  const spinning = skyDraft !== null;
  useEffect(() => {
    if (!renderer || spinning) return;
    renderer.setReliefSun(sceneLightAt(reliefMinutes, reliefMoon));
    setVersion((value) => value + 1);
  }, [renderer, reliefMinutes, reliefMoon, spinning]);

  // Relógio da água: no máximo 30 quadros por segundo, só com água na tela. Cada quadro passa pelo detector (o mesmo
  // do vento): aparelho que não aguenta para a água e as plantas. Aba oculta: o navegador já pausa.
  useEffect(() => {
    // chão desligado (o mapa voltou ao desenho de antes): nada a animar nem a medir
    if (!renderer || !animate || groundFailed) return;
    let frame = 0;
    let lastDraw = 0;
    let previousFrame = 0;
    const governor = resolutionGovernor;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const frameMs = previousFrame > 0 ? now - previousFrame : 0;
      previousFrame = now;
      // o vigia de aparelho lento (o mesmo do vento); relevo calculando e água chegando não contam
      if (!watchFrame(renderer.busy || waterPendingRef.current)) {
        governor.pause();
        return;
      }
      // Arrastando ou no zoom (B-09): a animação continua, refazendo o último desenho na mesma visão e no mesmo tamanho
      // (o efeito do desenho, abaixo, garante que ele cobre a tela: no arraste é o desenho com folga de cada gravação;
      // no zoom, o último completo ou o com folga, se aquele já não cobre). Desenhar na visão nova do React trocaria o
      // tamanho do desenho a cada vez, e as texturas do tamanho dele seriam refeitas (um tranco no fim do zoom). O
      // desenho nítido continua vindo ao soltar ou ao parar o zoom.
      const gesturing = panningRef.current || zoomingRef.current || upcomingRef.current !== null;
      const frameView = gesturing ? (paintedViewRef.current ?? gestureViewRef.current(viewRef.current)) : viewRef.current;
      // Anima com água, tocha tremulando ou poeira na tela, ou com a luz da cena ainda trocando.
      // os efeitos que mexem na luz pedem o desenho inteiro (a luz tremula com eles)
      const ground =
        renderer.visibleWater(frameView) ||
        renderer.flickering(frameView) ||
        renderer.swaying ||
        renderer.busy ||
        renderer.dusting(frameView) ||
        (renderer.effecting && renderer.effectsLit);
      const animating = ground || renderer.fogging || renderer.effecting || renderer.weathering;
      // Resolução dinâmica (docs/design/desempenho.md): só conta com o mapa animando, sem trabalho pontual (relevo,
      // água chegando) e com a janela em foco; quadros perdidos baixam os pixels do chão, um degrau por vez. No gesto
      // não conta (os pixels são os do gesto, e trocar a resolução no meio refaria o desenho inteiro).
      if (
        gesturing ||
        mapQualityRef.current !== "auto" ||
        !animating ||
        renderer.busy ||
        waterPendingRef.current ||
        document.visibilityState !== "visible" ||
        // o telão não tem o foco: ele está na mesa, quase sempre no mesmo computador
        !(IS_BIG_SCREEN || document.hasFocus())
      )
        governor.pause();
      else if (governor.tick(frameMs, now)) useGroundOutputs.setState({ resolution: paceOf(governor).resolution });
      const following = followDraw.pending;
      if (now - lastDraw < paceOf(governor).frameMs || (!animating && !following)) return;
      // Placa no limite (B-106): no zoom, cada quadro da animação refaria o último desenho nítido, na resolução de
      // repouso; a água e o clima esperam o zoom acabar, e a imagem pronta só estica. Aproximando, a escala nova chega ao
      // React só depois da última rodinha: quem diz que há zoom é o palco.
      const stageScale = layerRef.current?.getStage()?.scaleX() ?? viewRef.current.scale;
      const zooming = zoomingRef.current || stageScale !== viewRef.current.scale;
      if (strainedRef.current && zooming && !following && !renderer.busy) return;
      lastDraw = now;
      timeRef.current = now / 1000;
      // Só a fumaça da névoa andando: refaz só ela (o chão, a luz e os objetos ficam como estão). Os desenhos parciais
      // desenham no tamanho do último desenho completo, então usam a visão dele.
      if (!ground && !following) {
        const paintedView = paintedViewRef.current ?? frameView;
        if (renderer.effecting) renderer.renderEffects(paintedView, timeRef.current);
        if (renderer.fogging) renderer.renderFog(paintedView, timeRef.current);
        if (renderer.weathering) renderer.renderWeather(paintedView);
        presentRef.current(renderer);
        return;
      }
      paintRef.current(renderer, frameView, timeRef.current, waterDraftRef.current, gesturing);
    };
    frame = requestAnimationFrame(tick);
    animatingRef.current = true;
    return () => {
      animatingRef.current = false;
      cancelAnimationFrame(frame);
    };
  }, [renderer, animate, groundFailed, resolutionGovernor, followDraw]);

  // Com a animação desligada (Reduzir efeitos, aparelho lento, mapa fora da vista), o relevo ainda precisa de quadros
  // para ser calculado (e as paredes, para o programa compilar): um quadro por vez até acabar (só cálculo e desenho, sem
  // água animando).
  useEffect(() => {
    if (!renderer || animate) return;
    let frame = 0;
    const tick = () => {
      if (!renderer.busy) return;
      if (zoomingRef.current || panningRef.current) {
        frame = requestAnimationFrame(tick);
        return;
      }
      paintRef.current(renderer, viewRef.current, timeRef.current, waterDraftRef.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [renderer, animate, version]);

  // Densidade da tela mudou (janela arrastada para outro monitor): redesenha na densidade nova. A consulta vale para a
  // densidade de agora, então é refeita a cada troca.
  useEffect(() => {
    let query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    const changed = () => {
      query.removeEventListener("change", changed);
      query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      query.addEventListener("change", changed);
      setVersion((value) => value + 1);
    };
    query.addEventListener("change", changed);
    return () => query.removeEventListener("change", changed);
  }, []);

  // Quadro na hora: quando a visão, o tamanho, o terreno ou a água mudam (com a água parada, é o único desenho).
  // Zoom (escala diferente da do último desenho): as imagens prontas esticam e um desenho completo sai ZOOM_SETTLE_MS
  // depois do último passo. Afastando, quando elas já não cobrem a tela, um desenho com folga (escala menor, área
  // maior) cobre os próximos passos. Arrasto e o resto: na hora.
  useEffect(() => {
    if (!renderer) return;
    window.clearTimeout(zoomTimerRef.current);
    // arrastando: um desenho com folga a cada vez que a visão chega ao React (o palco anda dentro dela)
    if (panning && paintedScaleRef.current === view.scale) {
      zoomingRef.current = false;
      paintNext(renderer, gestureView(groundView), true);
      return;
    }
    if (paintedScaleRef.current !== null && view.scale !== paintedScaleRef.current) {
      cancelUpcoming();
      const drawn = useGroundOutputs.getState().drawnView;
      if (drawn && !coversView(drawn, view, size)) paint(renderer, gestureView(groundView), timeRef.current, waterDraft, true);
      zoomingRef.current = true;
      zoomTimerRef.current = window.setTimeout(() => {
        zoomingRef.current = false;
        paintedScaleRef.current = viewRef.current.scale;
        paintNextRef.current(renderer, viewRef.current, false);
      }, ZOOM_SETTLE_MS);
      return;
    }
    zoomingRef.current = false;
    paintedScaleRef.current = view.scale;
    paintNext(renderer, groundView, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- groundView é refeito a cada render a partir destes valores
  }, [renderer, version, waterDraft, panning, resolution, view.x, view.y, view.scale, size.width, size.height, grid.cellPx, grid.offsetX, grid.offsetY]);

  // camada que marca o lugar do bloco do chão (sem desenho próprio); as telas dos blocos seguem as marcas no palco.
  // Fica até sem terreno pintado: paredes, objetos e luz da placa continuam (o bloco do chão sai transparente).
  if (!renderer || groundFailed) return null;
  return <Layer ref={layerRef} name={bandAnchorName("ground")} visible={false} listening={false} />;
});
