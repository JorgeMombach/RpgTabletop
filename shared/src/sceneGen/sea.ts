import type { PropKind } from "../types";
import { CellGrid } from "./grid";
import { GROUND_WALKABLE } from "./ground";
import { fractalNoise } from "./noise";
import type { Level } from "./options";
import {
  compassDegrees,
  createOutdoorNoises,
  drawOutdoorGround,
  grownCells,
  nearestOpenSquare,
  paintOutdoorGround,
  pickWeighted,
  plantGroves,
  raiseHills,
  scatterClutter,
  scatterOn,
  withoutCells,
  type ClutterEntry,
  type GroveEntry,
  type OutdoorGroundPlan,
} from "./outdoor";
import { createPropPlacer, type PropPlacer } from "./placement";
import { createRandom, type Random } from "./random";
import type { GeneratedScene, SceneDetail } from "./scene";
import { createWaterNoise, type Island, type WaterPlan } from "./waterGen";

/**
 * Mar (docs/design/gerador.md): mar aberto até a moldura, com uma ilha perto do meio (areia em volta, grama com
 * palmeiras e arbustos no miolo, um outeiro suave fora da arena) onde fica a arena; ilhotas de areia em volta e
 * recifes de pedra no mar por *Ilhas* e *Rochas*; barcos a remo encostados na ilha, barcos a vela ao largo e
 * destroços na água e na areia por *Barcos e destroços*. Ao ar livre, sem luz.
 */

type SizeId = "small" | "medium" | "large";

export interface SeaLevels {
  islands: Level;
  rocks: Level;
  boats: Level;
}

const ARENA_SIDE: Record<SizeId, number> = { small: 6, medium: 8, large: 8 };
const ISLAND_MIX = { dry: 0.62, dirt: 1 };
/** A ilha principal: raio médio e faixa de areia por tamanho; o centro anda até esta fração do lado a partir do meio. */
const MAIN_RADIUS: Record<SizeId, number> = { small: 6.5, medium: 9, large: 11.5 };
const MAIN_BEACH: Record<SizeId, number> = { small: 2, medium: 2.5, large: 3 };
const MAIN_SHIFT = 0.08;
/** O ombro da ilha: raio (fração do da ilha) e quanto o centro dele se afasta (fração do raio), ao longo do comprido. */
const SHOULDER_RADIUS = 0.75;
const SHOULDER_OFFSET = 0.95;
/** A borda da ilha vai até 25% além do raio (`ISLAND_WOBBLE` em `waterGen.ts`), mais a meia mistura: a folga certa. */
const ISLAND_REACH = 1.3;
/** Mar livre (casas) entre a terra e a moldura, e entre duas ilhas. */
const FRAME_GAP = 1.5;
const ISLAND_GAP = 2;
/** Ilhotas por *Ilhas* (mínimo, máximo) × o tamanho, e o raio delas. */
const ISLETS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 3],
  [3, 5],
];
const ISLET_SIZE_FACTOR: Record<SizeId, number> = { small: 0.6, medium: 1, large: 1.4 };
const ISLET_RADIUS: readonly [number, number] = [1.6, 3.2];
const ISLET_TRIES = 60;
/** Ilhota menor que isto é só areia (um miolo de grama pequeno demais parece um ovo frito); a maior tem esta praia. */
const ISLET_GRASS_RADIUS = 2.5;
const ISLET_GRASS_BEACH = 1.3;
/** Recifes, destroços e barcos a vela ficam a pelo menos isto (casas) da moldura, para não sair cortados. */
const SEA_FRAME_GAP = 2;
/** Mata no miolo da ilha: palmeiras e arbustos. */
const GROVE_CUT = 0.45;
const GROVE_RAMP = 0.1;
const GROVE_DENSITY = 0.7;
const GROVE_SHAPE = { octaves: 2, scale: 0.2 };
const GROVE_ATTEMPTS_PER_CELL = 3;
const GROVE_BUDGETS: Record<SizeId, number> = { small: 20, medium: 40, large: 70 };
const ISLAND_GROVE: readonly GroveEntry[] = [
  { kind: "palm", weight: 5, room: 0.7, scale: [0.85, 1.3] },
  { kind: "bush", weight: 3, room: 0.4, scale: [0.8, 1.3] },
];
const LAND_CLUTTER_GROUPS: Record<SizeId, number> = { small: 2, medium: 4, large: 6 };
const LAND_CLUTTER: readonly ClutterEntry[] = [
  { kind: "tallGrass", weight: 4, count: [3, 6], spread: 1.5, spot: "edge" },
  { kind: "flowers", weight: 1.5, count: [2, 4], spread: 1.2, spot: "open" },
  { kind: "stones", weight: 1.5, count: [2, 3], spread: 1, spot: "anywhere" },
];
const ARENA_FRIENDLY: ReadonlySet<PropKind> = new Set(["tallGrass", "flowers", "stones"]);
/** Outeiro só onde o ruído passa disto, na grama, fora da arena. */
const HILL_CUT = 0.6;
/** Recifes (grupos de pedregulhos e pedras no mar) por *Rochas* × o tamanho. */
const REEF_GROUPS: readonly number[] = [2, 4, 7];
const SIZE_FACTOR: Record<SizeId, number> = { small: 1, medium: 1.5, large: 2 };
/** Por *Barcos e destroços*: barcos a remo na ilha, barcos a vela ao largo, grupos de destroços na água e na areia. */
const ROWBOATS: readonly number[] = [1, 2, 3];
const SAILBOATS: Record<SizeId, readonly number[]> = { small: [0, 1, 1], medium: [1, 1, 2], large: [1, 2, 3] };
const WRECK_GROUPS: readonly number[] = [1, 2, 4];
const SAND_CLUTTER: readonly { kind: PropKind; weight: number; count: [number, number] }[] = [
  { kind: "wreckage", weight: 2, count: [1, 2] },
  { kind: "planks", weight: 1.5, count: [1, 2] },
  { kind: "crate", weight: 1, count: [1, 2] },
  { kind: "barrel", weight: 1, count: [1, 2] },
];
/** O barco a vela fica pelo menos isto (casas) longe de qualquer terra e da moldura. */
const SAILBOAT_OFFSHORE = 3;

export function generateSea(seed: number, size: SizeId, cols: number, rows: number, levels: SeaLevels, detail: SceneDetail): GeneratedScene {
  const random = createRandom(seed);
  const noises = createOutdoorNoises(seed);
  const waterNoise = createWaterNoise(seed);

  // A ilha principal perto do meio, sem chegar na moldura; as ilhotas em volta, sem encostar em nada.
  const shortSide = Math.min(cols, rows);
  const radius = Math.min(MAIN_RADIUS[size], (shortSide / 2 - FRAME_GAP) / ISLAND_REACH);
  const mainReach = radius * ISLAND_REACH + FRAME_GAP;
  const main: Island = {
    x: Math.min(cols - mainReach, Math.max(mainReach, cols / 2 + (random.next() * 2 - 1) * cols * MAIN_SHIFT)),
    y: Math.min(rows - mainReach, Math.max(mainReach, rows / 2 + (random.next() * 2 - 1) * rows * MAIN_SHIFT)),
    radius,
    beach: MAIN_BEACH[size],
  };
  // Um ombro encostado na ilha, para um lado do comprido: a ilha fica alongada e a mata cabe fora da arena.
  const shoulderRadius = radius * SHOULDER_RADIUS;
  const shoulderReach = shoulderRadius * ISLAND_REACH + FRAME_GAP;
  const towardEnd = random.chance(0.5) ? 1 : -1;
  const shoulder: Island = {
    x: Math.min(cols - shoulderReach, Math.max(shoulderReach, main.x + towardEnd * radius * SHOULDER_OFFSET)),
    y: Math.min(rows - shoulderReach, Math.max(shoulderReach, main.y + (random.next() * 2 - 1) * radius * 0.25)),
    radius: shoulderRadius,
    beach: main.beach,
  };
  const islands: Island[] = [main, shoulder];
  const [fewest, most] = ISLETS[levels.islands];
  const isletCount = Math.round(random.int(fewest, most) * ISLET_SIZE_FACTOR[size]);
  for (let tries = 0; tries < ISLET_TRIES && islands.length < 2 + isletCount; tries++) {
    const isletRadius = ISLET_RADIUS[0] + random.next() * (ISLET_RADIUS[1] - ISLET_RADIUS[0]);
    const reach = isletRadius * ISLAND_REACH + FRAME_GAP;
    if (cols - 2 * reach <= 0 || rows - 2 * reach <= 0) continue;
    const islet: Island = {
      x: reach + random.next() * (cols - 2 * reach),
      y: reach + random.next() * (rows - 2 * reach),
      radius: isletRadius,
      beach: isletRadius < ISLET_GRASS_RADIUS ? isletRadius * 1.5 : ISLET_GRASS_BEACH,
    };
    const apart = islands.every((other) => {
      const alongX = other.x - islet.x;
      const alongY = other.y - islet.y;
      const room = (other.radius + islet.radius) * ISLAND_REACH + ISLAND_GAP;
      return alongX * alongX + alongY * alongY >= room * room;
    });
    if (apart) islands.push(islet);
  }
  const water: WaterPlan = { cols, rows, base: "sea", rivers: [], coast: null, islands, noise: waterNoise };
  const plan: OutdoorGroundPlan = { cols, rows, noises, mix: ISLAND_MIX, trails: [], water };
  const { ground } = drawOutdoorGround(plan);

  const grids = { walkable: new CellGrid(cols, rows), land: new CellGrid(cols, rows), sand: new CellGrid(cols, rows), sea: new CellGrid(cols, rows) };
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const kind = ground.get(col, row);
      grids.walkable.set(col, row, GROUND_WALKABLE[kind]);
      grids.land.set(col, row, kind === "grass" || kind === "grassDry" || kind === "dirt");
      grids.sand.set(col, row, kind === "sand");
      grids.sea.set(col, row, kind === "sea");
    }

  // A arena no meio da ilha principal (areia ou grama).
  const arenaSide = ARENA_SIDE[size];
  const arena = nearestOpenSquare(grids.walkable, arenaSide, { x: main.x, y: main.y }) ?? { col: 0, row: 0, side: arenaSide };
  const arenaCells = new CellGrid(cols, rows);
  arenaCells.fillRect(arena.col, arena.row, arenaSide, arenaSide);
  const nearArena = grownCells(arenaCells);
  const mainCells = grownCells(grownCells(withinIslands([main, shoulder], cols, rows)));

  const placer = createPropPlacer(random, [], grids.land, arena);
  const woods = (x: number, y: number): number => {
    const col = Math.floor(x);
    const row = Math.floor(y);
    if (!grids.land.get(col, row) || nearArena.get(col, row)) return 0;
    return Math.min(1, Math.max(0, (fractalNoise(noises.grove, x, y, GROVE_SHAPE) - GROVE_CUT) / GROVE_RAMP)) * GROVE_DENSITY;
  };
  plantGroves(random, placer, { cols, rows, density: woods, entries: ISLAND_GROVE, budget: GROVE_BUDGETS[size], attemptsPerCell: GROVE_ATTEMPTS_PER_CELL });

  // Recifes no mar, fora da beira da ilha principal (onde os barcos encostam); pedras nas ilhotas.
  const sea = placer.on(grids.sea);
  const midSea = awayFromFrame(grids.sea, SEA_FRAME_GAP);
  const openSea = withoutCells(midSea, mainCells);
  scatterOn(
    random,
    placer.on(openSea),
    openSea,
    () => (random.chance(0.7) ? "boulder" : "stones"),
    [2, 4],
    1.6,
    Math.round(REEF_GROUPS[levels.rocks] * SIZE_FACTOR[size]),
  );
  const isletSand = withoutCells(grids.sand, mainCells);
  scatterOn(random, placer.on(isletSand), isletSand, () => (random.chance(0.5) ? "boulder" : "stones"), [1, 2], 0.8, levels.rocks + 1);

  // Barcos: a remo encostados na ilha principal (de proa para o mar), a vela ao largo; destroços na água e na areia.
  placeRowboats(random, sea, main, grids, mainCells, ROWBOATS[levels.boats]);
  const offshore = farFromLand(grids.sea, SAILBOAT_OFFSHORE);
  scatterOn(random, placer.on(offshore), offshore, () => "sailboat", [1, 1], 0, SAILBOATS[size][levels.boats]);
  const wrecks = WRECK_GROUPS[levels.boats];
  scatterOn(random, placer.on(midSea), midSea, () => "wreckage", [1, 2], 1.2, wrecks);
  const sandFree = withoutCells(grids.sand, arenaCells);
  scatterOn(random, placer.on(sandFree), sandFree, () => pickWeighted(random, SAND_CLUTTER).kind, [1, 2], 1, wrecks + 1);
  scatterClutter(
    random,
    placer,
    { cols, rows, woods, paths: new CellGrid(cols, rows), arena, arenaFriendly: ARENA_FRIENDLY },
    LAND_CLUTTER,
    LAND_CLUTTER_GROUPS[size],
  );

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
    bridges: [],
    currents: [],
    walkable: grids.walkable,
    ground,
    arena,
  };
  if (detail === "full") {
    scene.terrain = paintOutdoorGround(plan);
    // Outeiro só na grama, fora da arena (e, por `raiseHills`, a uma casa de tudo que fica plano).
    const keepFlat = new CellGrid(cols, rows);
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) keepFlat.set(col, row, !grids.land.get(col, row) || arenaCells.get(col, row));
    scene.relief = raiseHills(noises.hills, keepFlat, HILL_CUT);
  }
  return scene;
}

/** As casas cujo centro fica até o raio máximo de alguma das ilhas (com a borda que vai e vem). */
function withinIslands(islands: readonly Island[], cols: number, rows: number): CellGrid {
  const cells = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++)
      cells.set(
        col,
        row,
        islands.some((island) => {
          const alongX = col + 0.5 - island.x;
          const alongY = row + 0.5 - island.y;
          const reach = island.radius * ISLAND_REACH;
          return alongX * alongX + alongY * alongY <= reach * reach;
        }),
      );
  return cells;
}

/** Barcos a remo no mar encostado na areia da ilha principal, cada um apontando para fora dela. */
function placeRowboats(random: Random, sea: PropPlacer, main: Island, grids: { sand: CellGrid; sea: CellGrid }, mainCells: CellGrid, count: number) {
  const moorings: { x: number; y: number }[] = [];
  for (let row = 0; row < grids.sea.rows; row++)
    for (let col = 0; col < grids.sea.cols; col++) {
      if (!grids.sea.get(col, row) || !mainCells.get(col, row)) continue;
      const besideSand = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([stepCol, stepRow]) => grids.sand.get(col + stepCol, row + stepRow));
      if (besideSand) moorings.push({ x: col + 0.5, y: row + 0.5 });
    }
  let placed = 0;
  for (let tries = 0; tries < count * 12 && placed < count && moorings.length > 0; tries++) {
    const mooring = moorings[random.int(0, moorings.length - 1)];
    const rotation = Math.round(compassDegrees(mooring.x - main.x, mooring.y - main.y) + random.int(-15, 15) + 360) % 360;
    if (sea.place("rowboat", mooring.x, mooring.y, rotation)) placed++;
  }
}

/** As casas de `cells` a pelo menos `gap` casas da moldura. */
function awayFromFrame(cells: CellGrid, gap: number): CellGrid {
  const result = new CellGrid(cells.cols, cells.rows);
  for (let row = gap; row < cells.rows - gap; row++) for (let col = gap; col < cells.cols - gap; col++) result.set(col, row, cells.get(col, row));
  return result;
}

/** As casas de `cells` a pelo menos `distance` casas (quadrado) de qualquer casa fora delas e da moldura. */
function farFromLand(cells: CellGrid, distance: number): CellGrid {
  let inner = cells;
  for (let step = 0; step < distance; step++) {
    const next = new CellGrid(cells.cols, cells.rows);
    for (let row = 0; row < cells.rows; row++)
      for (let col = 0; col < cells.cols; col++) {
        let keep = inner.get(col, row);
        for (let aroundRow = row - 1; keep && aroundRow <= row + 1; aroundRow++)
          for (let aroundCol = col - 1; aroundCol <= col + 1; aroundCol++) {
            const outside = aroundCol < 0 || aroundRow < 0 || aroundCol >= cells.cols || aroundRow >= cells.rows;
            if (outside || !inner.get(aroundCol, aroundRow)) keep = false;
          }
        next.set(col, row, keep);
      }
    inner = next;
  }
  return inner;
}
