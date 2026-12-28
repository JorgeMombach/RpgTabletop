import type { CatalogCollection, CatalogEntry, ItemDetails, ItemEntry, SpellDetails, SpellEntry } from "@rpg/shared";
import { create } from "zustand";
import { localizeError } from "./i18n";
import { socket } from "./socket";

/**
 * As listas dos catálogos de monstros, de itens e de magias (só nome e números). Vêm do servidor uma vez por página, quando a
 * janela do catálogo ou a busca Ctrl+K precisa; o texto de cada ficha vem à parte, ao abrir.
 */
interface Catalogs {
  monsters: readonly CatalogEntry[] | null;
  items: readonly ItemEntry[] | null;
  spells: readonly SpellEntry[] | null;
  /** Um deles não chegou: a busca avisa, em vez de dizer que a coisa não existe. */
  failed: boolean;
}
export const useCatalogs = create<Catalogs>(() => ({ monsters: null, items: null, spells: null, failed: false }));

/** Pede uma vez só; se falhar, a próxima chamada tenta de novo. */
function once<List>(ask: () => Promise<List>, keep: (list: List) => void): () => Promise<List> {
  let asked: Promise<List> | null = null;
  return () => {
    asked ??= ask().then(
      (list) => {
        keep(list);
        return list;
      },
      (error: unknown) => {
        asked = null;
        throw error;
      },
    );
    return asked;
  };
}

export const loadMonsters = once<CatalogCollection[]>(
  async () => {
    const answer = await socket.timeout(10_000).emitWithAck("catalog:list");
    if (!answer.ok) throw new Error(localizeError(answer));
    return answer.collections;
  },
  (collections) => useCatalogs.setState({ monsters: collections.flatMap((collection) => collection.entries) }),
);

export const loadSpells = once<SpellEntry[]>(
  async () => {
    const answer = await socket.timeout(10_000).emitWithAck("catalog:spells");
    if (!answer.ok) throw new Error(localizeError(answer));
    return answer.spells;
  },
  (spells) => useCatalogs.setState({ spells }),
);

export const loadItems = once<ItemEntry[]>(
  async () => {
    const answer = await socket.timeout(10_000).emitWithAck("catalog:items");
    if (!answer.ok) throw new Error(localizeError(answer));
    return answer.items;
  },
  (items) => useCatalogs.setState({ items }),
);

/** O texto de cada magia ou item vem só quando se abre, uma vez por página; se falhar, a próxima abertura tenta de novo. */
function oncePerId<Details>(ask: (id: string) => Promise<Details>): (id: string) => Promise<Details> {
  const asked = new Map<string, Promise<Details>>();
  return (id) => {
    let loading = asked.get(id);
    if (!loading) {
      loading = ask(id).catch((error: unknown) => {
        asked.delete(id);
        throw error;
      });
      asked.set(id, loading);
    }
    return loading;
  };
}

export const loadSpellDetails = oncePerId<SpellDetails | null>(async (id) => {
  const answer = await socket.timeout(10_000).emitWithAck("catalog:spell", id);
  if (!answer.ok) throw new Error(localizeError(answer));
  return answer.details;
});

export const loadItemDetails = oncePerId<ItemDetails | null>(async (id) => {
  const answer = await socket.timeout(10_000).emitWithAck("catalog:item", id);
  if (!answer.ok) throw new Error(localizeError(answer));
  return answer.details;
});

/** Os catálogos que esta pessoa pode ver, para a busca: monstros são só do mestre. */
export async function loadCatalogs(gm: boolean): Promise<void> {
  useCatalogs.setState({ failed: false });
  const answers = await Promise.allSettled([loadSpells(), loadItems(), ...(gm ? [loadMonsters()] : [])]);
  if (answers.some((answer) => answer.status === "rejected")) useCatalogs.setState({ failed: true });
}
