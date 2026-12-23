import {
  BIOMES,
  createNoise,
  createRandom,
  distanceTo,
  FULL_WORLD,
  readGround,
  readRiver,
  toHalfFloat,
  WORLD_COLS,
  WORLD_ROWS,
  type Biome,
  type Random,
  type RiverPoint,
  type WorldGround,
  type WorldLayers,
} from "@rpg/shared";
import type { TreeKind } from "./palettes";
import type { PreparedWorld, WorldGlyph } from "./worldJobs";

const SEA = BIOMES.indexOf("sea");
/** Quantos pontos a cor da terra entra no mar. */
const TINT_SPREAD = 7;

/** O mundo guardado, pronto para desenhar (roda no Worker: uns décimos de segundo). `null` = terra ilegível. */
export function prepareWorld(ground: WorldGround): PreparedWorld | null {
  const layers = readGround(ground);
  if (!layers) return null;
  const rivers = ground.rivers.map((river) => ({ mouth: river.mouth, points: readRiver(river) }));
  const shape = new Uint16Array(layers.coast.length * 2);
  for (let at = 0; at < layers.coast.length; at++) {
    shape[at * 2] = toHalfFloat(layers.coast[at]);
    shape[at * 2 + 1] = toHalfFloat(layers.elevation[at]);
  }
  const seed = seedOf(ground.elevation);
  return {
    size: FULL_WORLD,
    picture: null,
    shape,
    tint: spreadLand(layers.biomes),
    coast: layers.coast,
    rivers,
    glyphs: placeGlyphs(seed, layers, rivers),
    seed,
  };
}

/** Número que resume a terra (FNV-1a). */
function seedOf(text: string): number {
  let hash = 0x811c9dc5;
  for (let at = 0; at < text.length; at += 7) hash = Math.imul(hash ^ text.charCodeAt(at), 0x01000193);
  return hash >>> 0;
}

function spreadLand(biomes: Uint8Array): Uint8Array {
  const spread = Uint8Array.from(biomes);
  for (let pass = 0; pass < TINT_SPREAD; pass++) {
    const before = Uint8Array.from(spread);
    for (let at = WORLD_COLS; at < WORLD_COLS * (WORLD_ROWS - 1); at++) {
      if (before[at] === SEA) spread[at] = before[at - 1] || before[at + 1] || before[at - WORLD_COLS] || before[at + WORLD_COLS];
    }
  }
  return spread;
}

const pointAt = (x: number, y: number) =>
  Math.max(0, Math.min(WORLD_ROWS - 1, Math.floor(y))) * WORLD_COLS + Math.max(0, Math.min(WORLD_COLS - 1, Math.floor(x)));

const TREES: Partial<Record<Biome, TreeKind>> = { taiga: "taiga", forest: "forest", jungle: "jungle", swamp: "swamp" };

/** Onde ficam montanhas, árvores e marcas de terreno: longe da costa e fora dos rios. */
function placeGlyphs(seed: number, layers: WorldLayers, rivers: { points: RiverPoint[] }[]): WorldGlyph[] {
  const { coast, mountain, temperature } = layers;
  const water = new Uint8Array(WORLD_COLS * WORLD_ROWS);
  for (const { points } of rivers) for (const { x, y } of points) water[pointAt(x, y)] = 1;
  const riverNear = distanceTo(water);
  const random = createRandom(seed ^ 0x2545f491);
  const between = (min: number, max: number) => min + (max - min) * random.next();

  const peaks: WorldGlyph[] = [];
  for (let row = 4; row < WORLD_ROWS; row += 3.4) {
    for (let column = 4; column < WORLD_COLS; column += 4.4) {
      const x = column + between(-2, 2);
      const y = row + between(-1.6, 1.6);
      const spot = pointAt(x, y);
      const amount = mountain[spot];
      const chance = random.next();
      if (amount < 0.2 || coast[spot] < 3 || riverNear[spot] < 1.6) continue;
      const hill = amount < 0.4;
      const size = hill ? between(3, 4.4) : between(5, 7) + amount * 6;
      if (chance > (hill ? 0.4 : 0.8)) continue;
      if (peaks.some((peak) => Math.abs(peak.x - x) < (peak.size + size) * 0.42 && Math.abs(peak.y - y) < (peak.size + size) * 0.2)) continue;
      peaks.push({ kind: hill ? "hill" : "peak", x, y: y + size * 0.35, size, seed: random.int(1, 1e9), cold: temperature[spot] < 0.42 || amount > 0.8 });
    }
  }
  return [...peaks, ...placePlants(random, between, seed, layers, riverNear)].sort((first, second) => first.y - second.y);
}

function placePlants(
  random: Random,
  between: (min: number, max: number) => number,
  seed: number,
  { biomes, coast, mountain }: WorldLayers,
  riverNear: Float32Array,
): WorldGlyph[] {
  const patch = createNoise(seed + 1313);
  const plants: WorldGlyph[] = [];
  for (let row = 2; row < WORLD_ROWS; row += 2.3) {
    for (let column = 2; column < WORLD_COLS; column += 2.7) {
      const x = column + between(-1.1, 1.1);
      const y = row + between(-0.9, 0.9);
      const spot = pointAt(x, y);
      const biome = BIOMES[biomes[spot]];
      const chance = random.next();
      const glyphSeed = random.int(1, 1e9);
      if (biome === "sea" || coast[spot] < 2 || riverNear[spot] < 2.6 || mountain[spot] > 0.2) continue;
      const kind = TREES[biome];
      if (kind) {
        // Mata em manchas: cheia no miolo, com clareiras.
        const dense = patch(x * 0.09, y * 0.09) * 0.6 + patch(x * 0.22 + 50, y * 0.22) * 0.4;
        if (chance < (kind === "swamp" ? 0.3 : dense > 0.42 ? 0.9 : 0.1)) plants.push({ kind, x, y, size: between(1.7, 2.4), seed: glyphSeed });
      } else if (biome === "desert") {
        if (chance < 0.075) plants.push({ kind: "dune", x, y, size: between(2.6, 4.6), seed: glyphSeed });
      } else if (chance < (biome === "savanna" ? 0.035 : 0.03)) plants.push({ kind: "tuft", x, y, size: between(1, 1.6), seed: glyphSeed });
    }
  }
  return plants;
}
