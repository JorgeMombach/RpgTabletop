import { create } from "zustand";
import { randomSeed } from "./sceneGenStore";

/** Janela *Gerar mundo* (B-36): aberta ou não e a semente da prévia, sorteada junto com a abertura, como em *Gerar cena*. */
export const useWorldGenOpen = create<{ open: boolean; seed: number }>(() => ({ open: false, seed: 0 }));

/** Abre a janela já com um mundo novo (barra do Construir e busca Ctrl+K). */
export const openWorldGen = () => useWorldGenOpen.setState({ open: true, seed: randomSeed() });
export const closeWorldGen = () => useWorldGenOpen.setState({ open: false });
/** *Variar*: outra semente, mesmas escolhas. */
export const rerollWorldSeed = () => useWorldGenOpen.setState({ seed: randomSeed() });
