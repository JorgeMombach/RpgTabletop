import type { ReliefChunks } from "@rpg/shared";

/** Pedido ao Worker do relevo: a altura destes pedaços (com margem), com o relevo inteiro da cena. */
export interface ReliefJob {
  id: number;
  chunks: ReliefChunks;
  keys: string[];
}

/**
 * Altura e suavidade de um pedaço com margem (`reliefFields`), lado `side`, linha a linha, já empacotadas no Worker
 * (`packReliefWindow`): as alturas em níveis (objetos e escadas assentam nelas), a altura em 16 bits e a suavidade em 8
 * (o que o relevo guarda) e se o pedaço está plano.
 */
export interface ReliefWindow {
  key: string;
  side: number;
  heights: Float32Array;
  height: Uint16Array;
  soft: Uint8Array;
  flat: boolean;
}

export interface ReliefResult {
  id: number;
  windows: ReliefWindow[];
}
