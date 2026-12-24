import { TERRAIN_FINE, type FrameClip } from "@rpg/shared";
import { refuse } from "./refuse";

/**
 * Formas que a IA desenha com poucos pontos (B-69): quem liga e arredonda é o servidor. Viram um mapa de distâncias na
 * grade fina do chão (4 pontos por casa), e dele saem a pintura, os degraus do relevo e "está dentro da área?".
 */

/** Ponto em casas: [coluna, linha]. */
export type ShapePoint = readonly number[];

/** Exatamente uma das formas. */
export interface ShapeInput {
  path?: ShapePoint[];
  /** Largura do caminho, em casas. */
  width?: number;
  rect?: { from: ShapePoint; to: ShapePoint };
  ellipse?: { center: ShapePoint; radii: ShapePoint };
  polygon?: ShapePoint[];
  smooth?: boolean;
}

export const SHAPE_LIMITS = { points: 60, width: { min: 0.5, max: 40 }, defaultWidth: 2 } as const;

interface Point {
  x: number;
  y: number;
}

/** Distância com sinal até a borda, em casas (positiva dentro), nos pontos da grade fina de um retângulo. */
export interface ShapeField {
  /** Primeiro ponto fino do retângulo. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** Só é exata até `reach` da borda; mais longe, vale ± `reach`. */
  signed: Float32Array;
  /** Retângulo: a borda é reta; as outras formas têm a beira suave. */
  sharp: boolean;
  /** O meio do caminho, já arredondado e com pontos a cada `LINE_STEP` casas no máximo (só em `path`). */
  line: Point[] | null;
}

/** Quanto a pintura passa da borda, na beira suave (casas). */
export const SOFT_EDGE = 0.6;
/** Trecho máximo entre dois pontos da curva (casas) e quantos trechos um lado pode virar. */
const CURVE_STEP = 0.75;
const CURVE_PARTS = 12;
const LINE_STEP = 0.5;
const ELLIPSE_POINTS = 48;
/** Lado máximo de uma forma numa cena sem moldura (casas). */
const FREE_SIDE = 200;
const EDGE = 1e-6;

const toPoint = ([x, y]: ShapePoint): Point => ({ x, y });

/** Curva (Catmull-Rom) que passa por todos os pontos. */
function curve(points: Point[], closed: boolean): Point[] {
  if (points.length < 3) return points;
  const count = points.length;
  const at = (index: number) => (closed ? points[(index + count) % count] : points[Math.min(count - 1, Math.max(0, index))]);
  const out: Point[] = [points[0]];
  for (let index = 0; index < (closed ? count : count - 1); index++) {
    const [before, from, to, next] = [at(index - 1), at(index), at(index + 1), at(index + 2)];
    const parts = Math.min(CURVE_PARTS, Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / CURVE_STEP)));
    for (let part = 1; part <= parts; part++) {
      const t = part / parts;
      const blend = (first: number, second: number, third: number, fourth: number) =>
        0.5 *
        (2 * second + (third - first) * t + (2 * first - 5 * second + 4 * third - fourth) * t * t + (3 * second - first - 3 * third + fourth) * t * t * t);
      out.push({ x: blend(before.x, from.x, to.x, next.x), y: blend(before.y, from.y, to.y, next.y) });
    }
  }
  if (closed) out.pop();
  return out;
}

/** A mesma linha com pontos pelo meio dos trechos longos: dá para cortar na moldura. */
function dense(points: Point[]): Point[] {
  return points.flatMap((to, index) => {
    if (index === 0) return [to];
    const from = points[index - 1];
    const parts = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / LINE_STEP));
    return Array.from({ length: parts }, (_, part) => {
      const along = (part + 1) / parts;
      return { x: from.x + (to.x - from.x) * along, y: from.y + (to.y - from.y) * along };
    });
  });
}

/** O contorno (fechado) ou a linha (aberta) da forma. */
function outlineOf(shape: ShapeInput): { points: Point[]; closed: boolean } {
  const { path, rect, ellipse, polygon, smooth = true } = shape;
  if ([path, rect, ellipse, polygon].filter((form) => form !== undefined).length !== 1) {
    refuse("Cada forma tem exatamente um destes: path, rect, ellipse ou polygon.");
  }
  if (path) {
    const points = path.map(toPoint);
    return { points: smooth ? curve(points, false) : points, closed: false };
  }
  if (polygon) {
    const points = polygon.map(toPoint);
    return { points: smooth ? curve(points, true) : points, closed: true };
  }
  if (rect) {
    const [from, to] = [toPoint(rect.from), toPoint(rect.to)];
    return { points: [from, { x: to.x, y: from.y }, to, { x: from.x, y: to.y }], closed: true };
  }
  const { center, radii } = ellipse ?? refuse("Forma vazia.");
  const points = Array.from({ length: ELLIPSE_POINTS }, (_, index) => {
    const angle = (index / ELLIPSE_POINTS) * 2 * Math.PI;
    return { x: center[0] + radii[0] * Math.cos(angle), y: center[1] + radii[1] * Math.sin(angle) };
  });
  return { points, closed: true };
}

/** Distância de um ponto ao trecho de `from` a `to`. */
export function segmentDistance(x: number, y: number, from: Point, to: Point): number {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const lengthSquared = dx * dx + dy * dy;
  const along = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((x - from.x) * dx + (y - from.y) * dy) / lengthSquared));
  return Math.sqrt((x - from.x - along * dx) ** 2 + (y - from.y - along * dy) ** 2);
}

/** Retângulo da grade fina. */
interface FineBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Distância de cada ponto do retângulo até a linha, no máximo `limit`. Marca o trecho mais perto só nos pontos colados
 * na linha e passa de vizinho em vizinho: o custo cresce com a área, não com área × trechos (uma forma enorme
 * travaria a mesa por segundos).
 */
function lineDistance(points: Point[], closed: boolean, box: FineBox, limit: number): Float32Array {
  const { left, top, width, height } = box;
  const distance = new Float32Array(width * height).fill(limit);
  const nearest = new Int16Array(width * height).fill(-1);
  const consider = (column: number, line: number, segment: number) => {
    const index = line * width + column;
    if (segment < 0 || nearest[index] === segment) return;
    const away = segmentDistance((left + column) / TERRAIN_FINE, (top + line) / TERRAIN_FINE, points[segment], points[(segment + 1) % points.length]);
    if (away >= distance[index]) return;
    distance[index] = away;
    nearest[index] = segment;
  };
  for (let segment = 0; segment < points.length - (closed ? 0 : 1); segment++) {
    const from = points[segment];
    const to = points[(segment + 1) % points.length];
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * TERRAIN_FINE));
    for (let step = 0; step <= steps; step++) {
      const column = Math.round((from.x + ((to.x - from.x) * step) / steps) * TERRAIN_FINE) - left;
      const line = Math.round((from.y + ((to.y - from.y) * step) / steps) * TERRAIN_FINE) - top;
      for (let nearLine = Math.max(0, line - 1); nearLine <= Math.min(height - 1, line + 1); nearLine++) {
        for (let nearColumn = Math.max(0, column - 1); nearColumn <= Math.min(width - 1, column + 1); nearColumn++) consider(nearColumn, nearLine, segment);
      }
    }
  }
  // de cima para baixo e de volta, duas vezes; em cada linha, nos dois sentidos
  for (let pass = 0; pass < 4; pass++) {
    const down = pass % 2 === 0;
    for (let count = 0; count < height; count++) {
      const line = down ? count : height - 1 - count;
      const previous = down ? line - 1 : line + 1;
      if (previous >= 0 && previous < height) {
        for (let column = 0; column < width; column++) {
          for (let near = Math.max(0, column - 1); near <= Math.min(width - 1, column + 1); near++) consider(column, line, nearest[previous * width + near]);
        }
      }
      for (let column = 1; column < width; column++) consider(column, line, nearest[line * width + column - 1]);
      for (let column = width - 2; column >= 0; column--) consider(column, line, nearest[line * width + column + 1]);
    }
  }
  return distance;
}

/** `reach`: até que distância da borda (casas) o valor precisa ser exato. */
export function shapeField(shape: ShapeInput, clip: FrameClip | undefined, reach = 1): ShapeField {
  const { points, closed } = outlineOf(shape);
  const half = closed ? 0 : (shape.width ?? SHAPE_LIMITS.defaultWidth) / 2;
  const around = half + reach;
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  /** A caixa da forma com folga, sem passar mais que `beyond` casas da moldura. */
  const boxOf = (grow: number, beyond: number): FineBox => {
    const fine = (value: number) => Math.round(value * TERRAIN_FINE);
    const left = Math.max(clip ? fine(-beyond) : -Infinity, fine(Math.floor(Math.min(...xs) - grow)));
    const top = Math.max(clip ? fine(-beyond) : -Infinity, fine(Math.floor(Math.min(...ys) - grow)));
    const right = Math.min(clip ? fine(clip.cols + beyond) : Infinity, fine(Math.ceil(Math.max(...xs) + grow)));
    const bottom = Math.min(clip ? fine(clip.rows + beyond) : Infinity, fine(Math.ceil(Math.max(...ys) + grow)));
    return { left, top, width: right - left + 1, height: bottom - top + 1 };
  };
  const box = boxOf(half + SOFT_EDGE, 0);
  const { left, top, width, height } = box;
  if (width < 1 || height < 1) refuse("Esta forma fica toda fora da moldura.");
  if (!clip && Math.max(width, height) > FREE_SIDE * TERRAIN_FINE) refuse(`Forma grande demais: até ${FREE_SIDE} casas de lado.`);

  // 1. distância até a linha: numa caixa maior, porque a borda que passa por fora da moldura também conta
  const wide = boxOf(half + SOFT_EDGE, Math.ceil(around));
  const wideDistance = lineDistance(points, closed, wide, around);
  const distance = new Float32Array(width * height);
  for (let line = 0; line < height; line++) {
    const start = (line + top - wide.top) * wide.width + left - wide.left;
    distance.set(wideDistance.subarray(start, start + width), line * width);
  }
  const sharp = shape.rect !== undefined;
  if (!closed) return { left, top, width, height, signed: distance.map((away) => half - away), sharp, line: dense(points) };

  // 2. contorno: dentro ou fora, linha a linha (par ou ímpar)
  const signed = distance.map((away) => -away);
  for (let line = 0; line < height; line++) {
    const y = (top + line) / TERRAIN_FINE;
    const crossings: number[] = [];
    points.forEach((from, index) => {
      const to = points[(index + 1) % points.length];
      if (from.y <= y !== to.y <= y) crossings.push(from.x + ((y - from.y) / (to.y - from.y)) * (to.x - from.x));
    });
    crossings.sort((first, second) => first - second);
    for (let pair = 0; pair + 1 < crossings.length; pair += 2) {
      const first = Math.max(0, Math.ceil(crossings[pair] * TERRAIN_FINE) - left);
      const last = Math.min(width - 1, Math.floor(crossings[pair + 1] * TERRAIN_FINE) - left);
      for (let column = first; column <= last; column++) signed[line * width + column] = distance[line * width + column];
    }
  }
  return { left, top, width, height, signed, sharp, line: null };
}

/** Chama `visit` nos pontos finos a até `margin` casas para fora da borda. */
export function eachInside(field: ShapeField, margin: number, visit: (i: number, j: number, signed: number) => void) {
  for (let line = 0; line < field.height; line++) {
    for (let column = 0; column < field.width; column++) {
      const signed = field.signed[line * field.width + column];
      if (signed >= -margin - EDGE) visit(field.left + column, field.top + line, signed);
    }
  }
}

/** As casas com o meio dentro da forma, como [coluna, linha]. */
export function cellsInShape(field: ShapeField): [number, number][] {
  const cells: [number, number][] = [];
  const last = (start: number, size: number) => Math.ceil((start + size) / TERRAIN_FINE);
  for (let row = Math.floor(field.top / TERRAIN_FINE); row < last(field.top, field.height); row++) {
    for (let col = Math.floor(field.left / TERRAIN_FINE); col < last(field.left, field.width); col++) {
      if (insideShape(field, col + 0.5, row + 0.5)) cells.push([col, row]);
    }
  }
  return cells;
}

/** O lugar (casas) está dentro da forma? */
export function insideShape(field: ShapeField, col: number, row: number): boolean {
  const column = Math.round(col * TERRAIN_FINE) - field.left;
  const line = Math.round(row * TERRAIN_FINE) - field.top;
  if (column < 0 || line < 0 || column >= field.width || line >= field.height) return false;
  return field.signed[line * field.width + column] >= -EDGE;
}
