import { create } from "zustand";
import type { MenuFocus } from "../map/TokenMenu";

/**
 * O que a busca Ctrl+K (B-32) pede ao mapa e que só ele sabe fazer, porque depende da visão de agora: enquadrar,
 * zoom, deslizar até um token ou efeito e abrir o menu do token escolhido. O BattleMap registra ao montar e tira ao desmontar.
 */
export interface MapBridge {
  fit(): void;
  zoom(factor: number): void;
  glideTo(combatantId: string): void;
  /** Leva a câmera até um efeito da cena (B-72). */
  glideToEffect(effectId: string): void;
  openTokenMenu(focus?: MenuFocus): void;
}

export const useMapBridge = create<{ bridge: MapBridge | null }>(() => ({ bridge: null }));

export function registerMapBridge(bridge: MapBridge | null) {
  useMapBridge.setState({ bridge });
}
