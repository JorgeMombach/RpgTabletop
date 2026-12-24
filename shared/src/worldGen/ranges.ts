import type { Random } from "../sceneGen/random";
import { between, clamp, noiseLayer, smooth, WORLD_COLS, WORLD_POINTS, WORLD_ROWS, type Point, type PointGroup } from "./field";
import type { WorldAmount, WorldGenOptions } from "./options";

const RANGE_DENSITY: Record<WorldAmount, number> = { low: 0.5, normal: 1, high: 1.75 };
/** Distância entre dois pontos da linha da serra. */
const RANGE_STEP = 2.5;

export interface Ranges {
  /** Quanto cada ponto é montanha (0 a 1). */
  mountain: Float32Array;
  /** As linhas das serras, para o nome acompanhar. */
  lines: Point[][];
}

/** Uma linha que anda para os dois lados do começo: cada passo vira um pouco e foge da costa. */
function walkRange(random: Random, start: number, length: number, land: Uint8Array, toSea: Float32Array): Point[] {
  const rawX = between(random, -1, 1);
  const rawY = between(random, -0.8, 0.8);
  const size = Math.sqrt(rawX * rawX + rawY * rawY) || 1;
  const origin: Point = { x: start % WORLD_COLS, y: Math.floor(start / WORLD_COLS) };
  const walkHalf = (sign: 1 | -1): Point[] => {
    const points: Point[] = [];
    let { x, y } = origin;
    let headingX = (rawX / size) * sign;
    let headingY = (rawY / size) * sign;
    let bend = 0;
    for (let walked = 0; walked < length / 2; walked += RANGE_STEP) {
      bend = bend * 0.8 + between(random, -0.09, 0.09);
      const turnedX = headingX - headingY * bend;
      const turnedY = headingY + headingX * bend;
      const at = clamp(Math.round(y), 2, WORLD_ROWS - 3) * WORLD_COLS + clamp(Math.round(x), 2, WORLD_COLS - 3);
      const push = 0.125 * (1 - smooth(5, 17, toSea[at]));
      headingX = turnedX + (toSea[at + 2] - toSea[at - 2]) * push;
      headingY = turnedY + (toSea[at + 2 * WORLD_COLS] - toSea[at - 2 * WORLD_COLS]) * push;
      const norm = Math.sqrt(headingX * headingX + headingY * headingY) || 1;
      headingX /= norm;
      headingY /= norm;
      x += headingX * RANGE_STEP;
      y += headingY * RANGE_STEP;
      const next = Math.round(y) * WORLD_COLS + Math.round(x);
      if (x < 3 || y < 3 || x > WORLD_COLS - 4 || y > WORLD_ROWS - 4 || !land[next] || toSea[next] < 3) break;
      points.push({ x, y });
    }
    return points;
  };
  return [...walkHalf(-1).reverse(), origin, ...walkHalf(1)];
}

/** Ergue as serras em cada terra grande, longe umas das outras. */
export function raiseRanges(
  random: Random,
  { seed, mountains }: WorldGenOptions,
  land: Uint8Array,
  toSea: Float32Array,
  { groupOf, groups }: { groupOf: Int32Array; groups: PointGroup[] },
): Ranges {
  const mountain = new Float32Array(WORLD_POINTS);
  const ragged = noiseLayer(seed + 303, { octaves: 3, scale: 0.09 });
  const lines: Point[][] = [];
  const large = groups.filter((group) => group.area > 1100).sort((first, second) => second.area - first.area || first.id - second.id);
  const startsOf = new Map<number, number[]>(large.map((group) => [group.id, []]));
  for (let at = 0; at < WORLD_POINTS; at += 7) if (toSea[at] > 5) startsOf.get(groupOf[at])?.push(at);
  for (const group of large) {
    const starts = startsOf.get(group.id) ?? [];
    if (starts.length === 0) continue;
    const side = Math.sqrt(group.area);
    const count = Math.max(1, Math.round((group.area / 11000) * RANGE_DENSITY[mountains]));
    for (let index = 0; index < count; index++) {
      // o começo mais longe das serras que já existem, entre alguns sorteados
      let start = starts[0];
      let startDistance = -1;
      for (let attempt = 0; attempt < 14; attempt++) {
        const candidate = random.pick(starts);
        const x = candidate % WORLD_COLS;
        const y = Math.floor(candidate / WORLD_COLS);
        let nearest = 1e6;
        for (const line of lines) for (const point of line) nearest = Math.min(nearest, Math.abs(point.x - x) + Math.abs(point.y - y));
        if (nearest > startDistance) {
          startDistance = nearest;
          start = candidate;
        }
      }
      if (startDistance < 34) continue;
      const length = clamp(side * between(random, 0.55, 1.05), 26, 170);
      const width = clamp(side * 0.085, 6, 13) * between(random, 0.8, 1.25);
      const height = between(random, 0.72, 1);
      const line = walkRange(random, start, length, land, toSea);
      if (line.length < 5) continue;
      lines.push(line);
      line.forEach((point, position) => {
        const taper = smooth(-0.05, 0.22, Math.min(position, line.length - 1 - position) / line.length);
        const reach = width * (0.55 + 0.45 * taper) * 1.7;
        for (let y = Math.max(0, Math.floor(point.y - reach)); y <= Math.min(WORLD_ROWS - 1, point.y + reach); y++) {
          for (let x = Math.max(0, Math.floor(point.x - reach)); x <= Math.min(WORLD_COLS - 1, point.x + reach); x++) {
            const at = y * WORLD_COLS + x;
            if (!land[at]) continue;
            const alongX = x - point.x;
            const alongY = y - point.y;
            const distance = Math.sqrt(alongX * alongX + alongY * alongY) + (ragged[at] - 0.5) * width * 1.1;
            const value = height * (0.6 + 0.4 * taper) * (1 - smooth(0, reach, distance)) * smooth(0, 7, toSea[at]);
            if (value > mountain[at]) mountain[at] = value;
          }
        }
      });
    }
  }
  return { mountain, lines };
}

/** Altura da terra: sobe para o interior, com morros largos e a serra por cima (0 no mar, até uns 1,3 no pico). */
export function buildElevation(seed: number, land: Uint8Array, toSea: Float32Array, mountain: Float32Array): Float32Array {
  const hills = noiseLayer(seed + 404, { octaves: 4, scale: 0.03 });
  const crags = noiseLayer(seed + 505, { octaves: 4, scale: 0.075 });
  const elevation = new Float32Array(WORLD_POINTS);
  for (let at = 0; at < WORLD_POINTS; at++) {
    if (!land[at]) continue;
    const ridge = 1 - Math.abs(2 * crags[at] - 1);
    const base = 0.015 + 0.13 * smooth(0, 70, toSea[at]) + 0.3 * smooth(0.45, 0.85, hills[at]) * smooth(1, 16, toSea[at]);
    elevation[at] = base + mountain[at] * (0.42 + 0.42 * ridge * ridge);
  }
  return elevation;
}
