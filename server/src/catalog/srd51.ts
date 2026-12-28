// Monstros e magias do System Reference Document 5.1 (Wizards of the Coast LLC), sob CC BY 4.0
// (https://creativecommons.org/licenses/by/4.0/). Crédito na tela Sobre.
// Os dados vêm de srd51-entries.ts, gerado por scripts/srd51/build.mjs (traduções em scripts/srd51/translations.mjs),
// as magias (B-90), de srd51-spells.ts e srd51-spell-details.ts, gerados por scripts/srd51/spells.mjs,
// e os itens (B-100), de srd51-items.ts e srd51-item-details.ts, gerados por scripts/srd51/items.mjs.
import type { CatalogCollection, ItemDetails, SpellDetails } from "@rpg/shared";
import { SRD51_DETAILS } from "./srd51-details";
import { SRD51_ENTRIES } from "./srd51-entries";
import { SRD51_ITEM_DETAILS } from "./srd51-item-details";
import { SRD51_ITEMS } from "./srd51-items";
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

export const ITEM_CATALOG = SRD51_ITEMS;
const itemsById = new Map(ITEM_CATALOG.map((entry) => [entry.id, entry]));
export const catalogItem = (id: string) => itemsById.get(id);

/** Texto de um item (vazio quando não há o que ler além dos números); `null` se ele não existe. */
export const catalogItemDetails = (id: string): ItemDetails | null => (itemsById.has(id) ? (SRD51_ITEM_DETAILS[id] ?? {}) : null);
