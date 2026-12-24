import { createRandom } from "../sceneGen/random";
import type { WorldGround } from "../world";
import { buildBiomes, buildMoisture, buildTemperature } from "./climate";
import { findGroups } from "./field";
import { measureCoast, packGround } from "./ground";
import { shapeLand } from "./land";
import type { WorldGenOptions } from "./options";
import { placeNames, type GeneratedLabel, type GeneratedPlace } from "./places";
import { buildElevation, raiseRanges } from "./ranges";
import { traceRivers } from "./rivers";

export * from "./options";
export { distanceTo, FULL_WORLD, WORLD_COLS, WORLD_ROWS } from "./field";
export { BIOMES, type Biome } from "./climate";
export { readGround, readRiver, validGroundLayers, type WorldLayers } from "./ground";
export type { RiverPoint } from "./rivers";

export interface GeneratedWorld {
  ground: WorldGround;
  labels: GeneratedLabel[];
  places: GeneratedPlace[];
}

/**
 * Mundo gerado (B-36, docs/design/mundo.md): função pura, a mesma semente e as mesmas opções dão o mesmo mundo no
 * servidor e na prévia do navegador (ADR-25). Contorno das terras → serras → altura → umidade → rios (descem sempre
 * até o mar) → temperatura → biomas → nomes e cidades.
 */
export function generateWorld(options: WorldGenOptions): GeneratedWorld {
  const { seed } = options;
  const random = createRandom(seed);
  const land = shapeLand(random, options);
  const { coast, toSea } = measureCoast(land);
  const lands = findGroups(land, (value) => value === 1);
  const { mountain, lines } = raiseRanges(random, options, land, toSea, lands);
  const elevation = buildElevation(seed, land, toSea, mountain);
  const moisture = buildMoisture(seed, land, elevation);
  const temperature = buildTemperature(seed, options.climate, elevation);
  const rivers = traceRivers(seed, land, elevation, moisture);
  const biomes = buildBiomes({ land, toSea, elevation, moisture, temperature });
  return {
    ground: packGround({ land, elevation, moisture, temperature, mountain }, rivers),
    ...placeNames(options, { land, coast, biomes, elevation, rivers, ranges: lines, lands }),
  };
}
