import { geometryOf, isHex, type GridPos, type MapConfig, type TriggerZoneView } from "@rpg/shared";
import type Konva from "konva";
import { useMemo } from "react";
import { Rect, Shape } from "react-konva";
import { useT } from "../../i18n";
import { useApp } from "../../store";
import { toWorld } from "../geometry";
import { showPointer } from "../world/WorldPins";
import { blocksOf, borderOf, cellsOfFlat, linesOf, tagSpot } from "./zoneCells";
import { useZoneTool } from "./zoneTool";

const INK = "#1f1b25";
/** Opaca: as linhas se cruzam nos cantos, e transparente o cruzamento ficaria mais escuro. */
const INK_EDGE = "#2c2733";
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
const widths = new Map<string, number>();
function tagWidth(label: string): number {
  const known = widths.get(label);
  if (known !== undefined) return known;
  measurer ??= document.createElement("canvas").getContext("2d");
  if (!measurer) return 120;
  measurer.font = TAG_FONT;
  const width = Math.ceil(measurer.measureText(label).width) + TAG_ICON + 10;
  // Antes de a fonte chegar, a medida é a de outra: não guarda.
  if (document.fonts.check(TAG_FONT)) widths.set(label, width);
  return width;
}

function useZoneLabel(): (zone: Pick<TriggerZoneView, "name">) => string {
  const t = useT();
  return ({ name }) => {
    const label = name || t("zones.unnamed");
    return label.length > TAG_LETTERS ? `${label.slice(0, TAG_LETTERS - 1).trimEnd()}…` : label;
  };
}

/** O que pintar de uma área, em casas. */
interface Outline {
  blocks: ReturnType<typeof blocksOf>;
  /** No hexágono, as casas uma a uma. */
  hexes: { x: number; y: number }[][];
  lines: ReturnType<typeof linesOf>;
}

function outlineOf(cells: readonly GridPos[], grid: MapConfig["grid"]): Outline {
  const hex = isHex({ grid });
  const geometry = geometryOf(grid);
  return { blocks: hex ? [] : blocksOf(cells), hexes: hex ? cells.map((cell) => geometry.polygon(cell)) : [], lines: linesOf(borderOf(cells, grid)) };
}

/** Traço e intervalo da linha, em pixels da tela. */
const DASH = [7, 4];
const DASH_PERIOD = DASH[0] + DASH[1];

/** O pedaço da linha que cai na tela, com folga, e quanto dela ficou para trás; `null` se nada cai. */
function onScreen([fromX, fromY, toX, toY]: readonly [number, number, number, number], width: number, height: number, slack: number) {
  let start = 0;
  let end = 1;
  for (const [from, to, size] of [
    [fromX, toX, width],
    [fromY, toY, height],
  ]) {
    const [low, high] = [-slack, size + slack];
    if (from === to) {
      if (from < low || from > high) return null;
      continue;
    }
    const [one, other] = [(low - from) / (to - from), (high - from) / (to - from)];
    start = Math.max(start, Math.min(one, other));
    end = Math.min(end, Math.max(one, other));
  }
  if (start >= end) return null;
  const at = (share: number) => [fromX + (toX - fromX) * share, fromY + (toY - fromY) * share] as const;
  return { from: at(start), to: at(end), skipped: Math.hypot(toX - fromX, toY - fromY) * start };
}

/**
 * Pinta direto nos pixels da tela, linha por linha e só o que está à vista: no zoom de perto, quase todo o tracejado
 * cairia fora dela.
 */
function drawArea(pen: CanvasRenderingContext2D, { blocks, hexes, lines }: Outline, cellPx: number, color: string, strong: boolean, pixel: number) {
  const { a: zoom, e: left, f: top } = pen.getTransform();
  const { width, height } = pen.canvas;
  const cell = zoom * cellPx;
  const ratio = zoom * pixel;
  // em pixels inteiros: retângulos vizinhos não deixam risco entre eles
  const toX = (x: number) => Math.round(left + x * cell);
  const toY = (y: number) => Math.round(top + y * cell);
  pen.save();
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.globalAlpha = strong ? 0.26 : 0.13;
  pen.fillStyle = color;
  for (const { col, row, cols, rows } of blocks) {
    const [x, y, right, bottom] = [toX(col), toY(row), toX(col + cols), toY(row + rows)];
    if (right > 0 && bottom > 0 && x < width && y < height) pen.fillRect(x, y, right - x, bottom - y);
  }
  if (hexes.length > 0) {
    pen.beginPath();
    for (const corners of hexes) {
      const x = left + corners[0].x * cell;
      const y = top + corners[0].y * cell;
      if (x < -cell * 2 || y < -cell * 2 || x > width + cell * 2 || y > height + cell * 2) continue;
      corners.forEach((corner, index) => (index === 0 ? pen.moveTo(x, y) : pen.lineTo(left + corner.x * cell, top + corner.y * cell)));
      pen.closePath();
    }
    pen.fill();
  }
  pen.globalAlpha = 1;
  const visible = lines.flatMap(([fromX, fromY, endX, endY]) => onScreen([toX(fromX), toY(fromY), toX(endX), toY(endY)], width, height, 8 * ratio) ?? []);
  const stroke = (style: string, wide: number, dashed: boolean) => {
    pen.strokeStyle = style;
    pen.lineWidth = wide * ratio;
    // a ponta quadrada fecha os cantos; no tracejado, comeria o intervalo
    pen.lineCap = dashed ? "butt" : "square";
    pen.setLineDash(dashed ? DASH.map((length) => length * ratio) : []);
    for (const { from, to, skipped } of visible) {
      pen.lineDashOffset = dashed ? skipped % (DASH_PERIOD * ratio) : 0;
      pen.beginPath();
      pen.moveTo(...from);
      pen.lineTo(...to);
      pen.stroke();
    }
  };
  // o traço claro por cima do escuro lê em qualquer chão
  stroke(INK_EDGE, strong ? 5 : 4, false);
  stroke(color, strong ? 2.5 : 1.75, !strong);
  pen.restore();
}

/** Do palco, e não do React: no meio da rodinha só o palco muda de escala. */
const stagePixel = (shape: Konva.Shape) => 1 / (shape.getStage()?.scaleX() ?? 1);

interface AreaProps {
  cells: readonly GridPos[];
  grid: MapConfig;
  color: string;
  tag?: string;
  /** Casa para onde leva: a linha e o alvo. */
  sendTo?: GridPos;
}

/** A área em destaque (escolhida, sob o mouse, com cartão aberto ou sendo desenhada), em casas; os traços têm sempre a mesma largura na tela. */
function ZoneArea({ cells, grid, color, tag, sendTo }: AreaProps) {
  const outline = useMemo(() => outlineOf(cells, grid.grid), [cells, grid.grid]);
  const spot = useMemo(() => tagSpot(cells, grid.grid), [cells, grid.grid]);
  const width = tag === undefined ? 0 : tagWidth(tag);
  return (
    <Shape
      x={grid.offsetX}
      y={grid.offsetY}
      listening={false}
      sceneFunc={(konva, shape) => {
        const pen = konva._context as CanvasRenderingContext2D;
        const pixel = stagePixel(shape);
        pen.save();
        drawArea(pen, outline, grid.cellPx, color, true, pixel);
        if (sendTo) drawTarget(pen, cells, sendTo, grid, color, pixel);
        if (tag !== undefined) drawTag(pen, tag, width, spot.x * grid.cellPx, spot.y * grid.cellPx, color, true, pixel);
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
  const alerting = new Set(alerts?.map(({ zoneId }) => zoneId));
  const standsOut = ({ id }: TriggerZoneView) => alerting.has(id) || id === pickedId || id === hoverId;
  const strong = zones.filter(standsOut);
  const strongIds = strong.map(({ id }) => id).join(" ");
  // A mesma lista enquanto nada muda: o desenho pronto continua valendo.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const quiet = useMemo(() => zones.filter((zone) => !standsOut(zone)), [zones, strongIds]);
  return (
    <>
      <QuietZones zones={quiet} grid={grid} labelOf={labelOf} />
      {strong.map((zone) => (
        <StrongZone key={zone.id} zone={zone} grid={grid} alerting={alerting.has(zone.id)} label={labelOf(zone)} />
      ))}
      {draft && draft.length > 0 && <ZoneArea cells={draft} grid={grid} color={step?.kind === "draw" && step.shape === "erase" ? ERASING : ARMED} />}
    </>
  );
}

function StrongZone({ zone, grid, alerting, label }: { zone: TriggerZoneView; grid: MapConfig; alerting: boolean; label: string }) {
  const cells = useMemo(() => cellsOfFlat(zone.cells), [zone.cells]);
  return <ZoneArea cells={cells} grid={grid} color={alerting ? ALERT : zone.spent ? SPENT : ARMED} tag={label} sendTo={zone.sendTo} />;
}

/** As outras, num desenho só: em vez de um para cada. */
function QuietZones({ zones, grid, labelOf }: { zones: readonly TriggerZoneView[]; grid: MapConfig; labelOf: (zone: TriggerZoneView) => string }) {
  const groups = useMemo(
    () =>
      [ARMED, SPENT].flatMap((color) => {
        const same = zones.filter(({ spent }) => (spent ? SPENT : ARMED) === color).map((zone) => ({ zone, cells: cellsOfFlat(zone.cells) }));
        if (same.length === 0) return [];
        const outlines = same.map(({ cells }) => outlineOf(cells, grid.grid));
        return [{ color, outlines, tags: same.map(({ zone, cells }) => ({ zone, spot: tagSpot(cells, grid.grid) })) }];
      }),
    [zones, grid.grid],
  );
  return (
    <Shape
      x={grid.offsetX}
      y={grid.offsetY}
      listening={false}
      sceneFunc={(konva, shape) => {
        const pen = konva._context as CanvasRenderingContext2D;
        const pixel = stagePixel(shape);
        const ratio = shape.getLayer()?.getCanvas().getPixelRatio() ?? 1;
        for (const { color, outlines } of groups) for (const outline of outlines) drawArea(pen, outline, grid.cellPx, color, false, pixel);
        for (const { color, tags } of groups)
          for (const { zone, spot } of tags) {
            const picture = tagPicture(labelOf(zone), color, ratio);
            const corner = pen.getTransform().transformPoint({ x: spot.x * grid.cellPx, y: spot.y * grid.cellPx });
            pen.save();
            // em pixels inteiros da tela: a etiqueta pronta não borra
            pen.setTransform(1, 0, 0, 1, Math.round(corner.x), Math.round(corner.y));
            pen.drawImage(picture, -TAG_MARGIN * ratio, -(TAG_HEIGHT + 2 + TAG_MARGIN) * ratio);
            pen.restore();
          }
      }}
    />
  );
}

/** Folga em volta da etiqueta pronta, para a borda dela. */
const TAG_MARGIN = 2;
const tagPictures = new Map<string, HTMLCanvasElement>();
/** Muitos nomes diferentes numa sessão longa: recomeça, em vez de guardar todos. */
const TAG_PICTURES = 200;

/** A etiqueta já desenhada, no tamanho da tela. */
function tagPicture(label: string, color: string, ratio: number): HTMLCanvasElement {
  const key = `${color} ${ratio} ${label}`;
  const known = tagPictures.get(key);
  if (known) return known;
  const width = tagWidth(label);
  const picture = document.createElement("canvas");
  picture.width = Math.ceil((width + TAG_MARGIN * 2) * ratio);
  picture.height = Math.ceil((TAG_HEIGHT + TAG_MARGIN * 2) * ratio);
  const pen = picture.getContext("2d");
  if (pen) {
    pen.scale(ratio, ratio);
    drawTag(pen, label, width, TAG_MARGIN, TAG_MARGIN + TAG_HEIGHT + 2, color, false, 1);
  }
  if (tagPictures.size >= TAG_PICTURES) tagPictures.clear();
  // Antes de a fonte chegar, sairia com outra: não guarda.
  if (document.fonts.check(TAG_FONT)) tagPictures.set(key, picture);
  return picture;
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
