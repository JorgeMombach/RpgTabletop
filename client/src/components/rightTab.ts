import { create } from "zustand";

/**
 * Aba da coluna da direita no computador (B-104): o combatente e os dados, ou o chat e o log. Fora do componente para
 * quem leva a um painel (busca Ctrl+K, aviso de chat, tutorial) abrir a aba onde ele mora.
 */
export type RightTab = "sheet" | "log";

const PANEL_TAB: Record<string, RightTab> = { selected: "sheet", dice: "sheet", log: "log" };

export const useRightTab = create<{ tab: RightTab }>(() => ({ tab: "sheet" }));

export const showRightTab = (tab: RightTab) => useRightTab.setState({ tab });

/** Abre a aba onde mora o painel; painel de outra coluna não muda nada. */
export function showRightTabOf(anchor: string) {
  const tab = PANEL_TAB[anchor];
  if (tab) showRightTab(tab);
}
