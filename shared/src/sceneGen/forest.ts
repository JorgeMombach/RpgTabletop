import type { PropKind } from "../types";
import { CellGrid } from "./grid";
import { fractalNoise } from "./noise";
import type { Level } from "./options";
import {
  createOutdoorNoises,
  drawOutdoorGround,
  FOREST_GROVE,
  grownCells,
  nearestOpenSquare,
  paintOutdoorGround,
  plantGroves,
  raiseHills,
  scatterClutter,
  trailLine,
  type ClutterEntry,
  type OutdoorGroundPlan,
  type PlanePoint,
  type Trail,
} from "./outdoor";
import { createPropPlacer } from "./placement";
import { createRandom, type Random } from "./random";
import type { GeneratedScene, SceneDetail } from "./scene";

/**
 * Floresta (docs/design/gerador.md): grama e grama seca em manchas; uma trilha de terra batida que atravessa (duas no
 * grande); uma clareira torta na trilha, onde fica a área de luta; mata em bosques pelo ruído no resto; troncos, tocos,
 * cogumelos, capim alto, flores e pedras em grupos; outeiros suaves. Ao ar livre, sem paredes nem luz.
 */

type SizeId = "small" | "medium" | "large";

export interface ForestLevels {
  trees: Level;
  clutter: Level;
}

/** Lado da área de luta: 6 no pequeno, 8 nos outros. */
const ARENA_SIDE: Record<SizeId, number> = { small: 6, medium: 8, large: 8 };
/**
 * Quanto de cada mancha (corte do ruído): grama com grama seca em pedaços. Sem terra solta: a textura de terra sai
 * bordô e, em manchas grandes, parecia sangue (visto na tela); o terceiro chão é a trilha de terra batida.
 */
const FOREST_MIX = { dry: 0.6, dirt: 1 };
/** Meia largura da trilha (2 casas) e quanto ela serpenteia, em fração do lado que ela cruza. */
const TRAIL_HALF_WIDTH = 1;
const TRAIL_WOBBLE = 0.18;
/** Corte do ruído da mata, por nível de *Árvores*: abaixo dele não há mata. */
const GROVE_CUTS: readonly number[] = [0.42, 0.33, 0.24];
/** Quanto acima do corte a mata chega ao máximo, e a chance máxima de um ponto virar planta. */
const GROVE_RAMP = 0.12;
const GROVE_DENSITY = 0.9;
/** Mata em manchas de umas 10 casas. */
const GROVE_SHAPE = { octaves: 3, scale: 0.09 };
/** No máximo quantas plantas, por tamanho e nível de *Árvores* (os enfeites vêm por cima). */
const GROVE_BUDGETS: Record<SizeId, readonly [number, number, number]> = {
  small: [60, 90, 120],
  medium: [130, 190, 250],
  large: [200, 280, 340],
};
const GROVE_ATTEMPTS_PER_CELL = 3;
/** A clareira da arena: raio a partir do meio dela (× lado), quanto a borda vai e vem e a rampa até a mata cheia. */
const CLEARING_RADIUS = 0.6;
const CLEARING_WOBBLE = 1.4;
const CLEARING_RAMP = 1.5;
/** Outeiros onde o ruído passa disto. */
const HILL_CUT = 0.62;
/** Grupos de enfeites a cada 100 casas, por nível de *Enfeites*. */
const CLUTTER_GROUPS_PER_100: readonly number[] = [1, 2, 3.2];

/** Os enfeites da floresta e onde nascem. */
const FOREST_CLUTTER: readonly ClutterEntry[] = [
  { kind: "log", weight: 2, count: [1, 2], spread: 1.5, spot: "woods" },
  { kind: "stump", weight: 2, count: [1, 3], spread: 1.5, spot: "woods" },
  { kind: "mushrooms", weight: 2, count: [2, 4], spread: 1, spot: "woods" },
  { kind: "tallGrass", weight: 3, count: [3, 6], spread: 1.8, spot: "edge" },
  { kind: "flowers", weight: 2, count: [2, 5], spread: 1.5, spot: "edge" },
  { kind: "stones", weight: 1.5, count: [2, 4], spread: 1.2, spot: "anywhere" },
  { kind: "boulder", weight: 0.8, count: [1, 2], spread: 1, spot: "edge" },
];
/** Enfeites que podem ficar na clareira da arena (baixos e que não atrapalham). */
const ARENA_FRIENDLY: ReadonlySet<PropKind> = new Set(["tallGrass", "flowers", "stones"]);

/** Uma trilha de borda a borda: de um lado ao oposto, entrando e saindo entre 25% e 75% do lado. */
function crossingTrail(random: Random, noise: OutdoorGroundPlan["noises"]["trail"], cols: number, rows: number, horizontal: boolean): Trail {
  const enter = 0.25 + random.next() * 0.5;
  const leave = 0.25 + random.next() * 0.5;
  const from: PlanePoint = horizontal ? { x: -1, y: rows * enter } : { x: cols * enter, y: -1 };
  const to: PlanePoint = horizontal ? { x: cols + 1, y: rows * leave } : { x: cols * leave, y: rows + 1 };
  return { points: trailLine(noise, from, to, (horizontal ? rows : cols) * TRAIL_WOBBLE), halfWidth: TRAIL_HALF_WIDTH, kind: "packedEarth" };
}

export function generateForest(seed: number, size: SizeId, cols: number, rows: number, levels: ForestLevels, detail: SceneDetail): GeneratedScene {
  const random = createRandom(seed);
  const noises = createOutdoorNoises(seed);
  // A trilha corre no sentido do lado comprido; no grande, outra cruza.
  const trails = [crossingTrail(random, noises.trail, cols, rows, cols >= rows)];
  if (size === "large") trails.push(crossingTrail(random, noises.trail, cols, rows, cols < rows));
  const plan: OutdoorGroundPlan = { cols, rows, noises, mix: FOREST_MIX, trails };
  const { ground, trailCells } = drawOutdoorGround(plan);

  const walkable = new CellGrid(cols, rows);
  walkable.fillRect(0, 0, cols, rows);
  // A arena na trilha principal, entre 35% e 65% do caminho dela.
  const mainPoints = trails[0].points;
  const target = mainPoints[Math.floor(mainPoints.length * (0.35 + random.next() * 0.3))];
  const side = ARENA_SIDE[size];
  const arena = nearestOpenSquare(walkable, side, target) ?? { col: 0, row: 0, side };
  const arenaX = arena.col + side / 2;
  const arenaY = arena.row + side / 2;

  const nearTrail = grownCells(trailCells);
  const groveCut = GROVE_CUTS[levels.trees];
  /** Chance de mata em (x, y): nada na trilha e na clareira; no resto, pelo ruído, crescendo depois do corte. */
  const woods = (x: number, y: number): number => {
    if (nearTrail.get(Math.floor(x), Math.floor(y))) return 0;
    const alongX = x - arenaX;
    const alongY = y - arenaY;
    const radius = side * CLEARING_RADIUS + (fractalNoise(noises.grove, x + 91.7, y, { octaves: 2, scale: 0.3 }) - 0.5) * 2 * CLEARING_WOBBLE;
    const squared = alongX * alongX + alongY * alongY;
    if (squared < radius * radius) return 0;
    const outer = radius + CLEARING_RAMP;
    // Rampa até a mata cheia: pela distância ao quadrado (sem raiz), o que só deixa a borda um pouco mais macia por fora.
    const ramp = squared >= outer * outer ? 1 : (squared - radius * radius) / (outer * outer - radius * radius);
    const grove = fractalNoise(noises.grove, x, y, GROVE_SHAPE);
    return Math.min(1, Math.max(0, (grove - groveCut) / GROVE_RAMP)) * GROVE_DENSITY * ramp;
  };

  const placer = createPropPlacer(random, [], walkable, arena);
  plantGroves(random, placer, {
    cols,
    rows,
    density: woods,
    entries: FOREST_GROVE,
    budget: GROVE_BUDGETS[size][levels.trees],
    attemptsPerCell: GROVE_ATTEMPTS_PER_CELL,
  });
  const groups = Math.round((cols * rows * CLUTTER_GROUPS_PER_100[levels.clutter]) / 100);
  scatterClutter(random, placer, { cols, rows, woods, paths: trailCells, arena, arenaFriendly: ARENA_FRIENDLY }, FOREST_CLUTTER, groups);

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
    walkable,
    ground,
    arena,
    paths: trailCells,
  };
  if (detail === "full") {
    scene.terrain = paintOutdoorGround(plan);
    const keepFlat = new CellGrid(cols, rows);
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) if (trailCells.get(col, row)) keepFlat.set(col, row, true);
    keepFlat.fillRect(arena.col, arena.row, side, side);
    scene.relief = raiseHills(noises.hills, keepFlat, HILL_CUT);
  }
  return scene;
}
