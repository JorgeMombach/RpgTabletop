import { create } from "zustand";
import { isMobileLayoutNow } from "../../layout";
import { useApp } from "../../store";
import { GM_TABS, type GmTab } from "../gmLayout";
import { drawerOf, type Drawer } from "./drawers";

/*
 * Mapa aberto (ADR-32): o que está à vista por cima do mapa. Fora dos componentes, para a busca Ctrl+K, os avisos e os
 * tutoriais abrirem a gaveta do painel que procuram.
 */

/** *Combate* do mestre: a ordem de quem luta, ou o elenco (criar, esconder, descansar). */
export type CombatView = "fight" | "cast";

interface OpenView {
  drawer: Drawer | null;
  combatView: CombatView;
  /** No *Preparar* a barra dos dados fica recolhida num botão. */
  dice: boolean;
}

export const useOpenView = create<OpenView>(() => ({ drawer: null, combatView: "fight", dice: false }));

export const setDrawer = (drawer: Drawer | null) => useOpenView.setState({ drawer });

/** Esta tela está no mapa aberto agora? (o celular do jogador tem a dele) */
export function inOpenLayout(): boolean {
  const { screenLayout, state } = useApp.getState();
  return screenLayout === "open" && !isMobileLayoutNow(state?.self.role === "gm");
}

const CAST_PANELS = ["mobs", "npcs", "allies"];

/** Abre a gaveta do painel (ou a barra dos dados). Fora do mapa aberto, nada. */
export function openDrawerOf(anchor: string) {
  if (!inOpenLayout()) return;
  if (anchor === "dice") return useOpenView.setState({ dice: true });
  const gm = useApp.getState().state?.self.role === "gm";
  const drawer = drawerOf(anchor, gm, useOpenView.getState().drawer);
  if (!drawer) return;
  useOpenView.setState({ drawer, ...(drawer === "combat" && gm && { combatView: CAST_PANELS.includes(anchor) ? "cast" : "fight" }) });
}

export const isGmTab = (drawer: Drawer | null): drawer is GmTab => GM_TABS.some((tab) => tab === drawer);
