import { create } from "zustand";
import { SCENE_SEED_MAX, type SceneKind } from "@rpg/shared";

/**
 * Janela *Gerar cena* (B-35): aberta ou não e a semente da prévia. A semente é sorteada **junto** com a abertura, num
 * só `setState`: se fosse trocada depois (num efeito), a prévia seria gerada duas vezes a cada abertura, uma com a
 * semente antiga.
 */
export const useSceneGenOpen = create<{ open: boolean; seed: number; from: SceneSource | null; wanted: SceneKind | null }>(() => ({
  open: false,
  seed: 0,
  from: null,
  wanted: null,
}));

/** A cena nasce de um ponto do mapa do mundo (B-36): o tipo que combina com o lugar e o que fazer com ela pronta. */
export interface SceneSource {
  kind: SceneKind;
  created: (scene: { id: string; name: string; kind: SceneKind }) => Promise<void>;
}

export const randomSeed = () => Math.floor(Math.random() * (SCENE_SEED_MAX + 1));

/** Abre a janela já com um mapa novo (barra do Construir e busca Ctrl+K). */
export const openSceneGen = () => useSceneGenOpen.setState({ open: true, seed: randomSeed(), from: null, wanted: null });
/** Já no tipo que a pessoa procurou (busca Ctrl+K, B-101). */
export const openSceneGenAt = (wanted: SceneKind) => useSceneGenOpen.setState({ open: true, seed: randomSeed(), from: null, wanted });
export const openSceneGenFrom = (from: SceneSource) => useSceneGenOpen.setState({ open: true, seed: randomSeed(), from, wanted: null });
export const closeSceneGen = () => useSceneGenOpen.setState({ open: false });
/** *Variar*: outra semente, mesmas escolhas. */
export const rerollSceneSeed = () => useSceneGenOpen.setState({ seed: randomSeed() });
