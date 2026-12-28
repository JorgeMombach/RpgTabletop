import type { WorldClimate, WorldShape, WorldStyle } from "@rpg/shared";
import { create } from "zustand";
import { randomSeed } from "./sceneGenStore";

/** De onde vem o mundo novo: do gerador ou de uma imagem do mestre. */
export type WorldSource = "generated" | "picture";

/** Escolhas com que a janela já abre (busca Ctrl+K, B-101); as outras ficam como estavam. */
export interface WorldWanted {
  shape?: WorldShape;
  climate?: WorldClimate;
  style?: WorldStyle;
}
const NOTHING_WANTED: WorldWanted = {};

/** Janela *Novo mapa do mundo* (B-36): aberta ou não, de onde vem o mundo e a semente da prévia, sorteada junto com a abertura, como em *Gerar cena*. */
export const useWorldGenOpen = create<{ open: boolean; source: WorldSource; seed: number; wanted: WorldWanted }>(() => ({
  open: false,
  source: "generated",
  seed: 0,
  wanted: NOTHING_WANTED,
}));

/** Abre a janela já com um mundo novo (janela *Mapa do mundo* e busca Ctrl+K). */
export const openWorldGen = () => useWorldGenOpen.setState({ open: true, source: "generated", seed: randomSeed(), wanted: NOTHING_WANTED });
/** Já com o que a pessoa procurou na busca Ctrl+K. */
export const openWorldGenAt = (wanted: WorldWanted) => useWorldGenOpen.setState({ open: true, source: "generated", seed: randomSeed(), wanted });
/** A mesma janela, já em *Usar meu mapa* (busca Ctrl+K). */
export const openWorldImport = () => useWorldGenOpen.setState({ open: true, source: "picture", seed: randomSeed(), wanted: NOTHING_WANTED });
export const pickWorldSource = (source: WorldSource) => useWorldGenOpen.setState({ source });
export const closeWorldGen = () => useWorldGenOpen.setState({ open: false });
/** *Variar*: outra semente, mesmas escolhas. */
export const rerollWorldSeed = () => useWorldGenOpen.setState({ seed: randomSeed() });
