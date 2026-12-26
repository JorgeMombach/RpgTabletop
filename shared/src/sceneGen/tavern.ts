import { paintFloor, type FloorChunks } from "../floor";
import type { TerrainChunks } from "../terrain";
import { PROP_DEFAULTS, PROP_VARIANTS, type GridPos, type MapProp, type MapTorch, type MapTorchStyle, type PropKind, type Wall } from "../types";
import { buildRoomWalls, edgeKey, furnishPlaces, LIGHT_GAP, LightGrid, lightRooms, OUTSIDE, pickWindows } from "./building";
import { TABLE_KINDS, TAVERN_FURNITURE, type TavernFurniture, type TavernPlace } from "./furniture";
import { CellGrid } from "./grid";
import { GroundGrid, groundRuns } from "./ground";
import { createNoise, fractalNoise } from "./noise";
import { GEN_CAPS, type Level } from "./options";
import {
  createOutdoorNoises,
  drawOutdoorGround,
  grownCells,
  paintOutdoorGround,
  plantGroves,
  scatterClutter,
  trailLine,
  type ClutterEntry,
  type GroveEntry,
  type OutdoorGroundPlan,
  type Trail,
} from "./outdoor";
import { createPropPlacer, placeCluster, PROP_SEED_COUNT, roundToCent, variantSeed, type Obstacle, type PropPlacer } from "./placement";
import { createRandom, type Random } from "./random";
import type { GeneratedScene, SceneDetail } from "./scene";
import { planLocal, type DoorEdge, type TavernLevels, type TavernSize } from "./tavernLayout";

/**
 * Taverna (docs/design/gerador.md): o prédio de madeira por blocos na parte de trás do mapa (o salão com a área de
 * luta, mesas em grupos, balcão e lareira; a faixa do fundo com a cozinha; alas de quartos, com corredor nas largas;
 * às vezes uma varanda) e o pátio de fora na frente, até a moldura, com o caminho saindo da porta. A planta fica em
 * tavernLayout.ts; aqui ela é espelhada e virada por sorteio (a frente fica embaixo ou em cima e as alas de qualquer
 * lado), vira paredes, recebe a mobília pela tabela `TAVERN_FURNITURE` (sorteio próprio: trocar a tabela não mexe na
 * planta), o pátio, a bagunça, a luz e a pintura do chão.
 */

export type { TavernLevels } from "./tavernLayout";

/** Tentativas com outra semente derivada, se a planta não fechar ou passar do teto de paredes. */
const PLAN_ATTEMPTS = 12;

/** Mistura da semente para o sorteio da mobília e o da pintura do chão, separados do da planta. */
const FURNISH_SEED_MIX = 0x2c1b3c6d;
/** Mistura da semente do chão para o sorteio das janelas: elas não mexem na planta nem mudam com a mobília. */
const WINDOW_SEED_MIX = 0x1f3a9e57;
const PAINT_SEED_MIX = 0x5bd1e995;

/** Manchas de grama seca e terra no pátio (como no campo, com menos terra). */
const PATIO_MIX = { dry: 0.6, dirt: 0.78 };
/** Meia largura (casas) do caminho da porta até a moldura, e do terreiro de terra batida na frente da porta. */
const PATH_HALF_WIDTH = 1.1;
const APRON_HALF_WIDTH = 2;
/** Quanto o caminho vai e vem, pela distância que ele anda. */
const PATH_WOBBLE = 0.22;

/** A planta pronta: a cena (sem mobília) e o chão de fora, que a pintura refaz igual. */
export interface TavernPlan {
  scene: GeneratedScene;
  outdoor: OutdoorGroundPlan;
}

export function generateTavern(
  seed: number,
  size: TavernSize,
  cols: number,
  rows: number,
  levels: TavernLevels,
  detail: SceneDetail,
  furniture: TavernFurniture = TAVERN_FURNITURE,
): GeneratedScene {
  // Planta que não fecha ou passa do teto de paredes: outra semente derivada.
  let plan: TavernPlan | undefined;
  for (let attempt = 0; attempt < PLAN_ATTEMPTS && (!plan || plan.scene.walls.length > GEN_CAPS.walls); attempt++)
    plan = planTavern(createRandom(seed + attempt), size, cols, rows, levels) ?? plan;
  if (!plan) throw new Error("A taverna não fechou em nenhuma tentativa.");
  const { props, torches } = furnishTavern(createRandom((seed ^ FURNISH_SEED_MIX) >>> 0), plan.scene, furniture, size, levels.mess);
  const scene = { ...plan.scene, props, torches };
  if (detail === "preview") return scene;
  const paint = paintTavern(createRandom((seed ^ PAINT_SEED_MIX) >>> 0), scene.ground, plan.outdoor);
  return { ...scene, terrain: paint.terrain, floors: paint.floors };
}

/**
 * Móvel desenhado em pé sobe na tela: na parede do alto, fica mais para dentro, senão a cobre (B-84). O balcão desce
 * junto da prateleira, para continuar cabendo gente entre os dois.
 */
const TOP_WALL_INSET: Partial<Record<TavernPlace["role"], number>> = { shelf: 0.35, counter: 0.35, tap: 0.3, stove: 0.3, worktable: 0.3 };

/**
 * A planta e os lugares de mobília (sem objetos nem luz: isso é da `furnishTavern`), já espelhada e virada, com o
 * chão do pátio. Nenhuma, se a combinação sorteada não fechou.
 */
export function planTavern(random: Random, size: TavernSize, cols: number, rows: number, levels: TavernLevels): TavernPlan | undefined {
  // Os sorteios de fora da planta primeiro: a planta gasta mais ou menos sorteios conforme a mobília, e o lado da
  // frente não pode mudar com ela.
  const mirror = random.chance(0.5);
  const flip = random.chance(0.5);
  const noiseSeed = random.int(1, 2 ** 31 - 1);
  const pathDrift = random.next() * 2 - 1;
  const local = planLocal(random, size, cols, rows, levels);
  if (!local) return undefined;
  const cellCol = (col: number) => (mirror ? cols - 1 - col : col);
  const cellRow = (row: number) => (flip ? rows - 1 - row : row);
  const pointCol = (col: number) => roundToCent(mirror ? cols - col : col);
  const pointRow = (row: number) => roundToCent(flip ? rows - row : row);
  const turn = (rotation: number) => {
    const mirrored = mirror ? (360 - rotation) % 360 : rotation;
    return flip ? (540 - mirrored) % 360 : mirrored;
  };

  // O pátio: as manchas de grama, o terreiro na frente da porta e o caminho até a moldura da frente.
  const entrance = { x: pointCol(local.entrance.x), y: pointRow(local.entrance.y) };
  const front = flip ? -1 : rows + 1;
  const pathEnd = { x: Math.min(cols - 2, Math.max(2, entrance.x + pathDrift * cols * 0.25)), y: front };
  const noises = createOutdoorNoises(noiseSeed);
  const apron: Trail = { points: [entrance, { x: entrance.x, y: entrance.y + (flip ? -1.5 : 1.5) }], halfWidth: APRON_HALF_WIDTH, kind: "packedEarth" };
  const path: Trail = {
    points: trailLine(noises.trail, entrance, pathEnd, Math.abs(front - entrance.y) * PATH_WOBBLE),
    halfWidth: PATH_HALF_WIDTH,
    kind: "packedEarth",
  };
  const outdoor: OutdoorGroundPlan = { cols, rows, noises, mix: PATIO_MIX, trails: [apron, path] };
  const { ground, trailCells } = drawOutdoorGround(outdoor);

  const regions = new Int16Array(cols * rows);
  const walkable = new CellGrid(cols, rows);
  walkable.fillRect(0, 0, cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const index = row * cols + col;
      const region = local.regions[index];
      const target = cellRow(row) * cols + cellCol(col);
      regions[target] = region;
      if (region === OUTSIDE) continue;
      ground.set(cellCol(col), cellRow(row), local.carpet[index] ? "carpet" : "plank");
      trailCells.set(cellCol(col), cellRow(row), false);
    }
  const keysOf = (edges: readonly DoorEdge[]) =>
    new Set(
      edges.map((edge) => {
        const [first, second] = [edge.first, edge.second]
          .map((cell) => ({ col: cellCol(cell.col), row: cellRow(cell.row) }))
          .sort((left, right) => left.row - right.row || left.col - right.col);
        return edgeKey(first, second);
      }),
    );
  const doorKeys = keysOf(local.doors);
  const openKeys = keysOf(local.openings);
  const places = local.places.map((place): TavernPlace => {
    const rotation = turn(place.rotation);
    const inset = rotation === 0 ? (TOP_WALL_INSET[place.role] ?? 0) : 0;
    return { ...place, col: pointCol(place.col), row: roundToCent(pointRow(place.row) + inset), rotation };
  });
  const { side } = local.arena;
  const arena = { col: mirror ? cols - local.arena.col - side : local.arena.col, row: flip ? rows - local.arena.row - side : local.arena.row, side };
  const windowKeys = pickWindows(createRandom((noiseSeed ^ WINDOW_SEED_MIX) >>> 0), regions, doorKeys, places, cols, rows);
  const walls = buildRoomWalls(regions, doorKeys, openKeys, windowKeys, cols, rows);
  // Cena aberta (B-47): a luz segue a hora. Dentro do prédio, o telhado invisível (docs/design/paredes.md) tira a
  // sombra do sol e baixa a luz do dia; o sol entra pelas janelas. De noite, só as luzes de dentro.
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
    torches: [],
    props: [],
    stairs: [],
    bridges: [],
    currents: [],
    walkable,
    ground,
    arena,
    paths: trailCells,
    places,
  };
  return { scene, outdoor };
}

/**
 * O pátio (sorteio próprio, tirado primeiro: a tabela não mexe nele) e o que cada lugar vira, pela tabela: objetos
 * pelo `createPropPlacer` (sem encavalar, fora de parede e porta) e luzes no chão, fora da parede; depois a bagunça
 * pelo nível e a luz que falta. Sorteio próprio: a planta já está decidida.
 */
export function furnishTavern(
  random: Random,
  plan: GeneratedScene,
  furniture: TavernFurniture,
  size: TavernSize,
  mess: Level,
): { props: GeneratedScene["props"]; torches: Omit<MapTorch, "id">[] } {
  const { walkable, arena } = plan;
  const placed = plan.walls.map((wall, index): Wall => ({ ...wall, id: `gen${index}` }));
  const patioRandom = createRandom(random.int(1, 2 ** 31 - 1));
  const lanterns = (plan.places ?? []).filter((place) => place.role === "lantern").map((place): Obstacle => ({ x: place.col, y: place.row, radius: 0.9 }));
  const patio = decoratePatio(patioRandom, plan, placed, lanterns, size);
  const obstacles: Obstacle[] = patio.map((prop) => ({ x: prop.col, y: prop.row, radius: PROP_DEFAULTS[prop.kind].foot * prop.size }));
  const placer = createPropPlacer(random, placed, walkable, arena, obstacles);
  const torches: Omit<MapTorch, "id">[] = [];
  furnishPlaces(random, placer, plan.places ?? [], furniture, { walkable, walls: placed, torches, obstacles });
  setTables(random, placer.props);
  const light = new LightGrid(plan.walls, plan.cols, plan.rows, walkable);
  makeMess(random, placer, light, plan, size, mess);
  const props = [...patio, ...placer.props];
  lightTavern(random, light, plan, placed, props, torches, size);
  return { props, torches };
}

/** Árvores e arbustos do pátio, mais nas bordas do mapa e longe do prédio e do caminho. */
const PATIO_GROVE: readonly GroveEntry[] = [
  { kind: "tree", weight: 5, room: 0.8, scale: [0.85, 1.3] },
  { kind: "pine", weight: 2, room: 0.65, scale: [0.85, 1.25] },
  { kind: "bush", weight: 3, room: 0.4, scale: [0.8, 1.3] },
];
const PATIO_GROVE_BUDGET: Record<TavernSize, number> = { small: 12, medium: 26, large: 42 };
const PATIO_CLUTTER: readonly ClutterEntry[] = [
  { kind: "tallGrass", weight: 4, count: [2, 5], spread: 1.6, spot: "open" },
  { kind: "flowers", weight: 3, count: [2, 4], spread: 1.4, spot: "open" },
  { kind: "bush", weight: 1.5, count: [1, 2], spread: 1, spot: "edge" },
  { kind: "stones", weight: 1, count: [1, 3], spread: 1, spot: "anywhere" },
  { kind: "stump", weight: 0.6, count: [1, 1], spread: 0.5, spot: "edge" },
];
const PATIO_CLUTTER_PER_100 = 1.1;
/** Grupos de barris, caixotes e sacos encostados na parede de fora. */
const WALL_PILES: Record<TavernSize, number> = { small: 1, medium: 2, large: 3 };
const WALL_PILE_KINDS: readonly PropKind[] = ["barrel", "crates", "sacks", "barrel"];

/**
 * O pátio (B-48): árvores e arbustos nas bordas, capim, flores e pedras; um poço e uma carroça às vezes; pilhas
 * encostadas na parede de fora; uma placa onde o caminho chega na moldura. Nada no caminho, no terreiro nem colado no
 * prédio; nada em cima das lanternas.
 */
function decoratePatio(random: Random, plan: GeneratedScene, walls: Wall[], lanterns: readonly Obstacle[], size: TavernSize): GeneratedScene["props"] {
  const { cols, rows, ground } = plan;
  const isInside = (col: number, row: number) => {
    const kind = ground.get(col, row);
    return kind === "plank" || kind === "carpet";
  };
  // Passos de cada casa até o prédio (e a varanda).
  const distance = new Int32Array(cols * rows).fill(-1);
  const queue: GridPos[] = [];
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++)
      if (isInside(col, row)) {
        distance[row * cols + col] = 0;
        queue.push({ col, row });
      }
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const next of [
      { col: cell.col + 1, row: cell.row },
      { col: cell.col - 1, row: cell.row },
      { col: cell.col, row: cell.row + 1 },
      { col: cell.col, row: cell.row - 1 },
    ]) {
      if (next.col < 0 || next.row < 0 || next.col >= cols || next.row >= rows || distance[next.row * cols + next.col] >= 0) continue;
      distance[next.row * cols + next.col] = distance[cell.row * cols + cell.col] + 1;
      queue.push(next);
    }
  }
  const distanceAt = (col: number, row: number) => distance[row * cols + col];
  const paths = plan.paths ?? new CellGrid(cols, rows);
  const nearPath = grownCells(grownCells(paths));
  const keepClear = new CellGrid(cols, rows);
  const outdoor = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      keepClear.set(col, row, nearPath.get(col, row) || distanceAt(col, row) <= 1);
      outdoor.set(col, row, !isInside(col, row));
    }
  const noise = createNoise(random.int(1, 2 ** 31 - 1));
  const woods = (x: number, y: number): number => {
    const col = Math.floor(x);
    const row = Math.floor(y);
    if (col < 0 || row < 0 || col >= cols || row >= rows || keepClear.get(col, row) || distanceAt(col, row) < 3) return 0;
    const edge = Math.min(x, y, cols - x, rows - y);
    const base = edge < 4 ? 0.55 : distanceAt(col, row) >= 7 ? 0.05 : 0;
    return base * (fractalNoise(noise, x, y, { octaves: 2, scale: 0.15 }) > 0.42 ? 1 : 0.2);
  };
  const placer = createPropPlacer(random, walls, outdoor, plan.arena, lanterns);
  plantGroves(random, placer, { cols, rows, density: woods, entries: PATIO_GROVE, budget: PATIO_GROVE_BUDGET[size], attemptsPerCell: 2 });
  const area = { cols, rows, woods, paths: keepClear, arena: plan.arena, arenaFriendly: new Set<PropKind>() };
  scatterClutter(random, placer, area, PATIO_CLUTTER, Math.round((cols * rows * PATIO_CLUTTER_PER_100) / 100));

  const cellsWhere = (fits: (col: number, row: number) => boolean) => {
    const cells: GridPos[] = [];
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) if (fits(col, row)) cells.push({ col, row });
    return cells;
  };
  const placeOn = (kind: PropKind, cells: readonly GridPos[], rotation?: number) => {
    for (let attempt = 0; attempt < 12 && cells.length > 0; attempt++) {
      const cell = random.pick(cells);
      if (placer.place(kind, cell.col + 0.5, cell.row + 0.5, rotation)) return;
    }
  };
  if (random.chance(0.6))
    placeOn(
      "well",
      cellsWhere((col, row) => !keepClear.get(col, row) && distanceAt(col, row) >= 3 && distanceAt(col, row) <= 6),
      0,
    );
  if (random.chance(0.5))
    placeOn(
      "cart",
      cellsWhere((col, row) => nearPath.get(col, row) && !paths.get(col, row) && !grownCells(paths).get(col, row) && distanceAt(col, row) >= 3),
    );
  const byTheWall = cellsWhere((col, row) => distanceAt(col, row) === 1 && !nearPath.get(col, row));
  for (let pile = 0; pile < WALL_PILES[size] && byTheWall.length > 0; pile++) {
    const cell = random.pick(byTheWall);
    placeCluster(random, placer, random.pick(WALL_PILE_KINDS), cell.col + 0.5, cell.row + 0.5, random.int(2, 3), 0.8);
  }
  if (random.chance(0.5)) {
    const onFrame = cellsWhere((col, row) => paths.get(col, row) && (row <= 1 || row >= rows - 2));
    const beside = onFrame
      .flatMap((cell) => [-2, 2].map((offset) => ({ col: cell.col + offset, row: cell.row })))
      .filter((cell) => cell.col >= 0 && cell.col < cols && !paths.get(cell.col, cell.row));
    placeOn("signpost", beside);
  }
  return placer.props;
}

/** Bagunça leve (nível 1 e 2), pelo salão inteiro: louça, moedas e um barril quebrado. */
const MESS_LOOSE: Record<TavernSize, number> = { small: 3, medium: 5, large: 7 };
const LOOSE_KINDS: readonly PropKind[] = ["pottery", "coins"];
/** Restos de briga (nível 2), perto da área de luta. */
const MESS_BRAWL: Record<TavernSize, number> = { small: 6, medium: 9, large: 12 };
const BRAWL_KINDS: readonly PropKind[] = ["barrelBroken", "crateBroken", "blood", "blood", "sword", "axe"];
/** Até onde (casas) os restos de briga se espalham além da área de luta. */
const BRAWL_REACH = 2.5;

/**
 * Bagunça pelo nível (docs/design/gerador.md): 0 = nada; 1 = louça e moedas pelo salão e um barril quebrado;
 * 2 = isso e restos de briga (barris e caixotes quebrados, sangue, espada e machado caídos) em volta da área de luta.
 */
function makeMess(random: Random, placer: PropPlacer, light: LightGrid, plan: GeneratedScene, size: TavernSize, mess: Level) {
  if (mess === 0) return;
  const hall = light.areaAt(plan.arena.col, plan.arena.row);
  const hallCells: GridPos[] = [];
  for (let row = 0; row < plan.rows; row++) for (let col = 0; col < plan.cols; col++) if (light.areaAt(col, row) === hall) hallCells.push({ col, row });
  const scatter = (kind: PropKind, cells: readonly GridPos[]) => {
    for (let attempt = 0; attempt < 8 && cells.length > 0; attempt++) {
      const cell = random.pick(cells);
      if (placer.place(kind, cell.col + 0.2 + random.next() * 0.6, cell.row + 0.2 + random.next() * 0.6)) return;
    }
  };
  for (let index = 0; index < MESS_LOOSE[size]; index++) scatter(random.pick(LOOSE_KINDS), hallCells);
  scatter("barrelBroken", hallCells);
  if (mess < 2) return;
  const { arena } = plan;
  const nearArena = hallCells.filter(
    (cell) =>
      cell.col + 1 > arena.col - BRAWL_REACH &&
      cell.col < arena.col + arena.side + BRAWL_REACH &&
      cell.row + 1 > arena.row - BRAWL_REACH &&
      cell.row < arena.row + arena.side + BRAWL_REACH,
  );
  for (let index = 0; index < MESS_BRAWL[size]; index++) scatter(random.pick(BRAWL_KINDS), nearArena);
}

/** Velas em parte das mesas. */
const CANDLE_CHANCE = 0.5;
/**
 * Luz do meio do salão: candelabro; no grande, braseiro de pé (o salão tem ~1.800 casas e, com o alcance de 6 do
 * candelabro, nem 40 luzes cobrem).
 */
const HALL_LIGHT: Record<TavernSize, MapTorchStyle> = { small: "candelabra", medium: "candelabra", large: "brazier" };
/** Cômodo com pelo menos tantas casas leva candelabro no chão (senão, lamparina). */
const BIG_ROOM = 30;

/**
 * Luz da taverna (docs/design/gerador.md): a lareira, o fogão e as lanternas de fora já vêm da mobília; depois a régua
 * de luz de dentro (`lightRooms`), com `HALL_LIGHT` no meio do salão, candelabro no cômodo grande e lamparina no
 * pequeno. Por fim, velas em parte das mesas com a sobra. O pátio segue o relógio (B-47), além das lanternas.
 */
function lightTavern(
  random: Random,
  light: LightGrid,
  plan: GeneratedScene,
  walls: Wall[],
  props: GeneratedScene["props"],
  torches: Omit<MapTorch, "id">[],
  size: TavernSize,
) {
  const hall = light.areaAt(plan.arena.col, plan.arena.row);
  /** Dentro: o prédio e a varanda (tábua e tapete). */
  const inside = (col: number, row: number) => {
    const kind = plan.ground.get(col, row);
    return kind === "plank" || kind === "carpet";
  };
  lightRooms(light, walls, props, torches, {
    inside,
    floorLight: (area, cells) => (area === hall ? HALL_LIGHT[size] : cells >= BIG_ROOM ? "candelabra" : "oilLamp"),
  });
  // Velas em parte das mesas, com a sobra do teto: a régua de luz vem antes do enfeite.
  for (const table of props.filter((prop) => TABLE_KINDS.has(prop.kind))) {
    const clearOfLights = torches.every(
      (torch) => (torch.col - table.col) * (torch.col - table.col) + (torch.row - table.row) * (torch.row - table.row) >= LIGHT_GAP * LIGHT_GAP,
    );
    if (torches.length < GEN_CAPS.torches && clearOfLights && random.chance(CANDLE_CHANCE)) torches.push({ col: table.col, row: table.row, style: "candles" });
  }
}

/** Chance de louça em cima de cada mesa e de cada pedaço do balcão. */
const TABLEWARE_CHANCE: Partial<Record<PropKind, number>> = { roundTable: 0.85, longTable: 0.9, counter: 0.45 };
/** O arranjo da louça (`PROP_VARIANTS`) em cima de cada móvel: na altura do tampo dele. */
const TABLEWARE_ON: Partial<Record<PropKind, number>> = { roundTable: 0, longTable: 1, counter: 2 };

/**
 * Louça em cima das mesas e do balcão (B-49): um objeto à parte no mesmo lugar, giro e tamanho do móvel, logo depois
 * dele na lista (desenhado depois, fica por cima). Não passa pelo colocador: fica de propósito em cima de outro objeto.
 */
function setTables(random: Random, props: Omit<MapProp, "id">[]) {
  for (const furniture of [...props]) {
    const chance = TABLEWARE_CHANCE[furniture.kind];
    const variant = TABLEWARE_ON[furniture.kind];
    if (chance === undefined || variant === undefined || props.length >= GEN_CAPS.props || !random.chance(chance)) continue;
    const seed = variantSeed(random.int(0, PROP_SEED_COUNT - 1), PROP_VARIANTS.tableware ?? 1, variant);
    const { above, blocks } = PROP_DEFAULTS.tableware;
    props.splice(props.indexOf(furniture) + 1, 0, {
      kind: "tableware",
      col: furniture.col,
      row: furniture.row,
      size: furniture.size,
      rotation: furniture.rotation,
      seed,
      above,
      blocks,
    });
  }
}

/** O pátio pelo chão de fora (manchas, terreiro e caminho, como o retrato); tábuas e tapetes pelo retrato. */
function paintTavern(random: Random, ground: GroundGrid, outdoor: OutdoorGroundPlan): { terrain: TerrainChunks; floors: FloorChunks } {
  const { cols, rows } = ground;
  const terrain = paintOutdoorGround(outdoor);
  const floors: FloorChunks = {};
  const clip = { cols, rows };
  const vertical = random.chance(0.5);
  groundRuns(ground, (kind, row, fromCol, toCol) => {
    const rect = { from: { x: fromCol, y: row }, to: { x: toCol, y: row + 1 } };
    if (kind === "plank" || kind === "carpet")
      paintFloor(floors, { material: kind, vertical, shape: { kind: "rect", from: rect.from, to: rect.to } }, [], "wood", clip);
  });
  return { terrain, floors };
}
