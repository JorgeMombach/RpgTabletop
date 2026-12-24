import type { TerrainId } from "@rpg/shared";
import type { MessageKey } from "../../i18n/pt-BR";

/** Nome de cada terreno. Arquivo só de dado: a busca Ctrl+K (testada no servidor) importa sem puxar telas. */
export const TERRAIN_LABEL: Record<TerrainId, MessageKey> = {
  grass: "terrain.grass",
  grassDry: "terrain.grassDry",
  dirt: "terrain.dirt",
  dirtDark: "terrain.dirtDark",
  stone: "terrain.stone",
  stoneLight: "terrain.stoneLight",
  sand: "terrain.sand",
  water: "terrain.water",
  waterDark: "terrain.waterDark",
  packedEarth: "terrain.packedEarth",
  snow: "terrain.snow",
  sea: "terrain.sea",
};
