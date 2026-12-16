import { encodeReliefPoint, RELIEF_GROUND, type ReliefChunks } from "../relief";
import { chunkKey, encodeLayer, TERRAIN_CHUNK_SIDE, TERRAIN_FINE } from "../terrain";
import type { PropKind } from "../types";
import type { FloorChunks } from "../floor";
import { CellGrid } from "./grid";
import { GROUND_WALKABLE, type GroundKind } from "./ground";
import { fractalNoise } from "./noise";
import type { Level } from "./options";
import {
  createOutdoorNoises,
  drawOutdoorGround,
  grownCells,
  nearestOpenSquare,
  OUTDOOR_PROP_BUDGET,
  paintOutdoorGround,
  pickWeighted,
  plantGroves,
  scatterClutter,
  trailLine,
  type ClutterEntry,
  type GroveEntry,
  type OutdoorGroundPlan,
  type Trail,
} from "./outdoor";
import { createPropPlacer, placeCluster, type PropPlacer } from "./placement";
import { createRandom, type Random } from "./random";
import type { GeneratedScene, SceneDetail } from "./scene";
import { coastAxes, coastPoint, coastProfile, createWaterNoise, paintPier, waterWeights, type CellBox, type Coast, type CoastSide, type WaterPlan } from "./waterGen";

/**
 * Costa (docs/design/gerador.md): terra com grama, uma faixa de areia e o mar num lado comprido, até a moldura;
 * trechos de costa de pedra (uma laje de pedra um degrau acima, onde o mar arrebenta) por *Rochas*; um píer de tábuas
 * saindo da praia, com um barco a remo ao lado e a trilha de terra batida chegando nele; barco a vela ao largo (médio
 * e grande); destroços, caixotes e um barco na areia; pedregulhos no mar e na beira; árvores só na terra, longe da
 * areia. Ao ar livre, sem luz.
 */

type SizeId = "small" | "medium" | "large";

export interface CoastLevels {
  seaShare: Level;
  rocks: Level;
  clutter: Level;
}

const ARENA_SIDE: Record<SizeId, number> = { small: 6, medium: 8, large: 8 };
const COAST_MIX = { dry: 0.58, dirt: 1 };
/** Quanto da cena é mar (fração do lado que ele ocupa), por *Mar*; e quanto a beira vai e vem (fração do mesmo lado). */
const SEA_SHARE: readonly number[] = [0.25, 0.35, 0.45];
const COAST_WOBBLE = 0.08;
/** Largura média da praia (casas). */
const BEACH: Record<SizeId, number> = { small: 3, medium: 3.5, large: 4 };
/** Corte do ruído da costa a partir do qual ela é de pedra, por *Rochas* (mais baixo, mais pedra). */
const ROCK_CUTS: readonly number[] = [0.72, 0.6, 0.48];
/** Píer: comprimento (casas) por tamanho, largura, quanto entra na areia e o máximo de pedra no trecho dele. */
const PIER_LENGTH: Record<SizeId, readonly [number, number]> = { small: [4, 5], medium: [5, 7], large: [6, 8] };
const PIER_WIDTH = 2;
const PIER_ON_SAND = 2;
const PIER_MAX_ROCKY = 0.2;
const PIER_TRIES = 40;
/** A trilha (2 casas) e quanto ela serpenteia. */
const TRAIL_HALF_WIDTH = 1;
const TRAIL_WOBBLE = 0.12;
/** Mata só a partir disto (casas) além da areia. */
const TREE_SAND_GAP = 2;
const GROVE_CUT = 0.6;
const GROVE_RAMP = 0.08;
const GROVE_DENSITY = 0.75;
const GROVE_SHAPE = { octaves: 2, scale: 0.16 };
const GROVE_ATTEMPTS_PER_CELL = 3;
const GROVE_BUDGETS: Record<SizeId, number> = { small: 50, medium: 100, large: 150 };
const COAST_GROVE: readonly GroveEntry[] = [
  { kind: "tree", weight: 5, room: 0.8, scale: [0.85, 1.3] },
  { kind: "pine", weight: 3, room: 0.65, scale: [0.85, 1.25] },
  { kind: "bush", weight: 3, room: 0.4, scale: [0.8, 1.3] },
];
const LAND_CLUTTER_PER_100: readonly number[] = [0.6, 1.2, 2];
const LAND_CLUTTER: readonly ClutterEntry[] = [
  { kind: "tallGrass", weight: 4, count: [3, 7], spread: 1.8, spot: "edge" },
  { kind: "flowers", weight: 2, count: [2, 5], spread: 1.5, spot: "open" },
  { kind: "bush", weight: 1.5, count: [1, 3], spread: 1.2, spot: "edge" },
  { kind: "stump", weight: 0.8, count: [1, 2], spread: 1, spot: "woods" },
  { kind: "stones", weight: 1.5, count: [2, 4], spread: 1.2, spot: "anywhere" },
];
const ARENA_FRIENDLY: ReadonlySet<PropKind> = new Set(["tallGrass", "flowers", "stones"]);
/** Grupos na areia por tamanho e *Enfeites*, e o que vai neles. */
const SAND_GROUPS: Record<SizeId, readonly number[]> = { small: [1, 2, 3], medium: [2, 4, 6], large: [3, 5, 8] };
const SAND_CLUTTER: readonly { kind: PropKind; weight: number; count: [number, number] }[] = [
  { kind: "wreckage", weight: 2, count: [1, 2] },
  { kind: "crate", weight: 1.5, count: [1, 3] },
  { kind: "barrel", weight: 1, count: [1, 2] },
  { kind: "planks", weight: 1, count: [1, 2] },
  { kind: "stones", weight: 1, count: [2, 3] },
];
/** Grupos de pedregulhos no mar (até `ROCK_SEA_REACH` casas da beira) e na beira, por *Rochas*, × o tamanho. */
const ROCK_GROUPS: readonly number[] = [1, 3, 5];
const ROCK_SIZE_FACTOR: Record<SizeId, number> = { small: 1, medium: 1.5, large: 2 };
const ROCK_SEA_REACH = 6;
/** O barco a vela fica pelo menos isto (casas) mar adentro, e longe da moldura. */
const SAILBOAT_OFFSHORE = 4;

export function generateCoast(seed: number, size: SizeId, cols: number, rows: number, levels: CoastLevels, detail: SceneDetail): GeneratedScene {
  const random = createRandom(seed);
  const noises = createOutdoorNoises(seed);
  const waterNoise = createWaterNoise(seed);
  // O mar num lado comprido, sorteado; `span` é o lado ao longo da costa, `reach` o que vai da costa para dentro.
  const sides: readonly CoastSide[] = cols >= rows ? ["top", "bottom"] : ["left", "right"];
  const side = sides[random.int(0, 1)];
  const span = cols >= rows ? cols : rows;
  const reach = cols >= rows ? rows : cols;
  const coast: Coast = { side, depth: reach * SEA_SHARE[levels.seaShare], wobble: reach * COAST_WOBBLE, beach: BEACH[size], rockCut: ROCK_CUTS[levels.rocks] };
  const water: WaterPlan = { cols, rows, base: "land", rivers: [], coast, islands: [], noise: waterNoise };
  const toPlane = (along: number, inland: number) => coastPoint(coast, cols, rows, along, inland);

  // Primeiro a água (sem trilha) só para achar o píer; o retrato de verdade sai depois, com a trilha.
  const firstLook = drawOutdoorGround({ cols, rows, noises, mix: COAST_MIX, trails: [], water }).ground;
  const pier = findPier(random, coast, firstLook, waterNoise, size, span, cols, rows);

  // A trilha da borda de terra até a ponta do píer na areia (ou até a praia, se não houve píer).
  const trailFrom = toPlane(span * (0.25 + random.next() * 0.5), reach + 1);
  const landingAlong = pier ? pier.along + PIER_WIDTH / 2 : span * (0.3 + random.next() * 0.4);
  const landingProfile = coastProfile(coast, waterNoise, landingAlong);
  const trailTo = toPlane(landingAlong, pier ? pier.landInland : landingProfile.shore + landingProfile.beach);
  const trailLength = Math.sqrt((trailTo.x - trailFrom.x) * (trailTo.x - trailFrom.x) + (trailTo.y - trailFrom.y) * (trailTo.y - trailFrom.y));
  const trail: Trail = { points: trailLine(noises.trail, trailFrom, trailTo, trailLength * TRAIL_WOBBLE), halfWidth: TRAIL_HALF_WIDTH, kind: "packedEarth" };
  const plan: OutdoorGroundPlan = { cols, rows, noises, mix: COAST_MIX, trails: [trail], water };
  const { ground, trailCells } = drawOutdoorGround(plan);

  const pierCells = new CellGrid(cols, rows);
  if (pier) {
    pierCells.fillRect(pier.box.col, pier.box.row, pier.box.cols, pier.box.rows);
    ground.fillRect(pier.box.col, pier.box.row, pier.box.cols, pier.box.rows, "plank");
  }
  const grids = { walkable: new CellGrid(cols, rows), land: new CellGrid(cols, rows), sand: new CellGrid(cols, rows), shore: new CellGrid(cols, rows), sea: new CellGrid(cols, rows), paths: new CellGrid(cols, rows) };
  const isLand = (kind: GroundKind) => kind === "grass" || kind === "grassDry" || kind === "dirt" || kind === "packedEarth";
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const kind = ground.get(col, row);
      const onPier = pierCells.get(col, row);
      grids.walkable.set(col, row, GROUND_WALKABLE[kind] || onPier);
      grids.land.set(col, row, isLand(kind) && !onPier);
      grids.sand.set(col, row, kind === "sand" && !onPier);
      grids.shore.set(col, row, (kind === "sand" || kind === "stone") && !onPier);
      grids.sea.set(col, row, kind === "sea" && !onPier);
      grids.paths.set(col, row, trailCells.get(col, row) || onPier);
    }

  // A arena na terra junto da praia, de um lado do píer (ou da trilha).
  const arenaSide = ARENA_SIDE[size];
  const dryGround = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) dryGround.set(col, row, grids.walkable.get(col, row) && !pierCells.get(col, row));
  const sideways = (random.chance(0.5) ? 1 : -1) * (PIER_WIDTH / 2 + arenaSide / 2 + 3);
  const arenaTarget = toPlane(landingAlong + sideways, landingProfile.shore + landingProfile.beach + arenaSide / 2 - 1);
  const arena = nearestOpenSquare(dryGround, arenaSide, arenaTarget) ?? { col: 0, row: 0, side: arenaSide };
  const arenaCells = new CellGrid(cols, rows);
  arenaCells.fillRect(arena.col, arena.row, arenaSide, arenaSide);

  const placer = createPropPlacer(random, [], grids.land, arena);
  const sea = placer.on(grids.sea);
  placeBoats(random, sea, pier, coast, size, grids.sea, cols, rows, waterNoise);

  // Árvores só na terra, longe da areia, da trilha e da arena.
  const nearPaths = grownCells(grids.paths);
  const nearArena = grownCells(arenaCells);
  const pastBeach = (x: number, y: number) => {
    const { inland, along } = coastAxes(coast, cols, rows, x, y);
    const profile = coastProfile(coast, waterNoise, along);
    return inland - profile.shore - profile.beach;
  };
  const woods = (x: number, y: number): number => {
    const col = Math.floor(x);
    const row = Math.floor(y);
    if (!grids.land.get(col, row) || nearPaths.get(col, row) || nearArena.get(col, row)) return 0;
    if (pastBeach(x, y) < TREE_SAND_GAP) return 0;
    return Math.min(1, Math.max(0, (fractalNoise(noises.grove, x, y, GROVE_SHAPE) - GROVE_CUT) / GROVE_RAMP)) * GROVE_DENSITY;
  };
  plantGroves(random, placer, { cols, rows, density: woods, entries: COAST_GROVE, budget: GROVE_BUDGETS[size], attemptsPerCell: GROVE_ATTEMPTS_PER_CELL });

  // Pedregulhos no mar perto da beira e na beira (areia e pedra), por *Rochas*.
  const nearSea = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      if (!grids.sea.get(col, row)) continue;
      const { inland, along } = coastAxes(coast, cols, rows, col + 0.5, row + 0.5);
      if (coastProfile(coast, waterNoise, along).shore - inland <= ROCK_SEA_REACH && inland >= 1) nearSea.set(col, row, true);
    }
  const shoreFree = withoutCells(grids.shore, grids.paths);
  const rockGroups = Math.round(ROCK_GROUPS[levels.rocks] * ROCK_SIZE_FACTOR[size]);
  scatterOn(random, placer.on(nearSea), nearSea, () => "boulder", [1, 3], 1.4, rockGroups);
  scatterOn(random, placer.on(shoreFree), shoreFree, () => (random.chance(0.6) ? "stones" : "boulder"), [1, 3], 1.2, rockGroups);

  // Na areia: destroços, caixotes, barris, tábuas e pedras; no médio e no grande, um barco puxado para a areia.
  // Fora da arena também: destroços e caixotes não tapam a visão, mas atrapalham a luta.
  const sandFree = withoutCells(withoutCells(grids.sand, grids.paths), arenaCells);
  const onSand = placer.on(sandFree);
  if (size !== "small") scatterOn(random, onSand, sandFree, () => "rowboat", [1, 1], 0, 1);
  scatterOn(random, onSand, sandFree, () => pickWeighted(random, SAND_CLUTTER).kind, [1, 3], 1.2, SAND_GROUPS[size][levels.clutter]);
  const landGroups = Math.round((cols * rows * LAND_CLUTTER_PER_100[levels.clutter]) / 100);
  scatterClutter(random, placer, { cols, rows, woods, paths: grids.paths, arena, arenaFriendly: ARENA_FRIENDLY }, LAND_CLUTTER, landGroups);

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
    paths: grids.paths,
  };
  if (detail === "full") {
    scene.terrain = paintOutdoorGround(plan);
    const floors: FloorChunks = {};
    if (pier) paintPier(floors, pier.box, cols, rows);
    scene.floors = floors;
    const keepFlat = new CellGrid(cols, rows);
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) keepFlat.set(col, row, grids.paths.get(col, row) || arenaCells.get(col, row));
    scene.relief = raiseRockShelf(water, grownCells(keepFlat));
  }
  return scene;
}

/** O píer achado: a caixa de casas, onde ele começa ao longo da costa e a distância da moldura da ponta na areia. */
interface Pier {
  box: CellBox;
  along: number;
  landInland: number;
}

/**
 * O píer: `PIER_WIDTH` casas de largura, de lado à costa, num trecho de areia (sem pedra), entrando `PIER_ON_SAND`
 * casas na areia e o resto no mar; a ponta do mar e a da areia conferidas no retrato. `null` se não couber.
 */
function findPier(random: Random, coast: Coast, ground: { get(col: number, row: number): GroundKind }, noise: WaterPlan["noise"], size: SizeId, span: number, cols: number, rows: number): Pier | null {
  const [shortest, longest] = PIER_LENGTH[size];
  const length = random.int(shortest, longest);
  for (let tries = 0; tries < PIER_TRIES; tries++) {
    const along = Math.floor(span * (0.25 + random.next() * 0.5));
    const profiles = [along, along + 1].map((cell) => coastProfile(coast, noise, cell + 0.5));
    if (profiles.some((profile) => profile.rocky > PIER_MAX_ROCKY)) continue;
    const landInland = Math.floor(Math.max(...profiles.map((profile) => profile.shore))) + PIER_ON_SAND;
    const seaInland = landInland - length;
    if (seaInland < 1) continue;
    const box = cellBox(coast.side, cols, rows, along, seaInland, landInland);
    const cellAt = (alongCell: number, inlandCell: number) => {
      const point = coastPoint(coast, cols, rows, alongCell + 0.5, inlandCell + 0.5);
      return ground.get(Math.floor(point.x), Math.floor(point.y));
    };
    const landEnd = [along, along + 1].every((cell) => cellAt(cell, landInland - 1) === "sand");
    const seaEnd = [along, along + 1].every((cell) => cellAt(cell, seaInland) === "sea");
    if (landEnd && seaEnd) return { box, along, landInland };
  }
  return null;
}

/** A caixa de casas de `along` (`PIER_WIDTH` casas) entre `fromInland` e `toInland` casas da moldura da costa. */
function cellBox(side: CoastSide, cols: number, rows: number, along: number, fromInland: number, toInland: number): CellBox {
  const depth = toInland - fromInland;
  switch (side) {
    case "top":
      return { col: along, row: fromInland, cols: PIER_WIDTH, rows: depth };
    case "bottom":
      return { col: along, row: rows - toInland, cols: PIER_WIDTH, rows: depth };
    case "left":
      return { col: fromInland, row: along, cols: depth, rows: PIER_WIDTH };
    case "right":
      return { col: cols - toInland, row: along, cols: depth, rows: PIER_WIDTH };
  }
}

/** Barco a remo ao lado do píer (de um lado ou do outro) e, no médio e no grande, um barco a vela ao largo. */
function placeBoats(random: Random, sea: PropPlacer, pier: Pier | null, coast: Coast, size: SizeId, seaCells: CellGrid, cols: number, rows: number, noise: WaterPlan["noise"]) {
  // De lado à costa: em pé (90) na costa de cima ou de baixo, deitado (0) na da esquerda ou da direita.
  const across = coast.side === "top" || coast.side === "bottom" ? 90 : 0;
  if (pier) {
    const middle = pier.landInland - PIER_ON_SAND - 1;
    const sides = random.chance(0.5) ? [-0.9, PIER_WIDTH + 0.9] : [PIER_WIDTH + 0.9, -0.9];
    for (const offset of sides) {
      const point = coastPoint(coast, cols, rows, pier.along + offset, middle);
      if (sea.place("rowboat", point.x, point.y, (across + random.int(-8, 8) + 360) % 360)) break;
    }
  }
  if (size === "small") return;
  for (let tries = 0; tries < 30; tries++) {
    const col = random.int(2, cols - 3);
    const row = random.int(2, rows - 3);
    if (!seaCells.get(col, row)) continue;
    const { inland, along } = coastAxes(coast, cols, rows, col + 0.5, row + 0.5);
    if (coastProfile(coast, noise, along).shore - inland < SAILBOAT_OFFSHORE) continue;
    if (sea.place("sailboat", col + 0.5, row + 0.5, random.int(0, 359))) return;
  }
}

/** As casas de `cells` fora de `without`. */
function withoutCells(cells: CellGrid, without: CellGrid): CellGrid {
  const result = new CellGrid(cells.cols, cells.rows);
  for (let row = 0; row < cells.rows; row++) for (let col = 0; col < cells.cols; col++) result.set(col, row, cells.get(col, row) && !without.get(col, row));
  return result;
}

/** `groups` grupos, cada um num ponto sorteado de `cells`, de `count` objetos do tipo que `pick` der (até o orçamento). */
function scatterOn(random: Random, placer: PropPlacer, cells: CellGrid, pick: () => PropKind, count: readonly [number, number], spread: number, groups: number) {
  for (let group = 0; group < groups && placer.props.length < OUTDOOR_PROP_BUDGET; group++) {
    const kind = pick();
    const amount = random.int(count[0], count[1]);
    for (let tries = 0; tries < 20; tries++) {
      const col = random.int(0, cells.cols - 1);
      const row = random.int(0, cells.rows - 1);
      if (!cells.get(col, row)) continue;
      placeCluster(random, placer, kind, col + 0.5, row + 0.5, amount, spread);
      break;
    }
  }
}

/** A costa de pedra um degrau acima (penhasco baixo, onde o mar arrebenta), fora de `keepFlat`. Direto nos bytes. */
function raiseRockShelf(water: WaterPlan, keepFlat: CellGrid): ReliefChunks {
  const shelf = encodeReliefPoint({ level: 1, soft: false, dune: 0 });
  const chunks = new Map<string, Uint8Array>();
  for (let fineRow = 0; fineRow <= water.rows * TERRAIN_FINE; fineRow++)
    for (let fineCol = 0; fineCol <= water.cols * TERRAIN_FINE; fineCol++) {
      const x = fineCol / TERRAIN_FINE;
      const y = fineRow / TERRAIN_FINE;
      if (keepFlat.get(Math.floor(x), Math.floor(y))) continue;
      if (waterWeights(water, x, y).stone < 0.5) continue;
      const chunkCol = Math.floor(fineCol / TERRAIN_CHUNK_SIDE);
      const chunkRow = Math.floor(fineRow / TERRAIN_CHUNK_SIDE);
      const key = chunkKey(chunkCol, chunkRow);
      let bytes = chunks.get(key);
      if (!bytes) {
        bytes = new Uint8Array(TERRAIN_CHUNK_SIDE * TERRAIN_CHUNK_SIDE).fill(RELIEF_GROUND);
        chunks.set(key, bytes);
      }
      bytes[(fineRow - chunkRow * TERRAIN_CHUNK_SIDE) * TERRAIN_CHUNK_SIDE + (fineCol - chunkCol * TERRAIN_CHUNK_SIDE)] = shelf;
    }
  const relief: ReliefChunks = {};
  for (const [key, bytes] of chunks) relief[key] = encodeLayer(bytes);
  return relief;
}
