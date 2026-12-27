import { geometryOf, type GridPos, type MapConfig, type TriggerZoneView } from "@rpg/shared";
import { useMemo } from "react";
import { Rect, Shape } from "react-konva";
import { useT } from "../../i18n";
import { useApp } from "../../store";
import { toWorld } from "../geometry";
import { showPointer } from "../world/WorldPins";
import { borderOf, cellsOfFlat, tagSpot } from "./zoneCells";
import { useZoneTool } from "./zoneTool";

const INK = "#1f1b25";
/** Violeta: não é cor de efeito, de aliado nem de régua. */
const ARMED = "#c79bf2";
const SPENT = "#a39cae";
/** Alguém entrou e o cartão ainda está aberto. */
const ALERT = "#f0b84a";
const ERASING = "#e07a70";
const PARCHMENT = "#f1e6d0";

const TAG_HEIGHT = 22;
const TAG_FONT = `600 13px "Alegreya Sans", sans-serif`;
const TAG_ICON = 20;
const TAG_LETTERS = 26;

let measurer: CanvasRenderingContext2D | null = null;
function tagWidth(label: string): number {
  measurer ??= document.createElement("canvas").getContext("2d");
  if (!measurer) return 120;
  measurer.font = TAG_FONT;
  return Math.ceil(measurer.measureText(label).width) + TAG_ICON + 10;
}

function useZoneLabel(): (zone: Pick<TriggerZoneView, "name">) => string {
  const t = useT();
  return ({ name }) => {
    const label = name || t("zones.unnamed");
    return label.length > TAG_LETTERS ? `${label.slice(0, TAG_LETTERS - 1).trimEnd()}…` : label;
  };
}

function pathsOf(cells: readonly GridPos[], grid: MapConfig["grid"]) {
  const geometry = geometryOf(grid);
  const area = new Path2D();
  for (const cell of cells) {
    geometry.polygon(cell).forEach(({ x, y }, index) => (index === 0 ? area.moveTo(x, y) : area.lineTo(x, y)));
    area.closePath();
  }
  const border = new Path2D();
  for (const [fromX, fromY, toX, toY] of borderOf(cells, grid)) {
    border.moveTo(fromX, fromY);
    border.lineTo(toX, toY);
  }
  return { area, border };
}

interface AreaProps {
  cells: readonly GridPos[];
  grid: MapConfig;
  color: string;
  /** Escolhida ou sob o mouse: mais cheia. */
  strong?: boolean;
  tag?: string;
  /** Casa para onde leva: a linha e o alvo. */
  sendTo?: GridPos;
}

/** O desenho de uma área, em casas; os traços têm sempre a mesma largura na tela. */
function ZoneArea({ cells, grid, color, strong = false, tag, sendTo }: AreaProps) {
  const paths = useMemo(() => pathsOf(cells, grid.grid), [cells, grid.grid]);
  const spot = useMemo(() => tagSpot(cells, grid.grid), [cells, grid.grid]);
  const width = tag === undefined ? 0 : tagWidth(tag);
  return (
    <Shape
      x={grid.offsetX}
      y={grid.offsetY}
      listening={false}
      sceneFunc={(konva, shape) => {
        const pen = konva._context as CanvasRenderingContext2D;
        // Do palco, e não do React: no meio da rodinha só o palco muda de escala.
        const pixel = 1 / (shape.getStage()?.scaleX() ?? 1);
        pen.save();
        pen.save();
        pen.scale(grid.cellPx, grid.cellPx);
        const thin = pixel / grid.cellPx;
        pen.globalAlpha = strong ? 0.26 : 0.13;
        pen.fillStyle = color;
        pen.fill(paths.area);
        pen.globalAlpha = 1;
        // o traço claro por cima do escuro lê em qualquer chão
        pen.strokeStyle = `${INK}b0`;
        pen.lineWidth = (strong ? 5 : 4) * thin;
        pen.stroke(paths.border);
        pen.strokeStyle = color;
        pen.lineWidth = (strong ? 2.5 : 1.75) * thin;
        if (!strong) pen.setLineDash([7 * thin, 4 * thin]);
        pen.stroke(paths.border);
        pen.restore();
        if (sendTo) drawTarget(pen, cells, sendTo, grid, color, pixel);
        if (tag !== undefined) drawTag(pen, tag, width, spot.x * grid.cellPx, spot.y * grid.cellPx, color, strong, pixel);
        pen.restore();
      }}
    />
  );
}

/** Da zona à casa de destino: a linha com o alvo no fim. */
function drawTarget(pen: CanvasRenderingContext2D, cells: readonly GridPos[], sendTo: GridPos, grid: MapConfig, color: string, pixel: number) {
  const geometry = geometryOf(grid.grid);
  const centers = cells.map((cell) => geometry.center(cell));
  const from = {
    x: (centers.reduce((sum, { x }) => sum + x, 0) / centers.length) * grid.cellPx,
    y: (centers.reduce((sum, { y }) => sum + y, 0) / centers.length) * grid.cellPx,
  };
  const center = geometry.center(sendTo);
  const to = { x: center.x * grid.cellPx, y: center.y * grid.cellPx };
  const radius = grid.cellPx * 0.36;
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  pen.save();
  for (const [stroke, wide] of [
    [`${INK}b0`, 5],
    [color, 2.5],
  ] as const) {
    pen.strokeStyle = stroke;
    pen.lineWidth = wide * pixel;
    pen.setLineDash([]);
    pen.beginPath();
    pen.arc(to.x, to.y, radius, 0, Math.PI * 2);
    pen.moveTo(to.x + radius * 0.35, to.y);
    pen.arc(to.x, to.y, radius * 0.35, 0, Math.PI * 2);
    pen.stroke();
    if (Math.hypot(to.x - from.x, to.y - from.y) <= radius) continue;
    pen.setLineDash([9 * pixel, 5 * pixel]);
    pen.beginPath();
    pen.moveTo(from.x, from.y);
    pen.lineTo(to.x - Math.cos(angle) * radius, to.y - Math.sin(angle) * radius);
    pen.stroke();
  }
  pen.restore();
}

/** A etiqueta com o nome, encostada por cima da zona, do mesmo tamanho em qualquer zoom. */
function drawTag(pen: CanvasRenderingContext2D, label: string, width: number, x: number, y: number, color: string, strong: boolean, pixel: number) {
  pen.save();
  pen.translate(x, y);
  pen.scale(pixel, pixel);
  pen.translate(0, -TAG_HEIGHT - 2);
  pen.beginPath();
  pen.roundRect(0, 0, width, TAG_HEIGHT, 4);
  pen.fillStyle = strong ? color : `${INK}e6`;
  pen.fill();
  pen.strokeStyle = strong ? INK : color;
  pen.lineWidth = 1.25;
  pen.stroke();
  // o raio: algo dispara aqui
  pen.beginPath();
  for (const [px, py] of [
    [13, 4],
    [7, 12],
    [11, 12],
    [9, 18],
    [15, 10],
    [11, 10],
  ])
    pen.lineTo(px, py);
  pen.closePath();
  pen.fillStyle = strong ? INK : color;
  pen.fill();
  pen.font = TAG_FONT;
  pen.textBaseline = "middle";
  pen.fillStyle = strong ? INK : PARCHMENT;
  pen.fillText(label, TAG_ICON, TAG_HEIGHT / 2 + 1);
  pen.restore();
}

/** As zonas, acima da luz (legíveis à noite), só para o mestre. */
export function ZonesOnMap({ zones, grid }: { zones: readonly TriggerZoneView[]; grid: MapConfig }) {
  const labelOf = useZoneLabel();
  const { pickedId, hoverId, step, draft } = useZoneTool();
  // Do estado direto: o mapa não se redesenha quando só os cartões de quem entrou mudam.
  const alerts = useApp((s) => s.state?.battle.zoneAlerts);
  return (
    <>
      {zones.map((zone) => {
        const alerting = alerts?.some(({ zoneId }) => zoneId === zone.id) ?? false;
        const strong = alerting || zone.id === pickedId || zone.id === hoverId;
        return <DrawnZone key={zone.id} zone={zone} grid={grid} strong={strong} alerting={alerting} label={labelOf(zone)} />;
      })}
      {draft && draft.length > 0 && <ZoneArea cells={draft} grid={grid} color={step?.kind === "draw" && step.shape === "erase" ? ERASING : ARMED} strong />}
    </>
  );
}

function DrawnZone({ zone, grid, strong, alerting, label }: { zone: TriggerZoneView; grid: MapConfig; strong: boolean; alerting: boolean; label: string }) {
  const cells = useMemo(() => cellsOfFlat(zone.cells), [zone.cells]);
  return (
    <ZoneArea
      cells={cells}
      grid={grid}
      color={alerting ? ALERT : zone.spent ? SPENT : ARMED}
      strong={strong}
      tag={label}
      sendTo={strong ? zone.sendTo : undefined}
    />
  );
}

/** Onde se clica: só a etiqueta, na camada dos tokens e por baixo deles. O chão da zona continua sendo chão. */
export function ZoneTags({
  zones,
  grid,
  scale,
  clickable,
  onPick,
}: {
  zones: readonly TriggerZoneView[];
  grid: MapConfig;
  scale: number;
  clickable: boolean;
  onPick: (zone: TriggerZoneView) => void;
}) {
  const labelOf = useZoneLabel();
  return (
    <>
      {zones.map((zone) => {
        const at = toWorld(tagSpot(cellsOfFlat(zone.cells), grid.grid), grid);
        return (
          <Rect
            key={zone.id}
            x={at.x}
            y={at.y}
            offsetY={TAG_HEIGHT + 2}
            width={tagWidth(labelOf(zone))}
            height={TAG_HEIGHT}
            scaleX={1 / scale}
            scaleY={1 / scale}
            // pintado sem tinta: só o clique interessa
            fill="#000"
            opacity={0}
            listening={clickable}
            onClick={(event) => event.evt.button === 0 && onPick(zone)}
            onTap={() => onPick(zone)}
            onMouseEnter={(event) => {
              showPointer(event, "pointer");
              useZoneTool.setState({ hoverId: zone.id });
            }}
            onMouseLeave={(event) => {
              showPointer(event, "");
              useZoneTool.setState({ hoverId: null });
            }}
          />
        );
      })}
    </>
  );
}
