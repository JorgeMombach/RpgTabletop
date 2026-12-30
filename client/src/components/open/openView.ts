import { create } from "zustand";
import { isMobileLayoutNow } from "../../layout";
import { useApp } from "../../store";
import { GM_TABS, PANEL_HOMES, type GmTab } from "../gmLayout";

/*
 * Mapa aberto (ADR-32): o que está à vista por cima do mapa. Fora dos componentes, para a busca Ctrl+K, os avisos e os
 * tutoriais abrirem a gaveta do painel que procuram.
 */

/** Gavetas: as abas do mestre, *Grupo* (só o jogador) e a conversa. */
export type Drawer = GmTab | "party" | "chat";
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

/** Em que gaveta mora o painel. */
function drawerOf(anchor: string, gm: boolean, now: Drawer | null): Drawer | null {
  if (anchor === "log") return "chat";
  if (!gm) return anchor === "allies" || anchor === "players" ? "party" : anchor === "initiative" || anchor === "effects" ? "combat" : null;
  const homes = PANEL_HOMES[anchor] ?? [];
  return (homes.find((home) => home.tab === now) ?? homes[0])?.tab ?? null;
}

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
