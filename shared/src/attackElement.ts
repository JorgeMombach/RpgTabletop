import type { AttackElement, InventoryItem } from "./types";

/** De onde vem o efeito de ataque (B-30): o nome da arma ou magia, o elemento escolhido na ficha e se é magia. */
export interface AimSource {
  name?: string;
  element?: AttackElement;
  spell: boolean;
}

/**
 * Palpite do elemento pelo nome, quando a arma ou magia não diz. Cada palavra do nome (sem acento, em minúsculas)
 * casa quando começa com a palavra-chave ("flamejante"); as armas compostas do inglês, também pelo fim ("longsword"),
 * em `SUFFIXES`. A ordem importa: magia antes de arma
 * ("Lâmina flamejante" é fogo), radiante antes de fogo ("Chama sagrada") e frio antes de relâmpago ("Raio de gelo").
 */
const KEYWORDS: readonly (readonly [AttackElement, readonly string[]])[] = [
  ["cura", ["cura", "curar", "cure", "heal", "curacion", "regenera", "restaura"]],
  ["radiante", ["radian", "sagrad", "sacred", "divin", "santo", "holy", "solar", "guiding", "guiad"]],
  ["fogo", ["fogo", "fire", "chama", "flam", "fuego", "llama", "brasa", "incend", "infern", "ardente", "scorch", "ember"]],
  ["frio", ["gelo", "frio", "ice", "frost", "cold", "hielo", "gelid", "congel", "neve", "snow"]],
  ["trovao", ["trovao", "thunder", "trueno", "trovej"]],
  ["relampago", ["relampago", "lightning", "raio", "rayo", "choque", "shock", "eletric", "electric"]],
  ["acido", ["acido", "acid"]],
  ["veneno", ["veneno", "poison", "venen", "pecon", "toxic"]],
  ["necrotico", ["necro", "sombr", "shadow", "morte", "death", "muerte", "vampir", "drain", "dreno", "chill", "arrepi"]],
  ["psiquico", ["psiqu", "psychic", "mental", "mind"]],
  ["forca", ["forca", "force", "fuerza", "missil", "missile", "misil", "arcan", "eldritch", "mistic", "mystic"]],
  [
    "perfuracao",
    [
      "arco",
      "bow",
      "besta",
      "crossbow",
      "flecha",
      "arrow",
      "lanca",
      "spear",
      "adaga",
      "dagger",
      "punhal",
      "dardo",
      "dart",
      "rapier",
      "florete",
      "estoque",
      "tridente",
      "trident",
      "pique",
      "pike",
      "azagaia",
      "javelin",
      "mordida",
      "bite",
      "ferrao",
      "sting",
      "chifre",
      "horn",
      "ballista",
    ],
  ],
  [
    "impacto",
    [
      "maca",
      "mace",
      "martelo",
      "hammer",
      "clava",
      "club",
      "bordao",
      "cajado",
      "staff",
      "funda",
      "sling",
      "mangual",
      "flail",
      "soco",
      "punch",
      "unarmed",
      "desarmad",
      "pancada",
      "slam",
      "cauda",
      "tail",
      "pedra",
      "rock",
      "porrete",
    ],
  ],
  [
    "corte",
    [
      "espada",
      "sword",
      "machad",
      "axe",
      "cimitarra",
      "scimitar",
      "foice",
      "sickle",
      "glaive",
      "alabarda",
      "halberd",
      "garra",
      "claw",
      "chicote",
      "whip",
      "katana",
      "lamina",
      "blade",
      "faca",
      "knife",
    ],
  ],
];

/** Armas compostas do inglês (greataxe, longbow, warhammer…): casam também pelo fim da palavra ("Justice" não é gelo). */
const SUFFIXES: ReadonlySet<string> = new Set(["sword", "axe", "bow", "hammer", "club", "staff", "spear", "blade", "mace"]);

/** Palavras do nome, sem acento e em minúsculas. */
function wordsOf(name: string): string[] {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** Elemento do efeito: o escolhido na ficha; senão o palpite pelo nome; senão corte (arma) ou força (magia). */
export function elementFor(source: AimSource): AttackElement {
  if (source.element) return source.element;
  const words = wordsOf(source.name ?? "");
  const guess = KEYWORDS.find(([, keys]) => keys.some((key) => words.some((word) => word.startsWith(key) || (SUFFIXES.has(key) && word.endsWith(key)))));
  return guess?.[0] ?? (source.spell ? "forca" : "corte");
}

/**
 * Item de cura (B-67): tem dado (`damage`) e o efeito é cura, escolhido na ficha ou pelo nome ("Poção de cura").
 * Só ele tem *Usar*, que rola a cura e tira 1 da quantidade.
 */
export function isHealingItem(item: Pick<InventoryItem, "name" | "damage" | "element">): boolean {
  return !!item.damage && elementFor({ name: item.name, element: item.element, spell: false }) === "cura";
}
