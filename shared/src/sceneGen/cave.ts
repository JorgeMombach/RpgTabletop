import { distanceField, encodeReliefPoint, RELIEF_GROUND, type ReliefChunks } from "../relief";
import { chunkKey, encodeLayer, paintTerrain, TERRAIN_CHUNK_SIDE, TERRAIN_FINE, type TerrainChunks, type TerrainId } from "../terrain";
import type { Stair } from "../stair";
import type { GridPos, MapProp, MapTorch, PropKind, Wall } from "../types";
import { touchesWall, WALL_CLEARANCE } from "../wallClearance";
import { contourWalls } from "./contour";
import { CellGrid, largestOpenSquareAt, reachableFrom, stepDistances } from "./grid";
import { GROUND_WALKABLE, GroundGrid, type GroundKind } from "./ground";
import { createNoise, fractalNoise, type Noise } from "./noise";
import { ENTRANCE_ABOVE, ENTRANCE_SIDE, GEN_CAPS, type Level } from "./options";
import { createPropPlacer, placeCluster, roundToCent, type Obstacle } from "./placement";
import { createRandom, type Random } from "./random";
import type { GeneratedScene, SceneDetail } from "./scene";

/**
 * Caverna (docs/design/gerador.md): salões de contorno torto ligados por passagens que serpenteiam, chão de pedra e
 * pedra clara em manchas, poças pelo nível *Água*, paredes de rocha sem escada (`contourWalls`) e entrada por cima
 * (escada de mão num buraco do teto) ou pelo lado (a boca, até a moldura).
 */

type SizeId = "small" | "medium" | "large";

export interface CaveLevels {
  halls: Level;
  water: Level;
  clutter: Level;
  /** `ENTRANCE_NONE`, `ENTRANCE_ABOVE` ou `ENTRANCE_SIDE`. */
  entrance: Level;
}

/** Um salão: centro e raio, em casas. */
interface Hall {
  x: number;
  y: number;
  radius: number;
}

/** Salões além do principal, por tamanho e nível de *Salões*. */
const HALL_COUNTS: Record<SizeId, readonly [number, number, number]> = {
  small: [2, 3, 4],
  medium: [3, 5, 7],
  large: [5, 7, 10],
};
/** Raio do salão principal (a área de luta cabe nele mesmo com o contorno torto). */
const MAIN_RADIUS: Record<SizeId, number> = { small: 5.5, medium: 8, large: 8 };
/** Raio dos outros salões (menor e maior). */
const HALL_RADII: Record<SizeId, readonly [number, number]> = {
  small: [3, 4],
  medium: [3, 6],
  large: [4, 7],
};
/** Lado mínimo da área de luta: 6 no pequeno, 8 nos outros. */
const ARENA_MIN: Record<SizeId, number> = { small: 6, medium: 8, large: 8 };
/** Distância mínima entre dois centros, em somas de raios. */
const HALL_SPACING = 0.9;
/** Casas de rocha junto da moldura (só a boca passa). */
const FRAME_GAP = 2;
/** Quanto o ruído entorta o contorno dos salões. */
const SHAPE_WOBBLE = 0.6;
/** Raio das passagens entre salões (2 a 3 casas de largura) e da boca (3 a 4). */
const PASSAGE_RADII: readonly number[] = [1.1, 1.5];
const MOUTH_RADIUS = 1.8;
/** Acima disto, a casa vira poça, por nível de *Água*. */
const WATER_THRESHOLDS: readonly number[] = [0.8, 0.7, 0.62];
const PLACE_ATTEMPTS = 200;
const PLAN_ATTEMPTS = 10;
/** Misturas da semente: cada ruído e a pintura têm o seu. */
const SHAPE_SEED_MIX = 0x2545f491;
const TONE_SEED_MIX = 0x68e31da4;
const WATER_SEED_MIX = 0x1b873593;
const PATH_SEED_MIX = 0x7feb352d;
const RELIEF_SEED_MIX = 0x4cf5ad43;
/**
 * Relevo em volta (pedido do dono, 2026-12-16): a caverna é cavada na montanha. Distância (em casas) do chão até a
 * borda de cada patamar de escarpa; o ruído soma até `RELIEF_WOBBLE`. A face da escarpa (1,15 casa, `RELIEF_FACE`)
 * fica do lado de baixo da borda, então a borda do +1 fica atrás da parede: a face sobe do pé dela, fora da caverna.
 */
const RELIEF_STEPS: readonly number[] = [0.7, 3.4, 6.8];
const RELIEF_WOBBLE = 1.6;

export function generateCave(seed: number, size: SizeId, cols: number, rows: number, levels: CaveLevels, detail: SceneDetail): GeneratedScene {
  const fits = (plan: GeneratedScene) => plan.walls.length <= GEN_CAPS.walls && plan.arena.side >= ARENA_MIN[size];
  let planSeed = seed;
  let plan = planCave(planSeed, size, cols, rows, levels);
  for (let attempt = 1; attempt < PLAN_ATTEMPTS && !fits(plan); attempt++) {
    planSeed = seed + attempt;
    plan = planCave(planSeed, size, cols, rows, levels);
  }
  if (detail === "preview") return plan;
  // A pintura lê os mesmos ruídos da planta (a semente da tentativa que serviu), para as divisas baterem com o retrato.
  const terrain = paintCaveGround(plan.ground, plan.walls, planNoises(planSeed), WATER_THRESHOLDS[levels.water]);
  return { ...plan, terrain, relief: raiseRock(createNoise((seed ^ RELIEF_SEED_MIX) >>> 0), plan.walkable) };
}

/** Os ruídos que decidem a planta, pela semente dela. */
function planNoises(seed: number): { shape: Noise; tone: Noise; water: Noise; path: Noise } {
  return {
    shape: createNoise((seed ^ SHAPE_SEED_MIX) >>> 0),
    tone: createNoise((seed ^ TONE_SEED_MIX) >>> 0),
    water: createNoise((seed ^ WATER_SEED_MIX) >>> 0),
    path: createNoise((seed ^ PATH_SEED_MIX) >>> 0),
  };
}
/** Ruído das poças e dos tons de pedra (o retrato e a pintura usam os mesmos). */
const waterValue = (noise: Noise, x: number, y: number) => fractalNoise(noise, x, y, { octaves: 2, scale: 0.14 });
const toneValue = (noise: Noise, x: number, y: number) => fractalNoise(noise, x, y, { octaves: 3, scale: 0.12 });
/** Corte da pedra clara no ruído de tom. */
const TONE_THRESHOLD = 0.5;

function planCave(seed: number, size: SizeId, cols: number, rows: number, levels: CaveLevels): GeneratedScene {
  const random = createRandom(seed);
  const { shape: shapeNoise, tone: toneNoise, water: waterNoise, path: pathNoise } = planNoises(seed);

  const halls = placeHalls(random, size, cols, rows, levels.halls);
  const floor = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const centerX = col + 0.5;
      const centerY = row + 0.5;
      let nearest = -Infinity;
      for (const hall of halls) {
        const offsetX = centerX - hall.x;
        const offsetY = centerY - hall.y;
        nearest = Math.max(nearest, 1 - (offsetX * offsetX + offsetY * offsetY) / (hall.radius * hall.radius));
      }
      if (nearest + (fractalNoise(shapeNoise, col, row, { octaves: 3, scale: 0.15 }) - 0.5) * SHAPE_WOBBLE > 0) floor.set(col, row, true);
    }
  connections(random, halls).forEach(([from, to], index) => carvePassage(floor, halls[from], halls[to], random.pick(PASSAGE_RADII), pathNoise, index));

  // Rocha junto da moldura; a boca (entrada pelo lado) é cavada depois e passa.
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++)
      if (col < FRAME_GAP || row < FRAME_GAP || col >= cols - FRAME_GAP || row >= rows - FRAME_GAP) floor.set(col, row, false);
  if (levels.entrance === ENTRANCE_SIDE) {
    const mouth = mouthTarget(halls, cols, rows);
    carvePassage(floor, mouth.hall, mouth.outside, MOUTH_RADIUS, pathNoise, halls.length + 1);
  }
  smooth(floor);

  // Fica só o pedaço ligado à área de luta (o maior quadrado aberto).
  const open = largestOpenSquareAt(floor, new CellGrid(cols, rows));
  const walkable = reachableFrom(floor, { col: open.col, row: open.row });
  const arena = largestOpenSquareAt(walkable, new CellGrid(cols, rows));

  const ground = new GroundGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      if (!walkable.get(col, row)) continue;
      const wet = waterValue(waterNoise, col, row) > WATER_THRESHOLDS[levels.water];
      const light = toneValue(toneNoise, col, row) > TONE_THRESHOLD;
      ground.set(col, row, wet ? "waterShallow" : light ? "stoneLight" : "stone");
    }

  const walls = contourWalls(walkable);
  const stairs: Omit<Stair, "id">[] = [];
  if (levels.entrance === ENTRANCE_ABOVE) {
    const ladder = ladderUp(walkable, ground, arena);
    if (ladder) stairs.push(ladder);
  }
  const placed = walls.map((wall, index): Wall => ({ ...wall, id: `gen${index}` }));
  const torches = lightCave(random, halls, walkable, ground, arena, placed, stairs, levels.halls);
  const props = decorateCave(random, walkable, ground, arena, placed, torches, stairs, levels.clutter);
  return {
    cols,
    rows,
    frameStyle: "stone",
    wallStyle: "rock",
    indoor: true,
    terrain: {},
    floors: {},
    relief: {},
    walls,
    torches,
    props,
    stairs,
    bridges: [],
    currents: [],
    walkable,
    ground,
    arena,
  };
}

/** Grupos de enfeites a cada 100 casas de chão, por nível de *Enfeites*. */
const CLUSTERS_PER_HUNDRED: readonly number[] = [2, 4, 7];
/** Onde o grupo nasce: em qualquer chão seco, junto da rocha, ou junto da água (se houver; senão, junto da rocha). */
type ClusterSpot = "anywhere" | "wall" | "water";
/** Cada enfeite da caverna: peso no sorteio, tamanho do grupo (menor e maior), espalhamento (casas) e onde nasce. */
const CAVE_CLUTTER: readonly { kind: PropKind; weight: number; count: readonly [number, number]; spread: number; spot: ClusterSpot }[] = [
  { kind: "mushrooms", weight: 3, count: [3, 6], spread: 0.7, spot: "water" },
  { kind: "stones", weight: 3, count: [2, 4], spread: 0.8, spot: "anywhere" },
  { kind: "boulder", weight: 2, count: [1, 3], spread: 1, spot: "wall" },
  { kind: "rubble", weight: 2, count: [1, 2], spread: 0.6, spot: "wall" },
  { kind: "bones", weight: 2, count: [1, 3], spread: 0.6, spot: "anywhere" },
  { kind: "skeleton", weight: 1, count: [1, 1], spread: 0, spot: "anywhere" },
  { kind: "campfireOut", weight: 1, count: [1, 1], spread: 0, spot: "anywhere" },
];
/** Raio (casas) em volta de cada luz onde não entra enfeite: a fogueira é larga, a tocha de vara é fina. */
const LIGHT_OBSTACLE: Record<"campfire" | "stick", number> = { campfire: 0.6, stick: 0.3 };

/**
 * Enfeites em grupos (`placeCluster`), pelo nível *Enfeites*: cogumelos junto da água e da rocha, pedregulhos e
 * entulho junto da rocha, pedras, ossos, esqueletos e fogueiras apagadas pelo chão. Só em chão seco, longe das luzes
 * e da escada, sem encavalar e sem tapar a visão na área de luta (`createPropPlacer`).
 */
function decorateCave(
  random: Random,
  walkable: CellGrid,
  ground: GroundGrid,
  arena: GeneratedScene["arena"],
  walls: Wall[],
  torches: readonly Omit<MapTorch, "id">[],
  stairs: readonly Omit<Stair, "id">[],
  clutter: Level,
): Omit<MapProp, "id">[] {
  const { cols, rows } = walkable;
  const dry = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) dry.set(col, row, walkable.get(col, row) && ground.get(col, row) !== "waterShallow");
  const obstacles: Obstacle[] = [
    ...torches.map((torch) => ({ x: torch.col, y: torch.row, radius: torch.style === "campfire" ? LIGHT_OBSTACLE.campfire : LIGHT_OBSTACLE.stick })),
    ...stairs.flatMap((stair) => stair.points.map((point) => ({ x: point.x, y: point.y, radius: stair.width / 2 }))),
  ];
  const placer = createPropPlacer(random, walls, dry, arena, obstacles);

  // Casas de chão seco por lugar, lendo a grade (a ordem é parte da semente).
  const spots: Record<ClusterSpot, GridPos[]> = { anywhere: [], wall: [], water: [] };
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      if (!dry.get(col, row)) continue;
      spots.anywhere.push({ col, row });
      let byRock = false;
      let byWater = false;
      for (let stepRow = -1; stepRow <= 1; stepRow++)
        for (let stepCol = -1; stepCol <= 1; stepCol++) {
          if (!walkable.get(col + stepCol, row + stepRow)) byRock = true;
          else if (ground.get(col + stepCol, row + stepRow) === "waterShallow") byWater = true;
        }
      if (byRock) spots.wall.push({ col, row });
      if (byWater) spots.water.push({ col, row });
    }
  if (spots.anywhere.length === 0) return placer.props;

  const weighted = CAVE_CLUTTER.flatMap((item) => Array.from({ length: item.weight }, () => item));
  const wanted = Math.max(1, Math.round((walkable.count() / 100) * CLUSTERS_PER_HUNDRED[clutter]));
  for (let group = 0; group < wanted; group++) {
    const item = random.pick(weighted);
    const from = item.spot === "water" && spots.water.length === 0 ? "wall" : item.spot;
    const pool = spots[from].length > 0 ? spots[from] : spots.anywhere;
    const center = random.pick(pool);
    placeCluster(random, placer, item.kind, center.col + 0.5, center.row + 0.5, random.int(item.count[0], item.count[1]), item.spread);
  }
  return placer.props;
}

/** Passos (pelo chão) que a luz alcança: casa mais longe que isto ganha uma tocha fincada. */
const LIGHT_REACH = 9;
/** Folga (casas) entre uma luz e os pontos da escada de mão. */
const LADDER_LIGHT_GAP = 1;

/**
 * Luz (docs/design/gerador.md): uma fogueira na área de luta e outra num salão sorteado (*Salões* ≥ 1); depois tochas
 * fincadas, cada uma na casa de chão mais longe de qualquer luz (em passos, que respeitam as paredes), até nenhuma
 * casa ficar a mais de `LIGHT_REACH` passos ou chegar a `GEN_CAPS.torches`. Toda luz no centro de uma casa de chão
 * seco, longe da parede e da escada.
 */
function lightCave(
  random: Random,
  halls: Hall[],
  walkable: CellGrid,
  ground: GroundGrid,
  arena: GeneratedScene["arena"],
  walls: Wall[],
  stairs: readonly Omit<Stair, "id">[],
  hallsLevel: Level,
): Omit<MapTorch, "id">[] {
  const { cols, rows } = walkable;
  const torches: Omit<MapTorch, "id">[] = [];
  const fitsLight = (col: number, row: number): boolean => {
    if (!walkable.get(col, row) || ground.get(col, row) === "waterShallow") return false;
    const center = { x: col + 0.5, y: row + 0.5 };
    if (touchesWall(center, WALL_CLEARANCE.torch, walls)) return false;
    const clearOfLadder = stairs.every((stair) =>
      stair.points.every(
        (point) => (point.x - center.x) * (point.x - center.x) + (point.y - center.y) * (point.y - center.y) >= LADDER_LIGHT_GAP * LADDER_LIGHT_GAP,
      ),
    );
    return clearOfLadder && torches.every((torch) => Math.floor(torch.col) !== col || Math.floor(torch.row) !== row);
  };
  /** A casa que serve mais perto de (x, y), entre as que `allowed` aceita, por distância ao quadrado; empate, a primeira lendo. */
  const nearestFitting = (x: number, y: number, allowed: (col: number, row: number) => boolean): GridPos | null => {
    let best: { col: number; row: number; distance: number } | null = null;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const distance = (col + 0.5 - x) * (col + 0.5 - x) + (row + 0.5 - y) * (row + 0.5 - y);
        if ((best && distance >= best.distance) || !allowed(col, row) || !fitsLight(col, row)) continue;
        best = { col, row, distance };
      }
    return best && { col: best.col, row: best.row };
  };
  const light = (cell: GridPos, style: "campfire" | "stick") => torches.push({ col: cell.col + 0.5, row: cell.row + 0.5, style });
  const inArena = (col: number, row: number) => col >= arena.col && col < arena.col + arena.side && row >= arena.row && row < arena.row + arena.side;

  const arenaFire = nearestFitting(arena.col + arena.side / 2, arena.row + arena.side / 2, inArena);
  if (arenaFire) light(arenaFire, "campfire");
  if (hallsLevel >= 1 && halls.length > 1) {
    // Um salão sorteado (fora o principal); se o meio dele não serve, o seguinte.
    const first = random.int(1, halls.length - 1);
    for (let turn = 0; turn < halls.length - 1; turn++) {
      const hall = halls[1 + ((first - 1 + turn) % (halls.length - 1))];
      const radius = hall.radius;
      const withinHall = (col: number, row: number) => {
        const offsetX = col + 0.5 - hall.x;
        const offsetY = row + 0.5 - hall.y;
        return offsetX * offsetX + offsetY * offsetY <= radius * radius && !inArena(col, row);
      };
      const spot = nearestFitting(hall.x, hall.y, withinHall);
      if (spot) {
        light(spot, "campfire");
        break;
      }
    }
  }

  // Passos de cada casa até a luz mais perto (-1: nenhuma luz chega), atualizados a cada luz nova só a partir dela.
  const lightSteps = new Int32Array(cols * rows).fill(-1);
  const queue = new Int32Array(cols * rows);
  const spreadLight = (origin: GridPos) => {
    const start = origin.row * cols + origin.col;
    lightSteps[start] = 0;
    queue[0] = start;
    for (let head = 0, tail = 1; head < tail; head++) {
      const index = queue[head];
      const col = index % cols;
      const row = (index - col) / cols;
      for (const [stepCol, stepRow] of NEIGHBORS) {
        const next = (row + stepRow) * cols + col + stepCol;
        if (!walkable.get(col + stepCol, row + stepRow) || (lightSteps[next] >= 0 && lightSteps[next] <= lightSteps[index] + 1)) continue;
        lightSteps[next] = lightSteps[index] + 1;
        queue[tail++] = next;
      }
    }
  };
  /** A casa que serve mais perto de `origin` em passos (busca em largura, vizinhos em ordem fixa); `null` se nenhuma. */
  const nearestFittingStep = (origin: GridPos): GridPos | null => {
    const seen = new Uint8Array(cols * rows);
    const start = origin.row * cols + origin.col;
    seen[start] = 1;
    queue[0] = start;
    for (let head = 0, tail = 1; head < tail; head++) {
      const index = queue[head];
      const col = index % cols;
      const row = (index - col) / cols;
      if (fitsLight(col, row)) return { col, row };
      for (const [stepCol, stepRow] of NEIGHBORS) {
        const next = (row + stepRow) * cols + col + stepCol;
        if (!walkable.get(col + stepCol, row + stepRow) || seen[next]) continue;
        seen[next] = 1;
        queue[tail++] = next;
      }
    }
    return null;
  };
  for (const torch of torches) spreadLight({ col: Math.floor(torch.col), row: Math.floor(torch.row) });

  while (torches.length < GEN_CAPS.torches) {
    let farthest: { col: number; row: number; distance: number } | null = null;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        if (!walkable.get(col, row)) continue;
        // Casa aonde nenhuma luz chega conta como infinitamente longe.
        const steps = lightSteps[row * cols + col];
        const distance = steps < 0 ? Infinity : steps;
        if (distance > LIGHT_REACH && (!farthest || distance > farthest.distance)) farthest = { col, row, distance };
      }
    if (!farthest) break;
    // A casa mais longe, ou a que serve mais perto dela (em passos) se ali não cabe tocha.
    const spot = nearestFittingStep(farthest);
    if (!spot) break;
    light(spot, "stick");
    spreadLight(spot);
  }
  return torches;
}

/** Os 4 vizinhos de uma casa, sempre nesta ordem (a ordem é parte da semente). */
const NEIGHBORS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** O salão principal primeiro (a área de luta), depois os outros, sem encostar uns nos outros. */
function placeHalls(random: Random, size: SizeId, cols: number, rows: number, hallsLevel: Level): Hall[] {
  const inside = (radius: number, span: number) => ({ low: radius + FRAME_GAP + 1, high: span - radius - FRAME_GAP - 1 });
  const mainRadius = MAIN_RADIUS[size];
  const mainCols = inside(mainRadius, cols);
  const mainRows = inside(mainRadius, rows);
  const halls: Hall[] = [{ x: random.int(mainCols.low, mainCols.high) + 0.5, y: random.int(mainRows.low, mainRows.high) + 0.5, radius: mainRadius }];
  const wanted = HALL_COUNTS[size][hallsLevel];
  const [smallest, largest] = HALL_RADII[size];
  for (let attempt = 0; attempt < PLACE_ATTEMPTS && halls.length < wanted + 1; attempt++) {
    const radius = random.int(smallest, largest);
    const spanCols = inside(radius, cols);
    const spanRows = inside(radius, rows);
    if (spanCols.high < spanCols.low || spanRows.high < spanRows.low) continue;
    const hall = { x: random.int(spanCols.low, spanCols.high) + 0.5, y: random.int(spanRows.low, spanRows.high) + 0.5, radius };
    const crowded = halls.some((other) => {
      // Quase encostam: os contornos se juntam às vezes, como salões que se abrem um no outro.
      const room = (hall.radius + other.radius) * HALL_SPACING;
      return (hall.x - other.x) * (hall.x - other.x) + (hall.y - other.y) * (hall.y - other.y) < room * room;
    });
    if (!crowded) halls.push(hall);
  }
  return halls;
}

/** Árvore mínima (Prim, distância ao quadrado) entre os centros e mais um laço a cada 4 salões. */
function connections(random: Random, halls: Hall[]): [number, number][] {
  const distance = (first: number, second: number) => {
    const offsetX = halls[first].x - halls[second].x;
    const offsetY = halls[first].y - halls[second].y;
    return offsetX * offsetX + offsetY * offsetY;
  };
  const linked = new Set<number>([0]);
  const pairs: [number, number][] = [];
  while (linked.size < halls.length) {
    let best: [number, number] | null = null;
    for (const inside of linked)
      for (let outside = 0; outside < halls.length; outside++) {
        if (linked.has(outside)) continue;
        if (!best || distance(inside, outside) < distance(best[0], best[1])) best = [inside, outside];
      }
    if (!best) break;
    pairs.push(best);
    linked.add(best[1]);
  }
  for (let loop = 0; loop < Math.floor(halls.length / 4); loop++) {
    const from = random.int(0, halls.length - 1);
    const nearest = halls
      .map((_, index) => index)
      .filter((index) => index !== from && !pairs.some(([first, second]) => (first === from && second === index) || (first === index && second === from)))
      .sort((first, second) => distance(from, first) - distance(from, second));
    if (nearest.length > 0) pairs.push([from, nearest[Math.min(1, nearest.length - 1)]]);
  }
  return pairs;
}

/**
 * Cava uma passagem de `from` a `to`: a linha reta desviada de lado pelo ruído (mais no meio, nada nas pontas),
 * marcando as casas cujo centro fica a até `radius` da linha.
 */
function carvePassage(floor: CellGrid, from: { x: number; y: number }, to: { x: number; y: number }, radius: number, noise: Noise, salt: number) {
  const alongX = to.x - from.x;
  const alongY = to.y - from.y;
  const length = Math.sqrt(alongX * alongX + alongY * alongY);
  if (length === 0) return;
  const normal = { x: -alongY / length, y: alongX / length };
  const amplitude = Math.min(4, length * 0.15);
  const steps = Math.ceil(length * 2);
  for (let step = 0; step <= steps; step++) {
    const fraction = step / steps;
    const sway =
      (fractalNoise(noise, fraction * length * 0.25 + salt * 31.7, salt * 17.3, { octaves: 2, scale: 1 }) - 0.5) *
      2 *
      amplitude *
      4 *
      fraction *
      (1 - fraction);
    const pointX = from.x + alongX * fraction + normal.x * sway;
    const pointY = from.y + alongY * fraction + normal.y * sway;
    for (let row = Math.floor(pointY - radius); row <= Math.ceil(pointY + radius); row++)
      for (let col = Math.floor(pointX - radius); col <= Math.ceil(pointX + radius); col++) {
        const offsetX = col + 0.5 - pointX;
        const offsetY = row + 0.5 - pointY;
        if (offsetX * offsetX + offsetY * offsetY <= radius * radius) floor.set(col, row, true);
      }
  }
}

/** O salão mais perto de um lado da moldura e um ponto fora dela, desse lado, para a boca. */
function mouthTarget(halls: Hall[], cols: number, rows: number): { hall: Hall; outside: { x: number; y: number } } {
  let best: { gap: number; hall: Hall; outside: { x: number; y: number } } | null = null;
  for (const hall of halls) {
    const sides = [
      { gap: hall.y, outside: { x: hall.x, y: -3 } },
      { gap: rows - hall.y, outside: { x: hall.x, y: rows + 3 } },
      { gap: hall.x, outside: { x: -3, y: hall.y } },
      { gap: cols - hall.x, outside: { x: cols + 3, y: hall.y } },
    ];
    for (const side of sides) if (!best || side.gap - hall.radius < best.gap) best = { gap: side.gap - hall.radius, hall, outside: side.outside };
  }
  // Sempre há o salão principal.
  return best ?? { hall: halls[0], outside: { x: -3, y: halls[0].y } };
}

/**
 * Limpa o chão: xadrez 2 × 2 vira chão (sem passagem só pela quina), buraco de rocha cercado vira chão, casa de chão
 * quase sozinha vira rocha. Duas passadas.
 */
function smooth(floor: CellGrid) {
  const { cols, rows } = floor;
  for (let pass = 0; pass < 2; pass++) {
    for (let row = 0; row + 1 < rows; row++)
      for (let col = 0; col + 1 < cols; col++) {
        const topLeft = floor.get(col, row);
        const topRight = floor.get(col + 1, row);
        const bottomLeft = floor.get(col, row + 1);
        const bottomRight = floor.get(col + 1, row + 1);
        if (topLeft === bottomRight && topRight === bottomLeft && topLeft !== topRight) {
          floor.set(col, row, true);
          floor.set(col + 1, row, true);
          floor.set(col, row + 1, true);
          floor.set(col + 1, row + 1, true);
        }
      }
    const next = new CellGrid(cols, rows);
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        let neighbors = 0;
        for (let stepRow = -1; stepRow <= 1; stepRow++)
          for (let stepCol = -1; stepCol <= 1; stepCol++) if ((stepCol !== 0 || stepRow !== 0) && floor.get(col + stepCol, row + stepRow)) neighbors++;
        const open = floor.get(col, row);
        next.set(col, row, open ? neighbors > 2 : neighbors >= 5);
      }
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) floor.set(col, row, next.get(col, row));
  }
}

/** Largura da folga (casas) em volta da escada de mão: chão seco nesse quadrado inteiro. */
const LADDER_CLEARANCE = 2;

/**
 * Escada de mão subindo para um buraco no teto: na casa de chão seco mais longe da área de luta (em passos) que tem
 * chão seco em volta, em pé (do pé, embaixo, ao topo, em cima). Sem lugar assim, `null`.
 */
function ladderUp(walkable: CellGrid, ground: GroundGrid, arena: { col: number; row: number; side: number }): Omit<Stair, "id"> | null {
  const distances = stepDistances(walkable, { col: arena.col, row: arena.row });
  const dry = (col: number, row: number) => walkable.get(col, row) && ground.get(col, row) !== "waterShallow";
  let best: { col: number; row: number; distance: number } | null = null;
  for (let row = 0; row < walkable.rows; row++)
    for (let col = 0; col < walkable.cols; col++) {
      const distance = distances[row * walkable.cols + col];
      if (distance < 0 || (best && distance <= best.distance)) continue;
      const nearArena =
        col >= arena.col - LADDER_CLEARANCE &&
        col < arena.col + arena.side + LADDER_CLEARANCE &&
        row >= arena.row - LADDER_CLEARANCE &&
        row < arena.row + arena.side + LADDER_CLEARANCE;
      if (nearArena) continue;
      let clear = true;
      for (let stepRow = -LADDER_CLEARANCE; stepRow <= LADDER_CLEARANCE && clear; stepRow++)
        for (let stepCol = -LADDER_CLEARANCE; stepCol <= LADDER_CLEARANCE && clear; stepCol++) clear = dry(col + stepCol, row + stepRow);
      if (clear) best = { col, row, distance };
    }
  if (!best) return null;
  const x = roundToCent(best.col + 0.5);
  return {
    shape: "ladder",
    points: [
      { x, y: roundToCent(best.row + 1.4) },
      { x, y: roundToCent(best.row - 0.4) },
    ],
    width: 1,
    material: "wood",
    exit: "up",
  };
}

/**
 * A rocha em volta sobe em patamares de escarpa (+1, +2, +3) pela distância ao chão da caverna, nos pontos da grade
 * fina do relevo. Escrito direto nos bytes, no formato do pincel (`encodeReliefPoint`, pedaço todo chão não entra).
 */
function raiseRock(noise: Noise, walkable: CellGrid): ReliefChunks {
  const { cols, rows } = walkable;
  const width = cols * TERRAIN_FINE + 1;
  const height = rows * TERRAIN_FINE + 1;
  // Chão: os pontos dentro (com a borda) das casas andáveis.
  const floor = new Uint8Array(width * height);
  for (let fineRow = 0; fineRow < height; fineRow++)
    for (let fineCol = 0; fineCol < width; fineCol++) {
      const col = Math.floor(fineCol / TERRAIN_FINE);
      const row = Math.floor(fineRow / TERRAIN_FINE);
      const onEdgeCol = fineCol % TERRAIN_FINE === 0;
      const onEdgeRow = fineRow % TERRAIN_FINE === 0;
      if (
        walkable.get(col, row) ||
        (onEdgeCol && walkable.get(col - 1, row)) ||
        (onEdgeRow && walkable.get(col, row - 1)) ||
        (onEdgeCol && onEdgeRow && walkable.get(col - 1, row - 1))
      )
        floor[fineRow * width + fineCol] = 1;
    }
  const distances = distanceField(floor, width, height);
  const chunks = new Map<string, Uint8Array>();
  for (let fineRow = 0; fineRow < height; fineRow++)
    for (let fineCol = 0; fineCol < width; fineCol++) {
      const distance = distances[fineRow * width + fineCol] / TERRAIN_FINE;
      if (distance < RELIEF_STEPS[0]) continue;
      // Cada patamar com o seu ruído: as bordas não andam juntas (senão viram curvas de nível paralelas).
      let level = 0;
      RELIEF_STEPS.forEach((step, index) => {
        const wobble =
          fractalNoise(noise, fineCol / TERRAIN_FINE + index * 41.3, fineRow / TERRAIN_FINE, { octaves: 2, scale: 0.18 }) *
          RELIEF_WOBBLE *
          (index === 0 ? 0.5 : 1);
        if (distance >= step + wobble) level++;
      });
      if (level === 0) continue;
      const chunkCol = Math.floor(fineCol / TERRAIN_CHUNK_SIDE);
      const chunkRow = Math.floor(fineRow / TERRAIN_CHUNK_SIDE);
      const key = chunkKey(chunkCol, chunkRow);
      let bytes = chunks.get(key);
      if (!bytes) {
        bytes = new Uint8Array(TERRAIN_CHUNK_SIDE * TERRAIN_CHUNK_SIDE).fill(RELIEF_GROUND);
        chunks.set(key, bytes);
      }
      bytes[(fineRow - chunkRow * TERRAIN_CHUNK_SIDE) * TERRAIN_CHUNK_SIDE + (fineCol - chunkCol * TERRAIN_CHUNK_SIDE)] = encodeReliefPoint({
        level,
        soft: false,
        dune: 0,
      });
    }
  const relief: ReliefChunks = {};
  for (const [key, bytes] of chunks) relief[key] = encodeLayer(bytes);
  return relief;
}

/** O que cada chão do retrato vira no terreno. */
const CAVE_TERRAIN: Partial<Record<GroundKind, TerrainId>> = { stone: "stone", stoneLight: "stoneLight", waterShallow: "water" };

/**
 * Meia largura da faixa de mistura nas divisas, em valor de ruído: a água (borda da poça, mais macia) e a pedra clara.
 * Com a escala do ruído, dá uma mistura de uns 0,3 a 0,6 casa.
 */
const WATER_BLEND = 0.05;
const TONE_BLEND = 0.04;

/** 0 abaixo da faixa, 1 acima, reta no meio: metade exatamente no corte. */
function blendAcross(value: number, threshold: number, halfWidth: number): number {
  return Math.min(1, Math.max(0, 0.5 + (value - threshold) / (2 * halfWidth)));
}

/**
 * Pintura do chão (só no `"full"`), escrita direto nos bytes ponto fino a ponto fino (o pincel ponto a ponto é caro):
 * terra escura fora do chão (nunca o couro da mesa); no chão, pedra, pedra clara e água pelos mesmos ruídos que
 * decidiram o retrato, lidos no ponto, então as divisas saem curvas e misturadas numa faixa estreita, e no meio de
 * cada casa vence o chão do retrato (água a partir da metade, onde o motor desenha a superfície). Depois acerta a
 * beira pelas paredes (`fitToWalls`): a casa é quadrada, mas a parede corta a quina em diagonal.
 */
function paintCaveGround(ground: GroundGrid, walls: readonly WallLine[], noises: { tone: Noise; water: Noise }, waterThreshold: number): TerrainChunks {
  const { cols, rows } = ground;
  const floorAt = (col: number, row: number) => col >= 0 && row >= 0 && col < cols && row < rows && GROUND_WALKABLE[ground.get(col, row)];
  const chunks = new Map<string, Map<TerrainId, Uint8Array>>();
  const write = (fineCol: number, fineRow: number, terrain: TerrainId, value: number) => {
    if (value <= 0) return;
    const chunkCol = Math.floor(fineCol / TERRAIN_CHUNK_SIDE);
    const chunkRow = Math.floor(fineRow / TERRAIN_CHUNK_SIDE);
    const key = chunkKey(chunkCol, chunkRow);
    let layers = chunks.get(key);
    if (!layers) {
      layers = new Map();
      chunks.set(key, layers);
    }
    let bytes = layers.get(terrain);
    if (!bytes) {
      bytes = new Uint8Array(TERRAIN_CHUNK_SIDE * TERRAIN_CHUNK_SIDE);
      layers.set(terrain, bytes);
    }
    bytes[(fineRow - chunkRow * TERRAIN_CHUNK_SIDE) * TERRAIN_CHUNK_SIDE + (fineCol - chunkCol * TERRAIN_CHUNK_SIDE)] = value;
  };
  for (let fineRow = 0; fineRow <= rows * TERRAIN_FINE; fineRow++)
    for (let fineCol = 0; fineCol <= cols * TERRAIN_FINE; fineCol++) {
      // Chão se o ponto cai (com a borda) numa casa de chão, como a pintura por casa deixava.
      const col = Math.floor(fineCol / TERRAIN_FINE);
      const row = Math.floor(fineRow / TERRAIN_FINE);
      const onEdgeCol = fineCol % TERRAIN_FINE === 0;
      const onEdgeRow = fineRow % TERRAIN_FINE === 0;
      const onFloor =
        floorAt(col, row) ||
        (onEdgeCol && floorAt(col - 1, row)) ||
        (onEdgeRow && floorAt(col, row - 1)) ||
        (onEdgeCol && onEdgeRow && floorAt(col - 1, row - 1));
      if (!onFloor) {
        write(fineCol, fineRow, "dirtDark", 255);
        continue;
      }
      // Na escala do retrato: o centro da casa (col, row) cai em (col, row) do ruído.
      const noiseX = fineCol / TERRAIN_FINE - 0.5;
      const noiseY = fineRow / TERRAIN_FINE - 0.5;
      const water = Math.round(255 * blendAcross(waterValue(noises.water, noiseX, noiseY), waterThreshold, WATER_BLEND));
      const light = Math.round((255 - water) * blendAcross(toneValue(noises.tone, noiseX, noiseY), TONE_THRESHOLD, TONE_BLEND));
      write(fineCol, fineRow, "water", water);
      write(fineCol, fineRow, "stoneLight", light);
      write(fineCol, fineRow, "stone", 255 - water - light);
    }
  const terrain: TerrainChunks = {};
  for (const [key, layers] of chunks) {
    const chunk: TerrainChunks[string] = {};
    for (const [id, bytes] of layers) chunk[id] = encodeLayer(bytes);
    terrain[key] = chunk;
  }
  fitToWalls(terrain, ground, walls);
  return terrain;
}

type WallLine = GeneratedScene["walls"][number];

/** De que lado da reta `from`–`to` fica o ponto: 1, -1 ou 0 (em cima). Só produtos. */
function sideOf(fromX: number, fromY: number, toX: number, toY: number, pointX: number, pointY: number): number {
  const cross = (toX - fromX) * (pointY - fromY) - (toY - fromY) * (pointX - fromX);
  return cross > 0 ? 1 : cross < 0 ? -1 : 0;
}

/** O ponto (já na reta) cai dentro da caixa do segmento? */
function insideBox(pointX: number, pointY: number, fromX: number, fromY: number, toX: number, toY: number): boolean {
  return pointX >= Math.min(fromX, toX) && pointX <= Math.max(fromX, toX) && pointY >= Math.min(fromY, toY) && pointY <= Math.max(fromY, toY);
}

/** O segmento toca a parede (cruzar ou encostar conta)? Só produtos e comparações. */
function segmentTouchesWall(startX: number, startY: number, endX: number, endY: number, wall: WallLine): boolean {
  const { from, to } = wall;
  const first = sideOf(startX, startY, endX, endY, from.col, from.row);
  const second = sideOf(startX, startY, endX, endY, to.col, to.row);
  const third = sideOf(from.col, from.row, to.col, to.row, startX, startY);
  const fourth = sideOf(from.col, from.row, to.col, to.row, endX, endY);
  if (first !== second && third !== fourth) return true;
  return (
    (first === 0 && insideBox(from.col, from.row, startX, startY, endX, endY)) ||
    (second === 0 && insideBox(to.col, to.row, startX, startY, endX, endY)) ||
    (third === 0 && insideBox(startX, startY, from.col, from.row, to.col, to.row)) ||
    (fourth === 0 && insideBox(endX, endY, from.col, from.row, to.col, to.row))
  );
}

/** O centro da casa alcança o ponto sem tocar nenhuma das paredes? */
function centerReaches(col: number, row: number, x: number, y: number, walls: readonly WallLine[]): boolean {
  for (const wall of walls) if (segmentTouchesWall(col + 0.5, row + 0.5, x, y, wall)) return false;
  return true;
}

/**
 * Acerta a pintura junto das paredes. Cada ponto fino perto de parede é do lado do chão se algum centro de casa de
 * chão (a até uma casa) o alcança em linha reta sem tocar parede, e do lado da rocha se só centros de rocha o
 * alcançam. Ponto pintado do lado errado é repintado: terra escura na quina cortada fora da parede, o chão da casa
 * vizinha onde a simplificação do contorno deixou a parede um pouco para fora. Ponto em cima da parede fica como está
 * (a parede cobre).
 */
function fitToWalls(terrain: TerrainChunks, ground: GroundGrid, walls: readonly WallLine[]) {
  const { cols, rows } = ground;
  const clip = { cols, rows };
  // Paredes que passam pelo bloco 3 × 3 em volta de cada casa (o segmento centro–ponto não sai dele).
  const nearWalls = Array.from({ length: cols * rows }, (): WallLine[] => []);
  for (const wall of walls) {
    const lastRow = Math.min(rows - 1, Math.floor(Math.max(wall.from.row, wall.to.row)) + 1);
    const lastCol = Math.min(cols - 1, Math.floor(Math.max(wall.from.col, wall.to.col)) + 1);
    for (let row = Math.max(0, Math.floor(Math.min(wall.from.row, wall.to.row)) - 2); row <= lastRow; row++)
      for (let col = Math.max(0, Math.floor(Math.min(wall.from.col, wall.to.col)) - 2); col <= lastCol; col++) nearWalls[row * cols + col].push(wall);
  }
  const floorAt = (col: number, row: number) => col >= 0 && row >= 0 && col < cols && row < rows && GROUND_WALKABLE[ground.get(col, row)];
  const paintPoint = (x: number, y: number, paint: TerrainId) =>
    paintTerrain(terrain, { terrain: paint, radius: 1, strength: 1, points: [], rect: { from: { x, y }, to: { x, y } } }, new Map(), clip);

  for (let fineRow = 0; fineRow <= rows * TERRAIN_FINE; fineRow++)
    for (let fineCol = 0; fineCol <= cols * TERRAIN_FINE; fineCol++) {
      const x = fineCol / TERRAIN_FINE;
      const y = fineRow / TERRAIN_FINE;
      const col = Math.min(cols - 1, Math.floor(x));
      const row = Math.min(rows - 1, Math.floor(y));
      const near = nearWalls[row * cols + col];
      if (near.length === 0) continue;
      // Como a pintura por casa deixou o ponto: chão se cai (com a borda) em alguma casa de chão.
      const onEdgeCol = fineCol % TERRAIN_FINE === 0 && fineCol > 0;
      const onEdgeRow = fineRow % TERRAIN_FINE === 0 && fineRow > 0;
      const paintedFloor =
        floorAt(col, row) ||
        (onEdgeCol && floorAt(col - 1, row)) ||
        (onEdgeRow && floorAt(col, row - 1)) ||
        (onEdgeCol && onEdgeRow && floorAt(col - 1, row - 1));
      // Atalho (quase todos os pontos): a própria casa alcança o ponto e a pintura já é a dela.
      if (centerReaches(col, row, x, y, near) && (floorAt(col, row) || !paintedFloor)) continue;
      let floorKind: GroundKind | null = null;
      let rockReached = false;
      for (let centerRow = row - 1; centerRow <= row + 1; centerRow++)
        for (let centerCol = col - 1; centerCol <= col + 1; centerCol++) {
          if (centerCol < 0 || centerRow < 0 || centerCol >= cols || centerRow >= rows || !centerReaches(centerCol, centerRow, x, y, near)) continue;
          if (floorAt(centerCol, centerRow)) floorKind ??= ground.get(centerCol, centerRow);
          else rockReached = true;
        }
      if (floorKind === null && rockReached && paintedFloor) paintPoint(x, y, "dirtDark");
      else if (floorKind !== null && !rockReached && !paintedFloor) paintPoint(x, y, CAVE_TERRAIN[floorKind] ?? "stone");
    }
}
