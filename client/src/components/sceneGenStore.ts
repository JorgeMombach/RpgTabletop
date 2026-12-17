import { create } from "zustand";
import { SCENE_SEED_MAX } from "@rpg/shared";

/**
 * Janela *Gerar cena* (B-35): aberta ou não e a semente da prévia. A semente é sorteada **junto** com a abertura, num
 * só `setState`: se fosse trocada depois (num efeito), a prévia seria gerada duas vezes a cada abertura, uma com a
 * semente antiga.
 */
export const useSceneGenOpen = create<{ open: boolean; seed: number }>(() => ({
  open: false,
  seed: 0,
}));

export const randomSeed = () => Math.floor(Math.random() * (SCENE_SEED_MAX + 1));

/** Abre a janela já com um mapa novo (barra do Construir e busca Ctrl+K). */
export const openSceneGen = () => useSceneGenOpen.setState({ open: true, seed: randomSeed() });
export const closeSceneGen = () => useSceneGenOpen.setState({ open: false });
/** *Variar*: outra semente, mesmas escolhas. */
export const rerollSceneSeed = () => useSceneGenOpen.setState({ seed: randomSeed() });
