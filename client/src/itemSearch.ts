// Busca no catálogo de itens (B-100), sem tela nem rede.
import {
  choiceOf,
  groupIdOf,
  ITEM_KINDS,
  versionsOf,
  type CatalogLang,
  type InventoryItem,
  type ItemEntry,
  type ItemKind,
  type Rarity,
  type VersionChoice,
} from "@rpg/shared";
import { fold } from "./palette/search";

export interface ItemFilter {
  query: string;
  kind: ItemKind | null;
  /** Só os mágicos têm. */
  rarity: Rarity | null;
}

/** Item da lista pelo id: serve de base às versões dos mágicos. */
export function itemFinder(items: readonly ItemEntry[]): (id: string) => ItemEntry | undefined {
  const byId = new Map(items.map((item) => [item.id, item]));
  return (id) => byId.get(id);
}

/** As versões de cada item, calculadas uma vez por lista: são centenas, e a busca roda a cada letra. */
const versionsByList = new WeakMap<readonly ItemEntry[], ReadonlyMap<string, ItemEntry[]>>();
function versionsIn(items: readonly ItemEntry[]): ReadonlyMap<string, ItemEntry[]> {
  const known = versionsByList.get(items);
  if (known) return known;
  const findCommon = itemFinder(items);
  const versions = new Map(items.map((item) => [item.id, versionsOf(item, findCommon)]));
  versionsByList.set(items, versions);
  return versions;
}

const isNamed = ({ name }: ItemEntry, query: string, lang: CatalogLang) => fold(name[lang]).includes(query) || fold(name.en).includes(query);

/** A primeira versão que passa: nome e raridade na mesma, porque a Espada Longa +2 é rara, e não incomum como a +1. */
function matchingVersion(item: ItemEntry, versions: ItemEntry[] = [], query: string, rarity: Rarity | null, lang: CatalogLang): ItemEntry | undefined {
  const anyName = !query || isNamed(item, query, lang);
  return versions.find((version) => (anyName || isNamed(version, query, lang)) && (!rarity || version.magic?.rarity === rarity));
}

/** O que já vem escolhido ao abrir um mágico pela lista: a versão buscada. A base, só se a busca foi pelo nome dela. */
export function searchedChoice(items: readonly ItemEntry[], item: ItemEntry, filter: ItemFilter, lang: CatalogLang): VersionChoice {
  const query = fold(filter.query.trim());
  const version = matchingVersion(item, versionsIn(items).get(item.id), query, filter.rarity, lang);
  const { variant, base } = (version && choiceOf(item, version.id)) ?? {};
  return { ...(variant && { variant }), ...(base && !isNamed(item, query, lang) && { base }) };
}

/**
 * Os itens que passam no filtro, por tipo e em ordem alfabética. O nome em inglês também acha, e o de uma versão
 * ("espada longa +2") acha o item mágico dela, uma vez só.
 */
export function itemsByKind(items: readonly ItemEntry[], filter: ItemFilter, lang: CatalogLang): { kind: ItemKind; items: ItemEntry[] }[] {
  const query = fold(filter.query.trim());
  const versions = versionsIn(items);
  const matches = (item: ItemEntry) => !!matchingVersion(item, versions.get(item.id), query, filter.rarity, lang);
  const { compare } = new Intl.Collator(lang);
  return ITEM_KINDS.filter((kind) => !filter.kind || kind === filter.kind)
    .map((kind) => ({
      kind,
      items: items.filter((item) => item.kind === kind && matches(item)).sort((one, other) => compare(one.name[lang], other.name[lang])),
    }))
    .filter((group) => group.items.length > 0);
}

type Owned = Pick<InventoryItem, "source" | "qty">;

/** Quantos de cada item do catálogo a ficha (ou o baú) tem, somando as linhas; as versões de um mágico contam no item. */
export function ownedQty(items: readonly Owned[] | undefined): ReadonlyMap<string, number> {
  const owned = new Map<string, number>();
  for (const { source, qty } of items ?? []) if (source) owned.set(groupIdOf(source), (owned.get(groupIdOf(source)) ?? 0) + qty);
  return owned;
}

/** Quantos há de um item, nesta versão exata. */
export const qtyOf = (items: readonly Owned[] | undefined, entryId: string): number =>
  (items ?? []).reduce((total, { source, qty }) => (source === entryId ? total + qty : total), 0);

/** A última cópia do item na ficha: dá o bônus e o dano sugeridos, porque o app não sabe os do personagem (ADR-06). */
export const copyOnSheet = (inventory: readonly InventoryItem[] | undefined, entryId: string): InventoryItem | undefined =>
  inventory?.filter((item) => item.source === entryId).at(-1);
