import { paintFloor, type FloorChunks, type FloorMaterial } from "../floor";
import { PROP_DEFAULTS, type MapTorch, type PropKind, type Wall } from "../types";
import { buildRoomWalls, furnishPlaces, LightGrid, lightRooms, OUTSIDE, pickWindows } from "./building";
import { buildCityWall, MOAT_DRY, MOAT_NONE, paveCityWall, RAMPARTS_FORTIFIED, WALL_DEPTH, type CityWall } from "./cityWall";
import { COTTAGE_FURNITURE, planCottage, planHut, planTownhouse, turnPlan, type QuarterTurns } from "./cottage";
import { farmFences, farmSoil, farmYards, furnishFarmstead, planFarmstead } from "./farmstead";
import { CellGrid } from "./grid";
import { GROUND_WALKABLE } from "./ground";
import {
  clampTo,
  findSpot,
  grownRect,
  hangLanterns,
  inRect,
  insideBy,
  mapBuildings,
  markRect,
  middleOf,
  onRect,
  paintHouseFloor,
  pickGroves,
  plantFields,
  soilCover,
  squaredDistance,
  type PlacedBuilding,
  type Rect,
} from "./homestead";
import { fractalNoise } from "./noise";
import type { Level } from "./options";
import {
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
  type OutdoorGroundPlan,
  type PlanePoint,
  type Trail,
} from "./outdoor";
import { createPropPlacer, placeCluster, PROP_SEED_COUNT, type Obstacle, type PropPlacer } from "./placement";
import { blendAcross, squaredDistanceToSegment } from "./planeMath";
import { createRandom, type Random } from "./random";
import type { GeneratedScene, SceneDetail } from "./scene";
import {
  fillWithRoofs,
  furnishCorner,
  hangRoofLanterns,
  lightCorners,
  placeOnStreet,
  planCargo,
  planGarden,
  planGuardPost,
  planHayCorner,
  planMarket,
  planWell,
  planWoodpile,
  settleCorner,
  streetDistances,
  type Corner,
  type CornerPlan,
  type RoofLot,
  type StreetBuilding,
  type StreetSpace,
  type TownMood,
} from "./town";
import { bridgeCells, createWaterNoise, type WaterPlan } from "./waterGen";

/**
 * Portões da cidade (B-68, docs/design/gerador.md): a muralha corta o mapa em dois, com a beirada da cidade de um lado
 * (a rua calçada, telhados, a feira e o posto da guarda) e o campo do outro, com uma fazendinha. A estrada vai de uma
 * borda curta à outra e passa pelo portão e pela ponte do fosso; a área de luta fica do lado de fora, em cima dela. A
 * semente sorteia uma cidade de comércio ou uma rural. A muralha é de `cityWall.ts`, as peças da cidade de `town.ts` e a
 * fazendinha de `farmstead.ts`. Cena aberta: a luz segue a hora, e de noite o portão é o ponto claro.
 */

type SizeId = "small" | "medium" | "large";

export interface GatesLevels {
  ramparts: Level;
  moat: Level;
  houses: Level;
  clutter: Level;
}

const ARENA_SIDE: Record<SizeId, number> = { small: 6, medium: 8, large: 8 };
/** Colunas da cidade (menor e maior) e do fosso. */
const CITY_COLS: Record<SizeId, readonly [number, number]> = { small: [12, 12], medium: [19, 20], large: [25, 27] };
const MOAT_COLS: Record<SizeId, number> = { small: 2, medium: 3, large: 3 };
/** A primeira linha da passagem: perto do meio, com folga. */
const GATE_ROW: Record<SizeId, readonly [number, number]> = { small: [8, 9], medium: [12, 15], large: [16, 21] };
const GATE_TOWER: Record<SizeId, 3 | 4> = { small: 3, medium: 4, large: 4 };
/** Casas que a escada avança na cidade: no pequeno, mais curta, para caber a casa ao lado. */
const STAIR_LENGTH: Record<SizeId, number> = { small: 3, medium: 4, large: 4 };
const SIDE_TOWERS: Record<SizeId, number> = { small: 0, medium: 1, large: 2 };
/** O largo atrás do portão: o lado (0 = só a estrada) e quanto o canto dele é redondo. */
const PLAZA_SIDE: Record<SizeId, number> = { small: 0, medium: 6, large: 6 };
const PLAZA_CORNER = 2.4;

const ROAD_HALF_WIDTH = 1.5;
/** Quanto a estrada serpenteia longe do portão, na cidade e fora (casas). */
const CITY_WOBBLE: Record<SizeId, number> = { small: 0.3, medium: 0.9, large: 1.6 };
const FIELD_WOBBLE: Record<SizeId, number> = { small: 0.5, medium: 1.6, large: 2.6 };
const ALLEY_HALF_WIDTH = 0.8;

/** Casas em que se entra, fora a da guarda; as outras são só telhado, tantas por nível de *Casas* (as que couberem). */
const OPEN_HOUSES: Record<SizeId, number> = { small: 0, medium: 1, large: 1 };
const ROOF_COUNTS: Record<SizeId, readonly number[]> = { small: [1, 2, 3], medium: [3, 5, 9], large: [6, 11, 18] };
/** Telhados com lanterna na porta. */
const ROOF_LANTERNS: Record<SizeId, number> = { small: 1, medium: 3, large: 6 };
const RURAL_CHANCE = 0.4;
/** Parte dos telhados que a cidade rural tem (no pequeno, todos: já são poucos). */
const RURAL_ROOFS = 0.65;
/** Na rural, casas calçadas a partir do portão ou do largo; na de comércio, a rua inteira. */
const RURAL_PAVING = 4;
/** O pincel do calçamento, um pouco mais estreito que a terra batida: ela aparece na beira, entre as pedras. */
const PAVING_HALF_WIDTH = 1.45;
const BRUSH_STEP = 0.5;
/** Linhas de terra entre a feira e a rua que o calçamento da feira ainda cobre. */
const MARKET_REACH = 3;
const STONE_HOUSE_CHANCE = 0.3;

const TOWN_MIX = { dry: 0.6, dirt: 1 };
/** Acima disto no ruído, o chão da cidade é terra pisada. */
const TRODDEN_CUT = 0.5;
const SOIL_DARKNESS = 0.6;

/** Barracas da feira por nível de *Decorações*, e os outros cantinhos com assunto. */
const STALLS: Record<SizeId, readonly number[]> = { small: [1, 1, 2], medium: [1, 3, 4], large: [2, 4, 6] };
const CARGOES: Record<SizeId, readonly number[]> = { small: [0, 1, 1], medium: [1, 1, 1], large: [1, 2, 3] };
const GUARD_POSTS: Record<SizeId, readonly number[]> = { small: [0, 0, 1], medium: [0, 1, 1], large: [0, 1, 1] };
const WELLS: Record<SizeId, readonly number[]> = { small: [0, 0, 0], medium: [0, 1, 1], large: [0, 1, 1] };
const WOODPILES: Record<SizeId, readonly number[]> = { small: [0, 1, 2], medium: [1, 2, 4], large: [1, 3, 6] };
const GARDENS: Record<SizeId, readonly number[]> = { small: [0, 1, 1], medium: [0, 1, 2], large: [1, 2, 4] };
/** Feno e cocho, só na cidade rural. */
const HAY_CORNERS: Record<SizeId, readonly number[]> = { small: [0, 0, 1], medium: [0, 1, 2], large: [0, 2, 3] };
const STREET_BANNERS: Record<SizeId, readonly number[]> = { small: [0, 1, 2], medium: [0, 2, 4], large: [1, 3, 6] };
/** Montes soltos de barris e caixotes, encostados nas casas. */
const HEAPS: Record<SizeId, readonly number[]> = { small: [0, 1, 2], medium: [1, 2, 4], large: [1, 3, 6] };
const HEAP_KINDS: readonly PropKind[] = ["barrel", "barrel", "crate", "sacks", "crates"];
/** Poucas sementes por objeto novo: cada desenho é preparado uma vez só. */
const STALL_SEEDS = 4;

const GROVE_COUNTS: Record<SizeId, readonly (readonly [number, number])[]> = {
  small: [
    [1, 1],
    [1, 2],
    [2, 3],
  ],
  medium: [
    [1, 2],
    [2, 3],
    [4, 5],
  ],
  large: [
    [2, 3],
    [4, 5],
    [6, 8],
  ],
};
const GROVE_BUDGETS: Record<SizeId, readonly number[]> = { small: [8, 16, 28], medium: [16, 34, 60], large: [26, 55, 95] };
const OUTSKIRTS_GROVE: readonly GroveEntry[] = [
  { kind: "tree", weight: 6, room: 0.8, scale: [0.9, 1.3] },
  { kind: "pine", weight: 1, room: 0.65, scale: [0.85, 1.15] },
  { kind: "bush", weight: 3, room: 0.4, scale: [0.8, 1.25] },
];
const CLUTTER_GROUPS_PER_100: readonly number[] = [0.7, 1.4, 2.4];
const GATES_CLUTTER: readonly ClutterEntry[] = [
  { kind: "tallGrass", weight: 4, count: [2, 5], spread: 1.7, spot: "open" },
  { kind: "flowers", weight: 2, count: [2, 4], spread: 1.4, spot: "open" },
  { kind: "bush", weight: 1.4, count: [1, 2], spread: 1, spot: "edge" },
  { kind: "stones", weight: 1, count: [1, 3], spread: 1, spot: "anywhere" },
  { kind: "stump", weight: 0.4, count: [1, 1], spread: 0.6, spot: "edge" },
];
const HILL_CUT = 0.62;
/** Casas livres entre a muralha e a fazendinha. */
const FARM_FROM_WALL = 5;

const FURNISH_SEED_MIX = 0x2f6b13d5;
const WINDOW_SEED_MIX = 0x71c94e07;

interface OpenHouse extends StreetBuilding {
  guard: boolean;
}

/** A casa da guarda ao lado do portão e, no médio e no grande, uma casa aberta do outro lado da rua. */
function openHouses(random: Random, size: SizeId, space: StreetSpace, cityWall: CityWall): OpenHouse[] {
  const { taken } = space;
  const houses: OpenHouse[] = [];
  let region = 1;
  const settle = (placed: Omit<StreetBuilding, "firstRegion"> | null, guard: boolean): boolean => {
    if (!placed) return false;
    houses.push({ ...placed, guard, firstRegion: region });
    region += placed.plan.rooms;
    markRect(taken, grownRect(placed.rect, 1));
    markRect(taken, placed.alley);
    return true;
  };
  const gate: PlanePoint = { x: middleOf(cityWall.passage).x, y: cityWall.gateMiddle };
  const guardSides: readonly QuarterTurns[] = random.chance(0.5) ? [0, 2] : [2, 0];
  const guardTurns = guardSides.find((turns) =>
    settle(
      placeOnStreet(random, space, turnPlan(planHut(random, turns), turns), (rect, length) => Math.sqrt(squaredDistance(middleOf(rect), gate)) + length),
      true,
    ),
  );
  const across: QuarterTurns = guardTurns === 0 ? 2 : 0;
  for (let index = 0; index < OPEN_HOUSES[size]; index++) {
    // Perto da rua, para a passagem ser curta, e longe do portão, onde ficam a guarda e as escadas.
    const score = (rect: Rect, length: number) => length * 1.5 - Math.abs(middleOf(rect).x - gate.x) * 0.4;
    for (const side of [across, guardTurns ?? 2]) {
      const plans = size === "large" ? [planCottage(random, random.chance(0.5) ? 3 : 2, false, side)] : [];
      plans.push(planTownhouse(random, size !== "large", side), planHut(random, side));
      if (plans.some((plan) => settle(placeOnStreet(random, space, turnPlan(plan, side), score), false))) break;
    }
  }
  return houses;
}

const away = (rect: Rect, from: PlanePoint) => Math.sqrt(squaredDistance(middleOf(rect), from));
/** A distância da rua até o lado do cantinho mais perto dela. */
const cornerReach = (fromStreet: (col: number, row: number) => number, rect: Rect) =>
  Math.min(fromStreet(middleOf(rect).x, rect.row - 1), fromStreet(middleOf(rect).x, rect.row + rect.height));

const PILLORY: CornerPlan = { width: 2, height: 2, pieces: [{ kind: "pillory", x: 1, y: 1, rotation: 0 }] };

/** Os cantinhos do largo, antes dos telhados: a feira, o tronco e o poço. */
function planPlazaCorners(random: Random, size: SizeId, clutter: Level, mood: TownMood, space: StreetSpace, heart: PlanePoint): Corner[] {
  const { taken: busy, street } = space;
  const corners: Corner[] = [];
  const fromStreet = streetDistances(street);
  const reach = (rect: Rect) => cornerReach(fromStreet, rect);
  const settle = (plan: CornerPlan, score: (rect: Rect) => number): boolean => {
    const corner = settleCorner(random, busy, plan, score);
    if (corner) corners.push(corner);
    return corner !== null;
  };
  const stallSeeds = Array.from({ length: STALL_SEEDS }, () => random.int(0, PROP_SEED_COUNT - 1));
  const stalls = mood === "rural" ? Math.max(1, STALLS[size][clutter] - 1) : STALLS[size][clutter];
  // A feira inteira na beira da rua; sem lugar, uma menor; a última barraca, onde der.
  for (let count = stalls; count > 0; count--) {
    const farthest = count > 1 ? MARKET_REACH : Infinity;
    if (settle(planMarket(random, count, stallSeeds), (rect) => (reach(rect) > farthest ? Infinity : reach(rect) * 2 + away(rect, heart) * 0.8))) break;
  }
  // No pequeno o tronco vem depois dos telhados, que têm pouco lugar.
  if (clutter > 0 && size !== "small") settle(PILLORY, (rect) => reach(rect) * 2 + away(rect, heart) * 0.5);
  for (let index = 0; index < WELLS[size][clutter]; index++) settle(planWell(), (rect) => reach(rect) * 1.5 + away(rect, heart) * 0.3);
  return corners;
}

/** O posto da guarda, junto do portão. */
function planGuardPosts(random: Random, count: number, { taken: busy, street }: StreetSpace, gate: PlanePoint): Corner[] {
  const fromStreet = streetDistances(street);
  const score = (rect: Rect) => cornerReach(fromStreet, rect) * 0.8 + away(rect, gate);
  return Array.from({ length: count }, () => settleCorner(random, busy, planGuardPost(random), score)).filter((corner) => corner !== null);
}

/** As cargas chegando: a primeira perto do portão, as outras rua adentro. */
function planCargoes(random: Random, count: number, { taken: busy, street }: StreetSpace, gate: PlanePoint): Corner[] {
  const fromStreet = streetDistances(street);
  return Array.from({ length: count }, (_, index) =>
    settleCorner(random, busy, planCargo(random), (rect) => cornerReach(fromStreet, rect) * 2 + away(rect, gate) * (index === 0 ? 0.2 : -0.1)),
  ).filter((corner) => corner !== null);
}

/** Os cantinhos de quintal atrás das casas (lenha, horta, feno), longe da rua e uns dos outros. */
function settleYards(random: Random, plans: readonly CornerPlan[], { taken: busy, street }: StreetSpace, roofs: readonly RoofLot[]): Corner[] {
  const fromStreet = streetDistances(street);
  const corners: Corner[] = [];
  for (const plan of plans) {
    const corner = settleCorner(random, busy, plan, (rect) => {
      const middle = middleOf(rect);
      const nearest = roofs.reduce((least, { lot }) => Math.min(least, Math.max(0, -insideBy(lot, middle.x, middle.y))), 12);
      const crowd = corners.reduce((most, other) => Math.max(most, 6 - Math.sqrt(squaredDistance(middleOf(other.rect), middle))), 0);
      return nearest * 1.5 - Math.min(8, fromStreet(middle.x, middle.y)) * (roofs.length > 0 ? 0.6 : 1.5) + crowd;
    });
    if (corner) corners.push(corner);
  }
  return corners;
}

/** Um quadrado de terra batida com os cantos redondos (não conta como estrada). */
function roundedGround(square: Rect): Trail {
  const inner = grownRect(square, 0.6 - PLAZA_CORNER);
  const [left, top, right, bottom] = [inner.col, inner.row, inner.col + inner.width, inner.row + inner.height];
  const corners: PlanePoint[] = [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
    { x: left, y: top },
  ];
  return { points: corners, halfWidth: PLAZA_CORNER, kind: "packedEarth", marksPath: false };
}

export function generateGates(seed: number, size: SizeId, cols: number, rows: number, levels: GatesLevels, detail: SceneDetail): GeneratedScene {
  const random = createRandom(seed);
  const noises = createOutdoorNoises(seed);
  const base = random.int(...CITY_COLS[size]);
  const moatWidth = levels.moat === MOAT_NONE ? 0 : MOAT_COLS[size];
  const cityWall = buildCityWall({
    cols,
    rows,
    outward: random.chance(0.5) ? 1 : -1,
    base,
    gateRow: random.int(...GATE_ROW[size]),
    gateTower: GATE_TOWER[size],
    sideTowers: levels.ramparts === RAMPARTS_FORTIFIED ? SIDE_TOWERS[size] : 0,
    stairLength: STAIR_LENGTH[size],
    ramparts: levels.ramparts,
    moat: levels.moat,
    moatWidth,
  });
  const { xAt, rectAt, gateMiddle } = cityWall;
  const back = base + WALL_DEPTH - GATE_TOWER[size];
  const fieldFrom = base + WALL_DEPTH + moatWidth;
  /** Casas para fora a partir da borda da cidade. */
  const outwardOf = (x: number) => (xAt(0) === 0 ? x : cols - x);

  // A área de luta em cima da estrada, logo depois da ponte, e o largo atrás do portão.
  const side = ARENA_SIDE[size];
  const centered = (length: number) => clampTo(Math.round(gateMiddle - length / 2), 1, rows - length - 1);
  const arenaRect = rectAt(fieldFrom + 1, fieldFrom + 1 + side, centered(side), side);
  const arena = { col: arenaRect.col, row: arenaRect.row, side };
  const plazaSide = PLAZA_SIDE[size];
  const plaza = plazaSide > 0 ? rectAt(back - 1 - plazaSide, back - 1, centered(plazaSide), plazaSide) : null;

  // A estrada: reta no portão, na ponte e na área de luta; serpenteia longe deles, até as duas bordas curtas.
  const straightTo = plaza ? back - 1 - plazaSide : back - 3;
  const awayRow = (reach: number) => clampTo(gateMiddle + (random.next() * 2 - 1) * reach, 4, rows - 4);
  const road = (points: PlanePoint[]): Trail => ({ points, halfWidth: ROAD_HALF_WIDTH, kind: "packedEarth" });
  const cityRoad = road([
    { x: xAt(back + 1), y: gateMiddle },
    ...trailLine(noises.trail, { x: xAt(straightTo), y: gateMiddle }, { x: xAt(-1), y: awayRow(size === "small" ? 0.5 : 2) }, CITY_WOBBLE[size]),
  ]);
  const fieldRoad = road([
    { x: xAt(fieldFrom + (moatWidth > 0 ? 1.4 : -1)), y: gateMiddle },
    ...trailLine(noises.trail, { x: xAt(fieldFrom + 1 + side), y: gateMiddle }, { x: xAt(cols + 1), y: awayRow(size === "small" ? 2 : 5) }, FIELD_WOBBLE[size]),
  ]);
  const plazaGround = plaza ? [roundedGround(plaza)] : [];

  // O que já está tomado, e as passagens onde nada se põe.
  const mood: TownMood = random.chance(RURAL_CHANCE) ? "rural" : "trade";
  const taken = new CellGrid(cols, rows);
  const paths = new CellGrid(cols, rows);
  const street = new CellGrid(cols, rows);
  const coverCells = (trail: Trail, targets: readonly CellGrid[], atLeast: number) => {
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++)
        if (trailCover(trail, noises.trail, col + 0.5, row + 0.5) >= atLeast) for (const target of targets) target.set(col, row, true);
  };
  coverCells(cityRoad, [taken, paths], 0.05);
  coverCells(fieldRoad, [taken, paths], 0.05);
  coverCells(cityRoad, [street], 0.5);
  for (const patch of plazaGround) coverCells(patch, [taken], 0.05);
  if (plaza) for (const grid of [taken, street]) markRect(grid, plaza);
  markRect(taken, arenaRect);
  // Da casa atrás da muralha até a beira de fora do fosso, com uma casa de folga de cada lado.
  markRect(taken, rectAt(back - 1, fieldFrom + 1, 0, rows));
  markRect(paths, cityWall.passage);
  for (const rect of cityWall.stairRects) {
    for (const grid of [taken, paths]) markRect(grid, rect);
  }
  const bridgeDeck = cityWall.bridge ? bridgeCells(cityWall.bridge, cols, rows) : null;
  const inTown = new CellGrid(cols, rows);
  markRect(inTown, rectAt(0, back - 1, 0, rows));
  const townTaken = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) townTaken.set(col, row, taken.get(col, row) || !inTown.get(col, row));
  const townSpace: StreetSpace = { taken: townTaken, street };
  // Os telhados e os cantinhos não encostam no lado da escada, que desce até a rua.
  for (const rect of cityWall.stairRects) markRect(townTaken, { ...rect, row: rect.row - 1, height: rect.height + 2 });
  const openTown = openHouses(random, size, townSpace, cityWall);
  const gate: PlanePoint = { x: middleOf(cityWall.passage).x, y: gateMiddle };
  const streetCorners = planPlazaCorners(random, size, levels.clutter, mood, townSpace, plaza ? middleOf(plaza) : gate);
  // No grande sobra lugar. Nos outros, a guarda vem depois dos telhados, senão toma o lugar deles; no pequeno, a carga também.
  const [posts, cargoes] = [GUARD_POSTS[size][levels.clutter], CARGOES[size][levels.clutter]];
  if (size === "large") streetCorners.push(...planGuardPosts(random, posts, townSpace, gate));
  if (size !== "small") streetCorners.push(...planCargoes(random, cargoes, townSpace, gate));
  // A cidade rural reserva a horta e o feno antes das casas, senão eles não cabem e ela fica igual à outra; no pequeno, as
  // casas primeiro.
  const rustic =
    mood === "rural" && levels.clutter > 0
      ? [planGarden(random), ...Array.from({ length: HAY_CORNERS[size][levels.clutter] }, () => planHayCorner(random))]
      : [];
  const farmCorners = size === "small" ? [] : settleYards(random, rustic, townSpace, []);
  const roofCount = Math.round(ROOF_COUNTS[size][levels.houses] * (mood === "rural" && size !== "small" ? RURAL_ROOFS : 1));
  const townRoofs = fillWithRoofs(random, townSpace, roofCount, mood, size === "small");
  if (size !== "large") streetCorners.push(...planGuardPosts(random, posts, townSpace, gate));
  if (size === "small") {
    const fromStreet = streetDistances(street);
    const pillory = levels.clutter > 0 ? settleCorner(random, townTaken, PILLORY, (rect) => cornerReach(fromStreet, rect) * 2 + away(rect, gate) * 0.5) : null;
    streetCorners.push(...(pillory ? [pillory] : []), ...planCargoes(random, cargoes, townSpace, gate));
  }
  const yards = [
    ...(size === "small" ? rustic : []),
    ...Array.from({ length: GARDENS[size][levels.clutter] }, () => planGarden(random)),
    ...Array.from({ length: WOODPILES[size][levels.clutter] }, () => planWoodpile(random)),
  ];
  const yardCorners = [...farmCorners, ...settleYards(random, yards, townSpace, townRoofs)];
  const corners = [...streetCorners, ...yardCorners];
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) if (inTown.get(col, row) && townTaken.get(col, row)) taken.set(col, row, true);

  // A fazendinha do lado de fora, longe da muralha: o celeiro não pode encostar nela.
  const vertical = random.chance(0.35);
  const fieldStreet = new CellGrid(cols, rows);
  coverCells(fieldRoad, [fieldStreet], 0.5);
  const fieldTaken = new CellGrid(cols, rows);
  const wallShadow = rectAt(0, base + WALL_DEPTH + FARM_FROM_WALL, 0, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) fieldTaken.set(col, row, taken.get(col, row) || inRect(wallShadow, col + 0.5, row + 0.5));
  const farm = planFarmstead(random, size, levels.clutter, { taken: fieldTaken, street: fieldStreet }, vertical);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) if (fieldTaken.get(col, row) && !inRect(wallShadow, col + 0.5, row + 0.5)) taken.set(col, row, true);
  const roofs = farm.roof ? [...townRoofs, farm.roof] : townRoofs;
  const barn: OpenHouse[] = farm.barn ? [{ ...farm.barn, guard: false, firstRegion: openTown.reduce((next, { plan }) => next + plan.rooms, 1) }] : [];
  const buildings = [...openTown, ...barn];
  for (const building of buildings) markRect(paths, building.alley);
  const alleys = buildings.map(({ alley, plan }): Trail => {
    const x = alley.col + alley.width / 2;
    const [top, bottom] = [alley.row + 0.4, alley.row + alley.height + 0.4];
    return { points: plan.facing.y > 0 ? [{ x, y: top }, { x, y: bottom }] : [{ x, y: alley.row - 0.4 }, { x, y: bottom - 0.8 }], halfWidth: ALLEY_HALF_WIDTH + (alley.width - 1) / 2, kind: "packedEarth" }; // prettier-ignore
  });
  const market = streetCorners.find(({ plan: { pieces } }) => pieces.some((piece) => piece.kind === "marketStall"));
  // O calçamento: a rua inteira na cidade de comércio, com a feira; na rural, só o largo e o começo dela.
  const pavedFrom = mood === "trade" ? -1 : straightTo - RURAL_PAVING;
  const paving: Paving = {
    material: mood === "rural" || random.chance(0.35) ? "cobble" : "sett",
    street: cityRoad.points.filter((point) => outwardOf(point.x) >= pavedFrom),
    plaza: plaza ? roundedGround(plaza).points : null,
    market: market && mood === "trade" ? towardStreet(market.rect, street) : null,
  };

  // O chão: a terra pisada da cidade, a grama do campo, a terra das plantações e o fosso.
  const water: WaterPlan | undefined = cityWall.river
    ? { cols, rows, base: "land", rivers: [cityWall.river], coast: null, islands: [], noise: createWaterNoise(seed) }
    : undefined;
  const dryMoat = levels.moat === MOAT_DRY ? cityWall.moat : null;
  const soils = [...farmSoil(farm), ...yardCorners.filter((corner) => corner.plan.garden).map((corner) => corner.rect)];
  const packedYards = farmYards(farm);
  const plan: OutdoorGroundPlan = {
    cols,
    rows,
    noises,
    mix: TOWN_MIX,
    trails: [cityRoad, fieldRoad, ...plazaGround, ...alleys],
    water,
    land: (x, y) => {
      const soil = Math.max(soilCover(noises.dirt, soils, x, y), dryMoat ? blendAcross(insideMoat(dryMoat, x), 0, 0.2) : 0);
      // Pisado em manchas na cidade, e sempre ao pé da muralha.
      const u = outwardOf(x);
      const inCity = blendAcross(base + WALL_DEPTH - u, 0, 0.3);
      const nearWall = blendAcross(u - back + 0.9 + (fractalNoise(noises.dirt, x, y, { octaves: 2, scale: 0.35 }) - 0.5) * 3.5, 0, 0.3);
      const patches = blendAcross(fractalNoise(noises.dirt, x + 13.7, y, { octaves: 3, scale: 0.14 }), TRODDEN_CUT, 0.05);
      const inYard = packedYards.reduce((most, yard) => Math.max(most, blendAcross(insideBy(yard, x, y), 0, 0.35)), 0);
      const trodden = (1 - soil) * Math.max(inYard, inCity * Math.max(nearWall, patches));
      const meadow = 1 - soil - trodden;
      const { grassDry } = patchWeights(noises, TOWN_MIX, x, y);
      return [
        { kind: "dirtDark", weight: soil * SOIL_DARKNESS },
        { kind: "packedEarth", weight: trodden + soil * (1 - SOIL_DARKNESS) },
        { kind: "grassDry", weight: meadow * grassDry },
        { kind: "grass", weight: meadow * (1 - grassDry) },
      ];
    },
  };
  const { ground } = drawOutdoorGround(plan);
  const walkable = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) walkable.set(col, row, GROUND_WALKABLE[ground.get(col, row)] || !!bridgeDeck?.get(col, row));
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) if (onPaving(paving, col + 0.5, row + 0.5)) ground.set(col, row, "cobble");
  for (const rect of cityWall.paved) ground.fillRect(rect.col, rect.row, rect.width, rect.height, "flagstone");

  // As casas no mapa e as paredes, com a muralha.
  const { regions, isIndoors, doorKeys, places, rails } = mapBuildings(buildings, cols, rows);
  const inBarn = (col: number, row: number) => barn.some(({ rect }) => inRect(rect, col + 0.5, row + 0.5));
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) if (isIndoors.get(col, row)) ground.set(col, row, inBarn(col, row) ? "packedEarth" : "plank");
  const windowKeys = pickWindows(createRandom((seed ^ WINDOW_SEED_MIX) >>> 0), regions, doorKeys, places, cols, rows);
  const houseWalls = buildRoomWalls(regions, doorKeys, new Set(), windowKeys, cols, rows);
  for (const house of openTown) {
    const stone = random.chance(STONE_HOUSE_CHANCE);
    if (house.guard || stone) for (const wall of houseWalls) if (onRect(house.rect, wall)) wall.style = "stone";
  }
  const walls: Omit<Wall, "id">[] = [...cityWall.walls, ...houseWalls, ...rails, ...farmFences(farm)];
  const placed = walls.map((wall, index): Wall => ({ ...wall, id: `gen${index}` }));

  // As luzes: o portão, as torres, as portas e, dentro das casas, a régua de sempre.
  const furnishRandom = createRandom((seed ^ FURNISH_SEED_MIX) >>> 0);
  const obstacles: Obstacle[] = [];
  const torches: Omit<MapTorch, "id">[] = [...cityWall.sconces];
  const placer = createPropPlacer(furnishRandom, placed, walkable, arena, obstacles);
  const cityColors = random.int(0, PROP_SEED_COUNT - 1);
  armTowers(placer, cityWall, levels, cityColors, torches, obstacles);
  hangLanterns(buildings, placed, torches, obstacles);
  hangRoofLanterns(townRoofs, { street, corners }, ROOF_LANTERNS[size], torches, obstacles);
  lightCorners(corners, torches, obstacles);
  furnishPlaces(furnishRandom, placer, places, COTTAGE_FURNITURE, { walkable, walls: placed, torches, obstacles });
  furnishFarmstead(furnishRandom, placer, farm);
  const light = new LightGrid(houseWalls, cols, rows, walkable);
  const barnAreas = new Set(barn.map(({ rect }) => light.areaAt(rect.col + 1, rect.row + 1)));
  const lit = torches.length;
  lightRooms(light, placed, placer.props, torches, {
    inside: (col, row) => regions[row * cols + col] !== OUTSIDE,
    // Nada de fogo aberto perto do feno.
    floorLight: (area, cells) => (barnAreas.has(area) ? "lantern" : cells >= 30 ? "candelabra" : "oilLamp"),
    sconces: (area) => !barnAreas.has(area),
  });
  for (const torch of torches.slice(lit)) obstacles.push({ x: torch.col, y: torch.row, radius: 0.4 });

  // Fora das casas: o movimento da rua, os campos, as árvores e as miudezas no que sobrou.
  const guardhouse = openTown.find((house) => house.guard);
  if (guardhouse) armGuardhouse(placer, guardhouse);
  const outside = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++)
      outside.set(
        col,
        row,
        walkable.get(col, row) &&
          !isIndoors.get(col, row) &&
          !paths.get(col, row) &&
          !inRect(arenaRect, col + 0.5, row + 0.5) &&
          !(plaza && inRect(plaza, col + 0.5, row + 0.5)),
      );
  for (const { lot } of roofs)
    for (let row = lot.row; row < lot.row + lot.height; row++) for (let col = lot.col; col < lot.col + lot.width; col++) outside.set(col, row, false);
  const outdoors = placer.on(outside);
  for (const corner of corners) furnishCorner(random, outdoors, corner);
  dressStreet(random, outdoors, { size, clutter: levels.clutter, taken, inTown, street, cityWall, cityColors });
  plantFields(random, outdoors, farm.fields, vertical, levels.clutter === 2);
  const groves = pickGroves(random, taken, random.int(...GROVE_COUNTS[size][levels.clutter]));
  const woods = (x: number, y: number): number => {
    if (taken.get(Math.floor(x), Math.floor(y))) return 0;
    for (const grove of groves) {
      const edge = grove.radius + (fractalNoise(noises.grove, x, y, { octaves: 2, scale: 0.4 }) - 0.5) * 1.6;
      if (squaredDistance(grove, { x, y }) < edge * edge) return inTown.get(Math.floor(x), Math.floor(y)) ? 0.35 : 0.85;
    }
    return 0;
  };
  plantGroves(random, outdoors, { cols, rows, density: woods, entries: OUTSKIRTS_GROVE, budget: GROVE_BUDGETS[size][levels.clutter], attemptsPerCell: 3 });
  const area = { cols, rows, woods, paths: taken, arena, arenaFriendly: new Set<PropKind>() };
  scatterClutter(random, outdoors, area, GATES_CLUTTER, Math.round((cols * rows * CLUTTER_GROUPS_PER_100[levels.clutter]) / 100));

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
    stairs: cityWall.stairs,
    bridges: cityWall.bridge ? [cityWall.bridge] : [],
    currents: [],
    houses: roofs.map(({ house }) => house),
    walkable,
    ground,
    arena,
    paths,
    places,
  };
  if (detail === "full") {
    scene.terrain = paintOutdoorGround(plan);
    paveStreet(scene.floors, paving, cols, rows);
    paveCityWall(scene.floors, cityWall, cols, rows);
    for (const house of openTown) paintHouseFloor(scene.floors, house, cols, rows);
    // As beiras ficam no nível do chão: a escarpa nasce dentro do fosso.
    const carved = dryMoat ? (x: number) => insideMoat(dryMoat, x) > 0 : undefined;
    scene.relief = raiseHills(noises.hills, grownCells(taken), HILL_CUT, carved);
  }
  return scene;
}

/** O calçamento da cidade: a linha da rua, o contorno do largo e o retângulo da feira. */
interface Paving {
  material: FloorMaterial;
  street: PlanePoint[];
  plaza: PlanePoint[] | null;
  market: Rect | null;
}

/** O retângulo esticado até entrar na rua, se ela passar perto; ela faz curva, então vale a coluna mais longe dela. */
function towardStreet(rect: Rect, street: CellGrid): Rect {
  const firstCol = Math.floor(rect.col);
  const cols = Array.from({ length: Math.ceil(rect.col + rect.width) - firstCol }, (_, index) => firstCol + index);
  const top = Math.floor(rect.row);
  const bottom = Math.ceil(rect.row + rect.height);
  const gapTo = (rowAt: (gap: number) => number) => {
    const gaps = cols.map((col) => Array.from({ length: MARKET_REACH + 2 }, (_, gap) => gap).find((gap) => street.get(col, rowAt(gap))));
    const found = gaps.filter((gap) => gap !== undefined);
    return found.length > 0 ? Math.max(...found) + 1 : 0;
  };
  const below = gapTo((gap) => bottom + gap);
  if (below > 0) return { ...rect, height: rect.height + below };
  const above = gapTo((gap) => top - 1 - gap);
  return { ...rect, row: rect.row - above, height: rect.height + above };
}

/** O ponto está no calçado? (para o retrato; a pintura usa as mesmas medidas) */
function onPaving({ street, plaza, market }: Paving, x: number, y: number): boolean {
  const near = (points: readonly PlanePoint[], reach: number) =>
    points.some((point, index) => index > 0 && squaredDistanceToSegment(x, y, points[index - 1], point) <= reach * reach);
  return near(street, PAVING_HALF_WIDTH) || (plaza !== null && near(plaza, PLAZA_CORNER)) || (market !== null && inRect(market, x, y));
}

/** As pedras da rua: cada uma entra inteira ou não entra, então a beira é a delas. */
function paveStreet(floors: FloorChunks, { material, street, plaza, market }: Paving, cols: number, rows: number) {
  // O pincel do piso pinta em volta de cada ponto, sem ligar um ao outro: os trechos longos ganham pontos no meio.
  const brush = (line: readonly PlanePoint[], radius: number) => ({
    kind: "brush" as const,
    radius,
    points: line.flatMap((point, index) => {
      const next = line[Math.min(index + 1, line.length - 1)];
      const steps = Math.max(1, Math.ceil(Math.sqrt(squaredDistance(point, next)) / BRUSH_STEP));
      return Array.from({ length: steps }, (_, step) => [point.x + ((next.x - point.x) * step) / steps, point.y + ((next.y - point.y) * step) / steps]).flat();
    }),
  });
  const shapes = [
    brush(street, PAVING_HALF_WIDTH),
    ...(plaza ? [brush(plaza, PLAZA_CORNER)] : []),
    ...(market ? [{ kind: "rect" as const, from: { x: market.col, y: market.row }, to: { x: market.col + market.width, y: market.row + market.height } }] : []),
  ];
  for (const shape of shapes) paintFloor(floors, { material, vertical: false, shape }, [], "wood", { cols, rows });
}

/** Quanto a coluna está para dentro do fosso (negativo fora); ele vai de borda a borda. */
const insideMoat = (moat: Rect, x: number) => Math.min(x - moat.col, moat.col + moat.width - x);

/** Distância, em casas, em que o cavalete (em pé, ele sobe na tela) já não cobre a cama. */
const RACK_CLEARANCE = 1.7;

/** O cavalete de armas da casa da guarda: longe da cama e, entre os lugares livres, o mais perto da parede do fundo. */
function armGuardhouse(placer: PropPlacer, { rect, plan }: PlacedBuilding) {
  const doorOnTop = plan.facing.y < 0;
  const beds = placer.props.filter((prop) => prop.kind === "bed" && inRect(rect, prop.col, prop.row));
  const spots: { col: number; row: number; cost: number }[] = [];
  for (let inset = 1.1; inset <= rect.height - 1; inset += 0.4)
    for (const aside of [0, 0.5, -0.5, 1, -1]) {
      const col = rect.col + rect.width / 2 + aside;
      const row = doorOnTop ? rect.row + rect.height - inset : rect.row + inset;
      const near = beds.reduce((nearest, bed) => Math.min(nearest, Math.sqrt(squaredDistance({ x: bed.col, y: bed.row }, { x: col, y: row }))), RACK_CLEARANCE);
      spots.push({ col, row, cost: (RACK_CLEARANCE - near) * 10 + inset + Math.abs(aside) * 0.1 });
    }
  spots.sort((first, second) => first.cost - second.cost);
  for (const spot of spots) if (placer.place("weaponRack", spot.col, spot.row, 0, 0.9, { exactSize: true })) return;
}

/** As torres: braseiro no canto da cidade, balista no meio apontada para fora (na *Fortificada*) e o estandarte na frente. */
function armTowers(placer: PropPlacer, cityWall: CityWall, levels: GatesLevels, colors: number, torches: Omit<MapTorch, "id">[], obstacles: Obstacle[]) {
  const outward = cityWall.xAt(1) - cityWall.xAt(0);
  for (const { rect, gate, half } of cityWall.towers) {
    const middle = middleOf(rect);
    const reach = rect.width / 2 - 0.65;
    // O lado da torre virado para o portão.
    const toGate = -half * reach;
    const brazier = { col: middle.x - outward * reach, row: middle.y + toGate };
    torches.push({ ...brazier, style: "brazier" });
    obstacles.push({ x: brazier.col, y: brazier.row, radius: 0.35 });
    if (levels.ramparts === RAMPARTS_FORTIFIED)
      placer.place("ballista", middle.x + outward * 0.15, middle.y + (gate ? 0.2 : 0.1), outward > 0 ? 0 : 180, 0.9, { exactSize: true });
    if (!gate && levels.clutter === 0) continue;
    // Em pé, o pano sobe na tela: na torre de baixo, um pouco para dentro, senão cobre a passagem.
    const bannerRow = middle.y + (half === 1 ? -reach + 0.35 : reach);
    placer.place("banner", middle.x + outward * reach, bannerRow, 0, 1, { exactSize: true, seed: colors });
  }
}

interface StreetPlan {
  size: SizeId;
  clutter: Level;
  taken: CellGrid;
  inTown: CellGrid;
  street: CellGrid;
  cityWall: CityWall;
  cityColors: number;
}

/** O que sobra da beira da rua: os estandartes e, encostados nas casas, montes de barris e caixotes. */
function dressStreet(random: Random, placer: PropPlacer, plan: StreetPlan) {
  const { size, clutter, taken, inTown, street, cityWall } = plan;
  const { cols, rows } = taken;
  const gate: PlanePoint = { x: middleOf(cityWall.passage).x, y: cityWall.gateMiddle };
  const busy = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) busy.set(col, row, taken.get(col, row) || !inTown.get(col, row));
  const fromStreet = streetDistances(street);
  // Os estandartes ficam longe um do outro: a menos de quatro casas, só se não houver outro lugar.
  const banners: PlanePoint[] = [];
  const crowded = (point: PlanePoint) => banners.some((banner) => squaredDistance(banner, point) < 16);
  for (let index = 0; index < STREET_BANNERS[size][clutter]; index++) {
    const pull = index < 2 ? 0.6 : 0.05;
    const spot = findSpot(random, busy, 1, 2, 1.5, (rect) => {
      const middle = middleOf(rect);
      return fromStreet(middle.x, middle.y) * 1.5 + Math.sqrt(squaredDistance(middle, gate)) * pull + (crowded(middle) ? 100 : 0);
    });
    if (!spot) break;
    markRect(busy, spot);
    // O estandarte sobe mais de uma casa na tela: o lugar é alto e o pé fica embaixo, para o pano não cobrir ninguém.
    if (!placer.place("banner", spot.col + 0.5, spot.row + 1.5, 0, 1, { exactSize: true, seed: plan.cityColors })) continue;
    markRect(taken, spot);
    banners.push(middleOf(spot));
  }
  for (let index = 0; index < HEAPS[size][clutter]; index++) {
    const spot = findSpot(random, busy, 2, 2, 12, (rect) => fromStreet(rect.col + 1, rect.row + 1));
    if (!spot) break;
    markRect(busy, spot);
    markRect(taken, spot);
    const middle = middleOf(spot);
    const kind = random.pick(HEAP_KINDS);
    if (PROP_DEFAULTS[kind].foot > 0.4) placer.place(kind, middle.x, middle.y);
    else placeCluster(random, placer, kind, middle.x, middle.y, random.int(2, 4), 0.7);
  }
}
