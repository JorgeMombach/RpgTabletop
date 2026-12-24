import { create } from "zustand";
import { randomSeed } from "./sceneGenStore";

/** De onde vem o mundo novo: do gerador ou de uma imagem do mestre. */
export type WorldSource = "generated" | "picture";

/** Janela *Novo mapa do mundo* (B-36): aberta ou não, de onde vem o mundo e a semente da prévia, sorteada junto com a abertura, como em *Gerar cena*. */
export const useWorldGenOpen = create<{ open: boolean; source: WorldSource; seed: number }>(() => ({ open: false, source: "generated", seed: 0 }));

/** Abre a janela já com um mundo novo (janela *Mapa do mundo* e busca Ctrl+K). */
export const openWorldGen = () => useWorldGenOpen.setState({ open: true, source: "generated", seed: randomSeed() });
/** A mesma janela, já em *Usar meu mapa* (busca Ctrl+K). */
export const openWorldImport = () => useWorldGenOpen.setState({ open: true, source: "picture", seed: randomSeed() });
export const pickWorldSource = (source: WorldSource) => useWorldGenOpen.setState({ source });
export const closeWorldGen = () => useWorldGenOpen.setState({ open: false });
/** *Variar*: outra semente, mesmas escolhas. */
export const rerollWorldSeed = () => useWorldGenOpen.setState({ seed: randomSeed() });
