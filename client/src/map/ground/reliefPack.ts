import { RELIEF_LEVELS } from "@rpg/shared";
import type { ReliefWindow } from "./reliefTypes";

/** Faixa de alturas do relevo (níveis), a que vai de 0 a 65535 no pedaço empacotado. */
export const RELIEF_HEIGHT_RANGE = RELIEF_LEVELS.max - RELIEF_LEVELS.min;

/**
 * Empacota um pedaço no Worker (docs/design/desempenho.md): a altura em 16 bits e a suavidade em 8, do jeito que o
 * relevo guarda, e se ele está plano (tudo no nível 0, sem suavidade), numa passada só. No processo principal isso
 * levava ~2 ms por pedaço de 257 × 257 e segurava a tela a cada resposta (dezenas de pedaços).
 */
export function packReliefWindow(key: string, heights: Float32Array, soft: Float32Array): ReliefWindow {
  const count = heights.length;
  const height = new Uint16Array(count);
  const softPacked = new Uint8Array(count);
  let flat = true;
  for (let index = 0; index < count; index++) {
    const level = heights[index];
    const softness = soft[index];
    if (level !== 0 || softness !== 0) flat = false;
    height[index] = Math.round(Math.min(1, Math.max(0, (level - RELIEF_LEVELS.min) / RELIEF_HEIGHT_RANGE)) * 65535);
    softPacked[index] = Math.round(Math.min(1, Math.max(0, softness)) * 255);
  }
  return { key, side: Math.round(Math.sqrt(count)), heights, height, soft: softPacked, flat };
}
