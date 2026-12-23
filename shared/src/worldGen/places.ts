import { createRandom, type Random } from "../sceneGen/random";
import type { WorldLabel, WorldPlace } from "../world";
import { BIOMES, type Biome } from "./climate";
import { distanceTo, findGroups, pointIndex, squaredDistance, WORLD_COLS, WORLD_POINTS, WORLD_ROWS, type Point, type PointGroup } from "./field";
import { createNamer, type NamedKind, type Namer } from "./names";
import type { WorldGenOptions } from "./options";
import type { GeneratedRiver } from "./rivers";

export interface PlacesInput {
  land: Uint8Array;
  /** Distância com sinal até a costa: positiva na terra, negativa no mar. */
  coast: Float32Array;
  biomes: Uint8Array;
  elevation: Float32Array;
  rivers: GeneratedRiver[];
  ranges: Point[][];
  lands: { groupOf: Int32Array; groups: PointGroup[] };
}

export type GeneratedLabel = Omit<WorldLabel, "id">;
export type GeneratedPlace = Omit<WorldPlace, "id">;

interface Spot extends Point {
  depth: number;
}

/** Pontos aceitos, do mais para o menos fundo, com distância mínima entre eles. */
function deepest(depth: Float32Array, accept: (at: number) => boolean, count: number, spacing: number): Spot[] {
  const candidates: number[] = [];
  for (let y = 14; y < WORLD_ROWS - 14; y += 3) {
    for (let x = 30; x < WORLD_COLS - 30; x += 3) if (accept(y * WORLD_COLS + x)) candidates.push(y * WORLD_COLS + x);
  }
  candidates.sort((first, second) => depth[second] - depth[first] || first - second);
  const found: Spot[] = [];
  for (const at of candidates) {
    const spot = { x: at % WORLD_COLS, y: Math.floor(at / WORLD_COLS), depth: depth[at] };
    if (found.every((other) => squaredDistance(other, spot) > spacing * spacing)) found.push(spot);
    if (found.length === count) break;
  }
  return found;
}

const byArea = (first: PointGroup, second: PointGroup) => second.area - first.area || first.id - second.id;

function nameLands(namer: Namer, { coast, lands }: PlacesInput): GeneratedLabel[] {
  const labels: GeneratedLabel[] = [];
  for (const group of lands.groups
    .filter((land) => land.area > 420)
    .sort(byArea)
    .slice(0, 9)) {
    const [spot] = deepest(coast, (at) => lands.groupOf[at] === group.id, 1, 1);
    if (!spot) continue;
    // continente no ponto mais longe da costa; ilha pequena com o nome embaixo dela
    if (group.area > 5200) labels.push({ kind: "land", text: namer.word(), x: spot.x, y: spot.y, size: group.area > 16000 ? "large" : "normal" });
    else labels.push({ kind: "isle", text: namer.of("isle"), x: spot.x, y: Math.min(WORLD_ROWS, spot.y + Math.round(spot.depth) + 7), size: "normal" });
  }
  return labels;
}

function nameSeas(namer: Namer, { land, coast }: PlacesInput): GeneratedLabel[] {
  // longe da costa e também da borda do mapa, que cortaria o nome
  const depth = new Float32Array(WORLD_POINTS);
  for (let at = 0; at < WORLD_POINTS; at++) {
    if (land[at]) continue;
    const x = at % WORLD_COLS;
    const y = (at - x) / WORLD_COLS;
    depth[at] = Math.min(-coast[at], x * 0.62, y * 1.5, (WORLD_COLS - 1 - x) * 0.62, (WORLD_ROWS - 1 - y) * 1.5);
  }
  return deepest(depth, (at) => depth[at] > 17, 5, 150).map((spot) => ({
    kind: "sea",
    text: namer.of(spot.depth > 32 ? "sea" : "gulf"),
    x: spot.x,
    y: spot.y,
    size: spot.depth > 40 ? "large" : "normal",
  }));
}

/** Um ponto da linha da serra a cada tantos, para o nome acompanhar. */
const PATH_STRIDE = 4;

function nameRanges(namer: Namer, ranges: Point[][]): GeneratedLabel[] {
  const rounded = (value: number) => Math.round(value * 10) / 10;
  return [...ranges]
    .sort((first, second) => second.length - first.length)
    .slice(0, 7)
    .filter((line) => line.length >= 11)
    .map((line) => {
      const forward = line[0].x <= line[line.length - 1].x ? line : [...line].reverse();
      const middle = forward[Math.floor(forward.length / 2)];
      const kept = forward.filter((_point, index) => index % PATH_STRIDE === 0 || index === forward.length - 1);
      const path = kept.flatMap((point) => [rounded(point.x), rounded(point.y)]);
      return { kind: "range", text: namer.of("range"), x: rounded(middle.x), y: rounded(middle.y), size: "normal", path };
    });
}

/** Biomas que ganham nome, e como ele é escrito; campo aberto e tundra ficam sem. */
const REGION_NAMES: Partial<Record<Biome, NamedKind>> = {
  forest: "forest",
  taiga: "forest",
  jungle: "jungle",
  desert: "desert",
  ice: "ice",
  swamp: "swamp",
};

function nameRegions(namer: Namer, { biomes, elevation }: PlacesInput): GeneratedLabel[] {
  const kindOf = BIOMES.map((biome) => REGION_NAMES[biome]);
  const { groupOf, groups } = findGroups(biomes, (value) => kindOf[value] !== undefined);
  // fundura de todas as regiões numa medida só: a distância até a beira de qualquer uma
  const border = new Uint8Array(WORLD_POINTS);
  for (let at = 0; at < WORLD_POINTS; at++) {
    const right = at % WORLD_COLS < WORLD_COLS - 1 ? at + 1 : at;
    const below = at + WORLD_COLS < WORLD_POINTS ? at + WORLD_COLS : at;
    if (groupOf[right] !== groupOf[at]) border[at] = border[right] = 1;
    if (groupOf[below] !== groupOf[at]) border[at] = border[below] = 1;
  }
  const depth = distanceTo(border);
  const labels: GeneratedLabel[] = [];
  for (const group of groups
    .filter((region) => region.area > (BIOMES[region.value] === "swamp" ? 260 : 1300))
    .sort(byArea)
    .slice(0, 9)) {
    const kind = kindOf[group.value];
    const [spot] = deepest(depth, (at) => groupOf[at] === group.id && elevation[at] < 0.45, 1, 1);
    if (spot && kind) labels.push({ kind: "region", text: namer.of(kind), x: spot.x, y: spot.y, size: "normal" });
  }
  return labels;
}

/** Cidades: as fozes e a beira dos rios maiores primeiro, depois a costa, longe umas das outras. */
function placeTowns(random: Random, namer: Namer | null, { land, coast, biomes, elevation, rivers }: PlacesInput): GeneratedPlace[] {
  const towns: GeneratedPlace[] = [];
  const addTown = (spot: Point, spacing: number) => {
    const at = pointIndex(spot);
    if (!land[at] || elevation[at] > 0.42 || BIOMES[biomes[at]] === "ice") return;
    if (towns.some((town) => squaredDistance(town, spot) < spacing * spacing)) return;
    const symbol = towns.length < 3 ? "city" : towns.length < 7 ? "town" : "village";
    towns.push({ symbol, text: namer?.word() ?? "", ...spot, seed: random.int(1, 1e9) });
  };
  for (const river of rivers) {
    if (towns.length >= 8) break;
    const end = river.points[river.points.length - 2];
    addTown({ x: Math.floor(end.x) + 3.5, y: Math.floor(end.y) - 1.5 }, 62);
  }
  for (let attempt = 0; attempt < 400 && towns.length < 13; attempt++) {
    const at = random.int(0, WORLD_POINTS - 1);
    if (land[at] && coast[at] > 2 && coast[at] < 5) addTown({ x: (at % WORLD_COLS) + 0.5, y: Math.floor(at / WORLD_COLS) + 0.5 }, 58);
  }
  return towns;
}

/** Nomes e cidades, com sorteio próprio: mudar os nomes não mexe na terra. */
export function placeNames({ seed, names }: WorldGenOptions, input: PlacesInput): { labels: GeneratedLabel[]; places: GeneratedPlace[] } {
  const towns = createRandom(seed ^ 0x5bd1e995);
  if (names === "none") return { labels: [], places: placeTowns(towns, null, input) };
  const namer = createNamer(createRandom(seed ^ 0x2f0b4a37), names);
  const labels = [...nameLands(namer, input), ...nameSeas(namer, input), ...nameRanges(namer, input.ranges), ...nameRegions(namer, input)];
  return { labels, places: placeTowns(towns, namer, input) };
}
