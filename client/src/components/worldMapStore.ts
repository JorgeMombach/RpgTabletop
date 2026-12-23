import { create } from "zustand";

/** Janela *Mapa do mundo* (B-36): aberta ou não e o mundo que o mestre escolheu (`null` = o da cena no mapa ou o que os jogadores veem). */
export const useWorldMapOpen = create<{ open: boolean; sceneId: string | null }>(() => ({ open: false, sceneId: null }));

export const openWorldMap = () => useWorldMapOpen.setState({ open: true, sceneId: null });
export const closeWorldMap = () => useWorldMapOpen.setState({ open: false });
export const pickWorldMap = (sceneId: string) => useWorldMapOpen.setState({ sceneId });
