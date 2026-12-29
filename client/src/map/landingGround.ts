import { bridgeAt, floorAt, houseAt, shipAt, TERRAIN_FINE, terrainAt, type StoreyContent, type TerrainId } from "@rpg/shared";

/** O que o chão faz no pouso do token (tokenMove.ts). Só conta, sem DOM (testado no servidor). */
export type LandingGround = "grass" | "dirt" | "sand" | "snow" | "water";
/** Terreno pintado → chão do pouso. Pedra fica como piso (nada). */
const GROUND_OF: Partial<Record<TerrainId, LandingGround>> = {
  grass: "grass",
  grassDry: "grass",
  dirt: "dirt",
  dirtDark: "dirt",
  packedEarth: "dirt",
  sand: "sand",
  snow: "snow",
  water: "water",
  waterDark: "water",
  sea: "water",
};

/**
 * O chão no ponto (`x`, `y` em casas): ponte, convés de navio, telhado e piso por cima ganham (nada no pouso); senão, o terreno
 * pintado mais forte ali. Sem nada pintado, `null`.
 */
export function landingGroundAt(scene: Pick<StoreyContent, "terrain" | "floors" | "bridges" | "ships" | "houses">, x: number, y: number): LandingGround | null {
  if (bridgeAt(scene.bridges, { x, y }) || shipAt(scene.ships, { x, y }) || houseAt(scene.houses, { x, y })) return null;
  if (scene.floors && floorAt(scene.floors, Math.round(x * TERRAIN_FINE), Math.round(y * TERRAIN_FINE)).material) return null;
  if (!scene.terrain) return null;
  let strongest: TerrainId | null = null;
  let strongestValue = 0;
  for (const [terrain, value] of Object.entries(terrainAt(scene.terrain, x, y)) as [TerrainId, number][]) {
    if (value > strongestValue) {
      strongest = terrain;
      strongestValue = value;
    }
  }
  return strongest ? (GROUND_OF[strongest] ?? null) : null;
}
