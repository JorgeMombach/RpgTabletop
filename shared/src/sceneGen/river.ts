import type { Bridge, BridgeKind } from "../bridge";
import type { PropKind } from "../types";
import { CellGrid, reachableFrom } from "./grid";
import { GROUND_WALKABLE } from "./ground";
import { fractalNoise } from "./noise";
import type { Level } from "./options";
import {
  compassDegrees,
  createOutdoorNoises,
  drawOutdoorGround,
  grownCells,
  nearestOpenSquare,
  OUTDOOR_PROP_BUDGET,
  paintOutdoorGround,
  pickWeighted,
  plantGroves,
  raiseHills,
  scatterClutter,
  trailLine,
  type ClutterEntry,
  type GroveEntry,
  type OutdoorGroundPlan,
  type PlanePoint,
  type Trail,
} from "./outdoor";
import { createPropPlacer, placeCluster, type PropPlacer } from "./placement";
import { squaredDistanceToSegment } from "./planeMath";
import { createRandom, type Random } from "./random";
import type { GeneratedScene, SceneDetail } from "./scene";
import { bridgeAcross, bridgeCells, createWaterNoise, lineTangent, riverCurrent, type River, type WaterPlan } from "./waterGen";

/**
 * Campo com rio (docs/design/gerador.md): o campo cortado por um rio pelo lado curto (as duas margens ficam largas),
 * água rasa nas margens e funda no meio (no normal e no largo), com correnteza; uma estrada de terra batida que cruza
 * pela ponte (de pedra no rio largo); árvores mais densas ao longo das margens; capim e troncos na beira, pedras na
 * água rasa, um barco a remo encostado; outeiros suaves longe da água. Ao ar livre, sem luz.
 */

type SizeId = "small" | "medium" | "large";

export interface RiverLevels {
  riverWidth: Level;
  trees: Level;
  clutter: Level;
}

const ARENA_SIDE: Record<SizeId, number> = { small: 6, medium: 8, large: 8 };
/** O chão do campo: grama com manchas secas, sem terra solta (sai bordô). */
const RIVER_MIX = { dry: 0.58, dirt: 1 };
/** Rio de 3, 5 ou 8 casas por *Largura do rio*; o meio fundo só a partir do normal. */
const RIVER_HALF_WIDTH: readonly number[] = [1.5, 2.5, 4];
const RIVER_DEEP_HALF_WIDTH: readonly number[] = [0, 1.1, 2.3];
/** Quanto o rio serpenteia, em fração do lado que ele divide. */
const RIVER_WOBBLE = 0.14;
/** A estrada (2 casas, a largura da ponte) e quanto ela serpenteia. */
const ROAD_HALF_WIDTH = 1;
const ROAD_WOBBLE = 0.12;
const BRIDGE_TRIES = 20;
/** Mata: corte do ruído perto da margem (até `BANK_REACH` casas da água) e longe dela, por *Árvores*. */
const BANK_REACH = 5;
const BANK_GROVE_CUTS: readonly number[] = [0.62, 0.52, 0.42];
const FAR_GROVE_CUTS: readonly number[] = [0.8, 0.72, 0.64];
const GROVE_RAMP = 0.08;
const GROVE_DENSITY = 0.8;
const GROVE_SHAPE = { octaves: 2, scale: 0.18 };
/** Nada de árvore a menos disto (casas) da água. */
const TREE_WATER_GAP = 1;
const GROVE_ATTEMPTS_PER_CELL = 3;
const GROVE_BUDGETS: Record<SizeId, readonly number[]> = { small: [40, 80, 120], medium: [80, 160, 240], large: [120, 220, 300] };
const RIVER_GROVE: readonly GroveEntry[] = [
  { kind: "tree", weight: 6, room: 0.8, scale: [0.9, 1.35] },
  { kind: "pine", weight: 1, room: 0.65, scale: [0.85, 1.2] },
  { kind: "bush", weight: 3, room: 0.4, scale: [0.8, 1.3] },
];
/** Até onde (casas da água) é "beira" para os enfeites. */
const CLUTTER_BANK_REACH = 3;
const CLUTTER_GROUPS_PER_100: readonly number[] = [1, 2, 3.2];
/**
 * Os enfeites e onde nascem. Aqui `woods` é a **beira do rio** (a área dos enfeites recebe a beira no lugar da mata),
 * `open` é longe dela e `anywhere`, qualquer chão seco.
 */
const RIVER_CLUTTER: readonly ClutterEntry[] = [
  { kind: "tallGrass", weight: 4, count: [3, 7], spread: 1.8, spot: "woods" },
  { kind: "log", weight: 1.2, count: [1, 1], spread: 1, spot: "woods" },
  { kind: "boulder", weight: 1, count: [1, 2], spread: 1, spot: "woods" },
  { kind: "flowers", weight: 2.5, count: [2, 5], spread: 1.5, spot: "open" },
  { kind: "bush", weight: 1.2, count: [1, 3], spread: 1.2, spot: "open" },
  { kind: "stump", weight: 0.8, count: [1, 2], spread: 1, spot: "open" },
  { kind: "stones", weight: 2, count: [2, 4], spread: 1.2, spot: "anywhere" },
];
const ARENA_FRIENDLY: ReadonlySet<PropKind> = new Set(["tallGrass", "flowers", "stones"]);
/** Grupos de pedras na água rasa, por tamanho e *Enfeites*. */
const WATER_STONE_GROUPS: Record<SizeId, readonly number[]> = { small: [1, 2, 3], medium: [2, 3, 5], large: [3, 5, 7] };
const WATER_STONES: readonly { kind: PropKind; weight: number }[] = [
  { kind: "stones", weight: 2 },
  { kind: "boulder", weight: 1 },
];
/** O barco a remo fica pelo menos isto (casas) longe do meio da ponte. */
const BOAT_BRIDGE_GAP = 5;
const BOAT_TRIES = 12;
/** Outeiros onde o ruído passa disto, e nada de outeiro a menos de `HILL_WATER_GAP` casas da água. */
const HILL_CUT = 0.6;
const HILL_WATER_GAP = 2;

export function generateRiver(seed: number, size: SizeId, cols: number, rows: number, levels: RiverLevels, detail: SceneDetail): GeneratedScene {
  const random = createRandom(seed);
  const noises = createOutdoorNoises(seed);
  const waterNoise = createWaterNoise(seed);
  // O rio vai de cima a baixo numa cena mais larga que alta (as margens ficam com o lado comprido), no sentido sorteado.
  const across = cols >= rows;
  const span = across ? cols : rows;
  const enter = 0.38 + random.next() * 0.24;
  const leave = 0.38 + random.next() * 0.24;
  let riverFrom: PlanePoint = across ? { x: cols * enter, y: -1 } : { x: -1, y: rows * enter };
  let riverTo: PlanePoint = across ? { x: cols * leave, y: rows + 1 } : { x: cols + 1, y: rows * leave };
  if (random.chance(0.5)) [riverFrom, riverTo] = [riverTo, riverFrom];
  const river: River = {
    points: trailLine(waterNoise, riverFrom, riverTo, span * RIVER_WOBBLE),
    halfWidth: RIVER_HALF_WIDTH[levels.riverWidth],
    deepHalfWidth: RIVER_DEEP_HALF_WIDTH[levels.riverWidth],
  };
  const water: WaterPlan = { cols, rows, base: "land", rivers: [river], coast: null, islands: [], noise: waterNoise };

  // A ponte entre 30% e 70% do rio, com as pontas longe da moldura (a estrada chega por elas).
  const bridgeKind: BridgeKind = levels.riverWidth === 2 ? "stone" : "plank";
  const fitsFrame = (candidate: Omit<Bridge, "id">) =>
    [candidate.from, candidate.to].every((end) => end.x >= 2 && end.y >= 2 && end.x <= cols - 2 && end.y <= rows - 2);
  let bridge: Omit<Bridge, "id"> | null = null;
  for (let tries = 0; tries < BRIDGE_TRIES && !bridge; tries++) {
    const candidate = bridgeAcross(water, river, Math.floor(river.points.length * (0.3 + random.next() * 0.4)), bridgeKind, 2);
    if (candidate && fitsFrame(candidate)) bridge = candidate;
  }

  // A estrada pelo lado comprido: de uma borda até a ponta da ponte, e da outra ponta até a borda oposta.
  const edgePoint = (start: boolean): PlanePoint => {
    const along = 0.3 + random.next() * 0.4;
    return across ? { x: start ? -1 : cols + 1, y: rows * along } : { x: cols * along, y: start ? -1 : rows + 1 };
  };
  const roadOf = (from: PlanePoint, to: PlanePoint): Trail => {
    const distance = Math.sqrt((to.x - from.x) * (to.x - from.x) + (to.y - from.y) * (to.y - from.y));
    return { points: trailLine(noises.trail, from, to, distance * ROAD_WOBBLE), halfWidth: ROAD_HALF_WIDTH, kind: "packedEarth" };
  };
  const roadStart = edgePoint(true);
  const roadEnd = edgePoint(false);
  let roads: Trail[];
  if (bridge) {
    const fromFirst = across ? bridge.from.x <= bridge.to.x : bridge.from.y <= bridge.to.y;
    const [nearEnd, farEnd] = fromFirst ? [bridge.from, bridge.to] : [bridge.to, bridge.from];
    roads = [roadOf(roadStart, nearEnd), roadOf(farEnd, roadEnd)];
  } else roads = [roadOf(roadStart, roadEnd)];
  const plan: OutdoorGroundPlan = { cols, rows, noises, mix: RIVER_MIX, trails: roads, water };
  const { ground, trailCells } = drawOutdoorGround(plan);

  const onBridge = bridge ? bridgeCells(bridge, cols, rows) : new CellGrid(cols, rows);
  const walkable = new CellGrid(cols, rows);
  const dry = new CellGrid(cols, rows);
  const shallow = new CellGrid(cols, rows);
  const paths = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const kind = ground.get(col, row);
      const bridged = onBridge.get(col, row);
      walkable.set(col, row, GROUND_WALKABLE[kind] || bridged);
      dry.set(col, row, kind !== "waterShallow" && kind !== "waterDeep" && !bridged);
      shallow.set(col, row, kind === "waterShallow" && !bridged);
      paths.set(col, row, trailCells.get(col, row) || bridged);
    }

  // Distância (casas) de cada casa até a beira da água: a linha do meio menos a meia largura.
  const bankDistance = new Float32Array(cols * rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      let nearest = Infinity;
      for (let index = 1; index < river.points.length; index++)
        nearest = Math.min(nearest, squaredDistanceToSegment(col + 0.5, row + 0.5, river.points[index - 1], river.points[index]));
      bankDistance[row * cols + col] = Math.sqrt(nearest) - river.halfWidth;
    }
  const bankAt = (x: number, y: number) => bankDistance[Math.min(rows - 1, Math.floor(y)) * cols + Math.min(cols - 1, Math.floor(x))];

  // A arena na margem maior, junto da estrada que chega nela.
  const side = ARENA_SIDE[size];
  const bank = largestPart(dry);
  const arenaRoad =
    roads.find((road) => {
      const middle = road.points[Math.floor(road.points.length / 2)];
      return bank.get(Math.floor(middle.x), Math.floor(middle.y));
    }) ?? roads[0];
  const arena = nearestOpenSquare(bank, side, arenaRoad.points[Math.floor(arenaRoad.points.length / 2)]) ?? { col: 0, row: 0, side };
  const arenaCells = new CellGrid(cols, rows);
  arenaCells.fillRect(arena.col, arena.row, side, side);

  const nearPaths = grownCells(paths);
  const nearArena = grownCells(arenaCells);
  const groveCuts = { bank: BANK_GROVE_CUTS[levels.trees], far: FAR_GROVE_CUTS[levels.trees] };
  /** Chance de mata: nada fora do chão seco, na estrada, na arena e junto da água; mais cerrada na beira. */
  const woods = (x: number, y: number): number => {
    const col = Math.floor(x);
    const row = Math.floor(y);
    if (!dry.get(col, row) || nearPaths.get(col, row) || nearArena.get(col, row)) return 0;
    const fromWater = bankAt(x, y);
    if (fromWater < TREE_WATER_GAP) return 0;
    const cut = fromWater <= BANK_REACH ? groveCuts.bank : groveCuts.far;
    return Math.min(1, Math.max(0, (fractalNoise(noises.grove, x, y, GROVE_SHAPE) - cut) / GROVE_RAMP)) * GROVE_DENSITY;
  };
  const placer = createPropPlacer(random, [], dry, arena);
  placeCart(random, placer, roads, arenaCells);
  plantGroves(random, placer, {
    cols,
    rows,
    density: woods,
    entries: RIVER_GROVE,
    budget: GROVE_BUDGETS[size][levels.trees],
    attemptsPerCell: GROVE_ATTEMPTS_PER_CELL,
  });
  const nearBank = (x: number, y: number) => (dry.get(Math.floor(x), Math.floor(y)) && bankAt(x, y) <= CLUTTER_BANK_REACH ? 1 : 0);
  const groups = Math.round((cols * rows * CLUTTER_GROUPS_PER_100[levels.clutter]) / 100);
  scatterClutter(random, placer, { cols, rows, woods: nearBank, paths, arena, arenaFriendly: ARENA_FRIENDLY }, RIVER_CLUTTER, groups);

  // Na água rasa (longe da ponte): grupos de pedras e, no médio e no grande, o barco a remo encostado na margem.
  const clearOfBridge = new CellGrid(cols, rows);
  const bridgeMiddle = bridge ? { x: (bridge.from.x + bridge.to.x) / 2, y: (bridge.from.y + bridge.to.y) / 2 } : null;
  const nearBridge = grownCells(grownCells(onBridge));
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) clearOfBridge.set(col, row, shallow.get(col, row) && !nearBridge.get(col, row));
  const inWater = placer.on(clearOfBridge);
  for (let group = 0; group < WATER_STONE_GROUPS[size][levels.clutter] && placer.props.length < OUTDOOR_PROP_BUDGET; group++) {
    const kind = pickWeighted(random, WATER_STONES).kind;
    const count = random.int(1, 3);
    for (let tries = 0; tries < 20; tries++) {
      const col = random.int(0, cols - 1);
      const row = random.int(0, rows - 1);
      if (!clearOfBridge.get(col, row)) continue;
      placeCluster(random, inWater, kind, col + 0.5, row + 0.5, count, 1);
      break;
    }
  }
  if (size !== "small") {
    // As casas de água rasa encostadas na margem, longe da ponte; o barco tenta algumas, sorteadas.
    const moorings: PlanePoint[] = [];
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        if (!clearOfBridge.get(col, row)) continue;
        if (!(/* prettier-ignore */ [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([stepCol, stepRow]) => dry.get(col + stepCol, row + stepRow)))) continue;
        const alongX = col + 0.5 - (bridgeMiddle?.x ?? -Infinity);
        const alongY = row + 0.5 - (bridgeMiddle?.y ?? -Infinity);
        if (bridgeMiddle && alongX * alongX + alongY * alongY < BOAT_BRIDGE_GAP * BOAT_BRIDGE_GAP) continue;
        moorings.push({ x: col + 0.5, y: row + 0.5 });
      }
    for (let tries = 0; tries < BOAT_TRIES && moorings.length > 0; tries++) {
      const mooring = moorings[random.int(0, moorings.length - 1)];
      const tangent = lineTangent(river.points, nearestIndex(river.points, mooring.x, mooring.y));
      if (inWater.place("rowboat", mooring.x, mooring.y, Math.round(compassDegrees(tangent.x, tangent.y) + random.int(-15, 15) + 360) % 360)) break;
    }
  }

  const scene: GeneratedScene = {
    cols,
    rows,
    frameStyle: "wood",
    wallStyle: "wood",
    indoor: false,
    terrain: {},
    floors: {},
    relief: {},
    walls: [],
    torches: [],
    props: placer.props,
    stairs: [],
    bridges: bridge ? [bridge] : [],
    currents: [riverCurrent(river, cols, rows)],
    walkable,
    ground,
    arena,
    paths,
  };
  if (detail === "full") {
    scene.terrain = paintOutdoorGround(plan);
    const keepFlat = new CellGrid(cols, rows);
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++)
        if (paths.get(col, row) || arenaCells.get(col, row) || !dry.get(col, row) || bankDistance[row * cols + col] < HILL_WATER_GAP)
          keepFlat.set(col, row, true);
    scene.relief = raiseHills(noises.hills, keepFlat, HILL_CUT);
  }
  return scene;
}

/** O maior pedaço ligado (4 vizinhos) das casas marcadas; empate: o primeiro na leitura. */
function largestPart(cells: CellGrid): CellGrid {
  const seen = new CellGrid(cells.cols, cells.rows);
  let best = new CellGrid(cells.cols, cells.rows);
  let bestCount = 0;
  for (let row = 0; row < cells.rows; row++)
    for (let col = 0; col < cells.cols; col++) {
      if (!cells.get(col, row) || seen.get(col, row)) continue;
      const part = reachableFrom(cells, { col, row });
      const count = part.count();
      for (let partRow = 0; partRow < cells.rows; partRow++)
        for (let partCol = 0; partCol < cells.cols; partCol++) if (part.get(partCol, partRow)) seen.set(partCol, partRow, true);
      if (count > bestCount) {
        best = part;
        bestCount = count;
      }
    }
  return best;
}

/** O ponto da linha mais perto de (x, y). */
function nearestIndex(points: readonly PlanePoint[], x: number, y: number): number {
  let best = 0;
  let bestSquared = Infinity;
  for (const [index, point] of points.entries()) {
    const squared = (point.x - x) * (point.x - x) + (point.y - y) * (point.y - y);
    if (squared < bestSquared) {
      bestSquared = squared;
      best = index;
    }
  }
  return best;
}

/** Uma carroça (às vezes tombada) na beira da estrada, girada pela direção dela; fora da arena. */
function placeCart(random: Random, placer: PropPlacer, roads: readonly Trail[], arenaCells: CellGrid) {
  const kind: PropKind = random.chance(0.3) ? "cartTipped" : "cart";
  for (let tries = 0; tries < 10; tries++) {
    const road = roads[random.int(0, roads.length - 1)];
    const index = Math.floor(road.points.length * (0.2 + random.next() * 0.6));
    const tangent = lineTangent(road.points, index);
    const rotation = Math.round(compassDegrees(tangent.x, tangent.y) + random.int(-10, 10) + 360) % 360;
    const sideSign = random.chance(0.5) ? 1 : -1;
    const x = road.points[index].x - tangent.y * sideSign * (ROAD_HALF_WIDTH + 1.4);
    const y = road.points[index].y + tangent.x * sideSign * (ROAD_HALF_WIDTH + 1.4);
    if (arenaCells.get(Math.floor(x), Math.floor(y))) continue;
    if (placer.place(kind, x, y, rotation)) return;
  }
}
