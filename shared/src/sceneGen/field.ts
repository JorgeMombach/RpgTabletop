import type { PropKind, Wall } from "../types";
import { CellGrid } from "./grid";
import { fractalNoise } from "./noise";
import type { Level } from "./options";
import {
  compassDegrees,
  createOutdoorNoises,
  drawOutdoorGround,
  grownCells,
  nearestOpenSquare,
  paintOutdoorGround,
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
import { createPropPlacer, roundToCent, type PropPlacer } from "./placement";
import { createRandom, type Random } from "./random";
import type { GeneratedScene, SceneDetail } from "./scene";

/**
 * Campo (docs/design/gerador.md): grama aberta com manchas secas; uma estrada de terra batida de borda a borda (e um
 * caminho que sai dela no médio e no grande, com a placa no cruzamento); poucos bosquetes longe da estrada; pedras em
 * grupos; um trecho de cerca à beira da estrada, com uma abertura; uma carroça na beira; capim alto, flores e arbustos;
 * outeiros suaves. Ao ar livre, sem luz.
 */

type SizeId = "small" | "medium" | "large";

export interface FieldLevels {
  trees: Level;
  stones: Level;
  clutter: Level;
}

/** Lado da área de luta: 6 no pequeno, 8 nos outros. */
const ARENA_SIDE: Record<SizeId, number> = { small: 6, medium: 8, large: 8 };
/** Grama com manchas de grama seca (a 1ª versão, com metade seca, ficou cinza na tela); sem terra solta (sai bordô). */
const FIELD_MIX = { dry: 0.58, dirt: 1 };
/** Estrada (3 casas) e caminho (2 casas): meia largura e quanto serpenteiam, em fração do lado que cruzam. */
const ROAD_HALF_WIDTH = 1.5;
const PATH_HALF_WIDTH = 1;
const ROAD_WOBBLE = 0.16;
const PATH_WOBBLE = 0.12;
/** Bosquetes por tamanho e nível de *Árvores* (menor e maior), e o raio de cada um. */
const GROVE_COUNTS: Record<SizeId, readonly (readonly [number, number])[]> = {
  small: [
    [1, 2],
    [2, 4],
    [4, 6],
  ],
  medium: [
    [2, 4],
    [4, 7],
    [6, 10],
  ],
  large: [
    [3, 5],
    [6, 9],
    [9, 14],
  ],
};
const GROVE_RADIUS: readonly [number, number] = [2, 4];
const GROVE_WOBBLE = 0.8;
const GROVE_DENSITY = 0.85;
/** Árvore solta fora dos bosquetes (chance por ponto sorteado). */
const LONE_TREE_DENSITY = 0.003;
/** Casas livres entre um bosquete e a estrada, e tentativas de achar o centro dele. */
const GROVE_ROAD_GAP = 3;
const GROVE_CENTER_TRIES = 30;
const GROVE_ATTEMPTS_PER_CELL = 3;
const GROVE_BUDGETS: Record<SizeId, number> = { small: 90, medium: 180, large: 260 };
/** As árvores do campo: mais copa redonda, poucos pinheiros, arbustos em volta. */
const FIELD_GROVE: readonly GroveEntry[] = [
  { kind: "tree", weight: 6, room: 0.8, scale: [0.9, 1.35] },
  { kind: "pine", weight: 1, room: 0.65, scale: [0.85, 1.2] },
  { kind: "bush", weight: 3, room: 0.4, scale: [0.8, 1.3] },
];
/** Cerca: comprimento (casas de estrada que acompanha), distância do meio da estrada, pedaço do "L" e tentativas. */
const FENCE_LENGTH: Record<SizeId, readonly [number, number]> = { small: [6, 12], medium: [10, 18], large: [14, 24] };
const FENCE_OFFSET = ROAD_HALF_WIDTH + 1.6;
const FENCE_ARM: readonly [number, number] = [3, 6];
const FENCE_STEP = 2;
const FENCE_TRIES = 40;
/**
 * Reserva, quando as tentativas sorteadas não cabem (estrada muito curva no grande: na parte de dentro da curva, a
 * `FENCE_OFFSET` a cerca encosta na estrada): mais longe dela, sem braço, no comprimento mínimo do tamanho, varrendo
 * os pontos da estrada e os dois lados. Sem sorteio, então as cenas que já tinham cerca não mudam.
 */
const FENCE_RESERVE_OFFSETS: readonly number[] = [FENCE_OFFSET + 1, FENCE_OFFSET + 2, FENCE_OFFSET + 3];
/** Outeiros onde o ruído passa disto (o campo ondula mais que a floresta). */
const HILL_CUT = 0.58;
/** Grupos de pedras e de enfeites a cada 100 casas, por nível. */
const STONE_GROUPS_PER_100: readonly number[] = [0.4, 0.9, 1.6];
const CLUTTER_GROUPS_PER_100: readonly number[] = [1, 2, 3.2];

const STONE_TABLE: readonly ClutterEntry[] = [
  { kind: "boulder", weight: 2, count: [1, 3], spread: 1.5, spot: "anywhere" },
  { kind: "stones", weight: 3, count: [2, 4], spread: 1.3, spot: "anywhere" },
];
const FIELD_CLUTTER: readonly ClutterEntry[] = [
  { kind: "tallGrass", weight: 4, count: [3, 7], spread: 2, spot: "open" },
  { kind: "flowers", weight: 3, count: [2, 5], spread: 1.6, spot: "open" },
  { kind: "bush", weight: 1.5, count: [1, 3], spread: 1.2, spot: "edge" },
  { kind: "stump", weight: 0.8, count: [1, 2], spread: 1, spot: "edge" },
];
const ARENA_FRIENDLY: ReadonlySet<PropKind> = new Set(["tallGrass", "flowers", "stones"]);

interface Grove {
  x: number;
  y: number;
  radius: number;
}

/** A direção da linha no ponto `index` (do ponto de trás para o da frente), de comprimento 1. */
function tangentAt(points: readonly PlanePoint[], index: number): PlanePoint {
  const before = points[Math.max(0, index - 1)];
  const after = points[Math.min(points.length - 1, index + 1)];
  const alongX = after.x - before.x;
  const alongY = after.y - before.y;
  const length = Math.sqrt(alongX * alongX + alongY * alongY) || 1;
  return { x: alongX / length, y: alongY / length };
}

export function generateField(seed: number, size: SizeId, cols: number, rows: number, levels: FieldLevels, detail: SceneDetail): GeneratedScene {
  const random = createRandom(seed);
  const noises = createOutdoorNoises(seed);
  const horizontal = cols >= rows;
  // A estrada pelo lado comprido, entrando e saindo entre 30% e 70% do outro lado.
  const enter = 0.3 + random.next() * 0.4;
  const leave = 0.3 + random.next() * 0.4;
  const roadFrom: PlanePoint = horizontal ? { x: -1, y: rows * enter } : { x: cols * enter, y: -1 };
  const roadTo: PlanePoint = horizontal ? { x: cols + 1, y: rows * leave } : { x: cols * leave, y: rows + 1 };
  const road: Trail = {
    points: trailLine(noises.trail, roadFrom, roadTo, (horizontal ? rows : cols) * ROAD_WOBBLE),
    halfWidth: ROAD_HALF_WIDTH,
    kind: "packedEarth",
  };
  const trails = [road];
  // No médio e no grande, um caminho sai da estrada para uma das bordas do lado.
  let junction: PlanePoint | null = null;
  if (size !== "small") {
    junction = road.points[Math.floor(road.points.length * (0.3 + random.next() * 0.4))];
    const towardStart = random.chance(0.5);
    const drift = (random.next() * 2 - 1) * 0.2;
    const end: PlanePoint = horizontal
      ? { x: junction.x + drift * cols, y: towardStart ? -1 : rows + 1 }
      : { x: towardStart ? -1 : cols + 1, y: junction.y + drift * rows };
    const span = horizontal ? Math.abs(end.y - junction.y) : Math.abs(end.x - junction.x);
    trails.push({ points: trailLine(noises.trail, junction, end, span * PATH_WOBBLE), halfWidth: PATH_HALF_WIDTH, kind: "packedEarth" });
  }
  const plan: OutdoorGroundPlan = { cols, rows, noises, mix: FIELD_MIX, trails };
  const { ground, trailCells } = drawOutdoorGround(plan);

  const walkable = new CellGrid(cols, rows);
  walkable.fillRect(0, 0, cols, rows);
  // A arena junto da estrada, entre 30% e 70% dela, de um dos lados.
  const side = ARENA_SIDE[size];
  const arenaIndex = Math.floor(road.points.length * (0.3 + random.next() * 0.4));
  const arenaTangent = tangentAt(road.points, arenaIndex);
  const arenaSide = random.chance(0.5) ? 1 : -1;
  const arenaAt = road.points[arenaIndex];
  const arenaTarget = { x: arenaAt.x - arenaTangent.y * arenaSide * (side / 2), y: arenaAt.y + arenaTangent.x * arenaSide * (side / 2) };
  const arena = nearestOpenSquare(walkable, side, arenaTarget) ?? { col: 0, row: 0, side };
  const arenaCells = new CellGrid(cols, rows);
  arenaCells.fillRect(arena.col, arena.row, side, side);

  const walls = buildFence(random, road, FENCE_LENGTH[size], { cols, rows, paths: grownCells(trailCells), arenaCells: grownCells(arenaCells) });
  const placed = walls.map((wall, index): Wall => ({ ...wall, id: `gen${index}` }));
  const placer = createPropPlacer(random, placed, walkable, arena);
  placeRoadside(random, placer, road, junction, { paths: trailCells, avoid: arenaCells });

  // Bosquetes longe da estrada e da arena; uma árvore solta aqui e ali.
  const nearRoad = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      if (!trailCells.get(col, row) && !arenaCells.get(col, row)) continue;
      for (let aroundRow = row - GROVE_ROAD_GAP; aroundRow <= row + GROVE_ROAD_GAP; aroundRow++)
        for (let aroundCol = col - GROVE_ROAD_GAP; aroundCol <= col + GROVE_ROAD_GAP; aroundCol++) nearRoad.set(aroundCol, aroundRow, true);
    }
  const groves: Grove[] = [];
  const [fewest, most] = GROVE_COUNTS[size][levels.trees];
  const groveCount = random.int(fewest, most);
  for (let index = 0; index < groveCount; index++)
    for (let tries = 0; tries < GROVE_CENTER_TRIES; tries++) {
      const x = random.next() * cols;
      const y = random.next() * rows;
      if (nearRoad.get(Math.floor(x), Math.floor(y))) continue;
      groves.push({ x, y, radius: GROVE_RADIUS[0] + random.next() * (GROVE_RADIUS[1] - GROVE_RADIUS[0]) });
      break;
    }
  const nearTrail = grownCells(trailCells);
  const woods = (x: number, y: number): number => {
    const col = Math.floor(x);
    const row = Math.floor(y);
    if (nearTrail.get(col, row) || arenaCells.get(col, row)) return 0;
    for (const grove of groves) {
      const alongX = x - grove.x;
      const alongY = y - grove.y;
      const edge = grove.radius + (fractalNoise(noises.grove, x, y, { octaves: 2, scale: 0.4 }) - 0.5) * 2 * GROVE_WOBBLE;
      if (alongX * alongX + alongY * alongY < edge * edge) return GROVE_DENSITY;
    }
    return nearRoad.get(col, row) ? 0 : LONE_TREE_DENSITY;
  };
  plantGroves(random, placer, { cols, rows, density: woods, entries: FIELD_GROVE, budget: GROVE_BUDGETS[size], attemptsPerCell: GROVE_ATTEMPTS_PER_CELL });
  const area = { cols, rows, woods, paths: trailCells, arena, arenaFriendly: ARENA_FRIENDLY };
  scatterClutter(random, placer, area, STONE_TABLE, Math.round((cols * rows * STONE_GROUPS_PER_100[levels.stones]) / 100));
  scatterClutter(random, placer, area, FIELD_CLUTTER, Math.round((cols * rows * CLUTTER_GROUPS_PER_100[levels.clutter]) / 100));

  const scene: GeneratedScene = {
    cols,
    rows,
    frameStyle: "wood",
    wallStyle: "fence",
    indoor: false,
    terrain: {},
    floors: {},
    relief: {},
    walls,
    torches: [],
    props: placer.props,
    stairs: [],
    bridges: [],
    currents: [],
    walkable,
    ground,
    arena,
    paths: trailCells,
  };
  if (detail === "full") {
    scene.terrain = paintOutdoorGround(plan);
    const keepFlat = new CellGrid(cols, rows);
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) if (trailCells.get(col, row) || arenaCells.get(col, row)) keepFlat.set(col, row, true);
    scene.relief = raiseHills(noises.hills, keepFlat, HILL_CUT);
  }
  return scene;
}

/**
 * Um trecho de cerca acompanhando a estrada, a `FENCE_OFFSET` do meio dela, de um lado, em pedaços de 2 casas, com
 * uma abertura de um pedaço no meio; às vezes um braço saindo da estrada na ponta (um "L"). Nunca fecha um cercado,
 * nunca passa na estrada, no caminho, na arena (com uma casa de folga) nem fora da moldura. Sem lugar sorteado, a
 * reserva (`FENCE_RESERVE_OFFSETS`); sem lugar nenhum (não visto nas sementes conferidas), sem cerca.
 */
function buildFence(
  random: Random,
  road: Trail,
  lengths: readonly [number, number],
  area: { cols: number; rows: number; paths: CellGrid; arenaCells: CellGrid },
): Omit<Wall, "id">[] {
  const { cols, rows, paths, arenaCells } = area;
  const fits = (from: PlanePoint, to: PlanePoint) => {
    for (let step = 0; step <= 4; step++) {
      const x = from.x + ((to.x - from.x) * step) / 4;
      const y = from.y + ((to.y - from.y) * step) / 4;
      if (x < 0.5 || y < 0.5 || x > cols - 0.5 || y > rows - 0.5) return false;
      if (paths.get(Math.floor(x), Math.floor(y)) || arenaCells.get(Math.floor(x), Math.floor(y))) return false;
    }
    return true;
  };
  const allFit = (walls: Omit<Wall, "id">[]) => walls.every((wall) => fits({ x: wall.from.col, y: wall.from.row }, { x: wall.to.col, y: wall.to.row }));
  for (let tries = 0; tries < FENCE_TRIES; tries++) {
    // Metade das tentativas no comprimento sorteado; depois cada uma encurta a cerca (a estrada curva, o caminho do
    // lado e a arena tiram lugar no grande).
    const shrink = Math.max(0, tries - FENCE_TRIES / 2) / FENCE_TRIES;
    const length = Math.max(4, Math.round(random.int(lengths[0], lengths[1]) * (1 - shrink * 2 + shrink * shrink)));
    const start = Math.floor(road.points.length * (0.15 + random.next() * 0.6));
    const sideSign = random.chance(0.5) ? 1 : -1;
    const withArm = random.chance(0.5);
    const armLength = random.int(FENCE_ARM[0], FENCE_ARM[1]);
    const last = Math.min(road.points.length - 1, start + length);
    const walls = fenceAlong(road, start, last, sideSign, FENCE_OFFSET, withArm ? armLength : 0);
    if (walls.length > 0 && allFit(walls)) return walls;
  }
  const reserveLength = lengths[0];
  for (const offset of FENCE_RESERVE_OFFSETS)
    for (let start = 0; start + reserveLength < road.points.length; start++)
      for (const sideSign of [1, -1]) {
        const walls = fenceAlong(road, start, start + reserveLength, sideSign, offset, 0);
        if (walls.length > 0 && allFit(walls)) return walls;
      }
  return [];
}

/**
 * Os pedaços de uma cerca: os pontos da estrada de `start` a `last` (de `FENCE_STEP` em `FENCE_STEP`) empurrados
 * `offset` casas para o lado `sideSign`, com uma abertura de um pedaço no meio e, se `armLength` > 0, o braço do "L"
 * na ponta. Postes de menos (menos de 3): nenhum pedaço.
 */
function fenceAlong(road: Trail, start: number, last: number, sideSign: number, offset: number, armLength: number): Omit<Wall, "id">[] {
  const posts: PlanePoint[] = [];
  for (let index = start; index <= last; index += FENCE_STEP) {
    const tangent = tangentAt(road.points, index);
    const point = road.points[index];
    posts.push({ x: roundToCent(point.x - tangent.y * sideSign * offset), y: roundToCent(point.y + tangent.x * sideSign * offset) });
  }
  if (posts.length < 3) return [];
  const gap = Math.floor(posts.length / 2) - 1;
  const walls: Omit<Wall, "id">[] = [];
  for (let index = 1; index < posts.length; index++) {
    if (index - 1 === gap) continue;
    walls.push({ from: { col: posts[index - 1].x, row: posts[index - 1].y }, to: { col: posts[index].x, row: posts[index].y } });
  }
  if (armLength > 0) {
    const end = posts[posts.length - 1];
    const tangent = tangentAt(road.points, last);
    const away = { x: roundToCent(end.x - tangent.y * sideSign * armLength), y: roundToCent(end.y + tangent.x * sideSign * armLength) };
    walls.push({ from: { col: end.x, row: end.y }, to: { col: away.x, row: away.y } });
  }
  return walls;
}

/**
 * A carroça (às vezes tombada) na beira da estrada, longe da arena, e a placa no cruzamento do caminho (ou na beira
 * da estrada, no pequeno). Cada uma tenta alguns pontos até caber; fora da estrada e do caminho.
 */
function placeRoadside(random: Random, placer: PropPlacer, road: Trail, junction: PlanePoint | null, keepOut: { paths: CellGrid; avoid: CellGrid }) {
  const { paths, avoid } = keepOut;
  const placeBeside = (kind: PropKind, index: number, distance: number, rotation: number): boolean => {
    const tangent = tangentAt(road.points, index);
    for (const sideSign of [1, -1]) {
      const point = road.points[index];
      const x = point.x - tangent.y * sideSign * distance;
      const y = point.y + tangent.x * sideSign * distance;
      const col = Math.floor(roundToCent(x));
      const row = Math.floor(roundToCent(y));
      if (paths.get(col, row) || avoid.get(col, row)) continue;
      if (placer.place(kind, x, y, rotation)) return true;
    }
    return false;
  };
  const cartKind: PropKind = random.chance(0.3) ? "cartTipped" : "cart";
  for (let tries = 0; tries < 10; tries++) {
    const index = Math.floor(road.points.length * (0.1 + random.next() * 0.8));
    const tangent = tangentAt(road.points, index);
    const rotation = Math.round(compassDegrees(tangent.x, tangent.y) + random.int(-10, 10) + 360) % 360;
    if (placeBeside(cartKind, index, ROAD_HALF_WIDTH + 1.4, rotation)) break;
  }
  const signIndex = junction ? road.points.indexOf(junction) : Math.floor(road.points.length * (0.2 + random.next() * 0.6));
  for (let tries = 0; tries < 6; tries++) {
    // No cruzamento, de um lado e do outro do caminho; depois, um pouco para a frente e para trás.
    const index = Math.max(0, Math.min(road.points.length - 1, signIndex + (tries >> 1) * (tries % 2 === 0 ? 2 : -2) + (tries % 2 === 0 ? 2 : -2)));
    if (placeBeside("signpost", index, ROAD_HALF_WIDTH + 0.9, random.int(0, 359))) break;
  }
}
