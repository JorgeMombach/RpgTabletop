import { paintFloor, type FloorChunks } from "../floor";
import { snapSconce } from "../sconce";
import type { TerrainChunks } from "../terrain";
import { PROP_DEFAULTS, PROP_VARIANTS, type GridPos, type MapProp, type MapTorch, type MapTorchStyle, type PropKind, type Wall } from "../types";
import { touchesWall, WALL_CLEARANCE } from "../wallClearance";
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
import { OUTSIDE, planLocal, PORCH, type DoorEdge, type TavernLevels, type TavernSize } from "./tavernLayout";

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
  const places = local.places.map((place): TavernPlace => ({ ...place, col: pointCol(place.col), row: pointRow(place.row), rotation: turn(place.rotation) }));
  const { side } = local.arena;
  const arena = { col: mirror ? cols - local.arena.col - side : local.arena.col, row: flip ? rows - local.arena.row - side : local.arena.row, side };
  const windowKeys = pickWindows(createRandom((noiseSeed ^ WINDOW_SEED_MIX) >>> 0), regions, doorKeys, places, cols, rows);
  const walls = buildTavernWalls(regions, doorKeys, openKeys, windowKeys, cols, rows);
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

/** Chave de uma borda entre duas casas vizinhas, `first` antes de `second` na leitura da grade. */
function edgeKey(first: GridPos, second: GridPos): string {
  return `${first.col},${first.row}|${second.col},${second.row}`;
}

/**
 * Paredes nas bordas entre regiões: prédio com o pátio, com a varanda e entre cômodos vira parede de madeira; varanda
 * com o pátio, cerca (o parapeito), menos no vão; as bordas marcadas como porta, porta. Bordas iguais seguidas viram
 * um segmento só; as bordas sorteadas por `pickWindows`, janela. Na linha da moldura não há parede (o pátio chega nela).
 */
function buildTavernWalls(
  regions: Int16Array,
  doorKeys: Set<string>,
  openKeys: Set<string>,
  windowKeys: Set<string>,
  cols: number,
  rows: number,
): Omit<Wall, "id">[] {
  const regionAt = (col: number, row: number) => (col < 0 || row < 0 || col >= cols || row >= rows ? OUTSIDE : regions[row * cols + col]);
  const edgeKind = (first: GridPos, second: GridPos): EdgeKind | null => {
    const a = regionAt(first.col, first.row);
    const b = regionAt(second.col, second.row);
    if (a === b) return null;
    const key = edgeKey(first, second);
    if (doorKeys.has(key)) return "door";
    if (windowKeys.has(key)) return "window";
    // Entre o pátio e a varanda: cerca (o parapeito), menos no vão dela.
    const outdoors = (region: number) => region === OUTSIDE || region === PORCH;
    if (outdoors(a) && outdoors(b)) return openKeys.has(key) ? null : "fence";
    return "wall";
  };
  const walls: Omit<Wall, "id">[] = [];
  const emit = (kind: EdgeKind, from: GridPos, to: GridPos) => {
    if (kind === "door") walls.push({ from, to, door: { open: false } });
    else if (kind === "window") walls.push({ from, to, window: {} });
    else if (kind === "fence") walls.push({ from, to, style: "fence" });
    else walls.push({ from, to });
  };
  const scanLine = (count: number, kindAt: (offset: number) => EdgeKind | null, along: (offset: number) => GridPos) => {
    let runKind: EdgeKind | null = null;
    let runStart = 0;
    for (let offset = 0; offset <= count; offset++) {
      const kind = offset < count ? kindAt(offset) : null;
      if (kind === runKind) continue;
      if (runKind) emit(runKind, along(runStart), along(offset));
      runKind = kind;
      runStart = offset;
    }
  };
  for (let row = 1; row < rows; row++)
    scanLine(
      cols,
      (col) => edgeKind({ col, row: row - 1 }, { col, row }),
      (col) => ({ col, row }),
    );
  for (let col = 1; col < cols; col++)
    scanLine(
      rows,
      (row) => edgeKind({ col: col - 1, row }, { col, row }),
      (row) => ({ col, row }),
    );
  return walls;
}

type EdgeKind = "wall" | "fence" | "door" | "window";

/** Distância mínima e máxima (casas, ao longo da parede) entre duas janelas, e a chance de cada vaga virar janela. */
const WINDOW_GAP: readonly [number, number] = [3, 5];
const WINDOW_CHANCE = 0.75;
/** Móveis de costas para a parede: janela nenhuma atrás deles (até esta distância do centro, mais meio balcão). */
const WALL_BACKED: ReadonlySet<TavernPlace["role"]> = new Set(["counter", "shelf", "fireplace", "stove", "bed"]);
const WINDOW_CLEARANCE = 1.6;

/**
 * Janelas (B-47) nas paredes do prédio com o pátio: só no meio de um trecho reto (as duas bordas vizinhas também
 * são parede de fora do mesmo cômodo, então nem canto nem encontro com parede de dentro), longe de porta e de móvel
 * de costas para a parede. Uma a cada 3 a 5 casas, com folga; todo cômodo que tem vaga ganha pelo menos uma.
 */
function pickWindows(random: Random, regions: Int16Array, doorKeys: Set<string>, places: readonly TavernPlace[], cols: number, rows: number): Set<string> {
  const regionAt = (col: number, row: number) => (col < 0 || row < 0 || col >= cols || row >= rows ? OUTSIDE : regions[row * cols + col]);
  const building = (region: number) => region !== OUTSIDE && region !== PORCH;
  interface EdgeSlot {
    key: string;
    /** O cômodo de dentro, com o lado (+ dentro depois da linha, - antes); 0 se a borda não é parede de fora. */
    inside: number;
    door: boolean;
    middle: { x: number; y: number };
  }
  const slotOf = (first: GridPos, second: GridPos, middle: { x: number; y: number }): EdgeSlot => {
    const a = regionAt(first.col, first.row);
    const b = regionAt(second.col, second.row);
    const key = edgeKey(first, second);
    const inside = building(a) && b === OUTSIDE ? -a : building(b) && a === OUTSIDE ? b : 0;
    return { key, inside, door: doorKeys.has(key), middle };
  };
  const lines: EdgeSlot[][] = [];
  for (let row = 1; row < rows; row++)
    lines.push(Array.from({ length: cols }, (_, col) => slotOf({ col, row: row - 1 }, { col, row }, { x: col + 0.5, y: row })));
  for (let col = 1; col < cols; col++)
    lines.push(Array.from({ length: rows }, (_, row) => slotOf({ col: col - 1, row }, { col, row }, { x: col, y: row + 0.5 })));
  const behindFurniture = (middle: { x: number; y: number }) =>
    places.some((place) => {
      if (!WALL_BACKED.has(place.role)) return false;
      const reach = WINDOW_CLEARANCE + (place.length ?? 0) / 2;
      return (place.col - middle.x) * (place.col - middle.x) + (place.row - middle.y) * (place.row - middle.y) < reach * reach;
    });
  const chosen = new Set<string>();
  /** Vagas que sobraram, por cômodo, para quem ficou sem janela. */
  const spare = new Map<number, { line: EdgeSlot[]; offset: number }[]>();
  const windowed = new Set<number>();
  for (const line of lines) {
    let lastWindow = -Infinity;
    let gap = random.int(WINDOW_GAP[0], WINDOW_GAP[1]);
    for (let offset = 1; offset < line.length - 1; offset++) {
      const [before, slot, after] = [line[offset - 1], line[offset], line[offset + 1]];
      if (slot.inside === 0 || before.inside !== slot.inside || after.inside !== slot.inside) continue;
      if (before.door || slot.door || after.door || behindFurniture(slot.middle)) continue;
      const room = Math.abs(slot.inside);
      if (offset - lastWindow >= gap && random.chance(WINDOW_CHANCE)) {
        chosen.add(slot.key);
        windowed.add(room);
        lastWindow = offset;
        gap = random.int(WINDOW_GAP[0], WINDOW_GAP[1]);
      } else if (offset - lastWindow >= 2) spare.set(room, [...(spare.get(room) ?? []), { line, offset }]);
    }
  }
  for (const [room, slots] of spare) {
    if (windowed.has(room)) continue;
    const free = slots.filter(({ line, offset }) => !chosen.has(line[offset - 1].key) && !chosen.has(line[offset + 1].key));
    if (free.length === 0) continue;
    const { line, offset } = free[random.int(0, free.length - 1)];
    chosen.add(line[offset].key);
  }
  return chosen;
}

/** Quarto de volta do lugar: (ao longo, para a frente) → (coluna, linha), sem trigonometria. */
function quarterTurn(rotation: number, along: number, across: number): { col: number; row: number } {
  switch (((Math.round(rotation / 90) % 4) + 4) % 4) {
    case 1:
      return { col: -across, row: along };
    case 2:
      return { col: -along, row: -across };
    case 3:
      return { col: across, row: -along };
    default:
      return { col: along, row: across };
  }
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
  const woodWalls = placed.filter((wall) => wall.style !== "fence");
  const torches: Omit<MapTorch, "id">[] = [];
  for (const place of plan.places ?? [])
    for (const piece of furniture[place.role]) {
      if ("torch" in piece) {
        const offset = quarterTurn(place.rotation, piece.along ?? 0, piece.across ?? 0);
        const spot = { col: roundToCent(place.col + offset.col), row: roundToCent(place.row + offset.row) };
        if (torches.length >= GEN_CAPS.torches || !walkable.get(Math.floor(spot.col), Math.floor(spot.row))) continue;
        if (piece.torch === "sconce") {
          // presa na parede mais perto (a dos lados da lareira), virada para dentro
          const sconce = snapSconce({ x: spot.col, y: spot.row }, woodWalls);
          if (!sconce || !walkable.get(Math.floor(sconce.col), Math.floor(sconce.row))) continue;
          torches.push({ col: sconce.col, row: sconce.row, style: "sconce", facing: sconce.facing });
          obstacles.push({ x: sconce.col, y: sconce.row, radius: 0.3 });
          continue;
        }
        if (touchesWall({ x: spot.col, y: spot.row }, WALL_CLEARANCE.torch, placed)) continue;
        torches.push({ col: spot.col, row: spot.row, style: piece.torch });
        obstacles.push({ x: spot.col, y: spot.row, radius: 0.5 });
        continue;
      }
      const repeats = piece.perCell && place.length ? place.length : 1;
      for (let index = 0; index < repeats; index++) {
        if (piece.chance !== undefined && !random.chance(piece.chance)) continue;
        const along = (piece.along ?? 0) + (repeats > 1 ? index + 0.5 - repeats / 2 : 0);
        const offset = quarterTurn(place.rotation, along, piece.across ?? 0);
        // pontas da fileira: a primeira casa é a ponta esquerda (1), a última a direita (2), as do meio o meio (0)
        const variant = piece.ends ? (repeats > 1 && index === 0 ? 1 : repeats > 1 && index === repeats - 1 ? 2 : 0) : piece.variant;
        placer.place(piece.prop, place.col + offset.col, place.row + offset.row, (place.rotation + (piece.turn ?? 0)) % 360, piece.scale ?? 1, {
          exactSize: piece.exactSize,
          variant,
        });
      }
    }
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
/** Folgas (casas) de uma luz: até a linha de uma porta e até outra luz. */
const LIGHT_DOOR_GAP = 0.6;
const LIGHT_GAP = 0.8;

/**
 * As casas pelos olhos da luz: quais passos uma parede ou porta fechada barra (as paredes da taverna são todas de
 * eixo, nas linhas da grade), os pedaços fechados (salão, cada cômodo, quintal) e a distância em passos até a luz.
 */
class LightGrid {
  readonly cols: number;
  readonly rows: number;
  private readonly walkable: CellGrid;
  /** Passo da casa para a da direita barrado. */
  private readonly blockRight: Uint8Array;
  /** Passo da casa para a de baixo barrado. */
  private readonly blockDown: Uint8Array;
  private readonly areas: Int32Array;

  constructor(walls: readonly Omit<Wall, "id">[], cols: number, rows: number, walkable: CellGrid) {
    this.cols = cols;
    this.rows = rows;
    this.walkable = walkable;
    this.blockRight = new Uint8Array(cols * rows);
    this.blockDown = new Uint8Array(cols * rows);
    for (const wall of walls) {
      if (wall.from.row === wall.to.row) {
        const row = wall.from.row;
        if (row < 1 || row >= rows) continue;
        for (let col = Math.min(wall.from.col, wall.to.col); col < Math.max(wall.from.col, wall.to.col); col++) this.blockDown[(row - 1) * cols + col] = 1;
      } else {
        const col = wall.from.col;
        if (col < 1 || col >= cols) continue;
        for (let row = Math.min(wall.from.row, wall.to.row); row < Math.max(wall.from.row, wall.to.row); row++) this.blockRight[row * cols + col - 1] = 1;
      }
    }
    this.areas = new Int32Array(cols * rows).fill(-1);
    let area = 0;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        if (!walkable.get(col, row) || this.areas[row * cols + col] >= 0) continue;
        const distances = this.distances([{ col, row }]);
        for (let index = 0; index < distances.length; index++) if (distances[index] >= 0) this.areas[index] = area;
        area++;
      }
  }

  /** O pedaço fechado da casa; -1 fora do chão. */
  areaAt(col: number, row: number): number {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return -1;
    return this.areas[row * this.cols + col];
  }

  /** Os vizinhos de uma casa por onde a luz passa. */
  private neighbors(col: number, row: number): GridPos[] {
    const index = row * this.cols + col;
    const steps: GridPos[] = [];
    if (col + 1 < this.cols && !this.blockRight[index]) steps.push({ col: col + 1, row });
    if (col > 0 && !this.blockRight[index - 1]) steps.push({ col: col - 1, row });
    if (row + 1 < this.rows && !this.blockDown[index]) steps.push({ col, row: row + 1 });
    if (row > 0 && !this.blockDown[index - this.cols]) steps.push({ col, row: row - 1 });
    return steps.filter((step) => this.walkable.get(step.col, step.row));
  }

  /** Passos de cada casa até a origem mais perto; -1 onde não chega. Índice `row * cols + col`. */
  distances(sources: readonly GridPos[]): Int32Array {
    const distances = new Int32Array(this.cols * this.rows).fill(-1);
    const queue: GridPos[] = [];
    for (const source of sources) {
      if (!this.walkable.get(source.col, source.row) || distances[source.row * this.cols + source.col] >= 0) continue;
      distances[source.row * this.cols + source.col] = 0;
      queue.push(source);
    }
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head];
      const distance = distances[cell.row * this.cols + cell.col];
      for (const next of this.neighbors(cell.col, cell.row)) {
        if (distances[next.row * this.cols + next.col] >= 0) continue;
        distances[next.row * this.cols + next.col] = distance + 1;
        queue.push(next);
      }
    }
    return distances;
  }

  /** A casa mais perto de `start` (em passos, no mesmo pedaço) que serve; nenhuma se não há. */
  nearestFitting(start: GridPos, fits: (cell: GridPos) => boolean): GridPos | undefined {
    const seen = new Uint8Array(this.cols * this.rows);
    const queue: GridPos[] = [start];
    seen[start.row * this.cols + start.col] = 1;
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head];
      if (fits(cell)) return cell;
      for (const next of this.neighbors(cell.col, cell.row)) {
        if (seen[next.row * this.cols + next.col]) continue;
        seen[next.row * this.cols + next.col] = 1;
        queue.push(next);
      }
    }
    return undefined;
  }
}

/**
 * Alcance (casas) de cada luz da taverna: o `feet` de `TORCH_MODELS` (client/src/map/torchModels.ts) ÷ 5. Mudou lá?
 * Mude aqui: é a régua de "nenhuma casa no escuro".
 */
export const TAVERN_LIGHT_REACH: Partial<Record<MapTorchStyle, number>> = { brazier: 10, sconce: 8, lantern: 8, candelabra: 6, oilLamp: 5, candles: 4 };
/**
 * Parte do alcance que conta como "iluminada" (B-48): no fim do alcance a luz já é quase escuro, então cada casa de
 * dentro fica a até 3/4 do alcance de uma luz.
 */
export const TAVERN_LIGHT_COVER = 0.75;
/** O alcance que vale para a régua de luz. */
const coverOf = (style: MapTorchStyle) => (TAVERN_LIGHT_REACH[style] ?? 0) * TAVERN_LIGHT_COVER;

/**
 * Luz do meio do salão: candelabro; no grande, braseiro de pé (o salão tem ~1.800 casas e, com o alcance de 6 do
 * candelabro, nem 40 luzes cobrem).
 */
const HALL_LIGHT: Record<TavernSize, MapTorchStyle> = { small: "candelabra", medium: "candelabra", large: "brazier" };
/** Cômodo com pelo menos tantas casas leva candelabro no chão (senão, lamparina). */
const BIG_ROOM = 30;

/** Uma luz possível: a tocha e até onde ela alcança (casas). */
interface LightSpot {
  torch: Omit<MapTorch, "id">;
  reach: number;
}

/**
 * Luz da taverna (docs/design/gerador.md): a lareira, o fogão e as lanternas de fora já vêm da mobília; depois,
 * enquanto alguma casa de dentro (tábua ou tapete) ficar longe do miolo (`TAVERN_LIGHT_COVER` do alcance) de toda luz
 * do mesmo pedaço (a luz não passa parede nem porta fechada), uma luz perto da casa mais escura, onde ela ilumina mais
 * casas escuras: arandela se a casa encosta numa parede de dentro; senão `HALL_LIGHT` no salão, lanterna na varanda,
 * candelabro no cômodo grande e lamparina no pequeno. Por fim, velas em parte das mesas com a sobra. No máximo
 * `GEN_CAPS.torches`.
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
  const { cols, rows } = plan;
  const hall = light.areaAt(plan.arena.col, plan.arena.row);
  const doors = walls.filter((wall) => wall.door).map(({ door: _door, ...wall }): Wall => wall);
  const woodWalls = walls.filter((wall) => wall.style !== "fence");
  /** Os pedaços de fora (o pátio e a varanda ligada a ele): luz de lanterna. E quantas casas tem cada pedaço. */
  const outdoorAreas = new Set<number>();
  const areaSizes = new Map<number, number>();
  for (let row = 0; row < plan.rows; row++)
    for (let col = 0; col < plan.cols; col++) {
      const area = light.areaAt(col, row);
      const kind = plan.ground.get(col, row);
      if (kind !== "plank" && kind !== "carpet") outdoorAreas.add(area);
      areaSizes.set(area, (areaSizes.get(area) ?? 0) + 1);
    }
  const clearAt = (point: { x: number; y: number }) => {
    if (touchesWall(point, LIGHT_DOOR_GAP, doors)) return false;
    const clearOfProps = props.every((prop) => {
      const room = PROP_DEFAULTS[prop.kind].foot * prop.size + 0.3;
      return (prop.col - point.x) * (prop.col - point.x) + (prop.row - point.y) * (prop.row - point.y) >= room * room;
    });
    return (
      clearOfProps &&
      torches.every((torch) => (torch.col - point.x) * (torch.col - point.x) + (torch.row - point.y) * (torch.row - point.y) >= LIGHT_GAP * LIGHT_GAP)
    );
  };
  /** A luz que caberia nesta casa, ou nenhuma. */
  const spotAt = (cell: GridPos): LightSpot | undefined => {
    const center = { x: cell.col + 0.5, y: cell.row + 0.5 };
    const area = light.areaAt(cell.col, cell.row);
    // Arandela em qualquer parede de dentro (salão, corredor, cômodo): alcança longe e não ocupa o chão.
    if (!outdoorAreas.has(area)) {
      const sconce = snapSconce(center, woodWalls);
      if (sconce && light.areaAt(Math.floor(sconce.col), Math.floor(sconce.row)) === area && clearAt({ x: sconce.col, y: sconce.row }))
        return { torch: { col: sconce.col, row: sconce.row, style: "sconce", facing: sconce.facing }, reach: coverOf("sconce") };
    }
    if (touchesWall(center, WALL_CLEARANCE.torch, walls) || !clearAt(center)) return undefined;
    const style: MapTorchStyle = outdoorAreas.has(area)
      ? "lantern"
      : area === hall
        ? HALL_LIGHT[size]
        : (areaSizes.get(area) ?? 0) >= BIG_ROOM
          ? "candelabra"
          : "oilLamp";
    return { torch: { col: center.x, row: center.y, style }, reach: coverOf(style) };
  };

  /**
   * Quanto cada casa está fora do alcance da luz mais generosa do mesmo pedaço: o menor (distância² − alcance²);
   * ≤ 0 é iluminada; infinito sem luz no pedaço. Atualizado a cada luz nova, só no pedaço dela.
   */
  const gap = new Float64Array(cols * rows).fill(Number.POSITIVE_INFINITY);
  const shine = (torch: Omit<MapTorch, "id">) => {
    const area = light.areaAt(Math.floor(torch.col), Math.floor(torch.row));
    const reach = coverOf(torch.style);
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        if (light.areaAt(col, row) !== area) continue;
        const alongCol = torch.col - col - 0.5;
        const alongRow = torch.row - row - 0.5;
        const index = row * cols + col;
        gap[index] = Math.min(gap[index], alongCol * alongCol + alongRow * alongRow - reach * reach);
      }
  };
  for (const torch of torches) shine(torch);
  const maxReach = Math.ceil(Math.max(...Object.values(TAVERN_LIGHT_REACH).map((reach) => reach ?? 0)) * TAVERN_LIGHT_COVER);
  /** Dentro: o prédio e a varanda (tábua e tapete). O pátio segue o relógio (B-47), além das lanternas. */
  const inside = (col: number, row: number) => {
    const kind = plan.ground.get(col, row);
    return kind === "plank" || kind === "carpet";
  };
  /** Casas que não servem para luz (para não tentar de novo a mesma casa escura). */
  const hopeless = new Uint8Array(cols * rows);
  while (torches.length < GEN_CAPS.torches) {
    // A casa escura da vez: primeiro um pedaço ainda sem luz nenhuma; depois a primeira casa escura na leitura (varrer
    // em ordem empacota as luzes melhor que começar pela mais escura, que as empurra para os cantos).
    let darkest: GridPos | undefined;
    let unlitArea = false;
    for (let row = 0; row < rows && !unlitArea; row++)
      for (let col = 0; col < cols; col++) {
        const index = row * cols + col;
        if (!inside(col, row) || hopeless[index] || gap[index] <= 0) continue;
        if (gap[index] === Number.POSITIVE_INFINITY) {
          darkest = { col, row };
          unlitArea = true;
          break;
        }
        darkest ??= { col, row };
      }
    if (!darkest) break;
    // Entre as luzes que cabem perto e alcançam a casa escura (casas de duas em duas, para ser leve), a que ilumina
    // mais casas escuras. Empate: a primeira na leitura.
    const area = light.areaAt(darkest.col, darkest.row);
    const darkCenter = { x: darkest.col + 0.5, y: darkest.row + 0.5 };
    let best: LightSpot | undefined;
    let bestLit = 0;
    for (let row = Math.max(0, darkest.row - maxReach); row <= Math.min(rows - 1, darkest.row + maxReach); row++)
      for (let col = Math.max(0, darkest.col - maxReach); col <= Math.min(cols - 1, darkest.col + maxReach); col++) {
        if ((row + col) % 2 !== (darkest.row + darkest.col) % 2 || light.areaAt(col, row) !== area) continue;
        const candidate = spotAt({ col, row });
        if (!candidate) continue;
        const { torch, reach } = candidate;
        const reachSquared = reach * reach;
        if ((torch.col - darkCenter.x) * (torch.col - darkCenter.x) + (torch.row - darkCenter.y) * (torch.row - darkCenter.y) > reachSquared) continue;
        let lit = 0;
        for (let litRow = Math.max(0, Math.floor(torch.row - reach)); litRow <= Math.min(rows - 1, Math.floor(torch.row + reach)); litRow++)
          for (let litCol = Math.max(0, Math.floor(torch.col - reach)); litCol <= Math.min(cols - 1, Math.floor(torch.col + reach)); litCol++) {
            if (gap[litRow * cols + litCol] <= 0 || !inside(litCol, litRow) || light.areaAt(litCol, litRow) !== area) continue;
            const alongCol = torch.col - litCol - 0.5;
            const alongRow = torch.row - litRow - 0.5;
            if (alongCol * alongCol + alongRow * alongRow <= reachSquared) lit++;
          }
        if (lit > bestLit) {
          best = candidate;
          bestLit = lit;
        }
      }
    if (!best) {
      const fallback = light.nearestFitting(darkest, (cell) => spotAt(cell) !== undefined);
      best = fallback ? spotAt(fallback) : undefined;
    }
    if (!best) {
      hopeless[darkest.row * cols + darkest.col] = 1;
      continue;
    }
    torches.push(best.torch);
    shine(best.torch);
  }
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
