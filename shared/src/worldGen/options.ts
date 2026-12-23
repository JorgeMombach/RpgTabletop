import { SCENE_SEED_MAX } from "../sceneGen/options";

/** Opções do gerador de mundo (docs/design/mundo.md): onde a terra se junta, quanto mar, quantas serras e o clima. */
export const WORLD_SHAPES = ["continents", "single", "archipelago", "inland"] as const;
export type WorldShape = (typeof WORLD_SHAPES)[number];
export const WORLD_AMOUNTS = ["low", "normal", "high"] as const;
export type WorldAmount = (typeof WORLD_AMOUNTS)[number];
export const WORLD_CLIMATES = ["cold", "temperate", "hot"] as const;
export type WorldClimate = (typeof WORLD_CLIMATES)[number];
/** Idioma dos nomes inventados ("Mar de…", "Sea of…"); `none` = sem nomes, para o mestre escrever os dele. */
export const WORLD_NAMES = ["none", "pt-BR", "en", "es"] as const;
export type WorldNames = (typeof WORLD_NAMES)[number];

export interface WorldGenOptions {
  shape: WorldShape;
  sea: WorldAmount;
  mountains: WorldAmount;
  climate: WorldClimate;
  names: WorldNames;
  seed: number;
}

/** Valida as opções vindas de fora; devolve a mensagem de erro (pt-BR, para o `fail`) se algo não serve. */
export function parseWorldGenOptions(raw: unknown): WorldGenOptions | string {
  if (typeof raw !== "object" || raw === null) return "Opção de mundo inválida.";
  const input = new Map<string, unknown>(Object.entries(raw));
  const shape = WORLD_SHAPES.find((candidate) => candidate === input.get("shape"));
  const sea = WORLD_AMOUNTS.find((candidate) => candidate === input.get("sea"));
  const mountains = WORLD_AMOUNTS.find((candidate) => candidate === input.get("mountains"));
  const climate = WORLD_CLIMATES.find((candidate) => candidate === input.get("climate"));
  const names = WORLD_NAMES.find((candidate) => candidate === input.get("names"));
  if (!shape || !sea || !mountains || !climate || !names) return "Opção de mundo inválida.";
  const seed = input.get("seed");
  if (typeof seed !== "number" || !Number.isInteger(seed) || seed < 0 || seed > SCENE_SEED_MAX) return "Semente inválida.";
  return { shape, sea, mountains, climate, names, seed };
}
