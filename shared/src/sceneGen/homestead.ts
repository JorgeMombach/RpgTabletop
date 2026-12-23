import { paintFloor, type FloorChunks } from "../floor";
import type { MapTorch, Wall } from "../types";
import { touchesWall, WALL_CLEARANCE } from "../wallClearance";
import { edgeKey } from "./building";
import type { BuildingPlan } from "./cottage";
import type { TavernPlace } from "./furniture";
import { CellGrid } from "./grid";
import { fractalNoise, type Noise } from "./noise";
import { roundToCent, type Obstacle, type PropPlacer } from "./placement";
import { blendAcross, type PlanePoint } from "./planeMath";
import type { Random } from "./random";

/**
 * Peças de cena aberta com prédios, comuns à fazenda e aos portões da cidade (docs/design/gerador.md, *Prédios
 * reaproveitáveis*): retângulos em casas livres, os prédios no mapa (cômodos, portas, lanternas, tábuas), os campos
 * plantados e os bosquetes.
 */

/** Casas livres até a moldura. */
const FRAME_MARGIN = 1;
/** Falhas na plantação: chance de faltar uma faixa na beira e no meio do campo. */
const EDGE_GAP_CHANCE = 0.12;
const INNER_GAP_CHANCE = 0.025;
/**
 * Sementes por cultura: cada desenho é preparado uma vez só (o trigo e o milho são os objetos mais caros de preparar),
 * então o campo repete poucos. A faixa entra um pouco maior que as 2 × 1 casas, para a emenda não abrir.
 */
const SEEDS_PER_CROP = 5;
const STRIP_SCALE = 1.05;
/** Quanto a terra passa das plantas (casas), e quanto a beira dela vai e vem. */
const SOIL_REACH = 0.3;
const SOIL_WOBBLE = 0.35;
const SOIL_BLEND = 0.15;
const GROVE_RADIUS: readonly [number, number] = [1.6, 3.2];

export interface Rect {
  col: number;
  row: number;
  width: number;
  height: number;
}

/** Um prédio posto no mapa. */
export interface PlacedBuilding {
  rect: Rect;
  plan: BuildingPlan;
  /** A região do primeiro cômodo dele; os outros vêm em seguida. */
  firstRegion: number;
}

export interface Field extends Rect {
  crop: "wheat" | "corn";
  /** Casas (a partir da direita ou de baixo, no sentido das faixas) já colhidas. */
  harvested: number;
}

export const middleOf = (rect: Rect): PlanePoint => ({ x: rect.col + rect.width / 2, y: rect.row + rect.height / 2 });
export const squaredDistance = (one: PlanePoint, other: PlanePoint) => (one.x - other.x) * (one.x - other.x) + (one.y - other.y) * (one.y - other.y);
export const grownRect = (rect: Rect, by: number): Rect => ({
  col: rect.col - by,
  row: rect.row - by,
  width: rect.width + by * 2,
  height: rect.height + by * 2,
});
export const inRect = (rect: Rect, x: number, y: number) => x >= rect.col && x <= rect.col + rect.width && y >= rect.row && y <= rect.row + rect.height;
/** Quanto o ponto está para dentro do retângulo (negativo fora). */
export const insideBy = (rect: Rect, x: number, y: number) => Math.min(x - rect.col, rect.col + rect.width - x, y - rect.row, rect.row + rect.height - y);

export function markRect(cells: CellGrid, rect: Rect) {
  cells.fillRect(rect.col, rect.row, rect.width, rect.height);
}

/** O retângulo inteiro está em casas livres (fora da área não é livre)? */
export function rectFits(taken: CellGrid, rect: Rect): boolean {
  if (rect.col < 0 || rect.row < 0 || rect.col + rect.width > taken.cols || rect.row + rect.height > taken.rows) return false;
  for (let row = rect.row; row < rect.row + rect.height; row++)
    for (let col = rect.col; col < rect.col + rect.width; col++) if (taken.get(col, row)) return false;
  return true;
}

/** O lugar livre de menor `score` para um retângulo de `width` × `height`, com um pouco de sorteio. */
export function findSpot(random: Random, taken: CellGrid, width: number, height: number, jitter: number, score: (rect: Rect) => number): Rect | null {
  let best: Rect | null = null;
  let bestScore = Infinity;
  for (let row = FRAME_MARGIN; row + height <= taken.rows - FRAME_MARGIN; row++)
    for (let col = FRAME_MARGIN; col + width <= taken.cols - FRAME_MARGIN; col++) {
      const rect = { col, row, width, height };
      if (!rectFits(taken, rect)) continue;
      const value = score(rect) + random.next() * jitter;
      if (value < bestScore) {
        bestScore = value;
        best = rect;
      }
    }
  return best;
}

export function insideFrame(rect: Rect, area: { cols: number; rows: number }): boolean {
  return (
    rect.col >= FRAME_MARGIN &&
    rect.row >= FRAME_MARGIN &&
    rect.col + rect.width <= area.cols - FRAME_MARGIN &&
    rect.row + rect.height <= area.rows - FRAME_MARGIN
  );
}

export const clampTo = (value: number, lowest: number, highest: number) => Math.min(highest, Math.max(lowest, value));

/** O meio da porta da frente, no mapa. */
export function frontDoor({ rect, plan }: PlacedBuilding): PlanePoint {
  return { x: rect.col + plan.front.x, y: rect.row + plan.front.y };
}

/** A parede (nas linhas da grade) é do prédio que ocupa este retângulo? */
export function onRect(rect: Rect, wall: Omit<Wall, "id">): boolean {
  return inRect(rect, wall.from.col, wall.from.row) && inRect(rect, wall.to.col, wall.to.row);
}

/** Uma lanterna do lado de fora de cada porta da frente, encostada na parede. */
export function hangLanterns(buildings: readonly PlacedBuilding[], walls: Wall[], torches: Omit<MapTorch, "id">[], obstacles: Obstacle[]) {
  for (const building of buildings) {
    const door = frontDoor(building);
    const { facing, frontWidth } = building.plan;
    const aside = frontWidth / 2 + 0.7;
    for (const sideSign of [1, -1]) {
      const x = roundToCent(door.x + facing.x * 0.5 + facing.y * aside * sideSign);
      const y = roundToCent(door.y + facing.y * 0.5 + facing.x * aside * sideSign);
      if (touchesWall({ x, y }, WALL_CLEARANCE.torch, walls)) continue;
      torches.push({ col: x, row: y, style: "lantern" });
      obstacles.push({ x, y, radius: 0.5 });
      break;
    }
  }
}

/** Os cômodos dos prédios nas casas do mapa, com as portas, os lugares de mobília e as divisórias. */
export interface MappedBuildings {
  /** A região de cada casa (`OUTSIDE` fora dos prédios), índice `row * cols + col`. */
  regions: Int16Array;
  isIndoors: CellGrid;
  doorKeys: Set<string>;
  places: TavernPlace[];
  rails: Omit<Wall, "id">[];
}

export function mapBuildings(buildings: readonly PlacedBuilding[], cols: number, rows: number): MappedBuildings {
  const mapped: MappedBuildings = { regions: new Int16Array(cols * rows), isIndoors: new CellGrid(cols, rows), doorKeys: new Set(), places: [], rails: [] };
  for (const { rect, plan, firstRegion } of buildings) {
    for (let row = 0; row < rect.height; row++)
      for (let col = 0; col < rect.width; col++) {
        const room = plan.cells[row * rect.width + col];
        if (room === 0) continue;
        mapped.regions[(rect.row + row) * cols + rect.col + col] = firstRegion + room - 1;
        mapped.isIndoors.set(rect.col + col, rect.row + row, true);
      }
    const moved = (cell: { col: number; row: number }) => ({ col: rect.col + cell.col, row: rect.row + cell.row });
    for (const door of plan.doors) mapped.doorKeys.add(edgeKey(moved(door.first), moved(door.second)));
    for (const place of plan.places) mapped.places.push({ ...place, ...moved(place) });
    for (const rail of plan.rails) mapped.rails.push({ from: moved(rail.from), to: moved(rail.to), style: "fence" });
  }
  return mapped;
}

/** Quanto (0 a 1) do ponto é terra lavrada: os retângulos plantados, com a beira torta. */
export function soilCover(noise: Noise, soil: readonly Rect[], x: number, y: number): number {
  const wander = (fractalNoise(noise, x, y, { octaves: 2, scale: 0.7 }) - 0.5) * 2;
  return soil.reduce((most, rect) => Math.max(most, blendAcross(insideBy(rect, x, y) + SOIL_REACH + wander * SOIL_WOBBLE, 0, SOIL_BLEND)), 0);
}

/** Sementes de desenho de uma cultura: poucas, para o campo inteiro sair do mesmo punhado de formas. */
function cropSeeds(random: Random): number[] {
  return Array.from({ length: SEEDS_PER_CROP }, () => random.int(0, 996));
}

/**
 * As plantações, em faixas de 2 × 1 casas encostadas, de cima para baixo na tela (a da frente cobre a de trás). Falta
 * uma ou outra, mais na beira; na parte colhida ficam só a terra e o feno; no maior campo, um espantalho no lugar de
 * uma faixa do meio.
 */
export function plantFields(random: Random, placer: PropPlacer, fields: readonly Field[], vertical: boolean, withScarecrow: boolean) {
  const seeds = { wheat: cropSeeds(random), corn: cropSeeds(random) };
  const largest = fields.reduce((best, field, index) => (field.width * field.height > fields[best].width * fields[best].height ? index : best), 0);
  fields.forEach((field, index) => {
    const [long, deep] = vertical ? [field.height, field.width] : [field.width, field.height];
    const strips = Math.floor(long / 2);
    const cut = strips - field.harvested / 2;
    const scarecrow =
      withScarecrow && index === largest ? { strip: random.int(Math.min(1, cut - 1), Math.max(0, cut - 2)), line: random.int(1, Math.max(1, deep - 2)) } : null;
    const slots = Array.from({ length: strips * deep }, (_, slot) => ({ strip: slot % strips, line: Math.floor(slot / strips) }));
    // De cima para baixo: nas faixas em pé, pela posição na faixa; nas deitadas, pela linha.
    if (vertical) slots.sort((one, other) => one.strip - other.strip || one.line - other.line);
    for (const { strip, line } of slots) {
      if (strip >= cut) continue;
      const along = strip * 2 + 1;
      const col = field.col + (vertical ? line + 0.5 : along);
      const row = field.row + (vertical ? along : line + 0.5);
      if (scarecrow?.strip === strip && scarecrow.line === line) {
        placer.place("scarecrow", col, row, 0);
        continue;
      }
      const onEdge = strip === 0 || strip === cut - 1 || line === 0 || line === deep - 1;
      if (random.chance(onEdge ? EDGE_GAP_CHANCE : INNER_GAP_CHANCE)) continue;
      placer.place(field.crop, col, row, vertical ? 90 : 0, STRIP_SCALE, { exactSize: true, seed: random.pick(seeds[field.crop]) });
    }
    if (field.harvested === 0) return;
    // O feno em cima da terra já colhida.
    const from = long - field.harvested;
    const stubble: Rect = vertical
      ? { col: field.col, row: field.row + from, width: deep, height: field.harvested }
      : { col: field.col + from, row: field.row, width: field.harvested, height: deep };
    for (let pile = Math.max(1, Math.round((stubble.width * stubble.height) / 14)); pile > 0; pile--)
      for (let tries = 0; tries < 12; tries++) {
        const x = stubble.col + 1.1 + random.next() * Math.max(0, stubble.width - 2.2);
        const y = stubble.row + 1 + random.next() * Math.max(0, stubble.height - 2);
        if (placer.place(random.chance(0.65) ? "haystack" : "hayBales", x, y)) break;
      }
  });
}

/** Os bosquetes no que sobrou, de preferência nos cantos do mapa. */
export function pickGroves(random: Random, taken: CellGrid, count: number): (PlanePoint & { radius: number })[] {
  const groves: (PlanePoint & { radius: number })[] = [];
  for (let index = 0; index < count; index++) {
    const radius = GROVE_RADIUS[0] + random.next() * (GROVE_RADIUS[1] - GROVE_RADIUS[0]);
    let best: PlanePoint | null = null;
    let bestScore = Infinity;
    for (let tries = 0; tries < 40; tries++) {
      const spot = { x: random.next() * taken.cols, y: random.next() * taken.rows };
      if (taken.get(Math.floor(spot.x), Math.floor(spot.y)) || groves.some((other) => squaredDistance(other, spot) < 16)) continue;
      const score = Math.min(spot.x, taken.cols - spot.x) + Math.min(spot.y, taken.rows - spot.y) + random.next() * 8;
      if (score < bestScore) {
        bestScore = score;
        best = spot;
      }
    }
    if (best) groves.push({ ...best, radius });
  }
  return groves;
}

/** As tábuas de cada casa (o celeiro e o barracão têm chão de terra batida, do terreno). */
export function paintHouseFloor(floors: FloorChunks, { rect, plan }: PlacedBuilding, cols: number, rows: number): void {
  const vertical = plan.facing.x === 0;
  for (let row = 0; row < rect.height; row++) {
    let start = 0;
    for (let col = 1; col <= rect.width; col++) {
      const inside = plan.cells[row * rect.width + start] > 0;
      if (col < rect.width && plan.cells[row * rect.width + col] > 0 === inside) continue;
      if (inside)
        paintFloor(
          floors,
          {
            material: "plank",
            vertical,
            shape: { kind: "rect", from: { x: rect.col + start, y: rect.row + row }, to: { x: rect.col + col, y: rect.row + row + 1 } },
          },
          [],
          "wood",
          { cols, rows },
        );
      start = col;
    }
  }
}
