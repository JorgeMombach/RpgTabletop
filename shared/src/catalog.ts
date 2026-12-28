// Catálogo de monstros (Passo 12, docs/design/catalogo-srd.md): coleções embutidas no app (a primeira é o SRD 5.1).
// O mestre copia um monstro para o bestiário dele; o catálogo nunca muda.
import type { Abilities, Ability, AttackElement, InventoryItem, ItemPrice, ItemSecret, MobTemplate, Size, Spell, SpellArea } from "./types";

export type CatalogLang = "pt-BR" | "en" | "es";
/** Texto nas três línguas do app. */
export type Tr = Record<CatalogLang, string>;

export const CREATURE_TYPES = [
  "aberration",
  "beast",
  "celestial",
  "construct",
  "dragon",
  "elemental",
  "fey",
  "fiend",
  "giant",
  "humanoid",
  "monstrosity",
  "ooze",
  "plant",
  "undead",
] as const;
export type CreatureType = (typeof CREATURE_TYPES)[number];

/** Cor do token pelo tipo de criatura (o SRD não tem imagens), nos tons do guia visual. */
export const CREATURE_COLOR: Record<CreatureType, string> = {
  aberration: "#6e4a8a",
  beast: "#8a6a3b",
  celestial: "#d8b47a",
  construct: "#7a7468",
  dragon: "#a8323a",
  elemental: "#3b7a8a",
  fey: "#5a8a4a",
  fiend: "#8a2e4a",
  giant: "#5a6e8a",
  humanoid: "#a07850",
  monstrosity: "#7a5a2e",
  ooze: "#6a8a3b",
  plant: "#3b6e3b",
  undead: "#7d8590",
};

export interface CatalogEntry {
  /** Origem estável ("srd:goblin"): vira o id do primeiro modelo copiado e a \`source\` de todos. */
  id: string;
  name: Tr;
  type: CreatureType;
  size: Size;
  /** Nível de desafio como no livro ("1/4", "2", "10"). */
  cr: string;
  hpMax: number;
  ac: number;
  abilities: Required<Abilities>;
  attacks: { name: Tr; bonus?: number; damage?: string }[];
}

export interface CatalogCollection {
  id: string;
  /** Nome curto ("SRD 5.1"). */
  name: string;
  entries: CatalogEntry[];
}

/** ND em número, para ordenar e filtrar ("1/4" → 0,25). */
export function crValue(cr: string): number {
  const [a, b] = cr.split("/").map(Number);
  return b ? a / b : a;
}

/** Os números do monstro como modelo do bestiário (sem id, nome nem cor: quem cria decide). */
export function catalogStats(e: CatalogEntry, lang: CatalogLang): Pick<MobTemplate, "hpMax" | "dexMod" | "ac" | "abilities" | "size" | "attacks" | "notes"> {
  return {
    hpMax: e.hpMax,
    dexMod: Math.floor((e.abilities.dex - 10) / 2),
    ac: e.ac,
    abilities: { ...e.abilities },
    ...(e.size !== "medium" && { size: e.size }),
    ...(e.attacks.length > 0 && {
      attacks: e.attacks.map((a, i) => ({
        id: `${e.id}:${i}`,
        name: a.name[lang],
        ...(a.bonus !== undefined && { bonus: a.bonus }),
        ...(a.damage && { damage: a.damage }),
      })),
    }),
    notes: `ND ${e.cr} · SRD 5.1`,
  };
}

/** Um traço ou ação do texto do monstro ("Táticas de Matilha." + descrição). */
export interface CatalogBlock {
  name: string;
  desc: string;
}

/** Habilidades do monstro num idioma (Passo 12, fase C): linhas da ficha e os textos, só para o mestre ler. */
export interface CatalogDetailsLang {
  /** "Deslocamento", "Testes de resistência", "Sentidos", "Idiomas"…: rótulo e texto. */
  lines: { label: string; text: string }[];
  traits: CatalogBlock[];
  actions: CatalogBlock[];
  reactions: CatalogBlock[];
  legendary: CatalogBlock[];
}

export type CatalogDetails = Record<CatalogLang, CatalogDetailsLang>;

export const SPELL_SCHOOLS = ["abjuration", "conjuration", "divination", "enchantment", "evocation", "illusion", "necromancy", "transmutation"] as const;
export type SpellSchool = (typeof SPELL_SCHOOLS)[number];

export const SPELL_CLASSES = ["bard", "cleric", "druid", "paladin", "ranger", "sorcerer", "warlock", "wizard"] as const;
export type SpellClass = (typeof SPELL_CLASSES)[number];

/** Magia do catálogo na lista (B-90, docs/design/catalogo-magias.md): o que serve para buscar e para copiar. */
export interface SpellEntry {
  /** Origem estável ("srd:fireball"): vira a `source` da magia na ficha. */
  id: string;
  name: Tr;
  /** 0 = truque. */
  level: number;
  school: SpellSchool;
  classes: SpellClass[];
  concentration?: true;
  ritual?: true;
  /** Pede jogada de ataque com magia: a janela oferece o campo *Acerto*. */
  attack?: true;
  /** Dano ou cura no menor círculo. */
  damage?: string;
  element?: AttackElement;
  area?: SpellArea;
}

/** O que se lê ao abrir uma magia. */
export interface SpellDetails {
  casting: Tr;
  range: Tr;
  duration: Tr;
  /** "V, S, M". */
  components: string;
  /** Teste de resistência que ela pede. */
  save?: Ability;
  material?: Tr;
  text: Tr;
  /** Em círculos ou níveis superiores. */
  higher?: Tr;
}

/** A magia do catálogo como magia da ficha (sem id). É uma cópia: mudar a ficha não mexe no catálogo, nem o contrário. */
export function spellFromEntry(entry: SpellEntry, lang: CatalogLang): Omit<Spell, "id"> {
  return {
    name: entry.name[lang],
    level: entry.level,
    source: entry.id,
    ...(entry.damage && { damage: entry.damage }),
    ...(entry.element && { element: entry.element }),
    ...(entry.concentration && { concentration: true }),
    ...(entry.area && { area: { ...entry.area } }),
  };
}

export const ITEM_KINDS = ["weapon", "armor", "gear", "tool", "poison", "vehicle", "trade", "magic"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const WEAPON_PROPERTIES = ["ammunition", "finesse", "heavy", "light", "loading", "reach", "special", "thrown", "twoHanded", "versatile"] as const;
export type WeaponProperty = (typeof WEAPON_PROPERTIES)[number];

export const RARITIES = ["common", "uncommon", "rare", "veryRare", "legendary", "artifact"] as const;
export type Rarity = (typeof RARITIES)[number];

export const MAGIC_TYPES = ["weapon", "armor", "potion", "ring", "rod", "scroll", "staff", "wand", "wondrous"] as const;
export type MagicType = (typeof MAGIC_TYPES)[number];

/** Versão que não depende da arma ou armadura de base: "+2", "Poção de Cura Maior". */
export interface ItemVariant {
  key: string;
  /** Com base, o que vem depois do nome dela ("+2"); sem base, o nome inteiro. */
  name: Tr;
  rarity?: Rarity;
  plus?: 1 | 2 | 3;
  damage?: string;
  weight?: number;
  price?: ItemPrice;
}

/** O que só o item mágico tem. As versões saem de `itemVersions.ts`. */
export interface MagicFacts {
  type: MagicType;
  /** Ausente = depende da variante. */
  rarity?: Rarity;
  /** Exige sintonização: só para ler (ADR-06). */
  attunement?: true;
  /** Somado ao dano da arma ou à CA da armadura de base. */
  plus?: 1 | 2 | 3;
  /** Mitral: a armadura de base perde a força mínima e a desvantagem em Furtividade. */
  lightArmor?: true;
  /** Itens comuns que servem de base; um só = sem escolha. */
  bases?: string[];
  variants?: ItemVariant[];
}

/** Item do catálogo na lista (B-100, docs/design/catalogo-itens.md): o que serve para buscar e para copiar. */
export interface ItemEntry {
  /** Origem estável ("srd:longsword"): vira a `source` do item na ficha. */
  id: string;
  name: Tr;
  kind: ItemKind;
  /** Só o que o app rola: a zarabatana (1 de dano, sem dado) e a rede ficam sem. */
  damage?: string;
  element?: AttackElement;
  /** Classe de armadura para ler: "14 + DES (máx. 2)", "+2". */
  ac?: Tr;
  /** Peso de uma unidade, em lb. */
  weight?: number;
  price?: ItemPrice;
  weapon?: {
    /** Ausente = arma simples. */
    martial?: true;
    properties: WeaponProperty[];
    /** Alcance normal e longo, em pés (munição e arremesso). */
    range?: [number, number];
    /** Dano com as duas mãos. */
    versatile?: string;
  };
  armor?: {
    category: "light" | "medium" | "heavy" | "shield";
    /** Força mínima: só para ler (ADR-06). */
    strength?: number;
    /** Desvantagem em Furtividade: só para ler. */
    stealth?: true;
  };
  /** Só nos mágicos (`kind: "magic"`). */
  magic?: MagicFacts;
}

/** O que se lê ao abrir um item. Sem texto quando o SRD não diz mais que o nome (adaga, sino). */
export interface ItemDetails {
  text?: Tr;
  /** Quem pode se sintonizar, quando não é qualquer um: "por um paladino". */
  attunement?: Tr;
}

/** O que define um item: tudo, menos o id, a quantidade e se está empunhado. */
export type ItemFields = Omit<InventoryItem, "id" | "qty" | "wielded">;

/** Um por campo, e o tipo cobra todos: campo novo no item não compila sem dizer aqui como se compara. */
const SAME_FIELD: Record<keyof ItemSecret, (one: ItemSecret, other: ItemSecret) => boolean> = {
  name: (one, other) => one.name === other.name,
  note: (one, other) => one.note === other.note,
  bonus: (one, other) => one.bonus === other.bonus,
  damage: (one, other) => one.damage === other.damage,
  element: (one, other) => one.element === other.element,
  source: (one, other) => one.source === other.source,
  ac: (one, other) => one.ac === other.ac,
  weight: (one, other) => one.weight === other.weight,
  price: (one, other) => one.price?.amount === other.price?.amount && one.price?.coin === other.price?.coin,
};

const sameFace = (one: ItemSecret, other: ItemSecret): boolean => Object.values(SAME_FIELD).every((same) => same(one, other));

/** Só o que é igual em tudo se junta numa pilha (B-100): um escudo +3 não some na pilha do +2, nem um item secreto noutro. */
export const sameItemFields = (one: ItemFields, other: ItemFields): boolean =>
  sameFace(one, other) && (one.secret && other.secret ? sameFace(one.secret, other.secret) : !one.secret && !other.secret);

/** O item do catálogo como item da ficha (sem id nem quantidade). É uma cópia: mudar a ficha não mexe no catálogo, nem o contrário. */
export function itemFromEntry(entry: ItemEntry, lang: CatalogLang): Omit<InventoryItem, "id" | "qty"> {
  return {
    name: entry.name[lang],
    source: entry.id,
    ...(entry.damage && { damage: entry.damage }),
    ...(entry.element && { element: entry.element }),
    ...(entry.ac && { ac: entry.ac[lang] }),
    ...(entry.weight !== undefined && { weight: entry.weight }),
    ...(entry.price && { price: { ...entry.price } }),
  };
}
