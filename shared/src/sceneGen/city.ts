import { paintFloor, type FloorChunks, type FloorMaterial } from "../floor";
import { PROP_DEFAULTS, type MapTorch, type PropKind, type Wall } from "../types";
import { touchesWall, WALL_CLEARANCE } from "../wallClearance";
import { buildRoomWalls, furnishPlaces, LightGrid, lightRooms, OUTSIDE, pickWindows } from "./building";
import { CHAPEL_FURNITURE, planChapel, planShop, planTavern, SHOP_FURNITURE } from "./cityBuildings";
import { groundStrip, openBlocks, planCity, type CityPaving, type CityPlan, type SizeId } from "./cityPlan";
import { fillBlocks, lampSpot, nearestRoofs, underRoof, type CityRoof } from "./cityRoofs";
import { paveCityWall } from "./cityWall";
import { COTTAGE_FURNITURE, planCottage, planHut, planShed, planTownhouse, SCREEN_BOTTOM, turnPlan, type BuildingPlan, type QuarterTurns } from "./cottage";
import type { TavernFurniture, TavernPlace } from "./furniture";
import { CellGrid } from "./grid";
import { GROUND_WALKABLE } from "./ground";
import {
  findSpot,
  grownRect,
  hangLanterns,
  inRect,
  mapBuildings,
  markRect,
  middleOf,
  onRect,
  paintHouseFloor,
  soilCover,
  squaredDistance,
  type Rect,
} from "./homestead";
import { fractalNoise } from "./noise";
import { GEN_CAPS, type Level } from "./options";
import {
  createOutdoorNoises,
  drawOutdoorGround,
  paintOutdoorGround,
  patchWeights,
  plantGroves,
  scatterClutter,
  trailCover,
  type ClutterEntry,
  type GroveEntry,
  type OutdoorGroundPlan,
  type PlanePoint,
  type Trail,
} from "./outdoor";
import { createPropPlacer, placeCluster, PROP_SEED_COUNT, roundToCent, type Obstacle, type PropPlacer } from "./placement";
import { blendAcross } from "./planeMath";
import { createRandom, type Random } from "./random";
import type { GeneratedScene, SceneDetail } from "./scene";
import {
  armGuardhouse,
  armTowers,
  awayFrom,
  cornerReach,
  furnishCorner,
  lightCorners,
  pavingBrush,
  PILLORY,
  placeOnStreet,
  planCargo,
  planGarden,
  planGuardPost,
  planHayCorner,
  planLaundry,
  planMarket,
  planWoodpile,
  settleCorner,
  settleYards,
  streetDistances,
  type Corner,
  type CornerPlan,
  type StreetBuilding,
  type StreetSpace,
  type TownMood,
} from "./town";
import { bridgeCells, createWaterNoise, type WaterPlan } from "./waterGen";

/**
 * Cidade (B-68, docs/design/gerador.md): o mapa inteiro é rua, praça e casa. O traçado é de `cityPlan.ts`, os telhados
 * dos quarteirões de `cityRoofs.ts` e as peças comuns com os portões de `town.ts`; aqui entram os prédios que abrem, os
 * cantinhos, as luzes e a pintura. A semente sorteia uma cidade de comércio (telha, tudo calçado, chafariz) ou de
 * interior (palha, ruas menores de terra, poço). Cena aberta: a luz segue a hora.
 */

export interface CityLevels {
  landmark: Level;
  houses: Level;
  interiors: Level;
  clutter: Level;
}

const RURAL_CHANCE = 0.4;
const ROOF_COUNTS: Record<SizeId, readonly number[]> = { small: [3, 6, 9], medium: [11, 16, 20], large: [18, 26, 34] };
const RURAL_ROOFS = 0.75;
const INTERIOR_COUNTS: Record<SizeId, readonly number[]> = { small: [1, 2, 3], medium: [2, 4, 5], large: [3, 5, 7] };
/** Com muralha sobra menos cidade: menos prédios, para ainda haver casas. */
const WALLED_INTERIORS: Record<SizeId, readonly number[]> = { small: [1, 1, 2], medium: [2, 4, 4], large: [3, 5, 7] };
/** Quanto (casas) uma prateleira sobe na tela. */
const TALL_REACH = 1;
const STONE_HOUSE_CHANCE = 0.3;
/** Até onde (casas, do meio do prédio) fica o cantinho dele. */
const DOORSTEP_REACH = 8;

const TOWN_MIX = { dry: 0.6, dirt: 1 };
/** Acima disto no ruído, o chão dos quarteirões é terra pisada; na cidade de interior há mais capim. */
const TRODDEN_CUT: Record<TownMood, number> = { trade: 0.52, rural: 0.58 };
/** A beira de capim da rua de terra (casas). */
const VERGE_WIDTH = 1;
const SOIL_DARKNESS = 0.6;

const STALLS: Record<SizeId, readonly number[]> = { small: [1, 1, 2], medium: [2, 3, 4], large: [2, 4, 6] };
const STALL_SEEDS = 4;
const CARGOES: Record<SizeId, readonly number[]> = { small: [0, 0, 1], medium: [0, 1, 2], large: [1, 2, 3] };
const LAUNDRIES: Record<SizeId, readonly number[]> = { small: [0, 1, 1], medium: [0, 1, 2], large: [1, 2, 4] };
const GARDENS: Record<SizeId, readonly number[]> = { small: [0, 0, 1], medium: [0, 1, 2], large: [1, 2, 4] };
const WOODPILES: Record<SizeId, readonly number[]> = { small: [0, 1, 2], medium: [1, 2, 4], large: [1, 3, 6] };
/** Feno e mais uma horta, só na cidade de interior. */
const HAY_CORNERS: Record<SizeId, readonly number[]> = { small: [0, 0, 1], medium: [0, 1, 2], large: [0, 2, 3] };
const PLAZA_BANNERS: Record<SizeId, readonly number[]> = { small: [0, 1, 2], medium: [0, 2, 4], large: [1, 3, 5] };
/** Montes soltos de barris e caixotes, encostados nas casas. */
const HEAPS: Record<SizeId, readonly number[]> = { small: [0, 2, 4], medium: [2, 5, 9], large: [3, 8, 15] };
const HEAP_KINDS: readonly PropKind[] = ["barrel", "barrel", "crate", "sacks", "crates"];
/** Carga no cais e barcos no canal. */
const QUAY_GOODS: Record<SizeId, readonly number[]> = { small: [0, 0, 0], medium: [1, 3, 5], large: [2, 4, 7] };
const BOATS: Record<SizeId, readonly number[]> = { small: [0, 1, 1], medium: [1, 1, 2], large: [1, 2, 3] };
const TREES: Record<SizeId, readonly number[]> = { small: [2, 5, 8], medium: [5, 11, 18], large: [10, 20, 34] };
const YARD_TREES: readonly GroveEntry[] = [
  { kind: "tree", weight: 4, room: 0.9, scale: [0.8, 1.1] },
  { kind: "bush", weight: 3, room: 0.4, scale: [0.8, 1.2] },
];
const CLUTTER_GROUPS_PER_100: readonly number[] = [0.5, 1.1, 2];
const CITY_CLUTTER: readonly ClutterEntry[] = [
  { kind: "tallGrass", weight: 4, count: [1, 4], spread: 1.3, spot: "open" },
  { kind: "flowers", weight: 1.5, count: [1, 3], spread: 1, spot: "open" },
  { kind: "bush", weight: 1.2, count: [1, 2], spread: 0.9, spot: "open" },
  { kind: "stones", weight: 1, count: [1, 2], spread: 0.8, spot: "anywhere" },
];

/** Lanternas nas casas, começando pela praça e a distância entre duas luzes. */
const STREET_LAMPS: Record<SizeId, number> = { small: 4, medium: 9, large: 16 };
const LAMP_SPACING = 6.5;
/** Destas, as que têm lugar garantido: as mais perto da praça. */
const SQUARE_LAMPS = 3;

const FURNISH_SEED_MIX = 0x51ab3e29;
const WINDOW_SEED_MIX = 0x1c7f60d3;

/** Para que serve cada prédio em que se entra. */
type BuildingUse = "tavern" | "shop" | "chapel" | "guard" | "house" | "warehouse";
interface OpenBuilding extends StreetBuilding {
  use: BuildingUse;
}
/** Na ordem em que entram; com muralha, a casa da guarda passa na frente da capela. */
const BUILDING_USES: readonly BuildingUse[] = ["tavern", "shop", "chapel", "house", "warehouse", "house", "house"];
const WALLED_USES: readonly BuildingUse[] = ["tavern", "shop", "guard", "chapel", "house", "warehouse", "house"];
const STONE_USES: ReadonlySet<BuildingUse> = new Set<BuildingUse>(["guard", "chapel"]);
const FURNITURE: Partial<Record<BuildingUse, TavernFurniture>> = { shop: SHOP_FURNITURE, chapel: CHAPEL_FURNITURE };

/**
 * De lado para a rua, uma ponta das paredes compridas é o alto da tela: a prateleira em pé que ficou ali subiria por cima
 * da parede, e sai. (Só na cidade: nos outros cenários a planta não pode mudar.)
 */
function dropTallAtTop(plan: BuildingPlan, turns: QuarterTurns): BuildingPlan {
  if (turns % 2 === 0) return plan;
  const toTop = SCREEN_BOTTOM[turns] === 270 ? TALL_REACH : -TALL_REACH;
  const roomAt = (x: number, y: number) => (x >= 0 && x < plan.width ? plan.cells[Math.floor(y) * plan.width + Math.floor(x)] : 0);
  const reaches = ({ role, col, row }: TavernPlace) => role === "shelf" && roomAt(col, row) !== roomAt(col + toTop, row);
  return { ...plan, places: plan.places.filter((place) => !reaches(place)) };
}

/** As plantas de um prédio, da preferida para a que cabe em lugar menor. O que não couber vira casa. */
function plansFor(random: Random, use: BuildingUse, size: SizeId, turns: QuarterTurns): BuildingPlan[] {
  const large = size === "large";
  const compact = (plan: (tight: boolean) => BuildingPlan) => (large ? [plan(false), plan(true)] : [plan(true)]);
  switch (use) {
    case "tavern":
      return compact((tight) => planTavern(random, tight, turns));
    case "shop":
      return compact((tight) => planShop(random, tight, turns));
    case "chapel":
      return compact((tight) => planChapel(random, tight));
    case "guard":
      return [planHut(random, turns)];
    case "warehouse":
      return [planShed(random)];
    case "house":
      return [...(size === "small" ? [] : [planCottage(random, 2, !large, turns)]), planTownhouse(random, !large, turns), planHut(random, turns)];
  }
}

const shuffledTurns = (random: Random, turns: readonly QuarterTurns[]) =>
  turns
    .map((turn) => ({ turn, order: random.next() }))
    .sort((one, other) => one.order - other.order)
    .map(({ turn }) => turn);

/** Os prédios em que se entra: a taverna e a capela perto da praça, a loja na rua principal, a guarda ao lado do portão. */
function openBuildings(random: Random, size: SizeId, count: number, city: CityPlan, space: StreetSpace): OpenBuilding[] {
  const buildings: OpenBuilding[] = [];
  let region = 1;
  const { cityWall, canal, mainRow } = city;
  const square = middleOf(city.plaza);
  const place = (use: BuildingUse): boolean => {
    const score = (rect: Rect, length: number) => {
      const middle = middleOf(rect);
      if (use === "guard" && cityWall) return length * 1.5 + awayFrom(rect, { x: middleOf(cityWall.passage).x, y: cityWall.gateMiddle });
      if (use === "tavern" || use === "chapel") return length * 2 + awayFrom(rect, square) * 0.6;
      if (use === "shop") return length * 2 + Math.abs(middle.y - mainRow) * 0.7 + awayFrom(rect, square) * 0.15;
      if (use === "warehouse" && canal) return length + Math.min(...canal.quays.map((quay) => Math.abs(middleOf(quay).x - middle.x))) * 1.5;
      const crowd = buildings.reduce((most, other) => Math.max(most, 14 - awayFrom(rect, middleOf(other.rect))), 0);
      return length * 2 + crowd * 0.8;
    };
    // A casa da guarda olha para cima ou para baixo: o cavalete de armas dela é arrumado assim.
    const sides = shuffledTurns(random, use === "guard" ? [0, 2] : [0, 2, 1, 3]);
    // A maior planta que couber, olhando para qualquer lado.
    const ranked = sides.map((side) => plansFor(random, use, size, side).map((plan) => turnPlan(dropTallAtTop(plan, side), side)));
    let placed: Omit<StreetBuilding, "firstRegion"> | null = null;
    for (let rank = 0; rank < ranked[0].length && !placed; rank++) for (const plans of ranked) placed ??= placeOnStreet(random, space, plans[rank], score);
    if (!placed) return false;
    buildings.push({ ...placed, use, firstRegion: region });
    region += placed.plan.rooms;
    markRect(space.taken, grownRect(placed.rect, 1));
    markRect(space.taken, placed.alley);
    return true;
  };
  for (const use of (cityWall ? WALLED_USES : BUILDING_USES).slice(0, count)) if (!place(use) && use !== "house") place("house");
  return buildings;
}

/** O cantinho do lado de fora de um prédio: a mesa da taverna, a mercadoria da loja, os canteiros da capela. */
function planDoorstep(random: Random, use: BuildingUse): CornerPlan | null {
  const turn = () => random.int(0, 359);
  switch (use) {
    case "tavern":
      return {
        width: 4,
        height: 3,
        pieces: [
          { kind: "longTable", x: 1.7, y: 1.5, rotation: 0 },
          { kind: "bench", x: 1.7, y: 0.7, rotation: 180 },
          { kind: "bench", x: 1.7, y: 2.3, rotation: 0 },
          { kind: "barrel", x: 3.55, y: 1.2, rotation: turn() },
        ],
      };
    case "shop":
    case "warehouse":
      return {
        width: 3,
        height: 2,
        pieces: [
          { kind: "crates", x: 0.8, y: 0.9, rotation: random.pick([0, 90]) },
          { kind: "barrel", x: 1.95, y: 0.6, rotation: turn() },
          { kind: "sacks", x: 2.1, y: 1.45, rotation: turn(), scale: 0.9 },
        ],
      };
    case "chapel":
      return {
        width: 4,
        height: 2,
        pieces: [0.6, 1.3, 2, 2.7].flatMap((x, index) => [
          { kind: "flowers" as const, x, y: 0.6 + (index % 2) * 0.25, rotation: turn() },
          { kind: index % 2 === 0 ? ("bush" as const) : ("flowers" as const), x: x + 0.3, y: 1.4, rotation: turn(), scale: 0.8 },
        ]),
      };
    default:
      return null;
  }
}

/** O centro da praça: o chafariz na cidade de comércio, o poço na de interior. */
const planCenterpiece = (mood: TownMood): CornerPlan => ({
  width: 3,
  height: 3,
  pieces: [{ kind: mood === "trade" ? "fountain" : "well", x: 1.5, y: 1.6, rotation: 0 }],
  light: { x: 0.25, y: 2.85, style: "lantern" },
});

/** Os cantinhos da praça (o chafariz, a feira, o tronco), fora da área de luta e da rua; o que não couber vai para a beira dela. */
function planPlazaCorners(random: Random, size: SizeId, clutter: Level, mood: TownMood, city: CityPlan, space: StreetSpace): Corner[] {
  const { plaza, arena, mainRow } = city;
  const { cols, rows } = space.taken;
  const square = middleOf(plaza);
  const inPlaza = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const inArena = col >= arena.col && col < arena.col + arena.side && row >= arena.row && row < arena.row + arena.side;
      const onStreet = Math.abs(row + 0.5 - mainRow) < 1.5;
      inPlaza.set(col, row, !inRect(plaza, col + 0.5, row + 0.5) || inArena || onStreet);
    }
  const fromStreet = streetDistances(space.street);
  const corners: Corner[] = [];
  const settle = (plan: CornerPlan, pull: number, anywhere: boolean): boolean => {
    const corner =
      settleCorner(random, inPlaza, plan, (rect) => awayFrom(rect, square) * pull) ??
      (anywhere ? settleCorner(random, space.taken, plan, (rect) => cornerReach(fromStreet, rect) * 2 + awayFrom(rect, square) * 0.8) : null);
    if (corner) corners.push(corner);
    return corner !== null;
  };
  settle(planCenterpiece(mood), 1, true);
  const seeds = Array.from({ length: STALL_SEEDS }, () => random.int(0, PROP_SEED_COUNT - 1));
  /** Com uma fila só, a lanterna vai na frente das barracas: atrás, a sombra delas cobria a praça de noite. */
  const planStalls = (count: number): CornerPlan => {
    const market = planMarket(random, count, seeds);
    return count > 3 ? market : { ...market, height: market.height + 1, light: { x: market.width / 2, y: market.height + 0.5, style: "lantern" } };
  };
  const stalls = mood === "rural" ? Math.max(1, STALLS[size][clutter] - 1) : STALLS[size][clutter];
  for (let count = stalls; count > 0; count--) if (settle(planStalls(count), 0.3, count === 1)) break;
  if (clutter > 0 && size !== "small") settle(PILLORY, 0.2, true);
  return corners;
}

/** O calçado (para o retrato): o centro da casa debaixo do pincel ou de um retângulo; a pintura usa os mesmos pontos. */
function pavedCells(pavings: readonly CityPaving[], cols: number, rows: number): CellGrid {
  const cells = new CellGrid(cols, rows);
  for (const { lines, rects } of pavings) {
    for (const rect of rects) markRect(cells, rect);
    for (const { points, radius } of lines) {
      const dabs = pavingBrush(points, radius).points;
      for (let index = 0; index < dabs.length; index += 2)
        for (let row = Math.floor(dabs[index + 1] - radius); row <= dabs[index + 1] + radius; row++)
          for (let col = Math.floor(dabs[index] - radius); col <= dabs[index] + radius; col++)
            if (squaredDistance({ x: col + 0.5, y: row + 0.5 }, { x: dabs[index], y: dabs[index + 1] }) <= radius * radius) cells.set(col, row, true);
    }
  }
  return cells;
}

function layStones(floors: FloorChunks, material: FloorMaterial, { lines, rects }: CityPaving, cols: number, rows: number) {
  const area = { cols, rows };
  for (const { points, radius } of lines)
    if (points.length > 0) paintFloor(floors, { material, vertical: false, shape: pavingBrush(points, radius) }, [], "wood", area);
  for (const rect of rects) layRect(floors, material, rect, cols, rows);
}

function layRect(floors: FloorChunks, material: FloorMaterial, { col, row, width, height }: Rect, cols: number, rows: number) {
  const shape = {
    kind: "rect" as const,
    from: { x: Math.max(0, col), y: Math.max(0, row) },
    to: { x: Math.min(cols, col + width), y: Math.min(rows, row + height) },
  };
  paintFloor(floors, { material, vertical: false, shape }, [], "wood", { cols, rows });
}

export function generateCity(seed: number, size: SizeId, cols: number, rows: number, levels: CityLevels, detail: SceneDetail): GeneratedScene {
  const random = createRandom(seed);
  const noises = createOutdoorNoises(seed);
  const mood: TownMood = random.chance(RURAL_CHANCE) ? "rural" : "trade";
  const city = planCity(random, noises, size, cols, rows, levels.landmark);
  const { canal, cityWall, plaza, arena, paths, street } = city;
  const arenaRect: Rect = { col: arena.col, row: arena.row, width: arena.side, height: arena.side };
  const square = middleOf(plaza);

  // Primeiro a praça e os prédios que abrem; depois os quintais e os becos dos quarteirões; por fim os telhados e, no que
  // sobrou, os cantinhos. `builtOn` tem ainda os quintais, que os telhados respeitam e os cantinhos usam.
  const taken = city.taken;
  const space: StreetSpace = { taken, street };
  const plazaCorners = planPlazaCorners(random, size, levels.clutter, mood, city, space);
  const builtOn = new CellGrid(cols, rows);
  const copyTo = (from: CellGrid, to: CellGrid) => {
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) if (from.get(col, row)) to.set(col, row, true);
  };
  copyTo(taken, builtOn);
  // Uma casa de folga em volta dos cantinhos da praça: parede ou porta colada tiraria a peça do lugar.
  for (const { rect } of plazaCorners) markRect(builtOn, grownRect(rect, 1));
  const buildings = openBuildings(random, size, (cityWall ? WALLED_INTERIORS : INTERIOR_COUNTS)[size][levels.interiors], city, { taken: builtOn, street });
  const solid = new CellGrid(cols, rows);
  for (const { rect, alley } of buildings) {
    markRect(solid, rect);
    markRect(taken, grownRect(rect, 1));
    for (const cells of [taken, paths]) markRect(cells, alley);
  }
  const blocks = openBlocks(random, size, city, levels.houses === 2);
  if (blocks.patio) markRect(taken, blocks.patio);
  // O posto da guarda guarda o lugar dele perto do portão antes das casas; os outros cantinhos ficam com o que sobrar.
  const doorsteps: Corner[] = [];
  if (cityWall && levels.clutter > 0 && size !== "small") {
    const gate = { x: middleOf(cityWall.passage).x, y: cityWall.gateMiddle };
    const post = settleCorner(random, taken, planGuardPost(random), (rect) => awayFrom(rect, gate));
    if (post) doorsteps.push(post);
  }
  copyTo(taken, builtOn);
  for (const yard of blocks.yards) markRect(builtOn, yard);
  if (canal) markRect(solid, canal.water);
  const decks = canal ? canal.bridges.map((bridge) => bridgeCells(bridge, cols, rows)) : [];
  for (const deck of decks)
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++)
        if (deck.get(col, row)) {
          solid.set(col, row, false);
          paths.set(col, row, true);
        }
  const alleyCells = new CellGrid(cols, rows);
  for (const alley of blocks.alleys) markRect(alleyCells, alley);
  const roofs = fillBlocks(
    random,
    {
      taken: builtOn,
      street,
      alleys: alleyCells,
      solid,
      start: { col: arena.col, row: arena.row },
      streetLines: [...city.mainStreets, ...city.sideStreets].map(({ points }) => points),
    },
    Math.round(ROOF_COUNTS[size][levels.houses] * (mood === "rural" ? RURAL_ROOFS : 1)),
    mood,
    size === "small",
    levels.houses === 2,
  );
  copyTo(solid, taken);
  // Casa do mapa coberta só em parte (a frente recuada, o canto torto) também não recebe objeto.
  const besideRoof = (x: number, y: number) => roofs.some((roof) => underRoof(roof, { x, y }, 0.49));
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) if (besideRoof(col + 0.5, row + 0.5)) taken.set(col, row, true);
  const clutter = levels.clutter;
  const repeated = (counts: Record<SizeId, readonly number[]>, plan: () => CornerPlan) => Array.from({ length: counts[size][clutter] }, plan);
  const yardPlans = [
    ...(mood === "rural" ? repeated(HAY_CORNERS, () => planHayCorner(random)) : []),
    ...repeated(GARDENS, () => planGarden(random)),
    ...(mood === "rural" && clutter > 0 ? [planGarden(random)] : []),
    ...repeated(WOODPILES, () => planWoodpile(random)),
  ];
  // Os varais primeiro: precisam de lugar comprido.
  const laundries = settleYards(random, repeated(LAUNDRIES, planLaundry), space, roofs);
  // Os cantinhos dos prédios, perto deles, no que as casas deixaram.
  const addDoorstep = (plan: CornerPlan | null, near: PlanePoint, reach: number) => {
    if (!plan) return;
    const spot = findSpot(random, taken, plan.width, plan.height, 1.5, (rect) => awayFrom(rect, near));
    if (!spot || awayFrom(spot, near) > reach) return;
    markRect(taken, spot);
    doorsteps.push({ rect: spot, plan });
  };
  if (levels.clutter > 0 && size !== "small") {
    for (const { use, rect } of buildings) addDoorstep(planDoorstep(random, use), middleOf(rect), DOORSTEP_REACH);
  }
  const fromStreet = streetDistances(street);
  const cargoes = repeated(CARGOES, () => planCargo(random))
    .map((plan) => settleCorner(random, taken, plan, (rect) => cornerReach(fromStreet, rect) * 2 - awayFrom(rect, square) * 0.05))
    .filter((corner) => corner !== null);
  const yardCorners = settleYards(random, yardPlans, space, roofs);
  const corners = [...plazaCorners, ...doorsteps, ...laundries, ...cargoes, ...yardCorners];

  // O chão: a terra pisada e o capim dos quarteirões, a horta, os becos, as ruas e o canal.
  const water: WaterPlan | undefined = canal
    ? { cols, rows, base: "land", rivers: [canal.river], coast: null, islands: [], noise: createWaterNoise(seed) }
    : undefined;
  const soils = yardCorners.filter((corner) => corner.plan.garden).map((corner) => corner.rect);
  // Sem calçada, a rua menor ganha uma beira de capim: na terra pisada dos quintais ela sumiria.
  const verges = mood === "rural" ? city.sideStreets.map((trail): Trail => ({ ...trail, halfWidth: trail.halfWidth + VERGE_WIDTH })) : [];
  const trails: Trail[] = [
    ...city.mainStreets,
    ...city.sideStreets,
    groundStrip(plaza),
    ...[
      ...blocks.alleys,
      ...buildings.map(({ alley }) => alley).filter(({ width, height }) => width > 0 && height > 0),
      ...(blocks.patio ? [blocks.patio] : []),
    ].map(groundStrip),
    ...(city.wallLane ? [groundStrip(city.wallLane)] : []),
  ];
  const plan: OutdoorGroundPlan = {
    cols,
    rows,
    noises,
    mix: TOWN_MIX,
    trails,
    water,
    land: (x, y) => {
      const soil = soilCover(noises.dirt, soils, x, y);
      const verge = verges.reduce((most, trail) => Math.max(most, trailCover(trail, noises.trail, x, y)), 0);
      const trodden = (1 - soil) * (1 - verge) * blendAcross(fractalNoise(noises.dirt, x + 13.7, y, { octaves: 3, scale: 0.14 }), TRODDEN_CUT[mood], 0.05);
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
  const pavings = mood === "trade" ? [city.sidePaving, city.mainPaving] : [city.mainPaving];
  const paved = pavedCells(pavings, cols, rows);
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) if (paved.get(col, row)) ground.set(col, row, "cobble");
  const slabs = [...(canal?.quays ?? []), ...(cityWall?.paved ?? [])];
  for (const rect of slabs) ground.fillRect(rect.col, rect.row, rect.width, rect.height, "flagstone");
  const walkable = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) walkable.set(col, row, GROUND_WALKABLE[ground.get(col, row)] || decks.some((deck) => deck.get(col, row)));

  // Os prédios no mapa e as paredes, com a muralha.
  const { regions, isIndoors, doorKeys, places, rails } = mapBuildings(buildings, cols, rows);
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) if (isIndoors.get(col, row)) ground.set(col, row, "plank");
  for (const { use, rect } of buildings) if (use === "chapel") ground.fillRect(rect.col, rect.row, rect.width, rect.height, "flagstone");
  const windowKeys = pickWindows(createRandom((seed ^ WINDOW_SEED_MIX) >>> 0), regions, doorKeys, places, cols, rows);
  const houseWalls = buildRoomWalls(regions, doorKeys, new Set(), windowKeys, cols, rows);
  for (const building of buildings) {
    const stone = random.chance(STONE_HOUSE_CHANCE);
    if (STONE_USES.has(building.use) || stone) for (const wall of houseWalls) if (onRect(building.rect, wall)) wall.style = "stone";
  }
  const walls: Omit<Wall, "id">[] = [...(cityWall?.walls ?? []), ...houseWalls, ...rails];
  const placed = walls.map((wall, index): Wall => ({ ...wall, id: `gen${index}` }));

  // As luzes: o portão, as portas, a feira e as casas a partir da praça; por fim, dentro dos prédios, a régua de sempre.
  const furnishRandom = createRandom((seed ^ FURNISH_SEED_MIX) >>> 0);
  const obstacles: Obstacle[] = [];
  const torches: Omit<MapTorch, "id">[] = [...(cityWall?.sconces ?? [])];
  const placer = createPropPlacer(furnishRandom, placed, walkable, arena, obstacles);
  const cityColors = random.int(0, PROP_SEED_COUNT - 1);
  if (cityWall) armTowers(placer, cityWall, { ramparts: 1, clutter }, cityColors, torches, obstacles);
  // Uma lanterna em cada cabeceira da ponte de pedra, no cais.
  if (canal)
    for (const quay of canal.quays) {
      const lamp = { x: middleOf(quay).x, y: city.mainRow + (quay.col < middleOf(canal.water).x ? -2.4 : 2.4) };
      torches.push({ col: lamp.x, row: lamp.y, style: "lantern" });
      obstacles.push({ ...lamp, radius: 0.5 });
    }
  hangLanterns(buildings, placed, torches, obstacles);
  lightCorners(corners, torches, obstacles);
  // Poucas lanternas na rua antes dos interiores, para a praça nunca ficar sem; o resto delas com o que sobrar do teto.
  const lampPlan: LampPlan = { roofs: nearestRoofs(roofs, square), solid, corners, walls: placed };
  const firstLamps = hangStreetLamps(lampPlan, SQUARE_LAMPS, torches, obstacles);
  for (const {
    use,
    rect,
    plan: { pieces },
  } of buildings) {
    for (const { kind, col, row, rotation, scale } of pieces) placer.place(kind, rect.col + col, rect.row + row, rotation, scale ?? 1, { exactSize: true });
    const inside = places.filter((spot) => inRect(rect, spot.col, spot.row));
    furnishPlaces(furnishRandom, placer, inside, FURNITURE[use] ?? COTTAGE_FURNITURE, { walkable, walls: placed, torches, obstacles });
  }
  const lit = torches.length;
  lightRooms(new LightGrid(houseWalls, cols, rows, walkable), placed, placer.props, torches, {
    inside: (col, row) => regions[row * cols + col] !== OUTSIDE,
    floorLight: (_area, cells) => (cells >= 30 ? "candelabra" : "oilLamp"),
  });
  for (const torch of torches.slice(lit)) obstacles.push({ x: torch.col, y: torch.row, radius: 0.4 });
  hangStreetLamps(lampPlan, STREET_LAMPS[size] - firstLamps, torches, obstacles);
  const guardhouse = buildings.find((building) => building.use === "guard");
  if (guardhouse) armGuardhouse(placer, guardhouse);

  // Fora dos prédios: os cantinhos, a carga, os barcos e, no que sobrou, árvores e capim.
  const outside = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++)
      outside.set(
        col,
        row,
        walkable.get(col, row) &&
          !ground.get(col, row).startsWith("water") &&
          !isIndoors.get(col, row) &&
          !solid.get(col, row) &&
          !besideRoof(col + 0.5, row + 0.5) &&
          !paths.get(col, row) &&
          !inRect(arenaRect, col + 0.5, row + 0.5),
      );
  const outdoors = placer.on(outside);
  hangSigns(outdoors, buildings);
  for (const corner of corners) furnishCorner(random, outdoors, corner);
  if (blocks.patio) markRect(taken, blocks.patio);
  dressCity(random, outdoors, { size, clutter, city, taken, solid, cityColors, corners });
  if (canal) loadCanal(random, placer, outdoors, { size, clutter, canal, decks });
  const yardGround = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) yardGround.set(col, row, outside.get(col, row) && !taken.get(col, row) && !paved.get(col, row));
  const planted = placer.on(yardGround);
  plantGroves(random, planted, { cols, rows, density: () => 0.5, entries: YARD_TREES, budget: TREES[size][clutter], attemptsPerCell: 1 });
  const area = { cols, rows, woods: () => 0, paths: taken, arena, arenaFriendly: new Set<PropKind>() };
  scatterClutter(random, planted, area, CITY_CLUTTER, Math.round((cols * rows * CLUTTER_GROUPS_PER_100[clutter]) / 100));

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
    stairs: cityWall?.stairs ?? [],
    bridges: canal?.bridges ?? [],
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
    const material: FloorMaterial = mood === "rural" ? "cobble" : "sett";
    for (const paving of pavings) layStones(scene.floors, material, paving, cols, rows);
    for (const quay of canal?.quays ?? []) layRect(scene.floors, "flagstone", quay, cols, rows);
    if (cityWall) paveCityWall(scene.floors, cityWall, cols, rows);
    for (const building of buildings) {
      if (building.use === "chapel") layRect(scene.floors, "flagstone", building.rect, cols, rows);
      else paintHouseFloor(scene.floors, building, cols, rows);
    }
  }
  return scene;
}

interface LampPlan {
  /** Da praça para fora. */
  roofs: readonly CityRoof[];
  solid: CellGrid;
  corners: readonly Corner[];
  walls: Wall[];
}

/** A placa na porta da taverna e da loja, do lado que couber. */
function hangSigns(placer: PropPlacer, buildings: readonly OpenBuilding[]) {
  for (const { use, rect, plan } of buildings) {
    if (use !== "tavern" && use !== "shop") continue;
    const { front, facing } = plan;
    for (const aside of [-1.3, 1.3, -2, 2])
      if (
        placer.place("signpost", rect.col + front.x + facing.x * 0.6 + facing.y * aside, rect.row + front.y + facing.y * 0.6 + facing.x * aside, 0, 1, {
          exactSize: true,
        })
      )
        break;
  }
}

/** Uma lanterna na frente de parte das casas, longe das outras luzes; os becos e o que ficar longe da praça ficam no escuro. */
function hangStreetLamps({ roofs, solid, corners, walls }: LampPlan, count: number, torches: Omit<MapTorch, "id">[], obstacles: Obstacle[]): number {
  const before = torches.length;
  const limit = Math.min(before + count, GEN_CAPS.torches);
  for (const roof of roofs) {
    if (torches.length >= limit) break;
    const spot = lampSpot(roof);
    const lamp = { x: roundToCent(spot.x), y: roundToCent(spot.y) };
    if (lamp.x < 0.3 || lamp.y < 0.3 || lamp.x > solid.cols - 0.3 || lamp.y > solid.rows - 0.3) continue;
    if (solid.get(Math.floor(lamp.x), Math.floor(lamp.y)) || corners.some(({ rect }) => inRect(grownRect(rect, 0.3), lamp.x, lamp.y))) continue;
    if (torches.some((torch) => squaredDistance({ x: torch.col, y: torch.row }, lamp) < LAMP_SPACING * LAMP_SPACING)) continue;
    if (touchesWall(lamp, WALL_CLEARANCE.torch, walls) || roofs.some((other) => underRoof(other, lamp, 0.1))) continue;
    torches.push({ col: lamp.x, row: lamp.y, style: "lantern" });
    obstacles.push({ ...lamp, radius: 0.5 });
  }
  return torches.length - before;
}

interface DressPlan {
  size: SizeId;
  clutter: Level;
  city: CityPlan;
  taken: CellGrid;
  solid: CellGrid;
  cityColors: number;
  corners: readonly Corner[];
}

/** Os estandartes em volta da praça e, encostados nas casas, montes de barris e caixotes. */
function dressCity(random: Random, placer: PropPlacer, { size, clutter, city, taken, solid, cityColors, corners }: DressPlan) {
  const { cols, rows } = taken;
  const { plaza, arena } = city;
  // Na beira de dentro da praça, fora da área de luta e dos cantinhos; em pé, o pano sobe na tela.
  const rim = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const inside = inRect(plaza, col + 0.5, row + 0.5) && !city.paths.get(col, row);
      const inArena = inRect({ col: arena.col, row: arena.row, width: arena.side, height: arena.side }, col + 0.5, row + 0.5);
      const inCorner = corners.some(({ rect }) => inRect(rect, col + 0.5, row + 0.5));
      rim.set(col, row, !inside || inArena || inCorner || Math.abs(row + 0.5 - city.mainRow) < 1.5);
    }
  const banners: PlanePoint[] = [];
  for (let index = 0; index < PLAZA_BANNERS[size][clutter]; index++) {
    const spot = findSpot(random, rim, 1, 2, 1, (rect) => {
      const middle = middleOf(rect);
      const toEdge = Math.min(middle.x - plaza.col, plaza.col + plaza.width - middle.x, middle.y - plaza.row, plaza.row + plaza.height - middle.y);
      return toEdge * 1.5 + (banners.some((banner) => squaredDistance(banner, middle) < 16) ? 50 : 0);
    });
    if (!spot) break;
    markRect(rim, spot);
    if (placer.place("banner", spot.col + 0.5, spot.row + 1.5, 0, 1, { exactSize: true, seed: cityColors })) banners.push(middleOf(spot));
  }
  const beside = (col: number, row: number) =>
    [solid.get(col - 1, row), solid.get(col + 2, row), solid.get(col, row - 1), solid.get(col, row + 2)].filter(Boolean).length;
  for (let index = 0; index < HEAPS[size][clutter]; index++) {
    const spot = findSpot(random, taken, 2, 2, 10, (rect) => -beside(rect.col, rect.row) * 4);
    if (!spot) break;
    markRect(taken, spot);
    dropGoods(random, placer, middleOf(spot));
  }
}

function dropGoods(random: Random, placer: PropPlacer, { x, y }: PlanePoint) {
  const kind = random.pick(HEAP_KINDS);
  if (PROP_DEFAULTS[kind].foot > 0.4) placer.place(kind, x, y);
  else placeCluster(random, placer, kind, x, y, random.int(2, 4), 0.7);
}

interface CanalLoad {
  size: SizeId;
  clutter: Level;
  canal: NonNullable<CityPlan["canal"]>;
  decks: readonly CellGrid[];
}

/** A carga encostada na beira do cais e os barcos, longe das pontes. */
function loadCanal(random: Random, placer: PropPlacer, ashore: PropPlacer, { size, clutter, canal, decks }: CanalLoad) {
  const { water, quays } = canal;
  const nearDeck = (y: number, reach: number) => canal.bridges.some((bridge) => Math.abs(bridge.from.y - y) < reach);
  const waterMiddle = middleOf(water).x;
  for (let index = 0; index < QUAY_GOODS[size][clutter]; index++) {
    const quay = quays[index % quays.length];
    const y = 1 + random.next() * (water.height - 2);
    if (nearDeck(y, 3)) continue;
    // Na beira da água, para a passagem ficar do lado das casas.
    const x = quay.col < waterMiddle ? quay.col + quay.width - 0.6 : quay.col + 0.6;
    ashore.place(random.pick(["barrel", "crate", "sacks", "barrel"] as const), x, y);
    if (random.chance(0.6)) ashore.place(random.pick(["barrel", "crate"] as const), x, y + 0.9);
  }
  const afloat = new CellGrid(water.col + water.width, water.height);
  for (let row = 0; row < water.height; row++)
    for (let col = water.col; col < water.col + water.width; col++) afloat.set(col, row, !decks.some((deck) => deck.get(col, row)));
  const boats = placer.on(afloat);
  for (let index = 0; index < BOATS[size][clutter]; index++)
    for (let tries = 0; tries < 12; tries++) {
      const y = 1.5 + random.next() * (water.height - 3);
      if (nearDeck(y, 3)) continue;
      if (boats.place("rowboat", waterMiddle + (random.next() - 0.5) * 0.4, y, random.pick([82, 88, 95, 262, 270, 277]), 0.9, { exactSize: true })) break;
    }
}
