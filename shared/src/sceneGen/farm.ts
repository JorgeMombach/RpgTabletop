import { paintFloor, type FloorChunks } from "../floor";
import type { MapTorch, PropKind, Wall } from "../types";
import { touchesWall, WALL_CLEARANCE } from "../wallClearance";
import { buildRoomWalls, edgeKey, furnishPlaces, LightGrid, lightRooms, OUTSIDE, pickWindows } from "./building";
import { COTTAGE_FURNITURE, planBarn, planCottage, planShed, turnPlan, type BuildingPlan, type QuarterTurns } from "./cottage";
import type { TavernPlace } from "./furniture";
import { CellGrid } from "./grid";
import { fractalNoise } from "./noise";
import type { Level } from "./options";
import {
  compassDegrees,
  createOutdoorNoises,
  drawOutdoorGround,
  grownCells,
  paintOutdoorGround,
  patchWeights,
  plantGroves,
  raiseHills,
  scatterClutter,
  trailCover,
  trailLine,
  type ClutterEntry,
  type GroveEntry,
  type LandPatches,
  type OutdoorGroundPlan,
  type OutdoorNoises,
  type PlanePoint,
  type Trail,
} from "./outdoor";
import { createPropPlacer, placeCluster, roundToCent, type Obstacle, type PropPlacer } from "./placement";
import { blendAcross } from "./planeMath";
import { createRandom, type Random } from "./random";
import type { GeneratedScene, SceneDetail } from "./scene";

/**
 * Fazenda (B-68, docs/design/gerador.md): uma estrada num lado comprido do mapa, a entrada até o terreiro de terra
 * batida (a área de luta), a casa e o celeiro em volta dele com as portas viradas para lá, a horta e o curral
 * cercados, e os campos de trigo e de milho no que sobra, em faixas de 2 × 1 casas. Cena aberta: a luz segue a hora;
 * dentro dos prédios vale a régua de luz da taverna, e há uma lanterna em cada porta.
 */

type SizeId = "small" | "medium" | "large";

export interface FarmLevels {
  crops: Level;
  buildings: Level;
  trees: Level;
  clutter: Level;
}

/** Lado da área de luta: 6 no pequeno, 8 nos outros. */
const ARENA_SIDE: Record<SizeId, number> = { small: 6, medium: 8, large: 8 };
/** Grama com manchas secas, como o campo; sem terra solta (sai bordô). */
const FARM_MIX = { dry: 0.66, dirt: 1 };
/** A terra lavrada: quanto dela é terra escura (sozinha sai arroxeada); o resto é terra batida. */
const SOIL_DARKNESS = 0.6;

/** A estrada: meia largura, do meio dela até a moldura (menor e maior) e quanto serpenteia (casas). */
const ROAD_HALF_WIDTH = 1.5;
const ROAD_FROM_EDGE: Record<SizeId, readonly [number, number]> = { small: [2, 2.4], medium: [2.6, 3.6], large: [3, 5] };
const ROAD_WOBBLE: Record<SizeId, number> = { small: 0.6, medium: 1.6, large: 2.4 };
const ENTRANCE_HALF_WIDTH = 1;
/** Casas entre a estrada e a área de luta. */
const YARD_FROM_ROAD: Record<SizeId, readonly [number, number]> = { small: [0, 1], medium: [2, 3], large: [4, 7] };
/** O terreiro passa da área de luta uma casa, com os cantos arredondados. */
const YARD_CORNER = 3;
/** Casas entre a área de luta e a parede de um prédio (na ordem em que se tenta). */
const BUILDING_GAPS: readonly number[] = [1, 2, 3, 4, 5];
/** Casas livres até a moldura. */
const FRAME_MARGIN = 1;

/** Quanto do mapa é plantado, por nível de *Plantações*, em quantos campos, e o maior campo. */
const CROP_SHARE: Record<SizeId, readonly number[]> = { small: [0.12, 0.19, 0.27], medium: [0.1, 0.16, 0.22], large: [0.08, 0.13, 0.17] };
const FIELD_COUNTS: readonly (readonly [number, number])[] = [
  [1, 2],
  [2, 3],
  [3, 5],
];
const FIELD_LONGEST = 14;
const FIELD_DEEPEST = 8;
const FIELD_SHORTEST = 4;
/** Falhas na plantação: chance de faltar uma faixa na beira e no meio do campo. */
const EDGE_GAP_CHANCE = 0.12;
const INNER_GAP_CHANCE = 0.025;
/** Chance de um campo (nunca o maior) já estar meio colhido. */
const HARVEST_CHANCE = 0.45;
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

/** A horta e o curral por tamanho (menor e maior), em casas. */
const GARDEN_WIDTH: Record<SizeId, readonly [number, number]> = { small: [2, 2], medium: [2, 3], large: [3, 4] };
const GARDEN_DEPTH: Record<SizeId, readonly [number, number]> = { small: [2, 2], medium: [2, 3], large: [3, 3] };
const PEN_SIDE: Record<SizeId, readonly [number, number]> = { small: [4, 4], medium: [5, 6], large: [6, 8] };

/** Bosquetes por tamanho e nível de *Árvores* (menor e maior), o raio, e as árvores da divisa por casa. */
const GROVE_COUNTS: Record<SizeId, readonly (readonly [number, number])[]> = {
  small: [
    [1, 1],
    [2, 3],
    [4, 5],
  ],
  medium: [
    [1, 2],
    [3, 4],
    [6, 8],
  ],
  large: [
    [2, 3],
    [5, 7],
    [9, 12],
  ],
};
const GROVE_RADIUS: readonly [number, number] = [1.6, 3.2];
const GROVE_BUDGETS: Record<SizeId, readonly number[]> = { small: [10, 22, 40], medium: [20, 45, 80], large: [30, 70, 110] };
const HEDGEROW_DENSITY: readonly number[] = [0.05, 0.14, 0.3];
const HEDGEROW_WIDTH = 1.7;
const FARM_GROVE: readonly GroveEntry[] = [
  { kind: "tree", weight: 6, room: 0.8, scale: [0.9, 1.3] },
  { kind: "pine", weight: 0.8, room: 0.65, scale: [0.85, 1.15] },
  { kind: "bush", weight: 3, room: 0.4, scale: [0.8, 1.25] },
];
/** Grupos de enfeite a cada 100 casas, por nível de *Decorações*. */
const CLUTTER_GROUPS_PER_100: readonly number[] = [0.7, 1.5, 2.6];
const FARM_CLUTTER: readonly ClutterEntry[] = [
  { kind: "tallGrass", weight: 4, count: [2, 5], spread: 1.7, spot: "open" },
  { kind: "flowers", weight: 3, count: [2, 4], spread: 1.4, spot: "open" },
  { kind: "bush", weight: 1.2, count: [1, 2], spread: 1, spot: "edge" },
  { kind: "stones", weight: 0.8, count: [1, 3], spread: 1, spot: "anywhere" },
  { kind: "stump", weight: 0.5, count: [1, 1], spread: 0.6, spot: "edge" },
];
/** Coisas de trabalho em volta do terreiro, por nível, além do poço e da carroça. */
const YARD_THINGS: readonly number[] = [2, 5, 9];
const YARD_KINDS: readonly { kind: PropKind; weight: number }[] = [
  { kind: "haystack", weight: 2.5 },
  { kind: "hayBales", weight: 2.5 },
  { kind: "barrel", weight: 2 },
  { kind: "sacks", weight: 1.5 },
  { kind: "log", weight: 1.5 },
  { kind: "crate", weight: 1 },
  { kind: "planks", weight: 1 },
];
const HILL_CUT = 0.6;

const FURNISH_SEED_MIX = 0x3ad8025f;
const WINDOW_SEED_MIX = 0x6c62272e;

interface Rect {
  col: number;
  row: number;
  width: number;
  height: number;
}

type BuildingUse = "house" | "barn" | "shed";

interface Building {
  use: BuildingUse;
  rect: Rect;
  plan: BuildingPlan;
  /** A região do primeiro cômodo dele; os outros vêm em seguida. */
  firstRegion: number;
}

interface Field extends Rect {
  crop: "wheat" | "corn";
  /** Casas (a partir da direita ou de baixo, no sentido das faixas) já colhidas. */
  harvested: number;
}

const middleOf = (rect: Rect): PlanePoint => ({ x: rect.col + rect.width / 2, y: rect.row + rect.height / 2 });
const squaredDistance = (one: PlanePoint, other: PlanePoint) => (one.x - other.x) * (one.x - other.x) + (one.y - other.y) * (one.y - other.y);
const grownRect = (rect: Rect, by: number): Rect => ({ col: rect.col - by, row: rect.row - by, width: rect.width + by * 2, height: rect.height + by * 2 });
const inRect = (rect: Rect, x: number, y: number) => x >= rect.col && x <= rect.col + rect.width && y >= rect.row && y <= rect.row + rect.height;
/** Quanto o ponto está para dentro do retângulo (negativo fora). */
const insideBy = (rect: Rect, x: number, y: number) => Math.min(x - rect.col, rect.col + rect.width - x, y - rect.row, rect.row + rect.height - y);

function markRect(cells: CellGrid, rect: Rect) {
  cells.fillRect(rect.col, rect.row, rect.width, rect.height);
}

/** O retângulo inteiro está em casas livres (fora da área não é livre)? */
function rectFits(taken: CellGrid, rect: Rect): boolean {
  if (rect.col < 0 || rect.row < 0 || rect.col + rect.width > taken.cols || rect.row + rect.height > taken.rows) return false;
  for (let row = rect.row; row < rect.row + rect.height; row++)
    for (let col = rect.col; col < rect.col + rect.width; col++) if (taken.get(col, row)) return false;
  return true;
}

/** O lugar livre de menor `score` para um retângulo de `width` × `height`, com um pouco de sorteio. */
function findSpot(random: Random, taken: CellGrid, width: number, height: number, jitter: number, score: (rect: Rect) => number): Rect | null {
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

/** Os prédios de cada nível de *Construções*; no pequeno, o sítio completo não tem o barracão. */
function buildingUses(size: SizeId, level: Level): BuildingUse[] {
  if (level === 0) return ["house"];
  return level === 1 || size === "small" ? ["house", "barn"] : ["house", "barn", "shed"];
}

function planBuilding(random: Random, use: BuildingUse, size: SizeId, level: Level, turns: QuarterTurns): BuildingPlan {
  const compact = size === "small";
  if (use === "barn") return planBarn(random, compact, level === 2);
  if (use === "shed") return planShed(random);
  return planCottage(random, level < 2 ? 2 : random.chance(0.5) ? 3 : 4, compact, turns);
}

/**
 * Os prédios em volta do terreiro, cada um de um lado (o de trás ou os dois lados da estrada), com a frente virada
 * para ele e a porta na altura da área de luta. Sem lugar perto, mais longe; sem lugar num lado, no outro.
 */
function placeBuildings(random: Random, size: SizeId, level: Level, arena: Rect, roadBelow: boolean, taken: CellGrid): Building[] {
  const buildings: Building[] = [];
  // Quartos de volta de um prédio em cada lado: atrás do terreiro (a frente para a estrada), à esquerda e à direita.
  const behind: QuarterTurns = roadBelow ? 0 : 2;
  const sides: QuarterTurns[] = random.chance(0.5) ? [3, 1] : [1, 3];
  // A casa atrás ou de um lado; o celeiro no lado que sobra.
  const free: QuarterTurns[] = random.chance(0.5) ? [behind, ...sides] : [sides[0], behind, sides[1]];
  let region = 1;
  for (const use of buildingUses(size, level)) {
    let placed: Building | null = null;
    for (const turns of [...free]) {
      const plan = turnPlan(planBuilding(random, use, size, level, turns), turns);
      const slides = Array.from({ length: 13 }, (_, index) => index - 6)
        .map((slide) => ({ slide, order: Math.abs(slide) + random.next() * 3 }))
        .sort((one, other) => one.order - other.order);
      const middle = middleOf(arena);
      const spots = BUILDING_GAPS.flatMap((gap) =>
        slides.map(({ slide }): Rect => {
          const shape = { width: plan.width, height: plan.height };
          const col = Math.round(middle.x + slide - plan.front.x);
          const row = Math.round(middle.y + slide - plan.front.y);
          if (turns === 0) return { ...shape, col, row: arena.row - gap - plan.height };
          if (turns === 2) return { ...shape, col, row: arena.row + arena.height + gap };
          if (turns === 3) return { ...shape, col: arena.col - gap - plan.width, row };
          return { ...shape, col: arena.col + arena.width + gap, row };
        }),
      );
      const rect = spots.find((spot) => rectFits(taken, spot) && insideFrame(spot, taken));
      if (!rect) continue;
      placed = { use, rect, plan, firstRegion: region };
      free.splice(free.indexOf(turns), 1);
      break;
    }
    if (!placed) continue;
    region += placed.plan.rooms;
    buildings.push(placed);
    // Duas casas até o próximo prédio (uma no pequeno): dá para passar entre eles.
    markRect(taken, grownRect(placed.rect, size === "small" ? 1 : 2));
  }
  return buildings;
}

function insideFrame(rect: Rect, area: { cols: number; rows: number }): boolean {
  return (
    rect.col >= FRAME_MARGIN &&
    rect.row >= FRAME_MARGIN &&
    rect.col + rect.width <= area.cols - FRAME_MARGIN &&
    rect.row + rect.height <= area.rows - FRAME_MARGIN
  );
}

/** Uma cerca em volta do retângulo com uma abertura de `gap` casas (ou porteira) no lado mais perto de `toward`. */
function fenceAround(rect: Rect, toward: PlanePoint, gap: number, gate: boolean): Omit<Wall, "id">[] {
  const [left, top] = [rect.col, rect.row];
  const [right, bottom] = [rect.col + rect.width, rect.row + rect.height];
  const corners: [PlanePoint, PlanePoint][] = [
    [
      { x: left, y: top },
      { x: right, y: top },
    ],
    [
      { x: right, y: top },
      { x: right, y: bottom },
    ],
    [
      { x: right, y: bottom },
      { x: left, y: bottom },
    ],
    [
      { x: left, y: bottom },
      { x: left, y: top },
    ],
  ];
  const middles = corners.map(([from, to]) => ({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }));
  const open = middles.reduce((best, middle, index) => (squaredDistance(middle, toward) < squaredDistance(middles[best], toward) ? index : best), 0);
  return corners.flatMap(([from, to], index) => (index === open ? fenceLine(from, to, gap, gate) : fenceLine(from, to, 0, false)));
}

/** Um trecho reto de cerca, com uma abertura no meio (`gap` casas; 0 = inteiro) ou uma porteira no lugar dela. */
function fenceLine(from: PlanePoint, to: PlanePoint, gap: number, gate: boolean): Omit<Wall, "id">[] {
  const at = (point: PlanePoint) => ({ col: roundToCent(point.x), row: roundToCent(point.y) });
  if (gap === 0) return [{ from: at(from), to: at(to), style: "fence" }];
  const length = Math.sqrt(squaredDistance(from, to));
  const along = (distance: number) => at({ x: from.x + ((to.x - from.x) * distance) / length, y: from.y + ((to.y - from.y) * distance) / length });
  const [start, end] = [(length - gap) / 2, (length + gap) / 2];
  return [
    { from: at(from), to: along(start), style: "fence" },
    ...(gate ? [{ from: along(start), to: along(end), style: "fence" as const, door: { open: false } }] : []),
    { from: along(end), to: at(to), style: "fence" },
  ];
}

/**
 * Os campos, até a parcela plantada do nível: um nos cantos do que sobrou, o seguinte (menos no pequeno, sem lugar para
 * escolher) perto do terreiro, e assim por diante.
 */
function layFields(random: Random, size: SizeId, level: Level, taken: CellGrid, vertical: boolean, yardMiddle: PlanePoint): Field[] {
  const target = taken.cols * taken.rows * CROP_SHARE[size][level];
  const [fewest, most] = FIELD_COUNTS[level];
  const count = random.int(Math.min(most, Math.max(fewest, Math.ceil(target / (FIELD_LONGEST * FIELD_DEEPEST)))), most);
  const firstCrop = random.int(0, 1);
  const fields: Field[] = [];
  let planted = 0;
  for (let index = 0; index < most && (index < count || planted < target * 0.8); index++) {
    const wanted = Math.max(FIELD_SHORTEST * 6, (target - planted) / Math.max(1, count - index));
    let best: Rect | null = null;
    // Dos formatos que dão a área pedida (as faixas pedem comprimento par), o maior que couber; empate, o do canto.
    let bestValue = -Infinity;
    for (let long = 4; long <= FIELD_LONGEST; long += 2) {
      const deepest = Math.min(FIELD_DEEPEST, Math.max(FIELD_SHORTEST, Math.round(wanted / long)));
      for (let deep = deepest; deep >= 3; deep--) {
        const rect = findSpot(random, taken, vertical ? deep : long, vertical ? long : deep, 5, (spot) => {
          const middle = middleOf(spot);
          if (size !== "small" && index % 2 === 1) return Math.sqrt(squaredDistance(middle, yardMiddle));
          return Math.min(middle.x, taken.cols - middle.x) + Math.min(middle.y, taken.rows - middle.y);
        });
        if (!rect) continue;
        const value = Math.min(long * deep, wanted) - Math.abs(long - deep * 1.6) * 1.5 + random.next() * 8;
        if (value > bestValue) {
          bestValue = value;
          best = rect;
        }
        break;
      }
    }
    if (!best) break;
    fields.push({ ...best, crop: (firstCrop + index) % 2 === 0 ? "wheat" : "corn", harvested: 0 });
    planted += best.width * best.height;
    // Uma casa de passagem em volta (a cerca do campo fica nela).
    markRect(taken, grownRect(best, 1));
  }
  const largest = fields.reduce((best, field, index) => (field.width * field.height > fields[best].width * fields[best].height ? index : best), 0);
  fields.forEach((field, index) => {
    const length = vertical ? field.height : field.width;
    if (index !== largest && length >= 6 && random.chance(HARVEST_CHANCE)) field.harvested = Math.floor(length / 4) * 2;
  });
  return fields;
}

/** Cerca em um ou dois lados de parte dos campos, a meia casa das plantas, com uma abertura; nunca fecha a volta. */
function fenceFields(random: Random, fields: readonly Field[], keepOff: readonly Rect[]): Omit<Wall, "id">[] {
  /** Longe da horta, do curral, dos prédios (a abertura daria na parede) e dos outros campos: duas cercas lado a lado ficam feias. */
  const clear = (own: Field, [from, to]: [PlanePoint, PlanePoint]) => {
    const others = [...keepOff.map((rect) => grownRect(rect, 1.4)), ...fields.filter((field) => field !== own).map((field) => grownRect(field, 1.3))];
    return Array.from({ length: 21 }, (_, step) => step / 20).every(
      (share) => !others.some((rect) => inRect(rect, from.x + (to.x - from.x) * share, from.y + (to.y - from.y) * share)),
    );
  };
  return fields.flatMap((field) => {
    if (random.chance(0.3)) return [];
    const around = grownRect(field, 0.6);
    const [left, top, right, bottom] = [around.col, around.row, around.col + around.width, around.row + around.height];
    const lines: [PlanePoint, PlanePoint][] = [
      [
        { x: left, y: bottom },
        { x: right, y: bottom },
      ],
      [
        { x: right, y: bottom },
        { x: right, y: top },
      ],
      [
        { x: right, y: top },
        { x: left, y: top },
      ],
      [
        { x: left, y: top },
        { x: left, y: bottom },
      ],
    ];
    const first = random.int(0, 3);
    const second = random.chance(0.6) ? [lines[(first + 1) % 4]] : [];
    return [lines[first], ...second].filter((line) => clear(field, line)).flatMap(([from, to], index) => fenceLine(from, to, index === 0 ? 1.5 : 0, false));
  });
}

export function generateFarm(seed: number, size: SizeId, cols: number, rows: number, levels: FarmLevels, detail: SceneDetail): GeneratedScene {
  const random = createRandom(seed);
  const noises = createOutdoorNoises(seed);
  const roadBelow = random.chance(0.5);
  const fromRoadSide = (row: number) => (roadBelow ? rows - row : row);

  // A estrada junto de um lado comprido e a área de luta para dentro dela.
  const roadEnds = [-1, cols + 1].map((x): PlanePoint => {
    const [nearest, farthest] = ROAD_FROM_EDGE[size];
    return { x, y: fromRoadSide(nearest + random.next() * (farthest - nearest)) };
  });
  const road: Trail = { points: trailLine(noises.trail, roadEnds[0], roadEnds[1], ROAD_WOBBLE[size]), halfWidth: ROAD_HALF_WIDTH, kind: "packedEarth" };
  const roadReach = Math.ceil(Math.max(...road.points.map((point) => (roadBelow ? rows - point.y : point.y))) + ROAD_HALF_WIDTH + 0.4);
  const side = ARENA_SIDE[size];
  const yardGap = random.int(...YARD_FROM_ROAD[size]);
  const arena = {
    col: Math.round(cols * (0.5 + (random.next() * 2 - 1) * 0.1) - side / 2),
    row: roadBelow ? rows - roadReach - yardGap - side : roadReach + yardGap,
    side,
  };
  const arenaRect: Rect = { col: arena.col, row: arena.row, width: side, height: side };
  const arenaMiddle = middleOf(arenaRect);
  const yard = roundedYard(arenaRect);
  const drift = (random.next() * 2 - 1) * (side / 2 + 2);
  const junction = road.points[Math.min(road.points.length - 1, Math.max(0, Math.round(arenaMiddle.x + drift) + 1))];
  const yardMouth: PlanePoint = { x: arenaMiddle.x + drift * 0.4, y: roadBelow ? arena.row + side : arena.row };
  const entrance: Trail = { points: trailLine(noises.trail, yardMouth, junction, 0.6), halfWidth: ENTRANCE_HALF_WIDTH, kind: "packedEarth" };

  // O que já está tomado: estrada, entrada e terreiro; depois cada prédio, cercado e campo.
  const taken = new CellGrid(cols, rows);
  /** Casas de passagem, onde nada se põe: a estrada, a entrada e a frente de cada porta. */
  const paths = new CellGrid(cols, rows);
  const coverCells = (trail: Trail, targets: readonly CellGrid[], atLeast: number) => {
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++)
        if (trailCover(trail, noises.trail, col + 0.5, row + 0.5) >= atLeast) for (const target of targets) target.set(col, row, true);
  };
  coverCells(road, [taken, paths], 0.05);
  coverCells(entrance, [taken, paths], 0.05);
  markRect(taken, arenaRect);
  const buildings = placeBuildings(random, size, levels.buildings, arenaRect, roadBelow, taken);
  coverCells(yard, [taken], 0.05);
  // Da porta ao terreiro, um caminho curto: o prédio pode ter ficado mais longe.
  const aprons = buildings.map((building): Trail => {
    const door = frontDoor(building);
    const inYard = { x: clampTo(door.x, arena.col + 1, arena.col + side - 1), y: clampTo(door.y, arena.row + 1, arena.row + side - 1) };
    return { points: [{ x: door.x + building.plan.facing.x * 0.6, y: door.y + building.plan.facing.y * 0.6 }, inYard], halfWidth: 1, kind: "packedEarth" };
  });
  for (const apron of aprons) coverCells(apron, [taken, paths], 0.3);

  const house = buildings.find((building) => building.use === "house");
  const barn = buildings.find((building) => building.use === "barn");
  const near = (target: PlanePoint) => (rect: Rect) => Math.sqrt(squaredDistance(middleOf(rect), target));
  const homeAt = house ? middleOf(house.rect) : arenaMiddle;
  const barnAt = barn ? middleOf(barn.rect) : homeAt;
  // A horta perto da casa: faixas de 2 casas deitadas, com uma casa de passagem até a cerca.
  let garden: Rect | null = null;
  const gardenWidth = random.int(...GARDEN_WIDTH[size]) * 2;
  const gardenDepth = random.int(...GARDEN_DEPTH[size]);
  const gardenSpot = findSpot(random, taken, gardenWidth + 2, gardenDepth + 2, 1.5, near(homeAt)) ?? findSpot(random, taken, 6, 4, 1.5, near(homeAt));
  if (gardenSpot) {
    garden = grownRect(gardenSpot, -1);
    markRect(taken, gardenSpot);
  }
  const vertical = random.chance(0.35);
  // No pequeno os campos vêm antes do curral, que fica com a sobra (pode não caber).
  const early = size === "small" ? layFields(random, size, levels.crops, taken, vertical, arenaMiddle) : null;
  // O curral perto do celeiro, nas linhas da grade (a cerca não passa pelo meio da casa de uma ficha).
  let pen: Rect | null = null;
  // Uma casa de passagem em volta da horta: a porteira não pode dar na cerca dela.
  if (gardenSpot) markRect(taken, grownRect(gardenSpot, 1));
  if (levels.clutter > 0) {
    const [penWidth, penHeight] = [random.int(...PEN_SIDE[size]), random.int(...PEN_SIDE[size])];
    pen = findSpot(random, taken, penWidth, penHeight, 1.5, near(barnAt)) ?? findSpot(random, taken, 4, 4, 1.5, near(barnAt));
    // Uma casa de passagem em volta: os campos vêm depois.
    if (pen) markRect(taken, grownRect(pen, 1));
  }
  const fields = early ?? layFields(random, size, levels.crops, taken, vertical, arenaMiddle);

  // O chão: grama com a terra das plantações, a terra batida do curral e do celeiro, a estrada e o terreiro.
  const plan: OutdoorGroundPlan = {
    cols,
    rows,
    noises,
    mix: FARM_MIX,
    trails: [road, entrance, yard, ...aprons],
    land: farmPatches(noises, garden ? [...fields, garden] : fields, [
      ...(pen ? [{ rect: pen, wobble: 0.9 }] : []),
      ...buildings.filter((building) => building.use !== "house").map((building) => ({ rect: grownRect(building.rect, 0.05), wobble: 0 })),
    ]),
  };
  const { ground } = drawOutdoorGround(plan);

  // Os prédios no mapa: regiões, chão, portas, móveis e paredes.
  const regions = new Int16Array(cols * rows);
  const isIndoors = new CellGrid(cols, rows);
  const doorKeys = new Set<string>();
  const places: TavernPlace[] = [];
  const rails: Omit<Wall, "id">[] = [];
  const barnRegions = new Set<number>();
  for (const { use, rect, plan: inner, firstRegion } of buildings) {
    for (let row = 0; row < rect.height; row++)
      for (let col = 0; col < rect.width; col++) {
        const room = inner.cells[row * rect.width + col];
        if (room === 0) continue;
        regions[(rect.row + row) * cols + rect.col + col] = firstRegion + room - 1;
        isIndoors.set(rect.col + col, rect.row + row, true);
        paths.set(rect.col + col, rect.row + row, false);
        ground.set(rect.col + col, rect.row + row, use === "house" ? "plank" : "packedEarth");
        if (use !== "house") barnRegions.add(firstRegion + room - 1);
      }
    const moved = (cell: { col: number; row: number }) => ({ col: rect.col + cell.col, row: rect.row + cell.row });
    for (const door of inner.doors) doorKeys.add(edgeKey(moved(door.first), moved(door.second)));
    for (const place of inner.places) places.push({ ...place, ...moved(place) });
    for (const rail of inner.rails) rails.push({ from: moved(rail.from), to: moved(rail.to), style: "fence" });
  }
  const windowKeys = pickWindows(createRandom((seed ^ WINDOW_SEED_MIX) >>> 0), regions, doorKeys, places, cols, rows);
  const solidWalls = buildRoomWalls(regions, doorKeys, new Set(), windowKeys, cols, rows);
  const stoneHouse = random.chance(0.3);
  if (stoneHouse && house) for (const wall of solidWalls) if (onRect(house.rect, wall)) wall.style = "stone";
  const walls: Omit<Wall, "id">[] = [
    ...solidWalls,
    ...rails,
    ...(garden ? fenceAround(grownRect(garden, 0.7), homeAt, 1.2, false) : []),
    ...(pen ? fenceAround(pen, arenaMiddle, 1.5, true) : []),
    ...fenceFields(
      random,
      fields,
      [garden, pen, ...buildings.map((building) => building.rect)].filter((rect) => rect !== null),
    ),
  ];

  const walkable = new CellGrid(cols, rows);
  walkable.fillRect(0, 0, cols, rows);
  const placed = walls.map((wall, index): Wall => ({ ...wall, id: `gen${index}` }));
  const furnishRandom = createRandom((seed ^ FURNISH_SEED_MIX) >>> 0);
  const obstacles: Obstacle[] = [];
  const torches: Omit<MapTorch, "id">[] = [];
  const placer = createPropPlacer(furnishRandom, placed, walkable, arena, obstacles);
  hangLanterns(buildings, placed, torches, obstacles);
  furnishPlaces(furnishRandom, placer, places, COTTAGE_FURNITURE, { walkable, walls: placed, torches, obstacles });
  for (const { rect, plan: inner } of buildings)
    for (const piece of inner.pieces) placer.place(piece.kind, rect.col + piece.col, rect.row + piece.row, piece.rotation, 0.95);
  const light = new LightGrid(solidWalls, cols, rows, walkable);
  const barnAreas = new Set<number>();
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) if (barnRegions.has(regions[row * cols + col])) barnAreas.add(light.areaAt(col, row));
  const lit = torches.length;
  lightRooms(light, placed, placer.props, torches, {
    inside: (col, row) => regions[row * cols + col] !== OUTSIDE,
    // Nada de fogo aberto perto do feno: no celeiro e no barracão, lanterna.
    floorLight: (area, cells) => (barnAreas.has(area) ? "lantern" : cells >= 30 ? "candelabra" : "oilLamp"),
    sconces: (area) => !barnAreas.has(area),
  });
  for (const torch of torches.slice(lit)) obstacles.push({ x: torch.col, y: torch.row, radius: 0.4 });

  // Fora: a horta, o curral e os campos; depois o terreiro, as árvores e os enfeites no que sobrou.
  if (garden) plantGarden(random, placer, garden);
  if (pen) furnishPen(random, placer, pen);
  plantFields(random, placer, fields, vertical, levels.clutter > 0);
  const outside = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) outside.set(col, row, !isIndoors.get(col, row) && !paths.get(col, row) && !inRect(arenaRect, col + 0.5, row + 0.5));
  furnishYard(
    random,
    placer.on(outside),
    size,
    levels.clutter,
    arenaRect,
    [garden, pen, ...fields].filter((rect) => rect !== null),
    buildings,
    isIndoors,
  );
  placeRoadside(random, placer.on(outside), road, junction, roadBelow);

  const groves = pickGroves(random, taken, size, levels.trees);
  const hedgeSide = random.int(0, 1);
  const woods = (x: number, y: number): number => {
    if (taken.get(Math.floor(x), Math.floor(y))) return 0;
    for (const grove of groves) {
      const edge = grove.radius + (fractalNoise(noises.grove, x, y, { octaves: 2, scale: 0.4 }) - 0.5) * 1.6;
      if (squaredDistance(grove, { x, y }) < edge * edge) return 0.85;
    }
    // A divisa: uma linha de árvores no lado longe da estrada e num dos lados curtos.
    const fromBack = roadBelow ? y : rows - y;
    const fromSide = hedgeSide === 0 ? x : cols - x;
    return Math.min(fromBack, fromSide) < HEDGEROW_WIDTH ? HEDGEROW_DENSITY[levels.trees] : 0;
  };
  // `on(outside)`: a planta da beira é puxada para dentro da moldura e não pode cair na estrada.
  plantGroves(random, placer.on(outside), { cols, rows, density: woods, entries: FARM_GROVE, budget: GROVE_BUDGETS[size][levels.trees], attemptsPerCell: 3 });
  const area = { cols, rows, woods, paths: taken, arena, arenaFriendly: new Set<PropKind>() };
  scatterClutter(random, placer.on(outside), area, FARM_CLUTTER, Math.round((cols * rows * CLUTTER_GROUPS_PER_100[levels.clutter]) / 100));

  const scene: GeneratedScene = {
    cols,
    rows,
    frameStyle: "wood",
    wallStyle: "wood",
    indoor: false,
    terrain: {},
    floors: {},
    relief: {},
    walls,
    torches,
    props: placer.props,
    stairs: [],
    bridges: [],
    currents: [],
    walkable,
    ground,
    arena,
    paths,
    places,
  };
  if (detail === "full") {
    scene.terrain = paintOutdoorGround(plan);
    scene.floors = paintHouseFloor(house, cols, rows);
    scene.relief = raiseHills(noises.hills, grownCells(taken), HILL_CUT);
  }
  return scene;
}

const clampTo = (value: number, lowest: number, highest: number) => Math.min(highest, Math.max(lowest, value));

/** O terreiro: a área de luta e mais uma casa em volta, com os cantos arredondados. */
function roundedYard(arena: Rect): Trail {
  const inner = grownRect(arena, 1 - YARD_CORNER);
  const [left, top, right, bottom] = [inner.col, inner.row, inner.col + inner.width, inner.row + inner.height];
  const corners: PlanePoint[] = [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
    { x: left, y: top },
  ];
  return { points: corners, halfWidth: YARD_CORNER, kind: "packedEarth", marksPath: false };
}

/** O meio da porta da frente, no mapa. */
function frontDoor({ rect, plan }: Building): PlanePoint {
  return { x: rect.col + plan.front.x, y: rect.row + plan.front.y };
}

/** A parede (nas linhas da grade) é do prédio que ocupa este retângulo? */
function onRect(rect: Rect, wall: Omit<Wall, "id">): boolean {
  return inRect(rect, wall.from.col, wall.from.row) && inRect(rect, wall.to.col, wall.to.row);
}

/** Uma lanterna do lado de fora de cada porta da frente, encostada na parede. */
function hangLanterns(buildings: readonly Building[], walls: Wall[], torches: Omit<MapTorch, "id">[], obstacles: Obstacle[]) {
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

/**
 * As manchas da fazenda: a terra escura das plantações, com a beira torta, a terra batida (o curral, pisado, e o chão do
 * celeiro) e, no resto, grama com manchas secas.
 */
function farmPatches(noises: OutdoorNoises, soil: readonly Rect[], packed: readonly { rect: Rect; wobble: number }[]): LandPatches {
  return (x, y) => {
    const wander = (fractalNoise(noises.dirt, x, y, { octaves: 2, scale: 0.7 }) - 0.5) * 2;
    const dirtDark = soil.reduce((most, rect) => Math.max(most, blendAcross(insideBy(rect, x, y) + SOIL_REACH + wander * SOIL_WOBBLE, 0, SOIL_BLEND)), 0);
    const trodden = packed.reduce(
      (most, { rect, wobble }) => Math.max(most, blendAcross(insideBy(rect, x, y) + Math.min(0, wander - 0.4) * wobble, 0, wobble > 0 ? 0.35 : 0.1)),
      0,
    );
    const packedEarth = (1 - dirtDark) * trodden + dirtDark * (1 - SOIL_DARKNESS);
    const { grassDry } = patchWeights(noises, FARM_MIX, x, y);
    const meadow = (1 - dirtDark) * (1 - trodden);
    return [
      { kind: "dirtDark", weight: dirtDark * SOIL_DARKNESS },
      { kind: "packedEarth", weight: packedEarth },
      { kind: "grassDry", weight: meadow * grassDry },
      { kind: "grass", weight: meadow * (1 - grassDry) },
    ];
  };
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
function plantFields(random: Random, placer: PropPlacer, fields: readonly Field[], vertical: boolean, withScarecrow: boolean) {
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

/** A horta: linhas de repolho e de abóbora, em faixas deitadas, com uma ou outra falha. */
function plantGarden(random: Random, placer: PropPlacer, garden: Rect) {
  const cabbagesFirst = random.int(0, 1);
  // Duas sementes de cada desenho (o repolho é a par, a abóbora a ímpar).
  const seeds = [0, 1].map((variant) => [0, 1].map(() => random.int(0, 497) * 2 + variant));
  for (let line = 0; line < garden.height; line++)
    for (let strip = 0; strip < Math.floor(garden.width / 2); strip++) {
      if (random.chance(0.08)) continue;
      const variant = (cabbagesFirst + line) % 2;
      placer.place("vegetables", garden.col + strip * 2 + 1, garden.row + line + 0.5, 0, 1, { exactSize: true, seed: random.pick(seeds[variant]) });
    }
}

/** O curral: cochos encostados na cerca de trás e feno num canto; o meio fica livre para os animais do mestre. */
function furnishPen(random: Random, placer: PropPlacer, pen: Rect) {
  placer.place("trough", pen.col + pen.width / 2 - (pen.width >= 5 ? 1 : 0), pen.row + 0.8, 0);
  if (pen.width >= 5) placer.place("trough", pen.col + pen.width / 2 + 1, pen.row + 0.8, 0);
  const left = random.chance(0.5);
  placer.place(random.chance(0.5) ? "haystack" : "hayBales", left ? pen.col + 1.1 : pen.col + pen.width - 1.1, pen.row + pen.height - 1.1);
}

/**
 * Em volta do terreiro, fora da área de luta e das passagens: o poço, a carroça e as coisas de trabalho (feno, barris,
 * sacos, lenha), as miúdas encostadas nos prédios.
 */
function furnishYard(
  random: Random,
  placer: PropPlacer,
  size: SizeId,
  clutter: Level,
  arena: Rect,
  keepOff: readonly Rect[],
  buildings: readonly Building[],
  isIndoors: CellGrid,
) {
  const byTheWall = grownCells(isIndoors);
  const ring: PlanePoint[] = [];
  const wallSide: PlanePoint[] = [];
  const yardEdge = grownRect(arena, 3);
  for (let row = 0; row < isIndoors.rows; row++)
    for (let col = 0; col < isIndoors.cols; col++) {
      const at = { x: col + 0.5, y: row + 0.5 };
      if (isIndoors.get(col, row) || inRect(arena, at.x, at.y)) continue;
      // Longe da horta, do curral e dos campos: nada em cima da cerca nem na abertura dela.
      if (keepOff.some((rect) => inRect(grownRect(rect, 1.3), at.x, at.y))) continue;
      const nearBuilding = buildings.some((building) => inRect(grownRect(building.rect, 1), at.x, at.y));
      if (byTheWall.get(col, row) && nearBuilding) wallSide.push(at);
      else if (inRect(yardEdge, at.x, at.y)) ring.push(at);
    }
  const placeOn = (kind: PropKind, spots: readonly PlanePoint[], rotation?: number): boolean => {
    for (let tries = 0; tries < 30 && spots.length > 0; tries++) {
      const spot = random.pick(spots);
      const x = spot.x + (random.next() - 0.5) * 0.4;
      const y = spot.y + (random.next() - 0.5) * 0.4;
      if (!inRect(grownRect(arena, 0.4), x, y) && placer.place(kind, x, y, rotation)) return true;
    }
    return false;
  };
  placeOn("well", ring, 0);
  if (clutter > 0 || random.chance(0.5)) placeOn("cart", ring);
  const things = YARD_THINGS[clutter] + (size === "large" ? 2 : 0);
  const total = YARD_KINDS.reduce((sum, entry) => sum + entry.weight, 0);
  for (let index = 0; index < things; index++) {
    let roll = random.next() * total;
    const { kind } = YARD_KINDS.find((entry) => (roll -= entry.weight) < 0) ?? YARD_KINDS[0];
    // Encostado na parede só o que é pequeno: o feno e as tábuas subiriam nela.
    const loose = kind !== "barrel" && kind !== "sacks" && kind !== "crate";
    if (loose || !random.chance(0.75)) placeOn(kind, ring);
    else if (kind === "barrel" && wallSide.length > 0) {
      const corner = random.pick(wallSide);
      placeCluster(random, placer, kind, corner.x, corner.y, random.int(2, 3), 0.7);
    } else placeOn(kind, wallSide);
  }
}

/** A placa na beira da estrada, do lado da entrada. */
function placeRoadside(random: Random, placer: PropPlacer, road: Trail, junction: PlanePoint, roadBelow: boolean) {
  const index = road.points.indexOf(junction);
  const inward = roadBelow ? -1 : 1;
  for (const step of random.chance(0.5) ? [3, -3, 4, -4, 5, -5] : [-3, 3, -4, 4, -5, 5]) {
    const point = road.points[clampTo(index + step, 0, road.points.length - 1)];
    const next = road.points[clampTo(index + step + 1, 0, road.points.length - 1)];
    if (placer.place("signpost", point.x, point.y + inward * (ROAD_HALF_WIDTH + 1.1), compassDegrees(next.x - point.x, 0) % 180)) return;
  }
}

/** Os bosquetes no que sobrou, de preferência nos cantos do mapa. */
function pickGroves(random: Random, taken: CellGrid, size: SizeId, level: Level): (PlanePoint & { radius: number })[] {
  const groves: (PlanePoint & { radius: number })[] = [];
  const count = random.int(...GROVE_COUNTS[size][level]);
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

/** As tábuas da casa (o celeiro e o barracão têm chão de terra batida, do terreno). */
function paintHouseFloor(house: Building | undefined, cols: number, rows: number): FloorChunks {
  const floors: FloorChunks = {};
  if (!house) return floors;
  const { rect, plan } = house;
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
  return floors;
}
