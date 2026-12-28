// A silhueta do conjunto: feita uma vez num canvas próprio e só movida depois (com centenas de peças, desenhar a cada
// casa andada pesaria). Tudo em casas, como o conjunto guarda.
import {
  areaPolygonCells,
  geometryOf,
  houseCorners,
  kitThingPoints,
  shipHalfWidth,
  shipHull,
  type GridKind,
  type KitPieces,
  type LightPoint,
  type Size,
} from "@rpg/shared";
import { drawChest } from "../chestArt";
import { initials, TOKEN_FILL } from "../geometry";
import { drawMapTorch } from "../mapTorchArt";
import { PROP_EXTENT, propImage } from "../propArt";
import { TORCH_CELLS } from "../torchModels";

/** O que o contorno lê da criatura: vale para as do estado e para as do arquivo. */
type Placed = { pos: KitPieces["mobs"][number]["pos"]; size?: Size };
export type OutlinedPieces = Omit<KitPieces, "mobs" | "npcs"> & { mobs: Placed[]; npcs: Placed[] };

/** Folga em volta das peças (casas): copa de árvore e chama passam do ponto delas. */
const MARGIN = 2;
/** Um desenho só de cada tipo de objeto: um por semente travava a tela meio segundo num conjunto com 200 árvores. */
const PROP_SEED = 1;
const MAX_PIXELS_PER_CELL = 64;
const MAX_SIDE = 2048;

function trace(path: Path2D, points: LightPoint[], closed: boolean) {
  points.forEach(({ x, y }, index) => (index === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
  if (closed) path.closePath();
}

const pairs = (flat: number[]): LightPoint[] => Array.from({ length: flat.length / 2 }, (_, index) => ({ x: flat[index * 2], y: flat[index * 2 + 1] }));

function circle(path: Path2D, { x, y }: LightPoint, radius: number) {
  path.moveTo(x + radius, y);
  path.arc(x, y, radius, 0, Math.PI * 2);
}

/** Contorno do casco, em volta do centro. */
function hull(ship: KitPieces["ships"][number]): LightPoint[] {
  const { length } = shipHull(ship);
  const angle = (ship.rotation * Math.PI) / 180;
  const spots = Array.from({ length: 17 }, (_, index) => -length / 2 + (length * index) / 16);
  const side = (sign: number) => spots.map((along) => ({ along, across: sign * shipHalfWidth(ship, along) }));
  return [...side(1), ...side(-1).reverse()].map(({ along, across }) => ({
    x: ship.col + along * Math.cos(angle) - across * Math.sin(angle),
    y: ship.row + along * Math.sin(angle) + across * Math.cos(angle),
  }));
}

/** Faixa de `width` casas em volta da linha de `from` a `to`. */
function band(from: LightPoint, to: LightPoint, width: number): LightPoint[] {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const across = { x: (-(to.y - from.y) / length) * (width / 2), y: ((to.x - from.x) / length) * (width / 2) };
  return [
    { x: from.x + across.x, y: from.y + across.y },
    { x: to.x + across.x, y: to.y + across.y },
    { x: to.x - across.x, y: to.y - across.y },
    { x: from.x - across.x, y: from.y - across.y },
  ];
}

/** O contorno das peças grandes (casas, navios, pontes, escadas e efeitos), em casas. */
function bigOutline(pieces: Pick<KitPieces, "houses" | "ships" | "bridges" | "stairs" | "effects">, grid: GridKind, feetPerCell: number): Path2D {
  const path = new Path2D();
  const geometry = geometryOf(grid);
  for (const house of pieces.houses) trace(path, houseCorners(house), true);
  for (const ship of pieces.ships) trace(path, hull(ship), true);
  for (const bridge of pieces.bridges) trace(path, band(bridge.from, bridge.to, bridge.width), true);
  for (const { shape, points, width } of pieces.stairs) {
    if (shape === "spiral") circle(path, points[0], width / 2);
    else for (let index = 1; index < points.length; index++) trace(path, band(points[index - 1], points[index], shape === "ladder" ? 0.6 : width), true);
  }
  for (const { area, cells } of pieces.effects) {
    if (cells) for (const { x, y } of pairs(cells)) trace(path, geometry.polygon({ col: x, row: y }), true);
    else if (area.kind === "sphere" || area.kind === "cylinder") circle(path, { x: area.origin.col, y: area.origin.row }, area.feet / feetPerCell);
    else trace(path, pairs(areaPolygonCells(area, feetPerCell)), true);
  }
  return path;
}

/** Tudo o que vai no conjunto, só em contorno: o destaque no mapa enquanto o mestre confere a lista. */
export function kitOutline(pieces: OutlinedPieces, grid: GridKind, feetPerCell: number): Path2D {
  const path = bigOutline(pieces, grid, feetPerCell);
  const geometry = geometryOf(grid);
  for (const { pos, size } of [...pieces.mobs, ...pieces.npcs]) if (pos) circle(path, geometry.shapeCenter(pos, size), geometry.drawSpan(size) / 2);
  for (const chest of pieces.chests) circle(path, geometry.center(chest), 0.45);
  for (const torch of pieces.torches) circle(path, { x: torch.col, y: torch.row }, 0.3);
  for (const prop of pieces.props) circle(path, { x: prop.col, y: prop.row }, 0.4 * prop.size);
  for (const { from, to } of pieces.walls)
    trace(
      path,
      [
        { x: from.col, y: from.row },
        { x: to.col, y: to.row },
      ],
      false,
    );
  return path;
}

export interface KitPicture {
  canvas: HTMLCanvasElement;
  /** Canto e lado do desenho, em casas, na posição em que o conjunto foi guardado. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export function kitPicture({ pieces, grid }: { pieces: KitPieces; grid: GridKind }, feetPerCell: number): KitPicture | null {
  const geometry = geometryOf(grid);
  const creatures = [...pieces.mobs, ...pieces.npcs].flatMap((creature) =>
    creature.pos ? [{ creature, center: geometry.shapeCenter(creature.pos, creature.size), span: geometry.drawSpan(creature.size) }] : [],
  );
  const points = [...kitThingPoints(pieces, grid), ...creatures.map(({ center }) => center)];
  if (points.length === 0) return null;
  // em laço, e não `Math.min(...)`: uma pintura grande tem milhares de casas
  const [min, max] = [{ ...points[0] }, { ...points[0] }];
  for (const { x, y } of points) {
    min.x = Math.min(min.x, x);
    min.y = Math.min(min.y, y);
    max.x = Math.max(max.x, x);
    max.y = Math.max(max.y, y);
  }
  const [x, y, width, height] = [min.x - MARGIN, min.y - MARGIN, max.x - min.x + 2 * MARGIN, max.y - min.y + 2 * MARGIN];
  const pixels = Math.min(MAX_PIXELS_PER_CELL, MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * pixels);
  canvas.height = Math.ceil(height * pixels);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  /** Desenha em volta do ponto, em pixels do canvas (é assim que o desenho 2D das peças trabalha). */
  const around = (at: LightPoint, degrees: number, draw: () => void) => {
    ctx.save();
    ctx.translate((at.x - x) * pixels, (at.y - y) * pixels);
    ctx.rotate((degrees * Math.PI) / 180);
    draw();
    ctx.restore();
  };
  const props = (above: boolean) => {
    for (const { kind, col, row, size, rotation, above: onTop } of pieces.props) {
      if (onTop !== above) continue;
      const side = PROP_EXTENT[kind] * 2 * size * pixels;
      around({ x: col, y: row }, rotation, () => ctx.drawImage(propImage(kind, PROP_SEED, pixels), -side / 2, -side / 2, side, side));
    }
  };

  ctx.save();
  ctx.scale(pixels, pixels);
  ctx.translate(-x, -y);
  const big = bigOutline(pieces, grid, feetPerCell);
  ctx.fillStyle = "#d8b47a55";
  ctx.strokeStyle = "#f1e6d0";
  ctx.lineWidth = 0.06;
  ctx.fill(big);
  ctx.stroke(big);
  ctx.restore();

  props(false);
  // a base do baú um pouco abaixo do centro da casa, como o baú posto (`ChestShape`)
  for (const chest of pieces.chests) {
    const center = geometry.center(chest);
    around({ x: center.x, y: center.y + 0.42 }, 0, () => drawChest(ctx, chest.style, 0, 0, pixels, "closed"));
  }
  ctx.lineCap = "round";
  for (const { from, to, door, window: pane } of pieces.walls) {
    ctx.beginPath();
    ctx.moveTo((from.col - x) * pixels, (from.row - y) * pixels);
    ctx.lineTo((to.col - x) * pixels, (to.row - y) * pixels);
    for (const [color, wide] of [
      ["#1f1b25", 0.26],
      [door ? "#a8703a" : pane ? "#8fb8d0" : "#d9cfbd", 0.16],
    ] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide * pixels;
      ctx.stroke();
    }
  }
  for (const torch of pieces.torches)
    around({ x: torch.col, y: torch.row }, 0, () => drawMapTorch(ctx, torch.style, 0, 0, pixels * TORCH_CELLS[torch.style], 0, 0));
  for (const { creature, center, span } of creatures)
    around(center, 0, () => {
      const radius = (span * TOKEN_FILL * pixels) / 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fillStyle = creature.color;
      ctx.fill();
      ctx.strokeStyle = "#f1e6d0";
      ctx.lineWidth = 0.05 * pixels;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${radius * 0.8}px "Alegreya Sans", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(initials(creature.name), 0, radius * 0.05);
    });
  props(true);
  return { canvas, x, y, width, height };
}
