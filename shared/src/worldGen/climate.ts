import { blur, clamp, noiseLayer, WORLD_COLS, WORLD_POINTS, WORLD_ROWS } from "./field";
import type { WorldClimate } from "./options";

/** Biomas, na ordem do número de cada um nas camadas. */
export const BIOMES = ["sea", "ice", "tundra", "taiga", "forest", "grass", "savanna", "desert", "jungle", "swamp"] as const;
export type Biome = (typeof BIOMES)[number];
export const biomeIndex = (biome: Biome): number => BIOMES.indexOf(biome);

/** O vento sopra do oeste: junta umidade no mar e a perde na terra, mais depressa subindo a serra (atrás dela é seco). */
export function buildMoisture(seed: number, land: Uint8Array, elevation: Float32Array): Float32Array {
  const patches = noiseLayer(seed + 808, { octaves: 4, scale: 0.016 });
  const carried = new Float32Array(WORLD_POINTS);
  for (let y = 0; y < WORLD_ROWS; y++) {
    let air = 0.75;
    for (let x = 0; x < WORLD_COLS; x++) {
      const at = y * WORLD_COLS + x;
      if (!land[at]) air += (1 - air) * 0.05;
      else {
        const climb = x > 0 ? Math.max(0, elevation[at] - elevation[at - 1]) : 0;
        air = Math.max(0.05, air - 0.0036 * air - climb * 0.32 * air);
      }
      carried[at] = air;
    }
  }
  const spread = blur(blur(carried, 6), 6);
  const moisture = new Float32Array(WORLD_POINTS);
  for (let at = 0; at < WORLD_POINTS; at++) moisture[at] = clamp(spread[at] * 0.62 + (patches[at] - 0.5) * 1.25 + 0.14);
  return moisture;
}

const CLIMATE_SHIFT: Record<WorldClimate, number> = { cold: -0.17, temperate: 0, hot: 0.17 };

/** Frio no norte e quente no sul (o jeito dos mapas de fantasia), e mais frio na altura. */
export function buildTemperature(seed: number, climate: WorldClimate, elevation: Float32Array): Float32Array {
  const wobble = noiseLayer(seed + 909, { octaves: 3, scale: 0.012 });
  const temperature = new Float32Array(WORLD_POINTS);
  for (let at = 0; at < WORLD_POINTS; at++) {
    const latitude = Math.floor(at / WORLD_COLS) / WORLD_ROWS + (wobble[at] - 0.5) * 0.4;
    temperature[at] = clamp(0.17 + latitude * 0.86 + CLIMATE_SHIFT[climate] - Math.max(0, elevation[at] - 0.2) * 0.35);
  }
  return temperature;
}

function landBiome(temperature: number, moisture: number, elevation: number, toSea: number): Biome {
  if (temperature < 0.13) return "ice";
  if (temperature < 0.25) return "tundra";
  if (temperature < 0.4) return moisture > 0.3 ? "taiga" : "tundra";
  if (moisture > 0.78 && elevation < 0.12 && toSea < 26) return "swamp";
  if (temperature < 0.68) return moisture > 0.52 ? "forest" : moisture > 0.24 ? "grass" : "savanna";
  if (moisture < 0.4) return "desert";
  return moisture < 0.5 ? "savanna" : moisture < 0.58 ? "grass" : "jungle";
}

export interface BiomeInput {
  land: Uint8Array;
  toSea: Float32Array;
  elevation: Float32Array;
  moisture: Float32Array;
  temperature: Float32Array;
}

export function buildBiomes({ land, toSea, elevation, moisture, temperature }: BiomeInput): Uint8Array {
  const biomes = new Uint8Array(WORLD_POINTS);
  for (let at = 0; at < WORLD_POINTS; at++) {
    if (land[at]) biomes[at] = biomeIndex(landBiome(temperature[at], moisture[at], elevation[at], toSea[at]));
  }
  return biomes;
}
