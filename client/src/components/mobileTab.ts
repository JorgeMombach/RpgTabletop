import { create } from "zustand";

/**
 * Aba de baixo do celular (E23): fora do `MobileShell` para o tutorial (B-34) levar o jogador à aba do passo. No
 * computador ninguém lê, e trocar não faz nada. Guardada na aba do navegador, para recarregar no mesmo lugar.
 */
export const MOBILE_TABS = ["map", "sheet", "dice", "combat"] as const;
export type MobileTab = (typeof MOBILE_TABS)[number];

const TAB_KEY = "rpg.mobileTab";

const isMobileTab = (value: string | null): value is MobileTab => MOBILE_TABS.some((tab) => tab === value);

function readTab(): MobileTab {
  try {
    const stored = sessionStorage.getItem(TAB_KEY);
    return isMobileTab(stored) ? stored : "map";
  } catch {
    return "map";
  }
}

export const useMobileTab = create<{ tab: MobileTab }>(() => ({ tab: readTab() }));

export function showMobileTab(tab: MobileTab) {
  useMobileTab.setState({ tab });
  try {
    sessionStorage.setItem(TAB_KEY, tab);
  } catch {
    // ignora
  }
}
