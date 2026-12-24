import { LIMITS } from "../events";

/** Tipos de cena que o gerador sabe fazer (docs/design/gerador.md); as próximas fases acrescentam. */
export const SCENE_KINDS = ["dungeon", "cave", "tavern", "forest", "clearing", "field", "farm", "gates", "city", "river", "desert", "coast", "sea"] as const;
export type SceneKind = (typeof SCENE_KINDS)[number];

/** Tamanhos da cena gerada, em casas. */
export const SCENE_SIZES = {
  small: { cols: 30, rows: 20 },
  medium: { cols: 45, rows: 30 },
  large: { cols: 60, rows: 40 },
} as const;
export type SceneSize = keyof typeof SCENE_SIZES;
/** Os tamanhos na ordem da janela (pequeno, médio, grande). */
export const SCENE_SIZE_IDS: readonly SceneSize[] = ["small", "medium", "large"];

/** Densidade em três níveis: pouco, normal, muito. */
export type Level = 0 | 1 | 2;
/**
 * O que cada linha controla. Quase todas são densidade (pouco, normal, muito); a *Entrada* usa os três valores como
 * escolha: `ENTRANCE_NONE`, `ENTRANCE_ABOVE` (escada) e `ENTRANCE_SIDE` (corredor até a moldura); o *Oásis*
 * (nenhum, pequeno, grande) e as *Construções* da fazenda (casa, casa e celeiro, sítio completo) também, e a
 * *Muralha* (simples, com passarela, fortificada) e o *Fosso* (nenhum, seco, com água) dos portões da cidade, e o
 * *Marco* da cidade (nenhum, canal, muralha).
 */
export type LevelKey =
  | "rooms"
  | "clutter"
  | "entrance"
  | "halls"
  | "water"
  | "chambers"
  | "furniture"
  | "mess"
  | "trees"
  | "glade"
  | "stones"
  | "riverWidth"
  | "seaShare"
  | "rocks"
  | "islands"
  | "boats"
  | "dunes"
  | "oasis"
  | "crops"
  | "buildings"
  | "ramparts"
  | "moat"
  | "houses"
  | "landmark"
  | "interiors";
/** As linhas de densidade de cada tipo, na ordem de `SceneGenOptions.levels`. */
export const KIND_LEVELS: Record<SceneKind, readonly LevelKey[]> = {
  dungeon: ["rooms", "clutter", "entrance"],
  cave: ["halls", "water", "clutter", "entrance"],
  tavern: ["chambers", "furniture", "mess"],
  forest: ["trees", "clutter"],
  clearing: ["glade", "trees", "clutter"],
  field: ["trees", "stones", "clutter"],
  farm: ["crops", "buildings", "trees", "clutter"],
  gates: ["ramparts", "moat", "houses", "clutter"],
  river: ["riverWidth", "trees", "clutter"],
  desert: ["dunes", "oasis", "rocks", "clutter"],
  coast: ["seaShare", "rocks", "clutter"],
  sea: ["islands", "rocks", "boats"],
  city: ["landmark", "houses", "interiors", "clutter"],
};

/** Valores da linha *Entrada*: sem entrada, por cima (uma escada que sobe) ou pelo lado (até a moldura). */
export const ENTRANCE_NONE: Level = 0;
export const ENTRANCE_ABOVE: Level = 1;
export const ENTRANCE_SIDE: Level = 2;

export interface SceneGenOptions {
  kind: SceneKind;
  size: SceneSize;
  /** Um nível por linha de `KIND_LEVELS[kind]`, na mesma ordem. */
  levels: Level[];
  seed: number;
}

export const SCENE_SEED_MAX = 2 ** 31 - 1;

/** Teto da cena gerada: 70% de cada limite, para sobrar espaço para o mestre polir; tochas, no máximo 40. */
const HEADROOM = 0.7;
export const GEN_CAPS = {
  walls: Math.floor(LIMITS.walls * HEADROOM),
  props: Math.floor(LIMITS.props * HEADROOM),
  torches: 40,
  terrainChunks: Math.floor(LIMITS.terrainChunks * HEADROOM),
} as const;

function isLevel(value: unknown): value is Level {
  return value === 0 || value === 1 || value === 2;
}

/** Valida as opções vindas de fora; devolve a mensagem de erro (pt-BR, para o `fail`) se algo não serve. */
export function parseSceneGenOptions(raw: unknown): SceneGenOptions | string {
  if (typeof raw !== "object" || raw === null) return "Tipo de cena inválido.";
  const input = new Map<string, unknown>(Object.entries(raw));
  const kind = SCENE_KINDS.find((candidate) => candidate === input.get("kind"));
  if (!kind) return "Tipo de cena inválido.";
  const size = SCENE_SIZE_IDS.find((candidate) => candidate === input.get("size"));
  if (!size) return "Tamanho de cena inválido.";
  const levels = input.get("levels");
  if (!Array.isArray(levels) || levels.length !== KIND_LEVELS[kind].length || !levels.every(isLevel)) return "Densidade inválida.";
  const seed = input.get("seed");
  if (typeof seed !== "number" || !Number.isInteger(seed) || seed < 0 || seed > SCENE_SEED_MAX) return "Semente inválida.";
  return { kind, size, levels: [...levels], seed };
}
