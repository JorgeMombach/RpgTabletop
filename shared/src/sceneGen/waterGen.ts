import type { Bridge, BridgeKind, BridgeWidth } from "../bridge";
import { paintFloor, type FloorChunks } from "../floor";
import type { WaterCurrent } from "../types";
import { CellGrid } from "./grid";
import type { GroundKind } from "./ground";
import { createNoise, fractalNoise, type Noise } from "./noise";
import { blendAcross, squaredDistanceToSegment, type PlanePoint } from "./planeMath";
import { roundToCent } from "./placement";

/**
 * Peças de água do gerador de cena (fase 4: campo com rio, costa, mar): um rio com margem rasa e meio fundo, a linha
 * de uma costa com faixa de areia (ou de pedra), ilhas redondas tortas, a correnteza do rio, a ponte de margem a
 * margem e o píer. Tudo em casas (centro da casa `col` em `col + 0,5`, como em `outdoor.ts`), e o retrato e a pintura
 * leem `waterWeights` no mesmo ponto: a margem da cena criada bate com a da prévia.
 */

/** Um rio: a linha do meio (no sentido em que a água corre), a meia largura da água e a do meio fundo (0 = raso todo). */
export interface River {
  points: PlanePoint[];
  halfWidth: number;
  deepHalfWidth: number;
}

export type CoastSide = "top" | "bottom" | "left" | "right";

/**
 * Uma costa num lado da moldura: o mar vai da moldura até `depth` casas para dentro (± `wobble` pelo ruído, ao longo
 * da costa); depois, uma faixa de `beach` casas (± 1) de areia, ou de pedra onde o ruído da costa passa de `rockCut`
 * (1 = nunca).
 */
export interface Coast {
  side: CoastSide;
  depth: number;
  wobble: number;
  beach: number;
  rockCut: number;
}

/** Uma ilha: centro, raio médio (a borda vai e vem ± 25% pelo ruído) e a faixa de areia por dentro da borda. */
export interface Island {
  x: number;
  y: number;
  radius: number;
  beach: number;
}

/** A água de uma cena: terra ou mar por baixo de tudo, e os rios, a costa e as ilhas por cima. */
export interface WaterPlan {
  cols: number;
  rows: number;
  base: "land" | "sea";
  rivers: readonly River[];
  coast: Coast | null;
  islands: readonly Island[];
  noise: Noise;
}

/** Quanto (0 a 1) de cada coisa há num ponto; o que sobra até 1 é terra (manchas e trilhas de `outdoor.ts`). */
export interface WaterWeights {
  shallow: number;
  deep: number;
  sea: number;
  sand: number;
  stone: number;
}

const WATER_SEED_MIX = 0x6a09e667;

export function createWaterNoise(seed: number): Noise {
  return createNoise((seed ^ WATER_SEED_MIX) >>> 0);
}

/** Margem do rio: quanto vai e vem (casas) e a faixa de mistura; o meio fundo tem a borda mais larga e macia. */
const RIVER_EDGE_WOBBLE = 0.5;
const RIVER_BLEND = 0.15;
const DEEP_EDGE_WOBBLE = 0.4;
const DEEP_BLEND = 0.35;
/** Mistura na linha da costa, na beira da areia e na divisa areia/pedra (em valor de ruído). */
const SHORE_BLEND = 0.15;
const BEACH_BLEND = 0.3;
const BEACH_WOBBLE = 1;
const ROCK_BLEND = 0.03;
/** Ilha: quanto a borda vai e vem (fração do raio) e a mistura. */
const ISLAND_WOBBLE = 0.25;
const ISLAND_BLEND = 0.2;

/** Quanto (0 a 1) o ponto está na água de um rio, e quanto disso é fundo. */
function riverCover(river: River, noise: Noise, x: number, y: number): { water: number; deep: number } {
  const reach = river.halfWidth + RIVER_EDGE_WOBBLE + RIVER_BLEND;
  let nearest = reach * reach;
  for (let index = 1; index < river.points.length; index++) {
    const start = river.points[index - 1];
    const end = river.points[index];
    if (Math.min(start.x, end.x) - reach > x || Math.max(start.x, end.x) + reach < x) continue;
    if (Math.min(start.y, end.y) - reach > y || Math.max(start.y, end.y) + reach < y) continue;
    nearest = Math.min(nearest, squaredDistanceToSegment(x, y, start, end));
  }
  const distance = Math.sqrt(nearest);
  const wobble = fractalNoise(noise, x, y, { octaves: 2, scale: 0.35 }) - 0.5;
  const water = blendAcross(river.halfWidth + wobble * 2 * RIVER_EDGE_WOBBLE - distance, 0, RIVER_BLEND);
  if (river.deepHalfWidth <= 0) return { water, deep: 0 };
  const deep = blendAcross(river.deepHalfWidth + wobble * 2 * DEEP_EDGE_WOBBLE - distance, 0, DEEP_BLEND);
  return { water, deep: Math.min(water, deep) };
}

/** Do lado da costa: quanto se entra na cena a partir dela (`inland`) e a posição ao longo dela (`along`). */
export function coastAxes(coast: Coast, cols: number, rows: number, x: number, y: number): { inland: number; along: number } {
  switch (coast.side) {
    case "top":
      return { inland: y, along: x };
    case "bottom":
      return { inland: rows - y, along: x };
    case "left":
      return { inland: x, along: y };
    case "right":
      return { inland: cols - x, along: y };
  }
}

/** O ponto (x, y) da cena a `inland` casas da moldura do lado da costa, na posição `along` ao longo dela. */
export function coastPoint(coast: Coast, cols: number, rows: number, along: number, inland: number): { x: number; y: number } {
  switch (coast.side) {
    case "top":
      return { x: along, y: inland };
    case "bottom":
      return { x: along, y: rows - inland };
    case "left":
      return { x: inland, y: along };
    case "right":
      return { x: cols - inland, y: along };
  }
}

/** A costa na posição `along`: onde fica a beira (casas da moldura), a largura da praia e quanto é de pedra (0 a 1). */
export function coastProfile(coast: Coast, noise: Noise, along: number): { shore: number; beach: number; rocky: number } {
  // Ruídos só ao longo da costa (uma linha), para a beira não fazer ilhas soltas.
  const shore = coast.depth + (fractalNoise(noise, along, 31.7, { octaves: 3, scale: 0.08 }) - 0.5) * 2 * coast.wobble;
  const beach = coast.beach + (fractalNoise(noise, along, 77.1, { octaves: 2, scale: 0.15 }) - 0.5) * 2 * BEACH_WOBBLE;
  const rocky = coast.rockCut >= 1 ? 0 : blendAcross(fractalNoise(noise, along, 140.3, { octaves: 2, scale: 0.06 }), coast.rockCut, ROCK_BLEND);
  return { shore, beach, rocky };
}

/** Mar, areia e pedra de uma costa no ponto. */
function coastCover(coast: Coast, plan: WaterPlan, x: number, y: number): { sea: number; sand: number; stone: number } {
  const { inland, along } = coastAxes(coast, plan.cols, plan.rows, x, y);
  const { shore, beach, rocky } = coastProfile(coast, plan.noise, along);
  const fromShore = inland - shore;
  const sea = blendAcross(-fromShore, 0, SHORE_BLEND);
  const strip = (1 - sea) * blendAcross(beach - fromShore, 0, BEACH_BLEND);
  return { sea, sand: strip * (1 - rocky), stone: strip * rocky };
}

/** Terra (0 a 1) de uma ilha no ponto, e quanto dessa terra é areia. */
function islandCover(island: Island, noise: Noise, x: number, y: number): { land: number; sand: number } {
  const alongX = x - island.x;
  const alongY = y - island.y;
  const distance = Math.sqrt(alongX * alongX + alongY * alongY);
  const edge = island.radius * (1 + (fractalNoise(noise, x, y + 211.9, { octaves: 2, scale: 0.18 }) - 0.5) * 2 * ISLAND_WOBBLE);
  const land = blendAcross(edge - distance, 0, ISLAND_BLEND);
  const grass = blendAcross(edge - island.beach - distance, 0, BEACH_BLEND);
  return { land, sand: land * (1 - grass) };
}

/** Quanto de cada água (e da faixa de areia ou pedra) há no ponto (x, y), em casas. A soma fica ≤ 1. */
export function waterWeights(plan: WaterPlan, x: number, y: number): WaterWeights {
  let sea = 0;
  let sand = 0;
  let stone = 0;
  if (plan.base === "sea") {
    let land = 0;
    for (const island of plan.islands) {
      const cover = islandCover(island, plan.noise, x, y);
      if (cover.land > land) {
        land = cover.land;
        sand = cover.sand;
      }
    }
    sea = 1 - land;
  }
  if (plan.coast) {
    const cover = coastCover(plan.coast, plan, x, y);
    sea = Math.max(sea, cover.sea);
    sand = Math.min(1 - sea, sand + cover.sand);
    stone = Math.min(1 - sea - sand, cover.stone);
  }
  let shallow = 0;
  let deep = 0;
  for (const river of plan.rivers) {
    const cover = riverCover(river, plan.noise, x, y);
    if (cover.water > shallow + deep) {
      deep = cover.deep;
      shallow = cover.water - cover.deep;
    }
  }
  // O rio corre na terra: ocupa a parte dela, e a areia e a pedra cedem.
  const onLand = 1 - sea;
  const river = shallow + deep;
  return { sea, shallow: shallow * onLand, deep: deep * onLand, sand: sand * (1 - river), stone: stone * (1 - river) };
}

/**
 * O que a casa vira no retrato, pelo centro dela: água (a que mais tem) se for metade ou mais (é onde o motor
 * desenha a água); senão areia ou pedra se passarem da metade; senão `null` (a terra de `outdoor.ts` decide).
 */
export function waterGroundKind(weights: WaterWeights): GroundKind | null {
  const water = weights.sea + weights.shallow + weights.deep;
  if (water >= 0.5) {
    if (weights.sea >= weights.shallow && weights.sea >= weights.deep) return "sea";
    return weights.deep >= weights.shallow ? "waterDeep" : "waterShallow";
  }
  if (weights.sand + weights.stone >= 0.5) return weights.stone > weights.sand ? "stone" : "sand";
  return null;
}

/** Água (rasa, funda ou mar) no ponto, de 0 a 1. */
export function waterAt(plan: WaterPlan, x: number, y: number): number {
  const weights = waterWeights(plan, x, y);
  return weights.sea + weights.shallow + weights.deep;
}

/**
 * A correnteza de um rio: a linha do meio presa na moldura (o servidor não aceita ponto fora dela quando o mestre
 * edita), um ponto a cada `step`, em centésimos; no máximo 200 pontos (`LIMITS.currentNumbers`).
 */
export function riverCurrent(river: River, cols: number, rows: number, step = 2): Omit<WaterCurrent, "id"> {
  const inside = river.points.map((point) => ({ x: roundToCent(Math.min(cols, Math.max(0, point.x))), y: roundToCent(Math.min(rows, Math.max(0, point.y))) }));
  const kept: PlanePoint[] = [];
  for (let index = 0; index < inside.length; index++) {
    const point = inside[index];
    const last = kept[kept.length - 1];
    if (last && last.x === point.x && last.y === point.y) continue;
    if (index % step === 0 || index === inside.length - 1) kept.push(point);
  }
  const limited = kept.length > 200 ? kept.filter((_, index) => index % Math.ceil(kept.length / 200) === 0) : kept;
  return { points: limited.flatMap((point) => [point.x, point.y]) };
}

/** Passo (casas) com que a ponte procura a terra seca de cada lado, e quanto ela entra na terra depois da margem. */
const BRIDGE_PROBE_STEP = 0.25;
const BRIDGE_LANDING = 1;
/** Água abaixo disto conta como terra seca para a ponta da ponte. */
const DRY_EPSILON = 0.01;

/** A direção da linha no ponto `index` (pelos vizinhos), com comprimento 1. */
export function lineTangent(points: readonly PlanePoint[], index: number): PlanePoint {
  const before = points[Math.max(0, index - 1)];
  const after = points[Math.min(points.length - 1, index + 1)];
  const alongX = after.x - before.x;
  const alongY = after.y - before.y;
  const length = Math.sqrt(alongX * alongX + alongY * alongY) || 1;
  return { x: alongX / length, y: alongY / length };
}

/**
 * A ponte de lado a lado do rio no ponto `index` da linha do meio: de lado à correnteza, cada ponta `BRIDGE_LANDING`
 * casa dentro da terra seca. `null` se de um dos lados a terra seca não chega dentro da moldura.
 */
export function bridgeAcross(plan: WaterPlan, river: River, index: number, kind: BridgeKind, width: BridgeWidth): Omit<Bridge, "id"> | null {
  const center = river.points[index];
  const tangent = lineTangent(river.points, index);
  const side = { x: -tangent.y, y: tangent.x };
  const landing = (sign: number): PlanePoint | null => {
    for (let distance = 0; distance < plan.cols + plan.rows; distance += BRIDGE_PROBE_STEP) {
      const x = center.x + side.x * sign * distance;
      const y = center.y + side.y * sign * distance;
      if (x < 0 || y < 0 || x > plan.cols || y > plan.rows) return null;
      if (waterAt(plan, x, y) >= DRY_EPSILON) continue;
      const endX = x + side.x * sign * BRIDGE_LANDING;
      const endY = y + side.y * sign * BRIDGE_LANDING;
      if (endX < 0 || endY < 0 || endX > plan.cols || endY > plan.rows) return null;
      return { x: roundToCent(endX), y: roundToCent(endY) };
    }
    return null;
  };
  const from = landing(-1);
  const to = landing(1);
  return from && to ? { from, to, width, kind } : null;
}

/** As casas cujo centro fica no tabuleiro da ponte (andáveis, e onde nada se põe). */
export function bridgeCells(bridge: Omit<Bridge, "id">, cols: number, rows: number): CellGrid {
  const cells = new CellGrid(cols, rows);
  const alongX = bridge.to.x - bridge.from.x;
  const alongY = bridge.to.y - bridge.from.y;
  const length = Math.sqrt(alongX * alongX + alongY * alongY);
  if (length <= 0) return cells;
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const offsetX = col + 0.5 - bridge.from.x;
      const offsetY = row + 0.5 - bridge.from.y;
      const along = (offsetX * alongX + offsetY * alongY) / length;
      const across = Math.abs(offsetX * -alongY + offsetY * alongX) / length;
      if (along >= 0 && along <= length && across <= bridge.width / 2) cells.set(col, row, true);
    }
  return cells;
}

/** Retângulo em casas inteiras. */
export interface CellBox {
  col: number;
  row: number;
  cols: number;
  rows: number;
}

/** O píer: piso de tábuas no retângulo (sobre a água ele ganha estacas e sombra sozinho, B-25). Só no `"full"`. */
export function paintPier(floors: FloorChunks, pier: CellBox, cols: number, rows: number): void {
  const vertical = pier.rows > pier.cols;
  paintFloor(
    floors,
    { material: "plank", vertical, shape: { kind: "rect", from: { x: pier.col, y: pier.row }, to: { x: pier.col + pier.cols, y: pier.row + pier.rows } } },
    [],
    "wood",
    { cols, rows },
  );
}
