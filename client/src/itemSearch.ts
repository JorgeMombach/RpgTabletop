// Busca no catálogo de itens (B-100), sem tela nem rede.
import { ITEM_KINDS, type CatalogLang, type InventoryItem, type ItemEntry, type ItemKind } from "@rpg/shared";
import { fold } from "./palette/search";

export interface ItemFilter {
  query: string;
  kind: ItemKind | null;
}

/** Os itens que passam no filtro, por tipo e em ordem alfabética. O nome em inglês também acha. */
export function itemsByKind(items: readonly ItemEntry[], filter: ItemFilter, lang: CatalogLang): { kind: ItemKind; items: ItemEntry[] }[] {
  const query = fold(filter.query.trim());
  const matches = ({ name }: ItemEntry) => !query || fold(name[lang]).includes(query) || fold(name.en).includes(query);
  const { compare } = new Intl.Collator(lang);
  return ITEM_KINDS.filter((kind) => !filter.kind || kind === filter.kind)
    .map((kind) => ({
      kind,
      items: items.filter((item) => item.kind === kind && matches(item)).sort((one, other) => compare(one.name[lang], other.name[lang])),
    }))
    .filter((group) => group.items.length > 0);
}

/** Quantos de cada item do catálogo a ficha (ou o baú) tem, somando as linhas. */
export function ownedQty(items: readonly Pick<InventoryItem, "source" | "qty">[] | undefined): ReadonlyMap<string, number> {
  const owned = new Map<string, number>();
  for (const { source, qty } of items ?? []) if (source) owned.set(source, (owned.get(source) ?? 0) + qty);
  return owned;
}

/** A última cópia do item na ficha: dá o bônus e o dano sugeridos, porque o app não sabe os do personagem (ADR-06). */
export const copyOnSheet = (inventory: readonly InventoryItem[] | undefined, entryId: string): InventoryItem | undefined =>
  inventory?.filter((item) => item.source === entryId).at(-1);
