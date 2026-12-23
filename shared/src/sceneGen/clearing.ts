import type { MapTorch, PropKind } from "../types";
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
import { createPropPlacer, roundToCent } from "./placement";
import { createRandom, type Random } from "./random";
import type { GeneratedScene, SceneDetail } from "./scene";

/**
 * Clareira (docs/design/gerador.md): mata fechada nas bordas e um centro aberto e redondo, de borda torta; uma
 * fogueira no meio, com terra batida em volta, troncos para sentar e sacos de dormir; uma ou duas trilhas chegando de
 * lados diferentes; flores, capim alto e pedras no aberto, troncos, tocos e cogumelos na mata. Ao ar livre.
 */

type SizeId = "small" | "medium" | "large";

export interface ClearingLevels {
  /** Tamanho da clareira. */
  glade: Level;
  trees: Level;
  clutter: Level;
}

/** Lado da área de luta: 6 no pequeno, 8 nos outros. */
const ARENA_SIDE: Record<SizeId, number> = { small: 6, medium: 8, large: 8 };
/** Raio da clareira, por tamanho e nível de *Clareira* (a área de luta sempre cabe ao lado da fogueira). */
const GLADE_RADII: Record<SizeId, readonly [number, number, number]> = {
  small: [5, 6, 7],
  medium: [7, 8.5, 10],
  large: [8, 10.5, 13],
};
/** Folga entre a clareira e a moldura, em casas: sempre sobra mata em volta. */
const GLADE_FRAME_GAP = 3;
/** Quanto a borda da clareira vai e vem, e a rampa até a mata cheia. */
const GLADE_WOBBLE = 1.5;
const GLADE_RAMP = 2;
/** Quanto o meio da clareira pode sair do meio do mapa, em fração do lado. */
const GLADE_SHIFT = 0.1;
/** Grama com grama seca em pedaços (sem terra solta: a textura sai bordô; ver a floresta). */
const GLADE_MIX = { dry: 0.58, dirt: 1 };
/** Corte do ruído da mata, por nível de *Árvores*: baixo, a mata em volta é quase toda fechada. */
const GROVE_CUTS: readonly number[] = [0.4, 0.28, 0.16];
const GROVE_RAMP = 0.12;
const GROVE_DENSITY = 0.9;
const GROVE_SHAPE = { octaves: 3, scale: 0.09 };
/** No máximo quantas plantas, por tamanho e nível de *Árvores*. */
const GROVE_BUDGETS: Record<SizeId, readonly [number, number, number]> = {
  small: [70, 100, 130],
  medium: [150, 210, 260],
  large: [220, 290, 340],
};
const GROVE_ATTEMPTS_PER_CELL = 3;
/** Trilha: meia largura, quanto serpenteia (fração do comprimento) e a terra batida em volta da fogueira. */
const TRAIL_HALF_WIDTH = 1;
const TRAIL_WOBBLE = 0.2;
const FIRE_YARD_RADIUS = 1.7;
/** A fogueira: quanto sai do meio da clareira, onde ficam os troncos de sentar e a folga dela. */
const FIRE_SHIFT = 1.5;
const SEAT_DISTANCE = 2.4;
const FIRE_CLEARANCE = 0.7;
/** Volta da área de luta: a fogueira fica fora dela, com esta folga. */
const ARENA_FIRE_GAP = 1.5;
/** Outeiros onde o ruído passa disto (fora da clareira, que fica plana). */
const HILL_CUT = 0.62;
/** Grupos de enfeites a cada 100 casas, por nível de *Enfeites*. */
const CLUTTER_GROUPS_PER_100: readonly number[] = [1, 2, 3.2];
/** Troncos de sentar e sacos de dormir em volta da fogueira, por nível de *Enfeites*. */
const CAMP_SEATS: readonly number[] = [1, 2, 3];
const CAMP_BEDROLLS: readonly number[] = [0, 1, 3];

/** Os enfeites da clareira e onde nascem: flores, capim e pedras no aberto; o resto como na floresta. */
const CLEARING_CLUTTER: readonly ClutterEntry[] = [
  { kind: "flowers", weight: 3, count: [2, 5], spread: 1.6, spot: "open" },
  { kind: "tallGrass", weight: 3, count: [3, 6], spread: 1.8, spot: "edge" },
  { kind: "stones", weight: 1.5, count: [2, 4], spread: 1.2, spot: "open" },
  { kind: "log", weight: 1.5, count: [1, 2], spread: 1.5, spot: "woods" },
  { kind: "stump", weight: 1.5, count: [1, 3], spread: 1.5, spot: "woods" },
  { kind: "mushrooms", weight: 1.5, count: [2, 4], spread: 1, spot: "woods" },
  { kind: "boulder", weight: 0.6, count: [1, 2], spread: 1, spot: "edge" },
];
const ARENA_FRIENDLY: ReadonlySet<PropKind> = new Set(["tallGrass", "flowers", "stones"]);

/** Ponto de entrada numa borda (0 em cima, 1 à direita, 2 embaixo, 3 à esquerda), entre 25% e 75% dela. */
function edgePoint(random: Random, side: number, cols: number, rows: number): PlanePoint {
  const along = 0.25 + random.next() * 0.5;
  if (side === 0) return { x: cols * along, y: -1 };
  if (side === 1) return { x: cols + 1, y: rows * along };
  if (side === 2) return { x: cols * along, y: rows + 1 };
  return { x: -1, y: rows * along };
}

export function generateClearing(seed: number, size: SizeId, cols: number, rows: number, levels: ClearingLevels, detail: SceneDetail): GeneratedScene {
  const random = createRandom(seed);
  const noises = createOutdoorNoises(seed);
  const radius = Math.min(GLADE_RADII[size][levels.glade], Math.min(cols, rows) / 2 - GLADE_FRAME_GAP);
  const center: PlanePoint = {
    x: cols / 2 + (random.next() * 2 - 1) * cols * GLADE_SHIFT,
    y: rows / 2 + (random.next() * 2 - 1) * rows * GLADE_SHIFT,
  };
  const fire: PlanePoint = {
    x: roundToCent(center.x + (random.next() * 2 - 1) * FIRE_SHIFT),
    y: roundToCent(center.y + (random.next() * 2 - 1) * FIRE_SHIFT),
  };

  // Uma trilha (duas no grande, ou às vezes no médio) chegando de lados diferentes até a fogueira.
  const sides = [0, 1, 2, 3];
  const trailCount = size === "large" || (size === "medium" && random.chance(0.5)) ? 2 : 1;
  const trails: Trail[] = [];
  for (let index = 0; index < trailCount; index++) {
    const side = sides.splice(random.int(0, sides.length - 1), 1)[0];
    const from = edgePoint(random, side, cols, rows);
    const alongX = fire.x - from.x;
    const alongY = fire.y - from.y;
    const length = Math.sqrt(alongX * alongX + alongY * alongY);
    trails.push({ points: trailLine(noises.trail, from, fire, length * TRAIL_WOBBLE), halfWidth: TRAIL_HALF_WIDTH, kind: "packedEarth" });
  }
  // A terra batida em volta da fogueira: uma "trilha" de um ponto só, que pinta mas não é caminho.
  trails.push({ points: [fire, fire], halfWidth: FIRE_YARD_RADIUS, kind: "packedEarth", marksPath: false });
  const plan: OutdoorGroundPlan = { cols, rows, noises, mix: GLADE_MIX, trails };
  const { ground, trailCells } = drawOutdoorGround(plan);

  const walkable = new CellGrid(cols, rows);
  walkable.fillRect(0, 0, cols, rows);
  /** O raio da clareira na direção de (x, y): a borda torta. */
  const gladeEdge = (x: number, y: number) => radius + (fractalNoise(noises.grove, x + 91.7, y, { octaves: 2, scale: 0.3 }) - 0.5) * 2 * GLADE_WOBBLE;
  const insideGlade = (x: number, y: number) => {
    const alongX = x - center.x;
    const alongY = y - center.y;
    const edge = gladeEdge(x, y);
    return alongX * alongX + alongY * alongY < edge * edge;
  };

  // A arena: o quadrado de casas da clareira mais perto do meio, sem a fogueira e a folga dela.
  const side = ARENA_SIDE[size];
  const open = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const alongX = col + 0.5 - fire.x;
      const alongY = row + 0.5 - fire.y;
      const reach = ARENA_FIRE_GAP + 0.5;
      const nearFire = alongX * alongX + alongY * alongY < reach * reach;
      if (!nearFire && insideGlade(col + 0.5, row + 0.5)) open.set(col, row, true);
    }
  // Sem quadrado inteiro dentro da clareira torta (raro), vale qualquer um fora da fogueira.
  const anywhere = new CellGrid(cols, rows);
  anywhere.fillRect(0, 0, cols, rows);
  const fireCol = Math.floor(fire.x);
  const fireRow = Math.floor(fire.y);
  for (let row = fireRow - 2; row <= fireRow + 2; row++) for (let col = fireCol - 2; col <= fireCol + 2; col++) anywhere.set(col, row, false);
  const arena = nearestOpenSquare(open, side, center) ?? nearestOpenSquare(anywhere, side, center) ?? { col: 0, row: 0, side };
  const arenaCells = new CellGrid(cols, rows);
  arenaCells.fillRect(arena.col, arena.row, side, side);

  const nearTrail = grownCells(trailCells);
  const groveCut = GROVE_CUTS[levels.trees];
  /** Chance de mata em (x, y): nada na trilha, na clareira nem na arena; fora, quase fechada, raleando pelo ruído. */
  const woods = (x: number, y: number): number => {
    const col = Math.floor(x);
    const row = Math.floor(y);
    if (nearTrail.get(col, row) || arenaCells.get(col, row)) return 0;
    const alongX = x - center.x;
    const alongY = y - center.y;
    const edge = gladeEdge(x, y);
    const squared = alongX * alongX + alongY * alongY;
    if (squared < edge * edge) return 0;
    const outer = edge + GLADE_RAMP;
    const ramp = squared >= outer * outer ? 1 : (squared - edge * edge) / (outer * outer - edge * edge);
    const grove = fractalNoise(noises.grove, x, y, GROVE_SHAPE);
    return Math.min(1, Math.max(0, (grove - groveCut) / GROVE_RAMP)) * GROVE_DENSITY * ramp;
  };

  const torches: Omit<MapTorch, "id">[] = [{ col: fire.x, row: fire.y, style: "campfire" }];
  const placer = createPropPlacer(random, [], walkable, arena, [{ x: fire.x, y: fire.y, radius: FIRE_CLEARANCE }]);
  furnishCamp(random, placer, fire, { arena, paths: trailCells }, levels.clutter);
  plantGroves(random, placer, {
    cols,
    rows,
    density: woods,
    entries: FOREST_GROVE,
    budget: GROVE_BUDGETS[size][levels.trees],
    attemptsPerCell: GROVE_ATTEMPTS_PER_CELL,
  });
  const groups = Math.round((cols * rows * CLUTTER_GROUPS_PER_100[levels.clutter]) / 100);
  scatterClutter(random, placer, { cols, rows, woods, paths: trailCells, arena, arenaFriendly: ARENA_FRIENDLY }, CLEARING_CLUTTER, groups);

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
    torches,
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
    // A clareira inteira fica plana (é onde se luta); os outeiros só na mata.
    const keepFlat = new CellGrid(cols, rows);
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++)
        if (trailCells.get(col, row) || arenaCells.get(col, row) || insideGlade(col + 0.5, row + 0.5)) keepFlat.set(col, row, true);
    scene.relief = raiseHills(noises.hills, keepFlat, HILL_CUT);
  }
  return scene;
}

/** Ângulos (graus) em volta da fogueira, com seno e cosseno escritos: nada de `Math.sin` na planta. */
const AROUND_FIRE: readonly { degrees: number; cos: number; sin: number }[] = [
  { degrees: 0, cos: 1, sin: 0 },
  { degrees: 45, cos: 0.7071, sin: 0.7071 },
  { degrees: 90, cos: 0, sin: 1 },
  { degrees: 135, cos: -0.7071, sin: 0.7071 },
  { degrees: 180, cos: -1, sin: 0 },
  { degrees: 225, cos: -0.7071, sin: -0.7071 },
  { degrees: 270, cos: 0, sin: -1 },
  { degrees: 315, cos: 0.7071, sin: -0.7071 },
];

/**
 * O acampamento: troncos de sentar em volta da fogueira (de lado para ela) e sacos de dormir um pouco mais longe,
 * nas direções que não caem na área de luta. Antes da mata, para ter lugar.
 */
function furnishCamp(
  random: Random,
  placer: ReturnType<typeof createPropPlacer>,
  fire: PlanePoint,
  keepOut: { arena: GeneratedScene["arena"]; paths: CellGrid },
  clutter: Level,
) {
  const { arena, paths } = keepOut;
  const inArena = (x: number, y: number) => x >= arena.col && x <= arena.col + arena.side && y >= arena.row && y <= arena.row + arena.side;
  const start = random.int(0, AROUND_FIRE.length - 1);
  // De três em três oitavos de volta (3 e 8 não têm divisor comum: passa por todas): os troncos saem espalhados em
  // volta da fogueira, não amontoados de um lado.
  const free = AROUND_FIRE.map((_, index) => AROUND_FIRE[(start + index * 3) % AROUND_FIRE.length]).filter((direction) => {
    const x = fire.x + direction.cos * SEAT_DISTANCE;
    const y = fire.y + direction.sin * SEAT_DISTANCE;
    // Nem na área de luta nem na trilha que chega na fogueira (o saco de dormir, mais longe, também confere).
    const farX = fire.x + direction.cos * (SEAT_DISTANCE + 0.9);
    const farY = fire.y + direction.sin * (SEAT_DISTANCE + 0.9);
    return !inArena(x, y) && !paths.get(Math.floor(x), Math.floor(y)) && !inArena(farX, farY) && !paths.get(Math.floor(farX), Math.floor(farY));
  });
  let seats = CAMP_SEATS[clutter];
  let bedrolls = CAMP_BEDROLLS[clutter];
  for (const direction of free) {
    if (seats > 0) {
      // O tronco deitado de lado para a fogueira: giro de 90° em relação à direção dela.
      if (
        placer.place(
          "log",
          fire.x + direction.cos * SEAT_DISTANCE,
          fire.y + direction.sin * SEAT_DISTANCE,
          (direction.degrees + 90 + random.int(-15, 15) + 360) % 360,
        )
      )
        seats--;
      continue;
    }
    if (bedrolls > 0) {
      const distance = SEAT_DISTANCE + 0.9;
      if (placer.place("bedroll", fire.x + direction.cos * distance, fire.y + direction.sin * distance, (direction.degrees + 360 + random.int(-20, 20)) % 360))
        bedrolls--;
    }
  }
}
