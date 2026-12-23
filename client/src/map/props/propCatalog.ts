import type { PropKind } from "@rpg/shared";
import { create } from "zustand";
import { addRecentProp, readPropCatalog, type PropCatalog, type PropCategory } from "./propCategories";

/** Categoria aberta e *Usados há pouco* do painel Objetos (B-76): de cada navegador, fora do jogo e do arquivo de sessão. */
const CATALOG_KEY = "rpg.propCatalog";

function readSaved(): PropCatalog {
  try {
    return readPropCatalog(localStorage.getItem(CATALOG_KEY));
  } catch {
    return readPropCatalog(null);
  }
}

/** `query`: o texto da busca do painel (não fica guardado). */
export const usePropCatalog = create<PropCatalog & { query: string }>(() => ({ ...readSaved(), query: "" }));

function saveCatalog(change: Partial<PropCatalog>) {
  usePropCatalog.setState(change);
  const { category, recent } = usePropCatalog.getState();
  try {
    localStorage.setItem(CATALOG_KEY, JSON.stringify({ category, recent }));
  } catch {
    // sem armazenamento (aba anônima…): vale só nesta aba
  }
}

export function openPropCategory(category: PropCategory) {
  if (usePropCatalog.getState().category !== category) saveCatalog({ category });
}

export function searchProps(query: string) {
  usePropCatalog.setState({ query });
}

/** Um objeto foi posto no mapa. */
export function rememberProp(kind: PropKind) {
  const { recent } = usePropCatalog.getState();
  const next = addRecentProp(recent, kind);
  if (next !== recent) saveCatalog({ recent: next });
}
