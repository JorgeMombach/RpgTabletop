import type { ReliefPoint } from "../relief";
import { TERRAIN_FINE } from "../terrain";
import type { PropKind, Wall } from "../types";
import { CellGrid } from "./grid";
import { GROUND_WALKABLE } from "./ground";
import { fractalNoise } from "./noise";
import type { Level } from "./options";
import {
  createOutdoorNoises,
  drawOutdoorGround,
  nearestOpenSquare,
  paintOutdoorGround,
  paintReliefPoints,
  scatterClutter,
  touchesCells,
  trailLine,
  type ClutterEntry,
  type LandPatches,
  type OutdoorGroundPlan,
  type OutdoorNoises,
  type PlanePoint,
  type Trail,
} from "./outdoor";
import { createPropPlacer, placeCluster, roundToCent, type PropPlacer } from "./placement";
import { blendAcross, squaredDistanceToSegment } from "./planeMath";
import { createRandom, type Random } from "./random";
import type { GeneratedScene, SceneDetail } from "./scene";
import { createWaterNoise, type River, type WaterPlan } from "./waterGen";

/**
 * Deserto (B-68, docs/design/gerador.md): areia com campos de dunas, uma trilha de caravana de borda a borda, a área
 * de luta plana junto dela, um oásis com palmeiras, afloramentos de rocha (alguns uma mesa um degrau acima), cactos,
 * arbustos secos e ossos, e um marco sorteado (caravana atacada, ruína meio enterrada ou acampamento abandonado). As
 * dunas baixam aos poucos em volta de tudo o que fica no chão. Ao ar livre, sem luz.
 */

type SizeId = "small" | "medium" | "large";

export interface DesertLevels {
  dunes: Level;
  oasis: Level;
  rocks: Level;
  clutter: Level;
}

/** Lado da área de luta: 6 no pequeno, 8 nos outros. */
const ARENA_SIDE: Record<SizeId, number> = { small: 6, medium: 8, large: 8 };
/** Trilha de caravana: 2 casas; quanto serpenteia, em fração do lado que não cruza. */
const TRAIL_HALF_WIDTH = 1;
const TRAIL_WOBBLE = 0.16;

/**
 * Dunas: a parcela, por nível, das casas fora da trilha, da água e da arena que vira duna (as de ruído mais alto: o
 * corte sai da própria cena, para o nível cumprir o que promete em qualquer semente); a cada degrau, uma altura a mais.
 */
const DUNE_SHAPE = { octaves: 2, scale: 0.075 };
const DUNE_SHARE: readonly number[] = [0.32, 0.6, 0.85];
const DUNE_STEP = 0.09;
const DUNE_TALLEST: readonly number[] = [2, 2, 3];
/** Quanto o corte sobe encostado no que é plano, e em quantas casas essa subida some (a duna baixa aos poucos). */
const DUNE_FADE_RISE = 0.3;
const DUNE_FADE_REACH = 3.5;
/** Monte suave de um nível por baixo das dunas do miolo de um campo. */
const MOUND_OVER_CUT = 0.1;
const MOUND_CUT = 0.55;
/** Casas entre a mesa de rocha e uma duna ou um monte: encostados, eles comem a escarpa daquele lado. */
const DUNE_MESA_GAP = 2;
const MOUND_MESA_GAP = 3.5;

/** O oásis: meia largura e comprimento da linha do meio (casas) e a meia largura do meio fundo. */
interface OasisShape {
  halfWidth: number;
  length: number;
  deepHalfWidth: number;
}
const POOL: OasisShape = { halfWidth: 1.5, length: 1.2, deepHalfWidth: 0 };
const LAKE: OasisShape = { halfWidth: 2.4, length: 4, deepHalfWidth: 1.1 };
const SMALL_LAKE: OasisShape = { halfWidth: 2, length: 2.2, deepHalfWidth: 0.9 };
/**
 * O verde em volta da água: casas de grama a partir da beira (± pelo ruído: línguas de grama, não um anel) e a faixa
 * larga em que ela some na areia. Sem grama seca: ela sai cinza ao lado da areia.
 */
const GREEN_REACH = 2.1;
const GREEN_WOBBLE = 1.7;
const GREEN_BLEND = 0.6;
/** Casas de areia entre a água e a trilha, a moldura e a área de luta. */
const OASIS_GAP = 1.4;

/** Afloramentos por tamanho e nível de *Rochas* (menor e maior), e quantos deles são mesa (um degrau acima). */
const OUTCROP_COUNTS: Record<SizeId, readonly (readonly [number, number])[]> = {
  small: [
    [1, 2],
    [3, 4],
    [5, 6],
  ],
  medium: [
    [2, 3],
    [5, 6],
    [8, 10],
  ],
  large: [
    [3, 5],
    [7, 9],
    [12, 15],
  ],
};
const MESA_COUNTS: Record<SizeId, readonly number[]> = { small: [0, 0, 0], medium: [0, 1, 2], large: [0, 2, 3] };
const OUTCROP_RADIUS: readonly [number, number] = [1.2, 2.2];
const MESA_RADIUS: readonly [number, number] = [2.6, 3.8];
/** A borda da mesa vai e vem esta fração do raio. */
const OUTCROP_WOBBLE = 0.3;
/** Meia faixa (casas) em que a pedra do topo entra na areia, em cima da escarpa. */
const MESA_BLEND = 0.4;
/** A face da escarpa desce para fora da mesa: nada nasce nesta faixa (casas, da borda para fora). */
const CLIFF_REACH = 1.4;

/** Grupos de plantas e restos a cada 100 casas, por nível de *Decorações*, e as ossadas grandes. */
const CLUTTER_GROUPS_PER_100: readonly number[] = [0.8, 1.7, 2.8];
const CARCASS_COUNTS: Record<SizeId, readonly number[]> = { small: [0, 0, 1], medium: [0, 1, 1], large: [0, 1, 2] };
const CARCASS_TRIES = 40;
const DESERT_CLUTTER: readonly ClutterEntry[] = [
  { kind: "cactus", weight: 3.5, count: [1, 3], spread: 2.6, spot: "open" },
  { kind: "dryBush", weight: 3, count: [1, 3], spread: 2, spot: "open" },
  { kind: "tallGrass", weight: 1, count: [2, 4], spread: 1.4, spot: "open" },
  { kind: "stones", weight: 1.4, count: [1, 3], spread: 1.4, spot: "open" },
  { kind: "bones", weight: 1.2, count: [1, 2], spread: 1, spot: "open" },
  { kind: "pottery", weight: 0.4, count: [1, 1], spread: 0.6, spot: "open" },
];
const ARENA_FRIENDLY: ReadonlySet<PropKind> = new Set(["tallGrass", "stones", "dryBush"]);

/** O marco: raio (casas) que ele ocupa, e a faixa de distância da trilha onde nasce. */
const LANDMARK_RADIUS = 3.4;
const LANDMARK_KINDS = ["caravan", "ruin", "camp"] as const;
type LandmarkKind = (typeof LANDMARK_KINDS)[number];

interface Outcrop {
  x: number;
  y: number;
  radius: number;
  mesa: boolean;
}

/** O corte que deixa a parcela `share` dos valores acima dele (1 sem valores: nada passa). */
function cutForShare(values: number[], share: number): number {
  const sorted = [...values].sort((first, second) => second - first);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 1;
}

/** Distância do ponto à linha quebrada `points`. */
function distanceToLine(points: readonly PlanePoint[], x: number, y: number): number {
  let nearest = Infinity;
  for (let index = 1; index < points.length; index++) nearest = Math.min(nearest, squaredDistanceToSegment(x, y, points[index - 1], points[index]));
  return Math.sqrt(nearest);
}

function distanceTo(point: PlanePoint, x: number, y: number): number {
  const alongX = point.x - x;
  const alongY = point.y - y;
  return Math.sqrt(alongX * alongX + alongY * alongY);
}

/**
 * Um centro de casa sorteado entre os que servem (`score` ≥ 0, a folga que sobra), dando preferência aos de folga
 * pequena: o lugar fica perto da trilha sem encostar nela. `null` se nenhum serve.
 */
function pickSpot(random: Random, cols: number, rows: number, reach: number, score: (x: number, y: number) => number): PlanePoint | null {
  const near: PlanePoint[] = [];
  const far: PlanePoint[] = [];
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const room = score(col + 0.5, row + 0.5);
      if (room >= 0) (room <= reach ? near : far).push({ x: col + 0.5, y: row + 0.5 });
    }
  const spots = near.length > 0 ? near : far;
  return spots.length > 0 ? random.pick(spots) : null;
}

/** O oásis perto da trilha, com a linha do meio meio torta; sem lugar com folga (não visto nas sementes), sem oásis. */
function digOasis(random: Random, size: SizeId, level: Level, cols: number, rows: number, trail: Trail): River | null {
  if (level === 0) return null;
  const shape = level === 1 ? POOL : size === "small" ? SMALL_LAKE : LAKE;
  const bend = (random.next() * 2 - 1) * 0.8;
  const half = shape.length / 2;
  const lineAt = (x: number, y: number): PlanePoint[] => [
    { x: x - half, y: y - bend / 2 },
    { x, y: y + bend / 2 },
    { x: x + half, y: y - bend / 2 },
  ];
  const margin = shape.halfWidth + OASIS_GAP;
  const center = pickSpot(random, cols, rows, 3, (x, y) => {
    if (x - half < margin || y < margin + 0.5 || x + half > cols - margin || y > rows - margin - 0.5) return -1;
    const nearest = Math.min(...lineAt(x, y).map((point) => distanceToLine(trail.points, point.x, point.y)));
    return nearest - trail.halfWidth - margin;
  });
  return center && { points: lineAt(center.x, center.y), halfWidth: shape.halfWidth, deepHalfWidth: shape.deepHalfWidth };
}

export function generateDesert(seed: number, size: SizeId, cols: number, rows: number, levels: DesertLevels, detail: SceneDetail): GeneratedScene {
  const random = createRandom(seed);
  const noises = createOutdoorNoises(seed);
  // A trilha de uma borda curta à outra, entrando e saindo entre 25% e 75% da altura.
  const enter: PlanePoint = { x: -1, y: rows * (0.25 + random.next() * 0.5) };
  const leave: PlanePoint = { x: cols + 1, y: rows * (0.25 + random.next() * 0.5) };
  const trail: Trail = { points: trailLine(noises.trail, enter, leave, rows * TRAIL_WOBBLE), halfWidth: TRAIL_HALF_WIDTH, kind: "packedEarth" };

  const oasis = digOasis(random, size, levels.oasis, cols, rows, trail);
  /** Casas da beira da água para fora (negativo dentro dela); longe de tudo quando não há oásis. */
  const fromWater = (x: number, y: number) => (oasis ? distanceToLine(oasis.points, x, y) - oasis.halfWidth : Infinity);
  const water: WaterPlan = { cols, rows, base: "land", rivers: oasis ? [oasis] : [], coast: null, islands: [], noise: createWaterNoise(seed) };

  // A arena encostada na trilha, entre 30% e 70% dela, fora do verde do oásis.
  const side = ARENA_SIDE[size];
  const open = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) open.set(col, row, fromWater(col + 0.5, row + 0.5) > GREEN_REACH + GREEN_WOBBLE);
  const arenaAt = trail.points[Math.floor(trail.points.length * (0.3 + random.next() * 0.4))];
  const arenaTarget = { x: arenaAt.x, y: arenaAt.y + (random.chance(0.5) ? 1 : -1) * (side / 2) };
  const arena = nearestOpenSquare(open, side, arenaTarget) ?? { col: 0, row: 0, side };
  /** Casas até o quadrado da arena (0 dentro). */
  const fromArena = (x: number, y: number) =>
    distanceTo({ x: Math.min(arena.col + side, Math.max(arena.col, x)), y: Math.min(arena.row + side, Math.max(arena.row, y)) }, x, y);
  const fromTrail = (x: number, y: number) => distanceToLine(trail.points, x, y) - trail.halfWidth;

  // O marco antes das rochas: ele precisa da beira da trilha.
  const landmark = levels.clutter === 0 ? null : random.pick(LANDMARK_KINDS);
  const landmarkAt =
    landmark &&
    pickSpot(random, cols, rows, 3, (x, y) => {
      const margin = LANDMARK_RADIUS + 0.6;
      if (x < margin || y < margin || x > cols - margin || y > rows - margin) return -1;
      if (fromArena(x, y) < LANDMARK_RADIUS || fromWater(x, y) < LANDMARK_RADIUS + 1) return -1;
      return fromTrail(x, y) - LANDMARK_RADIUS + 0.4;
    });
  const fromLandmark = (x: number, y: number) => (landmarkAt ? distanceTo(landmarkAt, x, y) - LANDMARK_RADIUS : Infinity);

  const outcrops = raiseOutcrops(random, size, levels.rocks, cols, rows, (x, y) =>
    Math.min(fromTrail(x, y) - 0.6, fromArena(x, y) - 0.4, fromWater(x, y) - GREEN_REACH, fromLandmark(x, y)),
  );
  const mesas = outcrops.filter((outcrop) => outcrop.mesa);
  /** Casas para dentro da borda torta da mesa mais perto (negativo fora). */
  const insideMesa = (x: number, y: number): number => {
    if (mesas.length === 0) return -Infinity;
    const stretch = 1 + (fractalNoise(noises.hills, x + 91.3, y, { octaves: 2, scale: 0.35 }) - 0.5) * 2 * OUTCROP_WOBBLE;
    return mesas.reduce((most, mesa) => Math.max(most, mesa.radius * stretch - distanceTo(mesa, x, y)), -Infinity);
  };

  const plan: OutdoorGroundPlan = {
    cols,
    rows,
    noises,
    mix: { dry: 1, dirt: 1 },
    trails: [trail],
    water,
    land: desertPatches(noises, fromWater, insideMesa),
  };
  const { ground, trailCells } = drawOutdoorGround(plan);

  const walkable = new CellGrid(cols, rows);
  // Onde se põe objeto: em terra seca.
  const dry = new CellGrid(cols, rows);
  // Onde o relevo é o chão: trilha, água e arena.
  const flat = new CellGrid(cols, rows);
  // Onde enfeite não entra: a trilha e a escarpa das mesas.
  const blocked = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const kind = ground.get(col, row);
      const wet = kind === "waterShallow" || kind === "waterDeep";
      const inArena = col >= arena.col && col < arena.col + side && row >= arena.row && row < arena.row + side;
      walkable.set(col, row, GROUND_WALKABLE[kind]);
      dry.set(col, row, !wet);
      flat.set(col, row, wet || inArena || trailCells.get(col, row));
      const inMesa = insideMesa(col + 0.5, row + 0.5);
      blocked.set(col, row, (inMesa < 0.5 && inMesa > -CLIFF_REACH) || trailCells.get(col, row));
    }

  const walls = landmark === "ruin" && landmarkAt ? ruinWalls(random, landmarkAt) : [];
  const placed = walls.map((wall, index): Wall => ({ ...wall, id: `gen${index}` }));
  const placer = createPropPlacer(random, placed, dry, arena);
  const keepOut = fencedPlacer(placer, blocked, (x, y) => fromArena(x, y) <= 0);
  if (landmark && landmarkAt) placeLandmark(random, keepOut, landmark, landmarkAt);
  if (oasis) plantOasis(random, keepOut, oasis, fromWater);
  placeBoulders(random, keepOut, outcrops);
  placeCarcasses(random, keepOut, CARCASS_COUNTS[size][levels.clutter], cols, rows, (x, y) =>
    Math.min(fromTrail(x, y), fromArena(x, y), fromWater(x, y) - GREEN_REACH, fromLandmark(x, y)),
  );
  // Fora do aberto: o verde do oásis (as plantas dele já entraram) e o marco.
  const crowded = (x: number, y: number) => (fromWater(x, y) < GREEN_REACH + 0.5 || fromLandmark(x, y) < 0 ? 1 : 0);
  const area = { cols, rows, woods: crowded, paths: blocked, arena, arenaFriendly: ARENA_FRIENDLY };
  scatterClutter(random, placer, area, DESERT_CLUTTER, Math.round((cols * rows * CLUTTER_GROUPS_PER_100[levels.clutter]) / 100));

  /** A força da duna no ponto: o ruído, menos perto do que é plano. */
  const duneStrength = (x: number, y: number): number => {
    const rocky = outcrops.reduce((nearest, outcrop) => Math.min(nearest, distanceTo(outcrop, x, y) - outcrop.radius), Infinity);
    const gap = Math.min(fromArena(x, y), fromTrail(x, y) + 0.8, fromWater(x, y) - 1.5, rocky + 0.8, fromLandmark(x, y) + 2);
    const fade = Math.min(1, Math.max(0, 1 - gap / DUNE_FADE_REACH));
    return fractalNoise(noises.hills, x, y, DUNE_SHAPE) - fade * DUNE_FADE_RISE;
  };
  const strengths: number[] = [];
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) if (!flat.get(col, row)) strengths.push(duneStrength(col + 0.5, row + 0.5));
  const cut = cutForShare(strengths, DUNE_SHARE[levels.dunes]);
  const duneHeight = (over: number): number => (over <= 0 ? 0 : Math.min(DUNE_TALLEST[levels.dunes], 1 + Math.floor(over / DUNE_STEP)));
  const reliefPoint = (fineCol: number, fineRow: number): ReliefPoint | null => {
    if (touchesCells(flat, fineCol, fineRow)) return null;
    const x = fineCol / TERRAIN_FINE;
    const y = fineRow / TERRAIN_FINE;
    const inMesa = insideMesa(x, y);
    if (inMesa > 0) return { level: 1, soft: false, dune: 0 };
    if (inMesa > -DUNE_MESA_GAP) return null;
    const over = duneStrength(x, y) - cut;
    const dune = duneHeight(over);
    if (dune === 0) return null;
    const mound = inMesa < -MOUND_MESA_GAP && over > MOUND_OVER_CUT && fractalNoise(noises.grove, x, y, DUNE_SHAPE) > MOUND_CUT;
    return { level: mound ? 1 : 0, soft: mound, dune };
  };
  const dunes = new Uint8Array(cols * rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++)
      dunes[row * cols + col] = reliefPoint(col * TERRAIN_FINE + TERRAIN_FINE / 2, row * TERRAIN_FINE + TERRAIN_FINE / 2)?.dune ?? 0;

  const scene: GeneratedScene = {
    cols,
    rows,
    frameStyle: "wood",
    wallStyle: "lowstone",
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
    dunes,
  };
  if (detail === "full") {
    scene.terrain = paintOutdoorGround(plan);
    scene.relief = paintReliefPoints(cols, rows, reliefPoint);
  }
  return scene;
}

/**
 * As manchas do deserto: grama em volta da água, pedra clara no topo das mesas e areia no resto. Conferido em foto:
 * pedra em volta das rochas soltas parece calçamento, mesa com topo de areia parece cratera, terra solta sai bordô e manchas de terra batida se
 * confundem com a trilha.
 */
function desertPatches(noises: OutdoorNoises, fromWater: (x: number, y: number) => number, insideMesa: (x: number, y: number) => number): LandPatches {
  return (x, y) => {
    const shore = fromWater(x, y) + (fractalNoise(noises.dry, x, y, { octaves: 2, scale: 0.3 }) - 0.5) * 2 * GREEN_WOBBLE;
    const grass = blendAcross(GREEN_REACH - shore, 0, GREEN_BLEND);
    const stoneLight = (1 - grass) * blendAcross(insideMesa(x, y), 0, MESA_BLEND);
    return [
      { kind: "grass", weight: grass },
      { kind: "stoneLight", weight: stoneLight },
      { kind: "sand", weight: 1 - grass - stoneLight },
    ];
  };
}

/** Os afloramentos, as mesas primeiro (precisam de mais lugar), sem encostar um no outro; `room` é a folga do ponto. */
function raiseOutcrops(random: Random, size: SizeId, level: Level, cols: number, rows: number, room: (x: number, y: number) => number): Outcrop[] {
  const [fewest, most] = OUTCROP_COUNTS[size][level];
  const count = random.int(fewest, most);
  const outcrops: Outcrop[] = [];
  for (let index = 0; index < count; index++) {
    const mesa = index < MESA_COUNTS[size][level];
    const [smallest, largest] = mesa ? MESA_RADIUS : OUTCROP_RADIUS;
    const radius = smallest + random.next() * (largest - smallest);
    // A mesa ainda precisa da faixa da escarpa em volta.
    const reach = radius * (1 + OUTCROP_WOBBLE) + (mesa ? CLIFF_REACH : 0);
    const spot = pickSpot(random, cols, rows, Infinity, (x, y) => {
      if (mesa && (x < reach || y < reach || x > cols - reach || y > rows - reach)) return -1;
      const apart = outcrops.reduce((nearest, other) => Math.min(nearest, distanceTo(other, x, y) - other.radius - radius - 2), Infinity);
      return Math.min(room(x, y) - reach, apart);
    });
    if (spot) outcrops.push({ ...spot, radius, mesa });
  }
  return outcrops;
}

/** O colocador que ainda recusa as casas de `blocked` (trilha, escarpa) e a área de luta. */
function fencedPlacer(placer: PropPlacer, blocked: CellGrid, inArena: (x: number, y: number) => boolean): PropPlacer {
  return {
    props: placer.props,
    fits: placer.fits,
    place: (kind, col, row, rotation, scale, style) => {
      // Já em centésimos, como o `place` guarda (10,996 vira 11, a casa de baixo).
      const atCol = roundToCent(col);
      const atRow = roundToCent(row);
      if (blocked.get(Math.floor(atCol), Math.floor(atRow)) || inArena(atCol, atRow)) return false;
      return placer.place(kind, col, row, rotation, scale, style);
    },
    on: (ground) => fencedPlacer(placer.on(ground), blocked, inArena),
  };
}

/** Pedregulhos e pedras: no pé da mesa e em cima dela; nos outros, amontoados. */
function placeBoulders(random: Random, placer: PropPlacer, outcrops: readonly Outcrop[]) {
  for (const { x, y, radius, mesa } of outcrops) {
    if (!mesa) {
      placer.place("boulder", x, y, undefined, 1.1 + random.next() * 0.5);
      placeCluster(random, placer, "boulder", x, y, random.int(1, 3), radius);
      placeCluster(random, placer, "stones", x, y, random.int(2, 4), radius + 0.6);
      continue;
    }
    placeCluster(random, placer, "boulder", x, y, random.int(1, 2), radius * 0.5);
    placeCluster(random, placer, "stones", x, y, random.int(1, 3), radius * 0.5);
    const foot = radius + CLIFF_REACH + 1;
    placeCluster(random, placer, "boulder", x, y, random.int(2, 4), foot);
    placeCluster(random, placer, "stones", x, y, random.int(3, 5), foot);
  }
}

/** Quantas plantas de cada tipo no poço e no lago, e a faixa de casas (da água) onde nascem. */
const OASIS_PLANTS: readonly { kind: PropKind; pool: number; lake: number; from: number; to: number }[] = [
  { kind: "palm", pool: 5, lake: 10, from: 0.5, to: 2.2 },
  { kind: "bush", pool: 3, lake: 6, from: 0.6, to: 2.4 },
  { kind: "tallGrass", pool: 6, lake: 12, from: 0.3, to: 2.6 },
  { kind: "flowers", pool: 3, lake: 5, from: 0.5, to: 2 },
];
const OASIS_TRIES_PER_PLANT = 40;

/** As plantas do oásis, espalhadas na margem: palmeiras primeiro (elas dizem o que é), sem copa em cima de copa. */
function plantOasis(random: Random, placer: PropPlacer, oasis: River, fromWater: (x: number, y: number) => number) {
  const [first, middle, last] = oasis.points;
  const reach = oasis.halfWidth + GREEN_REACH;
  const palms: PlanePoint[] = [];
  for (const { kind, pool, lake, from, to } of OASIS_PLANTS) {
    let left = oasis.deepHalfWidth > 0 ? lake : pool;
    for (let tries = left * OASIS_TRIES_PER_PLANT; tries > 0 && left > 0; tries--) {
      const x = first.x - reach + random.next() * (last.x - first.x + reach * 2);
      const y = middle.y - reach + (random.next() * 2 - 1) + random.next() * reach * 2;
      const shore = fromWater(x, y);
      if (shore < from || shore > to) continue;
      if (kind === "palm" && palms.some((palm) => distanceTo(palm, x, y) < 1.1)) continue;
      if (!placer.place(kind, x, y)) continue;
      if (kind === "palm") palms.push({ x, y });
      left--;
    }
  }
}

/** As ossadas grandes, soltas na areia, onde `room` deixa o corpo inteiro no aberto. */
function placeCarcasses(random: Random, placer: PropPlacer, count: number, cols: number, rows: number, room: (x: number, y: number) => number) {
  // A ossada passa do pé: 1,6 casa do centro à ponta.
  const reach = 1.6;
  for (let index = 0; index < count; index++)
    for (let tries = 0; tries < CARCASS_TRIES; tries++) {
      const x = reach + random.next() * (cols - reach * 2);
      const y = reach + random.next() * (rows - reach * 2);
      if (room(x, y) >= reach && placer.place("carcass", x, y)) break;
    }
}

/** Uma peça do marco: tipo e posição a partir do centro dele. */
type LandmarkPiece = readonly [kind: PropKind, x: number, y: number];

/**
 * As peças de cada marco, da mais importante para os detalhes. Cada uma ganha um desvio pequeno, e o conjunto pode
 * sair espelhado: a mesma caravana não se repete igual.
 */
const LANDMARK_PIECES: Record<LandmarkKind, readonly LandmarkPiece[]> = {
  caravan: [
    ["cartTipped", 0, 0],
    ["crates", 1.9, -0.9],
    ["crateBroken", 1.5, 0.7],
    ["sacks", -1.7, 0.8],
    ["barrelBroken", -1.5, -1.1],
    ["pottery", 0.6, 1.7],
    ["skeleton", -0.6, 2.2],
    ["skeleton", 2.7, 0.4],
    ["arrows", 0.3, -1.6],
    ["arrows", -2.6, 0.1],
  ],
  ruin: [
    ["pillar", -1.5, -1.2],
    ["statue", 0.2, -0.2],
    ["pillar", 1.6, -1.3],
    ["pillar", -1.4, 1.3],
    ["rubble", 1.5, 1.2],
    ["rubble", 0.2, 1.9],
    ["stones", -0.3, -1.9],
    ["pottery", 0.4, 1],
  ],
  camp: [
    ["tent", -1.3, -0.9],
    ["campfireOut", 0.7, 0.6],
    ["bedroll", 0.8, -0.9],
    ["bedroll", 2.2, 0.5],
    ["bedroll", 0.6, 2.1],
    ["sacks", -1.6, 1.1],
    ["crate", 1.9, -1.6],
    ["pottery", -0.7, 1.8],
  ],
};
/** Quanto cada peça sai do lugar (casas), e o lugar de novo se não couber. */
const LANDMARK_SHIFT = 0.25;
const LANDMARK_TRIES = 12;

function placeLandmark(random: Random, placer: PropPlacer, kind: LandmarkKind, center: PlanePoint) {
  const mirrored = random.chance(0.5) ? -1 : 1;
  for (const [piece, x, y] of LANDMARK_PIECES[kind])
    for (let tries = 0; tries < LANDMARK_TRIES; tries++) {
      const shift = LANDMARK_SHIFT * (1 + tries * 0.3);
      // Estátua e pilar em pé, sem giro que os deite na tela; o resto como caiu.
      const upright = piece === "pillar" || piece === "statue";
      const atX = center.x + mirrored * x + (random.next() * 2 - 1) * shift;
      const atY = center.y + y + (random.next() * 2 - 1) * shift;
      if (placer.place(piece, atX, atY, upright ? 0 : undefined)) break;
    }
}

/**
 * O que sobrou das paredes da ruína: um canto em "L" e um pedaço solto do lado oposto, espelhados pela semente. São
 * três pedaços em dois lugares que não se tocam: nunca fecham um cômodo.
 */
function ruinWalls(random: Random, center: PlanePoint): Omit<Wall, "id">[] {
  const mirrorX = random.chance(0.5) ? -1 : 1;
  const mirrorY = random.chance(0.5) ? -1 : 1;
  const at = (x: number, y: number) => ({ col: roundToCent(center.x + mirrorX * x), row: roundToCent(center.y + mirrorY * y) });
  const long = 1.6 + random.next() * 1.6;
  const short = 1.2 + random.next() * 1.4;
  return [
    { from: at(-2.6, -2.5), to: at(-2.6 + long, -2.5) },
    { from: at(-2.6, -2.5), to: at(-2.6, -2.5 + short) },
    { from: at(2.6, 2.5), to: at(2.6 - short, 2.5) },
  ];
}
