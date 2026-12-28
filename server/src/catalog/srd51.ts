// Monstros e magias do System Reference Document 5.1 (Wizards of the Coast LLC), sob CC BY 4.0
// (https://creativecommons.org/licenses/by/4.0/). Crédito na tela Sobre.
// Os dados vêm de srd51-entries.ts, gerado por scripts/srd51/build.mjs (traduções em scripts/srd51/translations.mjs),
// as magias (B-90), de srd51-spells.ts e srd51-spell-details.ts, gerados por scripts/srd51/spells.mjs,
// e os itens (B-100), de srd51-items.ts e srd51-item-details.ts, gerados por scripts/srd51/items.mjs.
import { choiceOf, groupIdOf, versionOf, type CatalogCollection, type ItemDetails, type ItemEntry, type SpellDetails } from "@rpg/shared";
import { SRD51_DETAILS } from "./srd51-details";
import { SRD51_ENTRIES } from "./srd51-entries";
import { SRD51_ITEM_DETAILS } from "./srd51-item-details";
import { SRD51_ITEMS } from "./srd51-items";
import { SRD51_MAGIC_ITEM_DETAILS } from "./srd51-magic-item-details";
import { SRD51_MAGIC_ITEMS } from "./srd51-magic-items";
import { SRD51_SPELL_DETAILS } from "./srd51-spell-details";
import { SRD51_SPELLS } from "./srd51-spells";

export const SRD51: CatalogCollection = { id: "srd51", name: "SRD 5.1", entries: SRD51_ENTRIES };

/** Todas as coleções embutidas (o SRD 5.2 entra depois como outra). */
export const CATALOG = [SRD51];

export const catalogEntry = (id: string) => CATALOG.flatMap((c) => c.entries).find((e) => e.id === id);

/** Habilidades do monstro (fase C), nos três idiomas; `null` se ainda não tem o texto traduzido. */
export const catalogDetails = (id: string) => SRD51_DETAILS[id] ?? null;

export const SPELL_CATALOG = SRD51_SPELLS;
const spellsById = new Map(SPELL_CATALOG.map((entry) => [entry.id, entry]));
export const catalogSpell = (id: string) => spellsById.get(id);

/** Texto e dados de leitura de uma magia; `null` se ela não existe. */
export const catalogSpellDetails = (id: string): SpellDetails | null => (spellsById.has(id) ? SRD51_SPELL_DETAILS[id] : null);

export const ITEM_CATALOG: ItemEntry[] = [...SRD51_ITEMS, ...SRD51_MAGIC_ITEMS];
const itemsById = new Map(ITEM_CATALOG.map((entry) => [entry.id, entry]));

/** Um item pronto para copiar, pelo id; no mágico com versões, o id é o da versão ("srd:weapon-plus/2/longsword"). */
export function catalogItem(id: string): ItemEntry | undefined {
  const entry = itemsById.get(groupIdOf(id));
  const choice = entry && choiceOf(entry, id);
  return choice && versionOf(entry, choice, (commonId) => itemsById.get(commonId));
}
/** O id é de um item com versões, e nenhuma foi escolhida. */
export const needsVersion = (id: string): boolean => itemsById.has(id) && !catalogItem(id);

/** Texto de um item, pelo id dele ou de uma versão (vazio quando não há o que ler além dos números); `null` se ele não existe. */
export function catalogItemDetails(id: string): ItemDetails | null {
  if (!itemsById.has(id) && !catalogItem(id)) return null;
  const groupId = groupIdOf(id);
  return SRD51_ITEM_DETAILS[groupId] ?? SRD51_MAGIC_ITEM_DETAILS[groupId] ?? {};
}
