import { PROP_KINDS, type PropKind } from "@rpg/shared";
import type { MessageKey } from "../../i18n/pt-BR";
import { matchScore } from "../../palette/search";

/**
 * Categorias do painel Objetos (B-76, docs/design/objetos.md): cada objeto fica em uma só. Só muda a escolha na tela; o
 * objeto posto e o arquivo de sessão não sabem delas. Arquivo só de dado e contas puras, testado no servidor.
 */
export const PROP_CATEGORIES = ["nature", "farm", "home", "city", "travel", "dungeon", "battle"] as const;
export type PropCategory = (typeof PROP_CATEGORIES)[number];

export const PROP_CATEGORY_LABEL: Record<PropCategory, MessageKey> = {
  nature: "props.categoryNature",
  farm: "props.categoryFarm",
  home: "props.categoryHome",
  city: "props.categoryCity",
  travel: "props.categoryTravel",
  dungeon: "props.categoryDungeon",
  battle: "props.categoryBattle",
};

/** A categoria de cada tipo (tipo novo sem categoria não compila). A ordem daqui é a do painel: parecidos lado a lado. */
export const PROP_CATEGORY: Record<PropKind, PropCategory> = {
  tree: "nature",
  pine: "nature",
  palm: "nature",
  bush: "nature",
  dryBush: "nature",
  cactus: "nature",
  tallGrass: "nature",
  flowers: "nature",
  mushrooms: "nature",
  log: "nature",
  stump: "nature",
  boulder: "nature",
  stones: "nature",

  wheat: "farm",
  corn: "farm",
  vegetables: "farm",
  haystack: "farm",
  hayBales: "farm",
  trough: "farm",
  scarecrow: "farm",
  fence: "farm",

  table: "home",
  roundTable: "home",
  longTable: "home",
  stool: "home",
  bench: "home",
  counter: "home",
  aleCask: "home",
  bottleShelf: "home",
  tableware: "home",
  pottery: "home",
  kitchenStove: "home",
  kitchenTable: "home",
  fireplace: "home",
  shelf: "home",
  bed: "home",

  marketStall: "city",
  fountain: "city",
  well: "city",
  clothesline: "city",
  banner: "city",
  weaponRack: "city",
  ballista: "city",
  pillory: "city",

  barrel: "travel",
  crate: "travel",
  crates: "travel",
  sacks: "travel",
  planks: "travel",
  cart: "travel",
  signpost: "travel",
  tent: "travel",
  bedroll: "travel",
  campfireOut: "travel",
  rowboat: "travel",
  sailboat: "travel",
  wreckage: "travel",

  pillar: "dungeon",
  statue: "dungeon",
  altar: "dungeon",
  rubble: "dungeon",
  tapestry: "dungeon",
  coins: "dungeon",
  cage: "dungeon",
  shackles: "dungeon",
  bones: "dungeon",
  skeleton: "dungeon",
  carcass: "dungeon",

  sword: "battle",
  axe: "battle",
  spear: "battle",
  shield: "battle",
  arrows: "battle",
  blood: "battle",
  cartTipped: "battle",
  barrelBroken: "battle",
  crateBroken: "battle",
};

const SHOWN_ORDER: readonly string[] = Object.keys(PROP_CATEGORY);
const SHOWN_KINDS: readonly PropKind[] = [...PROP_KINDS].sort((first, second) => SHOWN_ORDER.indexOf(first) - SHOWN_ORDER.indexOf(second));

/** Os objetos de uma categoria, na ordem do painel. */
export function propsOfCategory(category: PropCategory): readonly PropKind[] {
  return SHOWN_KINDS.filter((kind) => PROP_CATEGORY[kind] === category);
}

/** A busca do painel, com a mesma regra do Ctrl+K: nome ou categoria, sem acento, quem começa com o texto na frente e, no empate, o nome mais curto. */
export function findProps(query: string, nameOf: (kind: PropKind) => string, categoryName: (category: PropCategory) => string): PropKind[] {
  return SHOWN_KINDS.map((kind) => ({ kind, score: matchScore(query, nameOf(kind), categoryName(PROP_CATEGORY[kind])) }))
    .filter((result) => result.score >= 0)
    .sort((first, second) => second.score - first.score || nameOf(first.kind).length - nameOf(second.kind).length)
    .map((result) => result.kind);
}

/** Quantos cabem na linha *Usados há pouco* (uma fileira do painel). */
export const RECENT_PROPS = 6;

/** Objeto posto no mapa: entra na frente. Quem já está na linha fica onde está, para o botão não fugir do mouse. */
export function addRecentProp(recent: readonly PropKind[], kind: PropKind): readonly PropKind[] {
  return recent.includes(kind) ? recent : [kind, ...recent].slice(0, RECENT_PROPS);
}

/** O que cada navegador guarda do catálogo. */
export interface PropCatalog {
  category: PropCategory;
  recent: readonly PropKind[];
}

/** Lê o guardado, aproveitando só o que ainda existe (pode ser de outra versão do app). */
export function readPropCatalog(saved: string | null): PropCatalog {
  let content: unknown = null;
  try {
    content = JSON.parse(saved ?? "null");
  } catch {
    // guardado estragado: começa de novo
  }
  const savedCategory: unknown = typeof content === "object" && content !== null && "category" in content ? content.category : null;
  const savedRecent: unknown = typeof content === "object" && content !== null && "recent" in content ? content.recent : null;
  const recentNames: readonly unknown[] = Array.isArray(savedRecent) ? savedRecent : [];
  const kinds = recentNames.flatMap((name) => PROP_KINDS.filter((kind) => kind === name));
  return {
    category: PROP_CATEGORIES.find((category) => category === savedCategory) ?? PROP_CATEGORIES[0],
    recent: [...new Set(kinds)].slice(0, RECENT_PROPS),
  };
}
