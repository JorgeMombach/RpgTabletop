import type { WorldGround, WorldRiver } from "../world";
import { buildBiomes } from "./climate";
import { blur, clamp, distanceTo, WORLD_COLS, WORLD_POINTS, WORLD_ROWS } from "./field";
import type { GeneratedRiver, RiverPoint } from "./rivers";

/** As camadas largas (umidade, temperatura e serra) vão com um ponto a cada 2. */
const COARSE = 2;
const COARSE_COLS = WORLD_COLS / COARSE;
const COARSE_ROWS = WORLD_ROWS / COARSE;
/** Altura que vira o byte 255. */
const TALLEST = 1.3;

/** Tudo o que o desenho precisa, ponto a ponto. */
export interface WorldLayers {
  land: Uint8Array;
  /** Distância com sinal até a costa: positiva na terra, negativa no mar. */
  coast: Float32Array;
  elevation: Float32Array;
  moisture: Float32Array;
  temperature: Float32Array;
  mountain: Float32Array;
  biomes: Uint8Array;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let start = 0; start < bytes.length; start += 4096) binary += String.fromCharCode(...bytes.subarray(start, start + 4096));
  return btoa(binary);
}

/** `null` se o texto não for base64 de exatamente `length` bytes. */
function fromBase64(text: string, length: number): Uint8Array | null {
  if (text.length !== Math.ceil(length / 3) * 4) return null;
  let binary: string;
  try {
    binary = atob(text);
  } catch {
    return null;
  }
  if (binary.length !== length) return null;
  const bytes = new Uint8Array(length);
  for (let index = 0; index < length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

/** Uma camada de 0 a 1 com um byte a cada 2 pontos (a média dos quatro). */
function packCoarse(layer: Float32Array): string {
  const bytes = new Uint8Array(COARSE_COLS * COARSE_ROWS);
  for (let row = 0; row < COARSE_ROWS; row++) {
    for (let column = 0; column < COARSE_COLS; column++) {
      const at = row * COARSE * WORLD_COLS + column * COARSE;
      const mean = (layer[at] + layer[at + 1] + layer[at + WORLD_COLS] + layer[at + WORLD_COLS + 1]) / 4;
      bytes[row * COARSE_COLS + column] = Math.round(clamp(mean) * 255);
    }
  }
  return toBase64(bytes);
}

/** Volta à grade inteira, misturando os vizinhos. */
function unpackCoarse(text: string): Float32Array | null {
  const bytes = fromBase64(text, COARSE_COLS * COARSE_ROWS);
  if (!bytes) return null;
  const layer = new Float32Array(WORLD_POINTS);
  for (let y = 0; y < WORLD_ROWS; y++) {
    const down = clamp((y - 0.5) / COARSE, 0, COARSE_ROWS - 1);
    const top = Math.min(COARSE_ROWS - 2, Math.floor(down));
    for (let x = 0; x < WORLD_COLS; x++) {
      const along = clamp((x - 0.5) / COARSE, 0, COARSE_COLS - 1);
      const left = Math.min(COARSE_COLS - 2, Math.floor(along));
      const at = top * COARSE_COLS + left;
      const upper = bytes[at] + (bytes[at + 1] - bytes[at]) * (along - left);
      const lower = bytes[at + COARSE_COLS] + (bytes[at + COARSE_COLS + 1] - bytes[at + COARSE_COLS]) * (along - left);
      layer[y * WORLD_COLS + x] = (upper + (lower - upper) * (down - top)) / 255;
    }
  }
  return layer;
}

type PackedLayers = Pick<WorldLayers, "land" | "elevation" | "moisture" | "temperature" | "mountain">;

/** O mundo como a cena guarda: camadas em bytes (base64) e rios em números arredondados. */
export function packGround(layers: PackedLayers, rivers: GeneratedRiver[]): WorldGround {
  const heights = new Uint8Array(WORLD_POINTS);
  // 0 é mar; a terra mais baixa vale 1
  for (let at = 0; at < WORLD_POINTS; at++) if (layers.land[at]) heights[at] = 1 + Math.round(clamp(layers.elevation[at] / TALLEST) * 254);
  const rounded = (value: number) => Math.round(value * 10) / 10;
  return {
    elevation: toBase64(heights),
    moisture: packCoarse(layers.moisture),
    temperature: packCoarse(layers.temperature),
    mountain: packCoarse(layers.mountain),
    rivers: rivers.map(({ mouth, points }): WorldRiver => ({
      mouth,
      points: points.flatMap((point) => [clamp(rounded(point.x), 0, WORLD_COLS), clamp(rounded(point.y), 0, WORLD_ROWS), Math.round(point.flow)]),
    })),
  };
}

/** Distância com sinal até a costa, amaciada para o contorno não mostrar os degraus da grade; e a distância ao mar. */
export function measureCoast(land: Uint8Array): { coast: Float32Array; toSea: Float32Array } {
  const toSea = distanceTo(land.map((value) => 1 - value));
  const toLand = distanceTo(land);
  const signed = new Float32Array(WORLD_POINTS);
  for (let at = 0; at < WORLD_POINTS; at++) signed[at] = land[at] ? toSea[at] - 0.5 : 0.5 - toLand[at];
  return { coast: blur(signed, 1), toSea };
}

/** As camadas de um mundo guardado, com a costa e os biomas refeitos; `null` se alguma não serve. */
export function readGround(ground: Omit<WorldGround, "rivers">): WorldLayers | null {
  const heights = fromBase64(ground.elevation, WORLD_POINTS);
  const moisture = unpackCoarse(ground.moisture);
  const temperature = unpackCoarse(ground.temperature);
  const mountain = unpackCoarse(ground.mountain);
  if (!heights || !moisture || !temperature || !mountain) return null;
  const land = heights.map((value) => (value > 0 ? 1 : 0));
  const elevation = Float32Array.from(heights, (value) => (value > 0 ? ((value - 1) / 254) * TALLEST : 0));
  const { coast, toSea } = measureCoast(land);
  return { land, coast, elevation, moisture, temperature, mountain, biomes: buildBiomes({ land, toSea, elevation, moisture, temperature }) };
}

/** Confere só o tamanho e o alfabeto das camadas, sem refazer nada (leitura do arquivo de sessão). */
export function validGroundLayers(ground: Omit<WorldGround, "rivers">): boolean {
  const coarse = COARSE_COLS * COARSE_ROWS;
  return (
    fromBase64(ground.elevation, WORLD_POINTS) !== null &&
    [ground.moisture, ground.temperature, ground.mountain].every((layer) => fromBase64(layer, coarse) !== null)
  );
}

/** Os pontos de um rio guardado, com as quinas cortadas duas vezes (Chaikin), sem mexer nas pontas. */
export function readRiver({ points }: WorldRiver): RiverPoint[] {
  const line: RiverPoint[] = [];
  for (let index = 0; index + 2 < points.length; index += 3) line.push({ x: points[index], y: points[index + 1], flow: points[index + 2] });
  return cutCorners(cutCorners(line));
}

function cutCorners(line: RiverPoint[]): RiverPoint[] {
  if (line.length < 3) return line;
  const mix = (first: RiverPoint, second: RiverPoint, part: number): RiverPoint => ({
    x: first.x + (second.x - first.x) * part,
    y: first.y + (second.y - first.y) * part,
    flow: first.flow + (second.flow - first.flow) * part,
  });
  const result = [line[0]];
  for (let index = 0; index < line.length - 1; index++) {
    if (index > 0) result.push(mix(line[index], line[index + 1], 0.25));
    if (index < line.length - 2) result.push(mix(line[index], line[index + 1], 0.75));
  }
  result.push(line[line.length - 1]);
  return result;
}
