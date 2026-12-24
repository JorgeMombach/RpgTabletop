import { encodeReliefPoint, RELIEF_GROUND, type ReliefChunks, type ReliefPoint } from "../relief";
import { chunkKey, encodeLayer, TERRAIN_CHUNK_SIDE, TERRAIN_FINE, type TerrainChunks, type TerrainId } from "../terrain";
import { PROP_DEFAULTS, type PropKind } from "../types";
import { CellGrid } from "./grid";
import { GroundGrid } from "./ground";
import { createNoise, fractalNoise, type Noise } from "./noise";
import { placeCluster, roundToCent, type PropPlacer } from "./placement";
import { blendAcross, squaredDistanceToSegment, type PlanePoint } from "./planeMath";
import type { Random } from "./random";
import type { GeneratedScene } from "./scene";
import { waterGroundKind, waterWeights, type WaterPlan, type WaterWeights } from "./waterGen";

/**
 * Peças do ar livre do gerador de cena (floresta, clareira, campo; a fase 4 reaproveita): manchas de grama, grama
 * seca e terra por ruído, trilhas e estradas que serpenteiam, a pintura misturada do terreno (só no `"full"`), os
 * outeiros de encosta suave e os bosques. Tudo em coordenadas de casa (o centro da casa `col` fica em `col + 0,5`), e
 * a prévia e a pintura leem as mesmas funções no mesmo ponto: a divisa da cena criada bate com a do retrato.
 */

export type { PlanePoint };

/** Os ruídos de uma cena ao ar livre, cada um com a sua semente (as manchas não andam junto com a trilha). */
export interface OutdoorNoises {
  /** Manchas de terra. */
  dirt: Noise;
  /** Manchas de grama seca. */
  dry: Noise;
  /** O desvio da trilha e a largura dela. */
  trail: Noise;
  /** Os outeiros. */
  hills: Noise;
  /** Onde há mata. */
  grove: Noise;
}

const DIRT_SEED_MIX = 0x3c6ef372;
const DRY_SEED_MIX = 0xa54ff53a;
const TRAIL_SEED_MIX = 0x510e527f;
const HILLS_SEED_MIX = 0x9b05688c;
const GROVE_SEED_MIX = 0x1f83d9ab;

export function createOutdoorNoises(seed: number): OutdoorNoises {
  return {
    dirt: createNoise((seed ^ DIRT_SEED_MIX) >>> 0),
    dry: createNoise((seed ^ DRY_SEED_MIX) >>> 0),
    trail: createNoise((seed ^ TRAIL_SEED_MIX) >>> 0),
    hills: createNoise((seed ^ HILLS_SEED_MIX) >>> 0),
    grove: createNoise((seed ^ GROVE_SEED_MIX) >>> 0),
  };
}

/**
 * Quanto de cada mancha: acima do corte, a casa vira grama seca (`dry`) ou terra (`dirt`, que vence a seca); o resto é
 * grama. Corte 1 = nenhuma.
 */
export interface PatchMix {
  dry: number;
  dirt: number;
}

/** Manchas de umas 8 casas, recortadas. */
const PATCH_SHAPE = { octaves: 3, scale: 0.12 };
/** Meia largura da faixa de mistura nas divisas das manchas, em valor de ruído (uns 0,3 a 0,6 casa). */
const PATCH_BLEND = 0.04;

/** Peso (0 a 1) de cada mancha no ponto (x, y), em casas. Somam 1. */
export function patchWeights(noises: OutdoorNoises, mix: PatchMix, x: number, y: number): { grass: number; grassDry: number; dirt: number } {
  const dirt = blendAcross(fractalNoise(noises.dirt, x, y, PATCH_SHAPE), mix.dirt, PATCH_BLEND);
  const grassDry = (1 - dirt) * blendAcross(fractalNoise(noises.dry, x + 57.1, y - 23.7, PATCH_SHAPE), mix.dry, PATCH_BLEND);
  return { grass: 1 - dirt - grassDry, grassDry, dirt };
}

/** Uma trilha (terra) ou estrada (terra batida): a linha do meio, de ponto em ponto, e a meia largura em casas. */
export interface Trail {
  points: PlanePoint[];
  halfWidth: number;
  kind: "dirt" | "packedEarth";
  /**
   * Falso para uma mancha que não é caminho (a terra batida em volta da fogueira, uma trilha de um ponto só): pinta,
   * mas não entra nas casas de trilha, onde nada se põe.
   */
  marksPath?: boolean;
}

/** Quanto a borda da trilha vai e vem (casas, para cada lado), e a faixa de mistura dela. */
const TRAIL_EDGE_WOBBLE = 0.25;
const TRAIL_BLEND = 0.2;

/**
 * A linha do meio de uma trilha de `from` a `to`: um ponto por casa de caminho, desviado para o lado pelo ruído até
 * `wobble` casas (zero nas duas pontas, máximo no meio). Sempre avança na direção do fim (não volta para trás).
 */
export function trailLine(noise: Noise, from: PlanePoint, to: PlanePoint, wobble: number): PlanePoint[] {
  const alongX = to.x - from.x;
  const alongY = to.y - from.y;
  // `Math.sqrt` é exata (arredondamento correto) em qualquer motor; `Math.hypot` não.
  const length = Math.sqrt(alongX * alongX + alongY * alongY);
  const steps = Math.max(1, Math.ceil(length));
  const sideX = length > 0 ? -alongY / length : 0;
  const sideY = length > 0 ? alongX / length : 0;
  const points: PlanePoint[] = [];
  for (let step = 0; step <= steps; step++) {
    const fraction = step / steps;
    // Parábola 4t(1 − t): nada nas pontas, tudo no meio.
    const taper = 4 * fraction * (1 - fraction);
    const offset = (fractalNoise(noise, fraction * length * 0.08, 7.3, { octaves: 2, scale: 1 }) - 0.5) * 2 * wobble * taper;
    points.push({ x: from.x + alongX * fraction + sideX * offset, y: from.y + alongY * fraction + sideY * offset });
  }
  return points;
}

/** Quanto (0 a 1) o ponto está na trilha: 1 no miolo, 0 fora, mistura numa faixa curta na borda torta. */
export function trailCover(trail: Trail, noise: Noise, x: number, y: number): number {
  const reach = trail.halfWidth + TRAIL_EDGE_WOBBLE + TRAIL_BLEND;
  let nearest = reach * reach;
  for (let index = 1; index < trail.points.length; index++) {
    const start = trail.points[index - 1];
    const end = trail.points[index];
    if (Math.min(start.x, end.x) - reach > x || Math.max(start.x, end.x) + reach < x) continue;
    if (Math.min(start.y, end.y) - reach > y || Math.max(start.y, end.y) + reach < y) continue;
    nearest = Math.min(nearest, squaredDistanceToSegment(x, y, start, end));
  }
  const edge = trail.halfWidth + (fractalNoise(noise, x, y, { octaves: 2, scale: 0.6 }) - 0.5) * 2 * TRAIL_EDGE_WOBBLE;
  return blendAcross(edge - Math.sqrt(nearest), 0, TRAIL_BLEND);
}

/** Terrenos que uma mancha de terra firme pode ter. */
export type LandKind = "grass" | "grassDry" | "dirt" | "dirtDark" | "packedEarth" | "sand" | "stoneLight";

/**
 * Quanto (0 a 1) de cada terreno de mancha há num ponto, na ordem em que são escritos; o último fica com o que sobra
 * (o peso dele só serve para o retrato). Empate no retrato: o primeiro.
 */
export type LandPatches = (x: number, y: number) => readonly { kind: LandKind; weight: number }[];

/** O chão de uma cena ao ar livre: as manchas e as trilhas por cima; com `water`, a água (e a areia) vence as duas. */
export interface OutdoorGroundPlan {
  cols: number;
  rows: number;
  noises: OutdoorNoises;
  mix: PatchMix;
  trails: readonly Trail[];
  water?: WaterPlan;
  /** Manchas próprias do tipo (o deserto) no lugar das de grama, grama seca e terra do `mix`. */
  land?: LandPatches;
}

/** As manchas do ponto: as do tipo, se ele tem as suas, ou grama, grama seca e terra. */
function landPatches(plan: OutdoorGroundPlan, x: number, y: number): ReturnType<LandPatches> {
  if (plan.land) return plan.land(x, y);
  const weights = patchWeights(plan.noises, plan.mix, x, y);
  return [
    { kind: "dirt", weight: weights.dirt },
    { kind: "grassDry", weight: weights.grassDry },
    { kind: "grass", weight: weights.grass },
  ];
}

/** A trilha que mais cobre o ponto, e quanto. */
function strongestTrail(plan: OutdoorGroundPlan, x: number, y: number): { trail: Trail | null; cover: number } {
  let best: { trail: Trail | null; cover: number } = { trail: null, cover: 0 };
  for (const trail of plan.trails) {
    const cover = trailCover(trail, plan.noises.trail, x, y);
    if (cover > best.cover) best = { trail, cover };
  }
  return best;
}

/**
 * O retrato do chão (barato, sai também na prévia): cada casa pelo que vale no centro dela. A água (e a faixa de
 * areia ou pedra) primeiro; depois a trilha a partir da metade; fora dela, a mancha mais forte. Devolve também as
 * casas de trilha, que bosques e enfeites evitam.
 */
export function drawOutdoorGround(plan: OutdoorGroundPlan): { ground: GroundGrid; trailCells: CellGrid } {
  const ground = new GroundGrid(plan.cols, plan.rows);
  const trailCells = new CellGrid(plan.cols, plan.rows);
  for (let row = 0; row < plan.rows; row++)
    for (let col = 0; col < plan.cols; col++) {
      const x = col + 0.5;
      const y = row + 0.5;
      const wet = plan.water ? waterGroundKind(waterWeights(plan.water, x, y)) : null;
      if (wet) {
        ground.set(col, row, wet);
        continue;
      }
      const { trail, cover } = strongestTrail(plan, x, y);
      if (trail && cover >= 0.5) {
        ground.set(col, row, trail.kind);
        if (trail.marksPath !== false) trailCells.set(col, row, true);
        continue;
      }
      const strongest = landPatches(plan, x, y).reduce((best, patch) => (patch.weight > best.weight ? patch : best));
      ground.set(col, row, strongest.kind);
    }
  return { ground, trailCells };
}

/** Escreve um byte de terreno nos pedaços (cria o pedaço e a camada quando precisa). */
function writeTerrainByte(chunks: Map<string, Map<TerrainId, Uint8Array>>, fineCol: number, fineRow: number, terrain: TerrainId, value: number) {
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
}

/** Escreve a água, a areia e a pedra da beira no ponto fino (nessa ordem, cada uma no que sobra) e devolve a soma. */
function paintWater(chunks: Map<string, Map<TerrainId, Uint8Array>>, fineCol: number, fineRow: number, weights: WaterWeights): number {
  let used = 0;
  const layers: [TerrainId, number][] = [
    ["sea", weights.sea],
    ["waterDark", weights.deep],
    ["water", weights.shallow],
    ["sand", weights.sand],
    ["stone", weights.stone],
  ];
  for (const [terrain, weight] of layers) {
    const value = Math.min(255 - used, Math.round(255 * weight));
    writeTerrainByte(chunks, fineCol, fineRow, terrain, value);
    used += Math.max(0, value);
  }
  return used;
}

/**
 * Pintura do chão (só no `"full"`), direto nos bytes, ponto fino a ponto fino (o pincel ponto a ponto é caro): as
 * manchas pelos mesmos ruídos do retrato, misturadas numa faixa estreita, e as trilhas por cima com a borda torta.
 * Com água no plano, ela (e a areia ou a pedra da beira) fica com a sua parte do ponto e a terra divide o resto; sem
 * água, a terra fica com os 255 inteiros e a conta é a de antes. Cada ponto soma 255: a moldura fica cheia, nunca o
 * couro da mesa.
 */
export function paintOutdoorGround(plan: OutdoorGroundPlan): TerrainChunks {
  const chunks = new Map<string, Map<TerrainId, Uint8Array>>();
  for (let fineRow = 0; fineRow <= plan.rows * TERRAIN_FINE; fineRow++)
    for (let fineCol = 0; fineCol <= plan.cols * TERRAIN_FINE; fineCol++) {
      const x = fineCol / TERRAIN_FINE;
      const y = fineRow / TERRAIN_FINE;
      const land = plan.water ? 255 - paintWater(chunks, fineCol, fineRow, waterWeights(plan.water, x, y)) : 255;
      const { trail, cover } = strongestTrail(plan, x, y);
      const onTrail = trail ? Math.round(land * cover) : 0;
      const patches = landPatches(plan, x, y);
      // A trilha do mesmo terreno de uma mancha soma nela (uma camada só).
      const merged = patches.some((patch) => patch.kind === trail?.kind);
      if (trail && !merged) writeTerrainByte(chunks, fineCol, fineRow, trail.kind, onTrail);
      let left = land - onTrail;
      patches.forEach((patch, index) => {
        const share = index === patches.length - 1 ? left : Math.min(left, Math.round((land - onTrail) * patch.weight));
        left -= share;
        writeTerrainByte(chunks, fineCol, fineRow, patch.kind, share + (patch.kind === trail?.kind ? onTrail : 0));
      });
    }
  const terrain: TerrainChunks = {};
  for (const [key, layers] of chunks) {
    const chunk: TerrainChunks[string] = {};
    for (const [id, bytes] of layers) chunk[id] = encodeLayer(bytes);
    terrain[key] = chunk;
  }
  return terrain;
}

/**
 * O quadrado `side` × `side` de casas livres mais perto de `target` (pelo centro), ou `null` se nenhum cabe. Empate:
 * o primeiro na leitura.
 */
export function nearestOpenSquare(free: CellGrid, side: number, target: PlanePoint): { col: number; row: number; side: number } | null {
  // Lado do maior quadrado livre que termina em cada casa (programação dinâmica, como `largestOpenSquareAt`).
  const sides = new Uint16Array(free.cols * free.rows);
  let best: { col: number; row: number; side: number } | null = null;
  let bestDistance = Infinity;
  for (let row = 0; row < free.rows; row++)
    for (let col = 0; col < free.cols; col++) {
      if (!free.get(col, row)) continue;
      const up = row > 0 ? sides[(row - 1) * free.cols + col] : 0;
      const left = col > 0 ? sides[row * free.cols + col - 1] : 0;
      const diagonal = row > 0 && col > 0 ? sides[(row - 1) * free.cols + col - 1] : 0;
      const fits = 1 + Math.min(up, left, diagonal);
      sides[row * free.cols + col] = fits;
      if (fits < side) continue;
      const centerX = col + 1 - side / 2 - target.x;
      const centerY = row + 1 - side / 2 - target.y;
      const distance = centerX * centerX + centerY * centerY;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { col: col - side + 1, row: row - side + 1, side };
      }
    }
  return best;
}

/** O ponto fino toca uma casa marcada? O ponto na borda pertence às casas dos dois lados. */
export function touchesCells(cells: CellGrid, fineCol: number, fineRow: number): boolean {
  const col = Math.floor(fineCol / TERRAIN_FINE);
  const row = Math.floor(fineRow / TERRAIN_FINE);
  const onEdgeCol = fineCol % TERRAIN_FINE === 0;
  const onEdgeRow = fineRow % TERRAIN_FINE === 0;
  return (
    cells.get(col, row) ||
    (onEdgeCol && cells.get(col - 1, row)) ||
    (onEdgeRow && cells.get(col, row - 1)) ||
    (onEdgeCol && onEdgeRow && cells.get(col - 1, row - 1))
  );
}

/** Relevo da área inteira, ponto fino a ponto fino, direto nos bytes; `pointAt` devolve `null` onde fica o chão. */
export function paintReliefPoints(cols: number, rows: number, pointAt: (fineCol: number, fineRow: number) => ReliefPoint | null): ReliefChunks {
  const chunks = new Map<string, Uint8Array>();
  for (let fineRow = 0; fineRow <= rows * TERRAIN_FINE; fineRow++)
    for (let fineCol = 0; fineCol <= cols * TERRAIN_FINE; fineCol++) {
      const point = pointAt(fineCol, fineRow);
      if (!point) continue;
      const chunkCol = Math.floor(fineCol / TERRAIN_CHUNK_SIDE);
      const chunkRow = Math.floor(fineRow / TERRAIN_CHUNK_SIDE);
      const key = chunkKey(chunkCol, chunkRow);
      let bytes = chunks.get(key);
      if (!bytes) {
        bytes = new Uint8Array(TERRAIN_CHUNK_SIDE * TERRAIN_CHUNK_SIDE).fill(RELIEF_GROUND);
        chunks.set(key, bytes);
      }
      bytes[(fineRow - chunkRow * TERRAIN_CHUNK_SIDE) * TERRAIN_CHUNK_SIDE + (fineCol - chunkCol * TERRAIN_CHUNK_SIDE)] = encodeReliefPoint(point);
    }
  const relief: ReliefChunks = {};
  for (const [key, bytes] of chunks) relief[key] = encodeLayer(bytes);
  return relief;
}

/** Outeiros de umas 12 casas. */
const HILL_SHAPE = { octaves: 2, scale: 0.08 };

/**
 * Outeiros baixos (+1, encosta suave) onde o ruído passa de `cut`, nunca nas casas de `keepFlat` nem a uma casa
 * delas (a arena e a trilha ficam no chão). Onde `carved` marca, o chão desce um nível, em escarpa (o fosso seco). Só no
 * `"full"`; escrito direto nos bytes, como o pincel deixaria.
 */
export function raiseHills(noise: Noise, keepFlat: CellGrid, cut: number, carved?: (x: number, y: number) => boolean): ReliefChunks {
  // A zona plana com uma casa de folga em volta.
  const flat = grownCells(keepFlat);
  const hill: ReliefPoint = { level: 1, soft: true, dune: 0 };
  const ditch: ReliefPoint = { level: -1, soft: false, dune: 0 };
  return paintReliefPoints(keepFlat.cols, keepFlat.rows, (fineCol, fineRow) => {
    if (carved?.(fineCol / TERRAIN_FINE, fineRow / TERRAIN_FINE)) return ditch;
    if (touchesCells(flat, fineCol, fineRow)) return null;
    return fractalNoise(noise, fineCol / TERRAIN_FINE, fineRow / TERRAIN_FINE, HILL_SHAPE) < cut ? null : hill;
  });
}

/**
 * Teto de objetos de uma cena ao ar livre (bosques e enfeites juntos), abaixo do `GEN_CAPS.props`: a cena pesada do
 * teste de desempenho tem 300 objetos de floresta com vento e fica na régua; ajustado pela medição (B-35, fase 3).
 */
export const OUTDOOR_PROP_BUDGET = 450;

/** Um tipo de planta do bosque: peso no sorteio, quanto a copa ocupa (raio em casas, no tamanho 1) e tamanho. */
export interface GroveEntry {
  kind: PropKind;
  weight: number;
  /** Raio que outra planta do bosque não invade (a copa, não o pé). */
  room: number;
  scale: [number, number];
}

/** Floresta: árvores, pinheiros e arbustos entre elas (as proporções do pincel *Floresta*). */
export const FOREST_GROVE: readonly GroveEntry[] = [
  { kind: "tree", weight: 6, room: 0.8, scale: [0.85, 1.3] },
  { kind: "pine", weight: 2.5, room: 0.65, scale: [0.85, 1.3] },
  { kind: "bush", weight: 2.5, room: 0.4, scale: [0.8, 1.3] },
];

export interface GroveOptions {
  cols: number;
  rows: number;
  /** Chance (0 a 1) de um ponto sorteado em (x, y) virar planta: a mata. */
  density: (x: number, y: number) => number;
  entries: readonly GroveEntry[];
  /** No máximo quantas plantas. */
  budget: number;
  /** Pontos sorteados por casa da área. */
  attemptsPerCell: number;
}

/**
 * Bosques: pontos sorteados na área inteira, cada um aceito com a chance da mata ali (então as bordas da mata
 * raleiam como o ruído) e posto se cabe (no colocador de sempre, que cuida do pé, das paredes e da arena) e se a
 * copa não invade a de outra planta do bosque. Tamanho, giro e variação sorteados. Devolve quantas entraram.
 */
export function plantGroves(random: Random, placer: PropPlacer, options: GroveOptions): number {
  const totalWeight = options.entries.reduce((sum, entry) => sum + entry.weight, 0);
  const planted: { x: number; y: number; room: number }[] = [];
  const attempts = Math.round(options.cols * options.rows * options.attemptsPerCell);
  for (let attempt = 0; attempt < attempts && planted.length < options.budget; attempt++) {
    const x = random.next() * options.cols;
    const y = random.next() * options.rows;
    let roll = random.next() * totalWeight;
    const entry = options.entries.find((candidate) => (roll -= candidate.weight) < 0) ?? options.entries[options.entries.length - 1];
    const scale = entry.scale[0] + random.next() * (entry.scale[1] - entry.scale[0]);
    if (!random.chance(options.density(x, y))) continue;
    const room = entry.room * scale;
    const crowded = planted.some((other) => {
      const reach = room + other.room;
      const alongX = other.x - x;
      const alongY = other.y - y;
      return alongX * alongX + alongY * alongY < reach * reach;
    });
    if (crowded) continue;
    const before = placer.props.length;
    if (!placer.place(entry.kind, x, y, undefined, scale)) continue;
    // A copa pelo tamanho que saiu (o `place` ainda varia o tamanho em ±15%).
    const prop = placer.props[before];
    planted.push({ x: prop.col, y: prop.row, room: (entry.room * prop.size) / PROP_DEFAULTS[entry.kind].size });
  }
  return planted.length;
}

/** As casas marcadas e as vizinhas delas (8 em volta). */
export function grownCells(cells: CellGrid): CellGrid {
  const result = new CellGrid(cells.cols, cells.rows);
  for (let row = 0; row < cells.rows; row++)
    for (let col = 0; col < cells.cols; col++) {
      if (!cells.get(col, row)) continue;
      for (let aroundRow = row - 1; aroundRow <= row + 1; aroundRow++)
        for (let aroundCol = col - 1; aroundCol <= col + 1; aroundCol++) result.set(aroundCol, aroundRow, true);
    }
  return result;
}

export function pickWeighted<Entry extends { weight: number }>(random: Random, entries: readonly Entry[]): Entry {
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = random.next() * total;
  for (const entry of entries) {
    roll -= entry.weight;
    if (roll < 0) return entry;
  }
  return entries[entries.length - 1];
}

/**
 * Onde cada grupo de enfeite nasce, pela chance de mata no centro dele: dentro da mata (≥ 0,4), na beira dela ou no
 * aberto (< 0,5), só no aberto (sem mata nenhuma) ou em qualquer lugar. Nunca na trilha.
 */
export type ClutterSpot = "woods" | "edge" | "open" | "anywhere";

export interface ClutterEntry {
  kind: PropKind;
  weight: number;
  count: [number, number];
  /** Até quantas casas do centro do grupo. */
  spread: number;
  spot: ClutterSpot;
}

export interface ClutterArea {
  cols: number;
  rows: number;
  /** Chance de mata em (x, y), a mesma dos bosques. */
  woods: (x: number, y: number) => number;
  /** Casas de trilha ou estrada: nada entra. */
  paths: CellGrid;
  arena: GeneratedScene["arena"];
  /** Enfeites que podem ficar na área de luta (baixos e que não atrapalham). */
  arenaFriendly: ReadonlySet<PropKind>;
}

const CLUTTER_CENTER_TRIES = 20;

/**
 * Enfeites em grupos: `groups` vezes, sorteia um tipo da tabela e procura um centro no lugar dele; o grupo se espalha
 * em volta (`placeCluster`). Nada na trilha; na área de luta só o que está em `arenaFriendly`; para no
 * `OUTDOOR_PROP_BUDGET`.
 */
export function scatterClutter(random: Random, placer: PropPlacer, area: ClutterArea, table: readonly ClutterEntry[], groups: number): void {
  const { cols, rows, woods, paths, arena } = area;
  const inArena = (x: number, y: number) => x >= arena.col && x <= arena.col + arena.side && y >= arena.row && y <= arena.row + arena.side;
  const spotFits = (spot: ClutterSpot, x: number, y: number): boolean => {
    if (paths.get(Math.floor(x), Math.floor(y))) return false;
    const density = woods(x, y);
    if (spot === "woods") return density >= 0.4;
    if (spot === "edge") return density < 0.5;
    if (spot === "open") return density === 0;
    return true;
  };
  // Cada objeto do grupo ainda evita a trilha e, se não é baixo, a área de luta.
  const keepOut: PropPlacer = {
    props: placer.props,
    fits: placer.fits,
    place: (kind, col, row, rotation, scale) => {
      // Já em centésimos, como o `place` guarda (10,996 vira 11, a casa de baixo).
      const atCol = roundToCent(col);
      const atRow = roundToCent(row);
      if (placer.props.length >= OUTDOOR_PROP_BUDGET) return false;
      if (paths.get(Math.floor(atCol), Math.floor(atRow))) return false;
      if (!area.arenaFriendly.has(kind) && inArena(atCol, atRow)) return false;
      return placer.place(kind, col, row, rotation, scale);
    },
    // Só para cumprir o tipo: os grupos não trocam de grade (sem os filtros acima).
    on: (ground) => placer.on(ground),
  };
  for (let group = 0; group < groups && placer.props.length < OUTDOOR_PROP_BUDGET; group++) {
    const entry = pickWeighted(random, table);
    const count = random.int(entry.count[0], entry.count[1]);
    let center: PlanePoint | null = null;
    for (let tries = 0; tries < CLUTTER_CENTER_TRIES && !center; tries++) {
      const x = random.next() * cols;
      const y = random.next() * rows;
      if (spotFits(entry.spot, x, y)) center = { x, y };
    }
    if (center) placeCluster(random, keepOut, entry.kind, center.x, center.y, count, entry.spread);
  }
}

/** 16 direções (de 22,5 em 22,5 graus, 0 = direita, 90 = baixo) com cosseno e seno escritos: sem `Math.atan2`. */
const COMPASS: readonly { degrees: number; cos: number; sin: number }[] = [
  { degrees: 0, cos: 1, sin: 0 },
  { degrees: 22.5, cos: 0.9239, sin: 0.3827 },
  { degrees: 45, cos: 0.7071, sin: 0.7071 },
  { degrees: 67.5, cos: 0.3827, sin: 0.9239 },
  { degrees: 90, cos: 0, sin: 1 },
  { degrees: 112.5, cos: -0.3827, sin: 0.9239 },
  { degrees: 135, cos: -0.7071, sin: 0.7071 },
  { degrees: 157.5, cos: -0.9239, sin: 0.3827 },
  { degrees: 180, cos: -1, sin: 0 },
  { degrees: 202.5, cos: -0.9239, sin: -0.3827 },
  { degrees: 225, cos: -0.7071, sin: -0.7071 },
  { degrees: 247.5, cos: -0.3827, sin: -0.9239 },
  { degrees: 270, cos: 0, sin: -1 },
  { degrees: 292.5, cos: 0.3827, sin: -0.9239 },
  { degrees: 315, cos: 0.7071, sin: -0.7071 },
  { degrees: 337.5, cos: 0.9239, sin: -0.3827 },
];

/** A direção da bússola (graus) mais perto do vetor (x, y), pelo maior produto escalar: só produto e soma. */
export function compassDegrees(x: number, y: number): number {
  let best = COMPASS[0];
  let bestDot = -Infinity;
  for (const direction of COMPASS) {
    const dot = direction.cos * x + direction.sin * y;
    if (dot > bestDot) {
      bestDot = dot;
      best = direction;
    }
  }
  return best.degrees;
}

/** As casas de `cells` fora de `without`. */
export function withoutCells(cells: CellGrid, without: CellGrid): CellGrid {
  const result = new CellGrid(cells.cols, cells.rows);
  for (let row = 0; row < cells.rows; row++) for (let col = 0; col < cells.cols; col++) result.set(col, row, cells.get(col, row) && !without.get(col, row));
  return result;
}

/** `groups` grupos, cada um num ponto sorteado de `cells`, de `count` objetos do tipo que `pick` der (até o orçamento). */
export function scatterOn(
  random: Random,
  placer: PropPlacer,
  cells: CellGrid,
  pick: () => PropKind,
  count: readonly [number, number],
  spread: number,
  groups: number,
) {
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
