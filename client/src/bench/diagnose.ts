import { APP_VERSION, type MapQuality } from "@rpg/shared";
import Konva from "konva";
import { takeGroundPaint } from "../map/frameStats";
import { groundDiagnostics } from "../map/ground/groundDiagnostics";
import { gpuName } from "../map/ground/gpuName";
import { useGroundOutputs } from "../map/ground/groundOutputs";
import { paintTerrainStroke } from "../map/mapHistory";
import { resumeStalledAnimation } from "../map/windStall";
import { setDicePrefs, useApp } from "../store";
import { dragStage, fitMap, measure, settle, stageContent, wait } from "./bench";
import { buildBenchScene, removeBenchScene } from "./benchScene";
import { gpuMemoryMb, startGpuMemory, stopGpuMemory } from "./gpuMemory";

/**
 * Diagnóstico do arraste (B-08): na cena pesada, com água na tela em zoom alto (o caso do dono: "fps = 18"), mede o
 * mapa parado com a água animando e arrasta com e sem cada peça suspeita do desenho, para saber quanto cada uma pesa
 * na placa de vídeo de quem roda. Roda também no app empacotado (Configurações → Este dispositivo → Teste de
 * desempenho), porque a placa que importa é a integrada fraca do PC de mesa do dono, não a de quem desenvolve.
 */

/** O que muda em cada medida (ordem do relatório). */
export const DIAGNOSIS_VARIANTS = [
  "still",
  "stillLight",
  "drag",
  "dragGesture",
  "zoom",
  "zoomGesture",
  "dragNoCopies",
  "dragGroundOnly",
  "cssOnly",
  "drag85",
  "drag70",
  "drag60",
] as const;
export type DiagnosisVariant = (typeof DIAGNOSIS_VARIANTS)[number];

export interface VariantResult {
  frames: number;
  /** Quadros por segundo de verdade: quadros entregues no tempo da medida (a mediana esconde os picos). */
  fps: number;
  medianMs: number;
  p95Ms: number;
  worstMs: number;
  /** Resolução do chão no começo da medida (fração dos pixels da tela em cada lado). */
  resolution: number;
  /** Média do desenho do chão durante a medida (ms de processador); `null` = o chão não desenhou. */
  groundMs: number | null;
  /** Em quantos quadros o chão desenhou durante a medida. */
  groundPaints: number;
}

export interface DiagnosisReport {
  when: string;
  version: string;
  gpu: string | null;
  screen: { width: number; height: number; dpr: number };
  /** Tamanho de uma casa na tela durante as medidas (px CSS): o zoom do teste. */
  cellPx: number;
  /** Camadas do Konva no palco (cada uma é uma tela do tamanho do mapa que o navegador junta a cada quadro). */
  konvaLayers: number;
  /** Como a animação estava antes do teste (o teste a liga à força para medir): *Reduzir efeitos* e o vigia. */
  animationBefore: { reduceFx: boolean; stalledByWatch: boolean };
  /**
   * Tempo médio de cada passo do desenho completo do chão (ms por desenho), parado com a água animando, em 100% e em
   * 60%. Medido esperando a placa a cada passo: vale para comparar os passos, não como tempo de quadro.
   */
  passes: { full: Record<string, number>; light: Record<string, number> };
  /**
   * Memória (MB): texturas da placa criadas ou refeitas durante o teste (piso: as do começo do app não entram) e as
   * telas 2D do mapa (camadas do Konva e saídas do chão), em 100% e em 60%.
   */
  memory: { texturesFull: number; texturesLight: number; canvasesFull: number; canvasesLight: number };
  /** Qualidade do mapa escolhida neste aparelho (o teste troca e devolve no fim). */
  qualityBefore: MapQuality;
  variants: Partial<Record<DiagnosisVariant, VariantResult>>;
}

/** O palco do mapa (o maior do Konva). */
function mapStage(): Konva.Stage {
  const stage = [...Konva.stages].sort((a, b) => b.width() * b.height() - a.width() * a.height())[0];
  if (!stage) throw new Error("Mapa não encontrado na tela.");
  return stage;
}

/** Ponto da tela (px do navegador) em cima da casa (col, row) do mapa. */
function screenPointOf(col: number, row: number) {
  const state = useApp.getState().state;
  if (!state) throw new Error("Sem estado do jogo.");
  const grid = state.battle.map;
  const stage = mapStage();
  const box = stage.container().getBoundingClientRect();
  return {
    x: box.left + stage.x() + (grid.offsetX + (col + 0.5) * grid.cellPx) * stage.scaleX(),
    y: box.top + stage.y() + (grid.offsetY + (row + 0.5) * grid.cellPx) * stage.scaleY(),
  };
}

/** Zoom com a rodinha em cima de um ponto da tela (`steps` passos de aproximar). */
async function zoomInAt(point: { x: number; y: number }, steps: number) {
  const content = stageContent();
  for (let step = 0; step < steps; step++) {
    content.dispatchEvent(new WheelEvent("wheel", { clientX: point.x, clientY: point.y, deltaY: -100, bubbles: true, cancelable: true }));
    await wait(16);
  }
}

/** Arrasta para a esquerda e volta (o mapa termina onde começou, com a água na tela). */
async function dragThereAndBack() {
  await dragStage(-1);
  await dragStage(1);
}

/** Zoom com a rodinha no meio do mapa: 10 passos afastando e 10 aproximando (volta ao zoom de antes). */
async function zoomThereAndBack() {
  const content = stageContent();
  const box = content.getBoundingClientRect();
  const point = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 };
  for (let step = 0; step < 20; step++) {
    content.dispatchEvent(new WheelEvent("wheel", { ...point, deltaY: step < 10 ? 100 : -100, bubbles: true, cancelable: true }));
    await wait(16);
  }
}

/**
 * O mesmo vaivém, mas só pelo CSS: o palco inteiro anda por `translate`, sem o Konva redesenhar e sem o chão desenhar
 * de novo (o navegador só junta as telas já prontas). É o melhor que um arraste pode ficar.
 */
async function cssThereAndBack() {
  const container = mapStage().container();
  const before = container.style.translate;
  try {
    for (const direction of [-1, 1] as const) {
      for (let step = 1; step <= 60; step++) {
        const offset = direction === -1 ? -step * 10 : -600 + step * 10;
        container.style.translate = `${offset}px 0px`;
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      }
    }
  } finally {
    container.style.translate = before;
  }
}

/**
 * Qualidade e resolução do chão para a próxima medida. Na Nítida a resolução fica onde for posta (o regulador só mexe
 * na Automática); na Automática o regulador pode baixá-la com a água animando, e a medida anota a de cada começo.
 */
async function setQuality(quality: MapQuality, resolution: number) {
  setDicePrefs({ mapQuality: quality });
  // o chão aplica a qualidade nova num efeito do React: a resolução forçada vem depois dele
  await wait(100);
  useGroundOutputs.setState({ resolution });
  await settle();
}

/** Mede `action` e junta o tempo do desenho do chão no mesmo intervalo. */
async function measureVariant(action: () => Promise<void>, tailMs = 500): Promise<VariantResult> {
  const resolution = useGroundOutputs.getState().resolution;
  takeGroundPaint();
  let paints = 0;
  let paintTotal = 0;
  // o chão anota cada desenho num acumulador só; lido a cada quadro para contar em quantos houve desenho
  let reading = true;
  const collect = () => {
    const taken = takeGroundPaint();
    if (taken) {
      paints++;
      paintTotal += taken.average;
    }
    if (reading) requestAnimationFrame(collect);
  };
  requestAnimationFrame(collect);
  const started = performance.now();
  const result = await measure(action, tailMs);
  // o `measure` espera 50 ms depois de parar de contar
  const elapsed = performance.now() - started - 50;
  reading = false;
  const round = (value: number) => Math.round(value * 10) / 10;
  return {
    frames: result.frames,
    fps: elapsed > 0 ? round((result.frames * 1000) / elapsed) : 0,
    medianMs: result.medianMs,
    p95Ms: result.p95Ms,
    worstMs: result.worstMs,
    resolution,
    groundMs: paints > 0 ? round(paintTotal / paints) : null,
    groundPaints: paints,
  };
}

/** MB das telas 2D do mapa: as camadas do Konva e as saídas do chão (cada uma do tamanho da tela). */
function canvasesMb(): number {
  const canvases = new Set<HTMLCanvasElement>();
  for (const layer of mapStage().getLayers()) canvases.add(layer.getNativeCanvasElement());
  for (const value of Object.values(useGroundOutputs.getState())) if (value instanceof HTMLCanvasElement) canvases.add(value);
  let bytes = 0;
  for (const canvas of canvases) bytes += canvas.width * canvas.height * 4;
  return Math.round((bytes / 1048576) * 10) / 10;
}

/** Tempo médio de cada passo do desenho do chão (ms por desenho), 2 s parado com a água animando. */
async function measurePasses(): Promise<Record<string, number>> {
  const times: Record<string, number> = {};
  groundDiagnostics.passTimes = times;
  try {
    await wait(2000);
  } finally {
    groundDiagnostics.passTimes = null;
  }
  const paints = times.paints ?? 0;
  const average: Record<string, number> = { paints };
  for (const [label, total] of Object.entries(times)) {
    if (label !== "paints" && paints > 0) average[label] = Math.round((total / paints) * 10) / 10;
  }
  return average;
}

/** Roda o diagnóstico inteiro (~2 min). */
export async function diagnose(): Promise<DiagnosisReport> {
  const prefs = useApp.getState();
  const previous: { showFps: boolean; mapQuality: MapQuality; reduceFx: boolean } = { showFps: prefs.showFps, mapQuality: prefs.mapQuality, reduceFx: prefs.reduceFx };
  const animationBefore = { reduceFx: prefs.reduceFx, stalledByWatch: prefs.windStalledUntil > performance.now() };
  // o medidor de fps lê o mesmo acumulador do chão; a água anima à força para o custo dela entrar na conta
  setDicePrefs({ showFps: false, reduceFx: false });
  groundDiagnostics.ignoreStall = true;
  resumeStalledAnimation();
  const variants: Partial<Record<DiagnosisVariant, VariantResult>> = {};
  // as texturas da cena de teste e as refeitas a cada troca de resolução entram na conta da memória
  startGpuMemory();
  const scene = await buildBenchScene();
  const hidden: Konva.Layer[] = [];
  try {
    // o lago (a "primeira água" do teste): mais água na tela
    await paintTerrainStroke({ terrain: "waterDark", radius: 4, strength: 1, points: [14, 30, 16, 30] });
    fitMap();
    await settle(8000);
    // zoom alto em cima do rio, perto do mar (casas 44–52, linhas 4–8 da cena pesada)
    await zoomInAt(screenPointOf(46, 6), 10);
    // passar por outra resolução refaz as texturas do tamanho da tela, e elas entram na conta da memória
    await setQuality("sharp", 0.6);
    await setQuality("sharp", 1);

    variants.still = await measureVariant(() => wait(2000), 0);
    const texturesFull = gpuMemoryMb();
    const canvasesFull = canvasesMb();
    const passesFull = await measurePasses();
    await setQuality("sharp", 0.6);
    variants.stillLight = await measureVariant(() => wait(2000), 0);
    const texturesLight = gpuMemoryMb();
    const canvasesLight = canvasesMb();
    const passesLight = await measurePasses();

    // como era até a 2.16: o gesto desenha o chão em resolução cheia
    await setQuality("sharp", 1);
    variants.drag = await measureVariant(dragThereAndBack);
    // a fase 1 do B-08: na Automática, o gesto desenha com os pixels da Leve e o nítido vem ao soltar
    await setQuality("auto", 1);
    variants.dragGesture = await measureVariant(dragThereAndBack);
    // o zoom do mesmo jeito: antes (Nítida, o desenho com folga em resolução cheia) e com a fase 1 (Automática)
    await setQuality("sharp", 1);
    variants.zoom = await measureVariant(zoomThereAndBack);
    await setQuality("auto", 1);
    variants.zoomGesture = await measureVariant(zoomThereAndBack);

    await setQuality("sharp", 1);
    groundDiagnostics.skipCopies = true;
    try {
      variants.dragNoCopies = await measureVariant(dragThereAndBack);
    } finally {
      groundDiagnostics.skipCopies = false;
    }
    await settle();

    // só a mesa e o chão: as outras camadas nem são desenhadas pelo Konva nem juntadas pelo navegador
    for (const layer of mapStage().getLayers().slice(2)) {
      if (!layer.visible()) continue;
      layer.visible(false);
      hidden.push(layer);
    }
    variants.dragGroundOnly = await measureVariant(dragThereAndBack);
    for (const layer of hidden.splice(0)) layer.visible(true);
    await settle();

    variants.cssOnly = await measureVariant(cssThereAndBack);

    // a curva da resolução: queda aos poucos = custo por pixel; queda de repente num degrau = memória de vídeo
    for (const [variant, resolution] of [
      ["drag85", 0.85],
      ["drag70", 0.7],
      ["drag60", 0.6],
    ] as const) {
      await setQuality("sharp", resolution);
      variants[variant] = await measureVariant(dragThereAndBack);
    }

    const grid = useApp.getState().state?.battle.map;
    return {
      when: new Date().toISOString(),
      version: APP_VERSION,
      gpu: gpuName(),
      screen: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
      cellPx: grid ? Math.round(grid.cellPx * mapStage().scaleX()) : 0,
      konvaLayers: mapStage().getLayers().length,
      animationBefore,
      qualityBefore: previous.mapQuality,
      passes: { full: passesFull, light: passesLight },
      memory: { texturesFull, texturesLight, canvasesFull, canvasesLight },
      variants,
    };
  } finally {
    for (const layer of hidden) layer.visible(true);
    groundDiagnostics.skipCopies = false;
    groundDiagnostics.ignoreStall = false;
    groundDiagnostics.passTimes = null;
    stopGpuMemory();
    useGroundOutputs.setState({ panning: false });
    setDicePrefs(previous);
    // Nítida de antes e de agora: o efeito da qualidade não roda de novo, e a resolução forçada ficaria
    if (previous.mapQuality === "sharp") useGroundOutputs.setState({ resolution: 1 });
    await removeBenchScene(scene);
  }
}
