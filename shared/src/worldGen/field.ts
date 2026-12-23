import { createLattice, OCTAVE_SHIFT } from "../sceneGen/noise";
import type { Random } from "../sceneGen/random";

/**
 * Camadas do gerador de mundo: uma lista com um valor por ponto da grade (640 × 400), linha por linha. Como no gerador
 * de cena (ADR-25), só as quatro contas e `Math.sqrt`: o mundo sai igual no Node e no navegador.
 */
export const WORLD_COLS = 640;
export const WORLD_ROWS = 400;
/** Tamanho do mundo gerado, e o maior que um mapa do mestre pode ter. */
export const FULL_WORLD = { cols: WORLD_COLS, rows: WORLD_ROWS };
export const WORLD_POINTS = WORLD_COLS * WORLD_ROWS;

export interface Point {
  x: number;
  y: number;
}

export function clamp(value: number, min = 0, max = 1): number {
  return value < min ? min : value > max ? max : value;
}

/** Sobe de 0 a 1 entre `from` e `to`, sem quina. */
export function smooth(from: number, to: number, value: number): number {
  const fraction = clamp((value - from) / (to - from));
  return fraction * fraction * (3 - 2 * fraction);
}

export function between(random: Random, min: number, max: number): number {
  return min + random.next() * (max - min);
}

export function squaredDistance(first: Point, second: Point): number {
  return (first.x - second.x) * (first.x - second.x) + (first.y - second.y) * (first.y - second.y);
}

/** Ponto da grade em que a posição cai (preso às bordas). */
export function pointIndex({ x, y }: Point): number {
  return clamp(Math.floor(y), 0, WORLD_ROWS - 1) * WORLD_COLS + clamp(Math.floor(x), 0, WORLD_COLS - 1);
}

interface LayerShape {
  octaves: number;
  scale: number;
  shiftX?: number;
  shiftY?: number;
}

/**
 * `fractalNoise` no mapa inteiro. Dá os mesmos números de chamá-lo ponto a ponto, umas dez vezes mais rápido: cada
 * valor da grade do ruído é sorteado uma vez só, e não quatro vezes por ponto do mapa.
 */
export function noiseLayer(seed: number, { octaves, scale, shiftX = 0, shiftY = 0 }: LayerShape): Float32Array {
  const lattice = createLattice(seed);
  const total = new Float64Array(WORLD_POINTS);
  const columnOf = new Int32Array(WORLD_COLS);
  const easeX = new Float64Array(WORLD_COLS);
  let amplitude = 1;
  let frequency = scale;
  let weight = 0;
  for (let octave = 0; octave < octaves; octave++) {
    const shift = octave * OCTAVE_SHIFT;
    const firstColumn = Math.floor(shiftX * frequency + shift);
    for (let x = 0; x < WORLD_COLS; x++) {
      const along = (x + shiftX) * frequency + shift;
      const left = Math.floor(along);
      const fraction = along - left;
      columnOf[x] = left - firstColumn;
      easeX[x] = fraction * fraction * (3 - 2 * fraction);
    }
    const width = columnOf[WORLD_COLS - 1] + 2;
    let upper = new Float64Array(width);
    let lower = new Float64Array(width);
    const fillRow = (row: Float64Array, latticeY: number) => {
      for (let column = 0; column < width; column++) row[column] = lattice(firstColumn + column, latticeY);
    };
    let loadedTop: number | null = null;
    for (let y = 0; y < WORLD_ROWS; y++) {
      const down = (y + shiftY) * frequency - shift;
      const top = Math.floor(down);
      if (loadedTop !== top) {
        if (loadedTop === top - 1) [upper, lower] = [lower, upper];
        else fillRow(upper, top);
        fillRow(lower, top + 1);
        loadedTop = top;
      }
      const fraction = down - top;
      const easeY = fraction * fraction * (3 - 2 * fraction);
      const start = y * WORLD_COLS;
      for (let x = 0; x < WORLD_COLS; x++) {
        const column = columnOf[x];
        const above = upper[column] + (upper[column + 1] - upper[column]) * easeX[x];
        const below = lower[column] + (lower[column + 1] - lower[column]) * easeX[x];
        total[start + x] += (above + (below - above) * easeY) * amplitude;
      }
    }
    weight += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  const layer = new Float32Array(WORLD_POINTS);
  for (let at = 0; at < WORLD_POINTS; at++) layer[at] = total[at] / weight;
  return layer;
}

export interface PointGroup {
  id: number;
  value: number;
  area: number;
  touchesEdge: boolean;
}

/** Grupos de pontos vizinhos com o mesmo valor: o número do grupo de cada ponto (−1 = recusado) e a lista dos grupos. */
export function findGroups(layer: Uint8Array, accept: (value: number) => boolean): { groupOf: Int32Array; groups: PointGroup[] } {
  const groupOf = new Int32Array(WORLD_POINTS).fill(-1);
  const groups: PointGroup[] = [];
  const stack = new Int32Array(WORLD_POINTS);
  for (let start = 0; start < WORLD_POINTS; start++) {
    const value = layer[start];
    if (groupOf[start] >= 0 || !accept(value)) continue;
    const id = groups.length;
    let waiting = 0;
    let area = 0;
    let touchesEdge = false;
    const take = (at: number) => {
      if (groupOf[at] >= 0 || layer[at] !== value) return;
      groupOf[at] = id;
      stack[waiting++] = at;
    };
    take(start);
    while (waiting > 0) {
      const at = stack[--waiting];
      const x = at % WORLD_COLS;
      const y = (at - x) / WORLD_COLS;
      area++;
      if (x === 0 || y === 0 || x === WORLD_COLS - 1 || y === WORLD_ROWS - 1) touchesEdge = true;
      if (x > 0) take(at - 1);
      if (x < WORLD_COLS - 1) take(at + 1);
      if (y > 0) take(at - WORLD_COLS);
      if (y < WORLD_ROWS - 1) take(at + WORLD_COLS);
    }
    groups.push({ id, value, area, touchesEdge });
  }
  return { groupOf, groups };
}

/** Distância exata (em pontos) até o ponto marcado mais perto (Felzenszwalb e Huttenlocher: parábolas por linha). */
export function distanceTo(marked: Uint8Array): Float32Array {
  const far = 1e9;
  const squared = new Float64Array(WORLD_POINTS);
  for (let at = 0; at < WORLD_POINTS; at++) squared[at] = marked[at] ? 0 : far;
  const line = new Float64Array(WORLD_COLS);
  const hull = new Int32Array(WORLD_COLS);
  const cut = new Float64Array(WORLD_COLS + 1);
  const crossing = (left: number, right: number) => (line[right] + right * right - (line[left] + left * left)) / (2 * right - 2 * left);
  const sweep = (count: number, start: number, step: number) => {
    for (let index = 0; index < count; index++) line[index] = squared[start + index * step];
    let top = 0;
    hull[0] = 0;
    cut[0] = -far;
    cut[1] = far;
    for (let index = 1; index < count; index++) {
      let meet = crossing(hull[top], index);
      while (meet <= cut[top] && top > 0) {
        top--;
        meet = crossing(hull[top], index);
      }
      top++;
      hull[top] = index;
      cut[top] = meet;
      cut[top + 1] = far;
    }
    top = 0;
    for (let index = 0; index < count; index++) {
      while (cut[top + 1] < index) top++;
      squared[start + index * step] = (index - hull[top]) * (index - hull[top]) + line[hull[top]];
    }
  };
  for (let x = 0; x < WORLD_COLS; x++) sweep(WORLD_ROWS, x, WORLD_COLS);
  for (let y = 0; y < WORLD_ROWS; y++) sweep(WORLD_COLS, y * WORLD_COLS, 1);
  const distance = new Float32Array(WORLD_POINTS);
  for (let at = 0; at < WORLD_POINTS; at++) distance[at] = Math.sqrt(squared[at]);
  return distance;
}

/** Média numa janela quadrada, em duas passadas (linhas e colunas). */
export function blur(source: Float32Array, radius: number): Float32Array {
  const middle = new Float32Array(WORLD_POINTS);
  const result = new Float32Array(WORLD_POINTS);
  const width = radius * 2 + 1;
  const sweep = (from: Float32Array, to: Float32Array, count: number, start: number, step: number) => {
    let sum = 0;
    for (let offset = -radius; offset <= radius; offset++) sum += from[start + clamp(offset, 0, count - 1) * step];
    for (let index = 0; index < count; index++) {
      to[start + index * step] = sum / width;
      sum += from[start + Math.min(index + radius + 1, count - 1) * step] - from[start + Math.max(index - radius, 0) * step];
    }
  };
  for (let y = 0; y < WORLD_ROWS; y++) sweep(source, middle, WORLD_COLS, y * WORLD_COLS, 1);
  for (let x = 0; x < WORLD_COLS; x++) sweep(middle, result, WORLD_ROWS, x, WORLD_COLS);
  return result;
}
