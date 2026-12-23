import type { RiverPoint } from "@rpg/shared";
import { drawHill, drawPeak } from "./mountains";
import type { TreeKind, WorldPalette } from "./palettes";
import { wobble, type Pencil } from "./pen";
import type { PreparedWorld, WorldGlyph } from "./worldJobs";

// Rios, serras, mata e marcas de terreno do mapa do mundo, em Canvas 2D, na medida do mundo (o contexto já vem com o zoom).

export function drawGlyph(context: Pencil, glyph: WorldGlyph, palette: WorldPalette, colored: boolean) {
  const { kind } = glyph;
  if (kind === "peak") drawPeak(context, glyph, palette, colored);
  else if (kind === "hill") drawHill(context, glyph, palette);
  else if (kind === "dune" || kind === "tuft") drawMark(context, glyph, palette, kind);
  else drawTree(context, glyph, palette, kind);
}

function drawTree(context: Pencil, glyph: WorldGlyph, palette: WorldPalette, kind: TreeKind) {
  const next = wobble(glyph.seed);
  const { x, y, size } = glyph;
  const [light, dark] = palette.trees[kind];
  context.strokeStyle = palette.stroke;
  context.lineWidth = 0.13;
  context.lineJoin = "round";
  if (kind === "taiga") {
    const height = size * (1.25 + next() * 0.4);
    const half = size * 0.4;
    context.beginPath();
    context.moveTo(x, y - height);
    context.lineTo(x + half * 0.6, y - height * 0.5);
    context.lineTo(x + half * 0.36, y - height * 0.5);
    context.lineTo(x + half, y);
    context.lineTo(x - half, y);
    context.lineTo(x - half * 0.36, y - height * 0.5);
    context.lineTo(x - half * 0.6, y - height * 0.5);
    context.closePath();
    context.fillStyle = light;
    context.fill();
    context.stroke();
    context.beginPath();
    context.moveTo(x, y - height);
    context.lineTo(x + half * 0.6, y - height * 0.5);
    context.lineTo(x + half * 0.36, y - height * 0.5);
    context.lineTo(x + half, y);
    context.lineTo(x + half * 0.1, y);
    context.closePath();
    context.fillStyle = dark;
    context.fill();
    return;
  }
  // copa em três gomos, com a sombra embaixo à direita
  const radius = size * (0.42 + next() * 0.1);
  const lift = y - radius * 1.25;
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x, y - radius * 0.6);
  context.stroke();
  const crown = (grow: number) => {
    context.beginPath();
    context.arc(x - radius * 0.55, lift + radius * 0.2, radius * 0.66 * grow, 0, 7);
    context.arc(x + radius * 0.55, lift + radius * 0.22, radius * 0.62 * grow, 0, 7);
    context.arc(x + (next() - 0.5) * radius * 0.2, lift - radius * 0.3, radius * 0.72 * grow, 0, 7);
  };
  crown(1.14);
  context.fillStyle = palette.stroke;
  context.fill();
  crown(0.94);
  context.fillStyle = light;
  context.fill();
  context.beginPath();
  context.arc(x + radius * 0.42, lift + radius * 0.3, radius * 0.52, -0.9, 2.5);
  context.fillStyle = dark;
  context.fill();
}

function drawMark(context: Pencil, { x, y, size }: WorldGlyph, palette: WorldPalette, kind: "dune" | "tuft") {
  context.strokeStyle = palette.stroke;
  context.lineCap = "round";
  context.beginPath();
  if (kind === "dune") {
    context.lineWidth = 0.14;
    context.moveTo(x - size * 0.6, y);
    context.quadraticCurveTo(x - size * 0.15, y - size * 0.42, x + size * 0.1, y - size * 0.3);
    context.quadraticCurveTo(x + size * 0.3, y - size * 0.1, x + size * 0.6, y);
    context.moveTo(x + size * 0.1, y - size * 0.3);
    context.quadraticCurveTo(x, y - size * 0.1, x + size * 0.12, y);
  } else {
    context.lineWidth = 0.12;
    for (const turn of [-0.45, 0, 0.45]) {
      context.moveTo(x + turn * size * 0.4, y);
      context.lineTo(x + turn * size, y - size * (0.7 - Math.abs(turn) * 0.4));
    }
  }
  context.globalAlpha = 0.6;
  context.stroke();
  context.globalAlpha = 1;
}

interface Ribbon {
  body: Path2D;
  /** Ponta redonda onde o rio encontra o outro. */
  end: Path2D;
  /** Os últimos pontos do rio que chega ao mar, à parte: a cor se desfaz na água. */
  mouth: { path: Path2D; from: RiverPoint; to: RiverPoint } | null;
}

/** Rio como fita: a largura cresce com a água que ele junta, da nascente (em ponta) à foz. */
function riverRibbon({ mouth, points }: PreparedWorld["rivers"][number], grow: number): Ribbon {
  const sides = points.map((point, index) => {
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(points.length - 1, index + 1)];
    const alongX = after.x - before.x;
    const alongY = after.y - before.y;
    const length = Math.sqrt(alongX * alongX + alongY * alongY) || 1;
    const start = Math.min(1, index / 14);
    const half = (0.16 + 0.0062 * Math.sqrt(point.flow)) * (0.12 + 0.88 * start) + grow * (0.3 + 0.7 * start);
    const acrossX = (alongY / length) * half;
    const acrossY = (alongX / length) * half;
    return { half, left: { x: point.x - acrossX, y: point.y + acrossY }, right: { x: point.x + acrossX, y: point.y - acrossY } };
  });
  const strip = (from: number, to: number) => {
    const path = new Path2D();
    path.moveTo(sides[from].left.x, sides[from].left.y);
    for (let index = from; index <= to; index++) path.lineTo(sides[index].left.x, sides[index].left.y);
    for (let index = to; index >= from; index--) path.lineTo(sides[index].right.x, sides[index].right.y);
    path.closePath();
    return path;
  };
  const last = points.length - 1;
  const split = mouth ? Math.max(1, last - 6) : last;
  const end = new Path2D();
  end.arc(points[split].x, points[split].y, sides[split].half, 0, 7);
  return { body: strip(0, split), end, mouth: mouth ? { path: strip(split, last), from: points[split], to: points[last] } : null };
}

function fillRiver(context: Pencil, ribbon: Ribbon, color: string, clear: string) {
  context.fillStyle = color;
  context.fill(ribbon.body);
  context.fill(ribbon.end);
  if (!ribbon.mouth) return;
  const { path, from, to } = ribbon.mouth;
  const gradient = context.createLinearGradient(from.x, from.y, to.x, to.y);
  gradient.addColorStop(0.35, color);
  gradient.addColorStop(0.95, clear);
  context.fillStyle = gradient;
  context.fill(path);
}

const ribbons = new WeakMap<PreparedWorld, { edges: Ribbon[]; waters: Ribbon[] }>();

export function drawRivers(context: Pencil, world: PreparedWorld, palette: WorldPalette) {
  let shapes = ribbons.get(world);
  if (!shapes) {
    const drawable = world.rivers.filter((river) => river.points.length > 1);
    shapes = { edges: drawable.map((river) => riverRibbon(river, 0.2)), waters: drawable.map((river) => riverRibbon(river, 0)) };
    ribbons.set(world, shapes);
  }
  for (const edge of shapes.edges) fillRiver(context, edge, palette.riverEdge, palette.riverEdge.replace(/[\d.]+\)$/, "0)"));
  for (const water of shapes.waters) fillRiver(context, water, palette.river, `${palette.river}00`);
}
