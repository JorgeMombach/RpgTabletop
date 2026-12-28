import type { CatalogCollection, CatalogEntry, SpellEntry } from "@rpg/shared";
import { create } from "zustand";
import { localizeError } from "./i18n";
import { socket } from "./socket";

/**
 * As listas dos catálogos de monstros e de magias (só nome e números). Vêm do servidor uma vez por página, quando a
 * janela do catálogo ou a busca Ctrl+K precisa; o texto de cada ficha vem à parte, ao abrir.
 */
interface Catalogs {
  monsters: readonly CatalogEntry[] | null;
  spells: readonly SpellEntry[] | null;
  /** Um dos dois não chegou: a busca avisa, em vez de dizer que a coisa não existe. */
  failed: boolean;
}
export const useCatalogs = create<Catalogs>(() => ({ monsters: null, spells: null, failed: false }));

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

/** Os catálogos que esta pessoa pode ver, para a busca: monstros são só do mestre. */
export async function loadCatalogs(gm: boolean): Promise<void> {
  useCatalogs.setState({ failed: false });
  const answers = await Promise.allSettled([loadSpells(), ...(gm ? [loadMonsters()] : [])]);
  if (answers.some((answer) => answer.status === "rejected")) useCatalogs.setState({ failed: true });
}
