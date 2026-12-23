import { ActionIcon, Button, Checkbox, Box, Group, SegmentedControl, Select, Slider, Text, Tooltip } from "@mantine/core";
import { IconArrowBackUp, IconDice5, IconTrash } from "@tabler/icons-react";
import type Konva from "konva";
import { memo, useEffect, useRef } from "react";
import { Image as KImage, Layer, Transformer } from "react-konva";
import { brushCells, LIMITS, PROP_KINDS, type CombatantView, type MapConfig, type MapProp, type PropKind, type WeatherState } from "@rpg/shared";
import { useT, type MessageKey } from "../i18n";
import { useApp } from "../store";
import { cellCenter } from "./geometry";
import { removeProps, undo, updateProp, useMapUndo } from "./mapHistory";
import { useWindStalled } from "./windStall";
import { drawProp, plantLayers, PROP_EXTENT, propImage, SWAYING } from "./propArt";
import { PlantNode, useWindClock, type PlantRegistry } from "./PlantWind";
import { SCATTER_SETS, type ScatterSet } from "./scatter";
import { GPU_PROP_KINDS } from "./props/propPass";
import { useGroundOutputs } from "./ground/groundOutputs";
import { GroundRenderer } from "./ground/GroundRenderer";
import { loadIconCache, useIconCache } from "./iconCache";
import { propIconImage, PROP_ICON_SIZE } from "./propIcons";
import { movePropDraft } from "./props/propDrag";

export const PROP_LABEL: Record<PropKind, MessageKey> = {
  tree: "props.tree",
  bush: "props.bush",
  boulder: "props.boulder",
  stones: "props.stones",
  log: "props.log",
  stump: "props.stump",
  rubble: "props.rubble",
  barrel: "props.barrel",
  crate: "props.crate",
  crates: "props.crates",
  planks: "props.planks",
  table: "props.table",
  pillar: "props.pillar",
  statue: "props.statue",
  bones: "props.bones",
  altar: "props.altar",
  tent: "props.tent",
  cart: "props.cart",
  well: "props.well",
  shelf: "props.shelf",
  bed: "props.bed",
  sacks: "props.sacks",
  mushrooms: "props.mushrooms",
  flowers: "props.flowers",
  pine: "props.pine",
  palm: "props.palm",
  tallGrass: "props.tallGrass",
  rowboat: "props.rowboat",
  sailboat: "props.sailboat",
  wreckage: "props.wreckage",
  skeleton: "props.skeleton",
  sword: "props.sword",
  axe: "props.axe",
  spear: "props.spear",
  shield: "props.shield",
  arrows: "props.arrows",
  blood: "props.blood",
  campfireOut: "props.campfireOut",
  cartTipped: "props.cartTipped",
  barrelBroken: "props.barrelBroken",
  crateBroken: "props.crateBroken",
  fence: "props.fence",
  signpost: "props.signpost",
  bedroll: "props.bedroll",
  shackles: "props.shackles",
  cage: "props.cage",
  coins: "props.coins",
  pottery: "props.pottery",
  tapestry: "props.tapestry",
  counter: "props.counter",
  bench: "props.bench",
  stool: "props.stool",
  longTable: "props.longTable",
  roundTable: "props.roundTable",
  bottleShelf: "props.bottleShelf",
  aleCask: "props.aleCask",
  fireplace: "props.fireplace",
  kitchenStove: "props.kitchenStove",
  kitchenTable: "props.kitchenTable",
  tableware: "props.tableware",
  cactus: "props.cactus",
  dryBush: "props.dryBush",
  carcass: "props.carcass",
};

/** Centro do objeto em pixels do mapa. */
const centerOf = (p: Pick<MapProp, "col" | "row">, g: MapConfig) => ({ x: g.offsetX + p.col * g.cellPx, y: g.offsetY + p.row * g.cellPx });

/** Ponto do mapa (pixels) em casas, em centésimos; com Shift, no centro da casa. */
export function propSpot(x: number, y: number, g: Pick<MapConfig, "cellPx" | "offsetX" | "offsetY">, snap: boolean): { col: number; row: number } {
  const col = (x - g.offsetX) / g.cellPx;
  const row = (y - g.offsetY) / g.cellPx;
  if (snap) return { col: Math.floor(col) + 0.5, row: Math.floor(row) + 0.5 };
  return { col: Math.round(col * 100) / 100, row: Math.round(row * 100) / 100 };
}

/**
 * Um objeto do cenário: a imagem guardada do desenho (feita uma vez por tipo, semente e resolução), girada no
 * centro. Com a ferramenta Objetos, o mestre arrasta (Shift encaixa no centro da casa) e clica para escolher.
 * Em `memo`: pôr ou mexer num objeto redesenha só ele, não a camada inteira.
 */
const PropNode = memo(function PropNode({
  p,
  grid,
  scale,
  editing,
  faded,
  drawnByGpu,
}: {
  p: MapProp;
  grid: MapConfig;
  scale: number;
  editing: boolean;
  faded: boolean;
  drawnByGpu: boolean;
}) {
  const onPick = () => useApp.setState({ selectedPropId: p.id });
  const { x, y } = centerOf(p, grid);
  const side = PROP_EXTENT[p.kind] * 2 * grid.cellPx * p.size;
  // Desenhado pela placa de vídeo (docs/design/objetos.md): o nó fica só para clique, arrasto e alças.
  const image = drawnByGpu ? undefined : propImage(p.kind, p.seed, grid.cellPx * p.size * scale * (window.devicePixelRatio || 1));
  // O Konva solta um clique no fim do arrasto: esse não escolhe de novo.
  const dragged = useRef(false);
  return (
    <KImage
      name="map-prop"
      id={`prop-${p.id}`}
      image={image}
      x={x}
      y={y}
      width={side}
      height={side}
      offsetX={side / 2}
      offsetY={side / 2}
      rotation={p.rotation}
      opacity={drawnByGpu ? 0 : faded ? 0.45 : 1}
      listening={editing}
      draggable={editing}
      perfectDrawEnabled={false}
      // Área de clique: o miolo do desenho (não a sombra nem a folga da imagem).
      hitFunc={(k, shape) => {
        k.beginPath();
        k.arc(side / 2, side / 2, (side / 2 / PROP_EXTENT[p.kind]) * Math.min(1, PROP_EXTENT[p.kind] * 0.75), 0, Math.PI * 2);
        k.closePath();
        k.fillStrokeShape(shape);
      }}
      onMouseEnter={(e) => {
        const stage = e.target.getStage();
        if (stage && editing) stage.container().style.cursor = "grab";
      }}
      onMouseLeave={(e) => {
        const stage = e.target.getStage();
        if (stage) stage.container().style.cursor = "";
      }}
      onClick={() => !dragged.current && onPick()}
      onTap={() => !dragged.current && onPick()}
      onDragStart={() => {
        dragged.current = true;
        onPick();
      }}
      // Desenhado pela placa de vídeo: o desenho acompanha o nó (posição livre; o Shift encaixa só ao soltar).
      onDragMove={(e) => {
        if (!drawnByGpu) return;
        const node = e.target;
        movePropDraft(p.id, { col: (node.x() - grid.offsetX) / grid.cellPx, row: (node.y() - grid.offsetY) / grid.cellPx, size: p.size, rotation: p.rotation });
      }}
      onTransform={(e) => {
        if (!drawnByGpu) return;
        const node = e.target;
        movePropDraft(p.id, {
          col: (node.x() - grid.offsetX) / grid.cellPx,
          row: (node.y() - grid.offsetY) / grid.cellPx,
          size: p.size * node.scaleX(),
          rotation: node.rotation(),
        });
      }}
      onDragEnd={(e) => {
        window.setTimeout(() => (dragged.current = false), 0);
        const node = e.target;
        const spot = propSpot(node.x(), node.y(), grid, e.evt.shiftKey);
        node.position(centerOf(spot, grid));
        // a posição provisória só sai quando o servidor responde (sem o objeto voltar ao lugar antigo por um quadro)
        if (spot.col !== p.col || spot.row !== p.row)
          void updateProp(p, spot)
            .then((result) => {
              // recusado (em cima de parede, por exemplo): volta para onde estava
              if (!result.ok) node.position(centerOf(p, grid));
            })
            .finally(() => movePropDraft(null, null));
        else movePropDraft(null, null);
      }}
      onTransformEnd={(e) => {
        // As alças mudam a escala do nó: vira tamanho do objeto, e a escala volta a 1.
        const node = e.target;
        const size = Math.min(LIMITS.propSize.max, Math.max(LIMITS.propSize.min, Math.round(p.size * node.scaleX() * 100) / 100));
        const rotation = Math.round(node.rotation());
        node.scale({ x: 1, y: 1 });
        void updateProp(p, { size, rotation })
          .then((result) => {
            // recusado: o giro volta ao de antes (o tamanho vem do estado)
            if (!result.ok) node.rotation(p.rotation);
          })
          .finally(() => movePropDraft(null, null));
      }}
    />
  );
});

interface PropLayerProps {
  props: MapProp[];
  grid: MapConfig;
  scale: number;
  layer: "below" | "above";
  editing: boolean;
  selectedId: string | null;
  tokens: CombatantView[];
  /** Onde estão os tokens (`tokenSpots`): só isso importa da lista de tokens, para a copa ficar transparente. */
  tokenKey: string;
  /** Clima da cena: o vento nas plantas fica mais forte e muda de lado com ele. */
  weather: WeatherState;
  /** O chão da placa de vídeo desenha os tipos de `GPU_PROP_KINDS` (a camada fica com os nós de clique deles). */
  gpu: boolean;
}

/**
 * Objetos de uma camada: os de baixo (abaixo das tochas e da névoa) ou os de cima dos tokens (copas). Copa com token
 * embaixo fica meio transparente, para não esconder ninguém. O escolhido ganha as alças de tamanho e giro.
 * Em `memo` (`samePropLayer`): o mapa redesenha a cada passo do WASD, e com centenas de objetos refazer a camada
 * à toa engasgava a visão. Com vento (fora da edição, sem *Reduzir efeitos* e se o aparelho aguenta), as plantas
 * balançam (`PlantWind.tsx`).
 */
export const MapPropLayer = memo(function MapPropLayer({ props, grid, scale, layer, editing, selectedId, tokens, weather, gpu }: PropLayerProps) {
  const list = props.filter((p) => p.above === (layer === "above"));
  const tr = useRef<Konva.Transformer>(null);
  const layerRef = useRef<Konva.Layer>(null);
  const registry = useRef<PlantRegistry>(new Map()).current;
  const windTime = useRef(0);
  const reduceFx = useApp((s) => s.reduceFx);
  const windStalled = useWindStalled();
  const windOn = !editing && !reduceFx && !windStalled;
  const onGpu = (p: MapProp) => gpu && GPU_PROP_KINDS.has(p.kind);
  const swaying = windOn && list.some((p) => SWAYING[p.kind] && !onGpu(p));
  useWindClock(layerRef, registry, windTime, weather, swaying);
  const picked = editing && list.some((p) => p.id === selectedId) ? selectedId : null;
  useEffect(() => {
    const t = tr.current;
    if (!t) return;
    const node = picked ? t.getStage()?.findOne(`#prop-${picked}`) : undefined;
    t.nodes(node ? [node] : []);
    t.getLayer()?.batchDraw();
  }, [picked, list]);
  if (list.length === 0) return null;
  const under = (p: MapProp) => layer === "above" && propUnderToken(p, tokens, grid);
  return (
    <Layer ref={layerRef} listening={editing}>
      {list.map((p) => {
        // Desenhado pela placa: o nó só serve para clicar e arrastar com a ferramenta Objetos. Fora dela, nem existe
        // (com centenas de objetos, refazer os nós a cada passo do zoom travava o mapa; docs/design/desempenho.md).
        if (onGpu(p) && !editing) return null;
        const faded = under(p);
        // Copa transparente (token embaixo) fica parada: as duas copas meio transparentes, uma sobre a outra, somariam.
        const layers = windOn && !faded && !onGpu(p) ? plantLayers(p.kind, p.seed, grid.cellPx * p.size * scale * (window.devicePixelRatio || 1)) : null;
        if (layers) return <PlantNode key={p.id} p={p} grid={grid} layers={layers} registry={registry} time={windTime} />;
        // o nó da placa não usa a escala (não tem imagem): fica fora da conta do memo e não se refaz no zoom
        return <PropNode key={p.id} p={p} grid={grid} scale={onGpu(p) ? 1 : scale} editing={editing} faded={faded} drawnByGpu={onGpu(p)} />;
      })}
      {editing && (
        <Transformer
          ref={tr}
          keepRatio
          centeredScaling
          rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
          rotationSnapTolerance={6}
          enabledAnchors={["top-left", "top-right", "bottom-left", "bottom-right"]}
          anchorFill="#d8b47a"
          anchorStroke="#2a1608"
          anchorSize={10}
          anchorCornerRadius={5}
          borderStroke="#d8b47a"
          borderDash={[6, 4]}
          rotateAnchorOffset={24}
          boundBoxFunc={(oldBox, box) => (Math.abs(box.width) < 12 ? oldBox : box)}
        />
      )}
    </Layer>
  );
}, samePropLayer);

function samePropLayer(a: PropLayerProps, b: PropLayerProps): boolean {
  return (
    a.props === b.props &&
    a.grid === b.grid &&
    a.scale === b.scale &&
    a.layer === b.layer &&
    a.editing === b.editing &&
    a.selectedId === b.selectedId &&
    a.tokenKey === b.tokenKey &&
    a.weather === b.weather &&
    a.gpu === b.gpu
  );
}

/** Copa com token embaixo (fica meio transparente e parada, para não esconder ninguém). */
export function propUnderToken(p: MapProp, tokens: CombatantView[], grid: MapConfig): boolean {
  const { x, y } = centerOf(p, grid);
  const r = grid.cellPx * p.size;
  return tokens.some((c) => {
    if (!c.pos) return false;
    const center = cellCenter(c.pos, grid);
    return Math.hypot(center.x - x, center.y - y) < r;
  });
}

/** Chave das posições dos tokens no mapa (muda só quando algum anda). */
export function tokenSpots(tokens: CombatantView[]): string {
  return tokens.map((c) => (c.pos ? `${c.pos.col},${c.pos.row}` : "")).join("|");
}

/** Espera entre as tentativas do ícone da placa enquanto o programa compila ou as aquarelas carregam. */
const ICON_RETRY_MS = 400;

/**
 * O desenho do objeto no catálogo. Com a placa de vídeo, o quadrado fica vazio até o desenho dela ficar pronto (B-14:
 * nunca o desenho antigo trocando pelo novo), tentando até conseguir (B-23: desistir deixava o antigo para sempre); o
 * antigo só sem placa, se ela falhou ou para tipo que ela não desenha.
 */
export function PropIcon({ kind, size = PROP_ICON_SIZE }: { kind: PropKind; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const gpuIcon = useGroundOutputs((state) => state.propIcon);
  const groundFailed = useApp((state) => state.groundFailed);
  const cacheLoaded = useIconCache((state) => state.loaded);
  useEffect(loadIconCache, []);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    // o motor pode ainda não ter nascido (`gpuIcon` nulo logo ao abrir a página): esperado, não é falta de placa
    const gpuExpected = GPU_PROP_KINDS.has(kind) && GroundRenderer.supported() && !groundFailed;
    let timer = 0;
    const paint = () => {
      // o guardado entre aberturas (B-23) ou o feito agora pela placa
      const icon = gpuExpected && cacheLoaded ? propIconImage(gpuIcon, kind, size * 2) : null;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, size * 2, size * 2);
      if (icon) {
        ctx.drawImage(icon, 0, 0);
        return;
      }
      if (gpuExpected) {
        // sem o banco lido ou sem motor, o efeito roda de novo quando eles chegam
        if (cacheLoaded && gpuIcon) timer = window.setTimeout(paint, ICON_RETRY_MS);
        return;
      }
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.translate(size / 2, size / 2);
      drawProp(ctx, kind, size / (PROP_EXTENT[kind] * 2), 17);
    };
    paint();
    return () => window.clearTimeout(timer);
  }, [kind, size, gpuIcon, groundFailed, cacheLoaded]);
  return <canvas ref={ref} width={size * 2} height={size * 2} style={{ width: size, height: size, display: "block" }} aria-hidden />;
}

/**
 * Opções da ferramenta Objetos (mestre): o catálogo (o próximo a pôr) e, com um objeto escolhido, variar, camada,
 * atrapalhar a visão, tamanho e apagar. Em `memo`: o mapa redesenha a cada passo do WASD.
 */
const SET_LABEL: Record<ScatterSet, MessageKey> = {
  forest: "props.setForest",
  grove: "props.setGrove",
  rocks: "props.setRocks",
  rubble: "props.setRubble",
  field: "props.setField",
};

export const PropOptions = memo(function PropOptions({ selected }: { selected: MapProp | null }) {
  const t = useT();
  const propKind = useApp((s) => s.propKind);
  const mode = useApp((s) => s.propMode);
  const scatterSet = useApp((s) => s.scatterSet);
  const scatterSize = useApp((s) => s.scatterSize);
  const scatterDensity = useApp((s) => s.scatterDensity);
  const undoCount = useMapUndo((s) => s.props);
  const brush = mode !== "place";
  // Cena hex (Passo 16): o tamanho do pincel aparece em hexes.
  const grid = useApp((s) => s.state?.battle.map.grid);
  const hex = grid === "hexRows" || grid === "hexCols";
  return (
    <Box>
      <Group gap="xs" wrap="wrap" mb={6}>
        <SegmentedControl
          size="xs"
          data={[
            { value: "place", label: t("props.modePlace") },
            { value: "scatter", label: t("props.modeScatter") },
            { value: "erase", label: t("props.modeErase") },
          ]}
          value={mode}
          onChange={(v) => useApp.setState({ propMode: v as "place" | "scatter" | "erase", selectedPropId: null })}
          aria-label={t("props.mode")}
        />
        {mode === "scatter" && (
          <Select
            size="xs"
            style={{ flex: "1 1 140px" }}
            data={SCATTER_SETS.map((s) => ({ value: s, label: t(SET_LABEL[s]) }))}
            value={scatterSet}
            onChange={(v) => v && useApp.setState({ scatterSet: v as ScatterSet })}
            allowDeselect={false}
            comboboxProps={{ withinPortal: true }}
            aria-label={t("props.set")}
          />
        )}
        {brush && (
          <SegmentedControl
            size="xs"
            data={["3", "5", "9"].map((n) => ({
              value: n,
              label: hex ? t("map.hexes", { n: brushCells({ col: 0, row: 0 }, Number(n), grid).length }) : t("fog.brushSize", { n }),
            }))}
            value={String(scatterSize)}
            onChange={(v) => useApp.setState({ scatterSize: Number(v) })}
            aria-label={t("fog.brushSizeLabel")}
          />
        )}
        {mode === "scatter" && (
          <Group gap={6} wrap="nowrap" style={{ flex: "1 1 140px" }}>
            <Text size="xs" c="dimmed" style={{ flex: "none" }}>
              {t("props.density")}
            </Text>
            <Slider
              size="xs"
              style={{ flex: 1 }}
              min={0.2}
              max={1}
              step={0.05}
              value={scatterDensity}
              onChange={(v) => useApp.setState({ scatterDensity: v })}
              label={(v) => `${Math.round(v * 100)}%`}
              aria-label={t("props.density")}
            />
          </Group>
        )}
      </Group>
      {!brush && (
        <Group gap={2} wrap="wrap" role="radiogroup" aria-label={t("props.pick")}>
          {PROP_KINDS.map((k) => (
            <Tooltip key={k} label={t(PROP_LABEL[k])}>
              <ActionIcon
                size={40}
                variant={propKind === k ? "light" : "subtle"}
                color={propKind === k ? undefined : "gray"}
                role="radio"
                aria-checked={propKind === k}
                aria-label={t(PROP_LABEL[k])}
                onClick={() => useApp.setState({ propKind: k, selectedPropId: null })}
              >
                <PropIcon kind={k} />
              </ActionIcon>
            </Tooltip>
          ))}
        </Group>
      )}
      {selected && !brush ? (
        <Group gap="xs" mt={6} wrap="wrap" align="center">
          <Text size="xs" fw={700}>
            {t(PROP_LABEL[selected.kind])}
          </Text>
          <Tooltip label={t("props.varyTip")}>
            <Button
              size="compact-xs"
              variant="default"
              leftSection={<IconDice5 size={12} />}
              onClick={() => void updateProp(selected, { seed: Math.floor(Math.random() * 2 ** 16) })}
            >
              {t("props.vary")}
            </Button>
          </Tooltip>
          <SegmentedControl
            size="xs"
            data={[
              { value: "below", label: t("props.below") },
              { value: "above", label: t("props.above") },
            ]}
            value={selected.above ? "above" : "below"}
            onChange={(v) => void updateProp(selected, { above: v === "above" })}
            aria-label={t("props.layer")}
          />
          <Checkbox
            size="xs"
            label={t("props.blocks")}
            checked={selected.blocks}
            onChange={(e) => void updateProp(selected, { blocks: e.currentTarget.checked })}
          />
          <Group gap={6} wrap="nowrap" style={{ flex: "1 1 160px" }}>
            <Text size="xs" c="dimmed" style={{ flex: "none" }}>
              {t("props.size")}
            </Text>
            <Slider
              key={`${selected.id}-${selected.size}`}
              size="xs"
              style={{ flex: 1 }}
              min={LIMITS.propSize.min}
              max={LIMITS.propSize.max}
              step={0.05}
              defaultValue={selected.size}
              label={(v) => `${Math.round(v * 100)}%`}
              onChangeEnd={(v) => void updateProp(selected, { size: Math.round(v * 100) / 100 })}
              aria-label={t("props.size")}
            />
          </Group>
          <Button
            size="compact-xs"
            variant="subtle"
            color="red"
            leftSection={<IconTrash size={12} />}
            onClick={() => {
              void removeProps([selected]);
              useApp.setState({ selectedPropId: null });
            }}
          >
            {t("props.remove")}
          </Button>
        </Group>
      ) : null}
      <Group gap="xs" mt={6} justify="space-between" wrap="nowrap">
        <Text size="xs" c="dimmed" style={{ flex: 1, minWidth: 0 }}>
          {t(mode === "scatter" ? "props.hintScatter" : mode === "erase" ? "props.hintErase" : selected ? "props.hintSelected" : "props.hint")}
        </Text>
        <Tooltip label={t("props.undoTip")}>
          <Button
            size="compact-xs"
            variant="default"
            style={{ flex: "none" }}
            disabled={undoCount === 0}
            leftSection={<IconArrowBackUp size={12} />}
            onClick={() => void undo("props")}
          >
            {t("walls.undo")}
          </Button>
        </Tooltip>
      </Group>
    </Box>
  );
});
