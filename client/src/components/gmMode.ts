import { create } from "zustand";
import { flashPanel } from "./Panel";
import { inOpenLayout, openDrawerOf, setDrawer } from "./open/openView";
import { GM_MODES, GM_TABS, MODE_TABS, panelHome, type GmMode, type GmTab } from "./gmLayout";

/*
 * Estado do modo do mestre (B-32), fora de GmTabs: o mapa (barra de construir, martelo) lê o modo sem puxar a
 * coluna inteira, e a busca e o cartão *Preparar a mesa* levam aos painéis por aqui.
 */

const MODE_KEY = "rpg.gmMode";
const TABS_KEY = "rpg.gmTabs";

interface GmView {
  mode: GmMode;
  /** Aba aberta em cada modo: voltar a um modo volta à aba de antes. */
  tabs: Record<GmMode, GmTab>;
  /** A vez mudou com o mestre fora da aba Combate: um ponto avisa (na aba, ou no *Jogar* do seletor). */
  turnDot: boolean;
}

function readView(): GmView {
  const tabs: Record<GmMode, GmTab> = { play: MODE_TABS.play[0] ?? "combat", prepare: MODE_TABS.prepare[0] ?? "maps" };
  let mode: GmMode = "play";
  try {
    const storedMode = localStorage.getItem(MODE_KEY);
    mode = GM_MODES.find((m) => m === storedMode) ?? "play";
    const storedTabs: unknown = JSON.parse(localStorage.getItem(TABS_KEY) ?? "{}");
    if (storedTabs && typeof storedTabs === "object") {
      for (const m of GM_MODES) {
        const value: unknown = Reflect.get(storedTabs, m);
        const tab = GM_TABS.find((candidate) => candidate === value);
        if (tab && MODE_TABS[m].includes(tab)) tabs[m] = tab;
      }
    }
  } catch {
    // sem armazenamento ou valor quebrado: o padrão
  }
  return { mode, tabs, turnDot: false };
}

/**
 * Modo e aba do mestre (B-32): *Jogar* (Combate, Cena) e *Preparar* (Cenas e mapa, Bestiário, Mesa). Fora do componente:
 * o seletor do topo, a busca Ctrl+K e o cartão *Preparar a mesa* mudam daqui. Guardado neste navegador; para os
 * jogadores nada muda.
 */
export const useGmView = create<GmView>(() => readView());

function saveView({ mode, tabs }: GmView) {
  try {
    localStorage.setItem(MODE_KEY, mode);
    localStorage.setItem(TABS_KEY, JSON.stringify(tabs));
  } catch {
    // sem armazenamento: vale só nesta aba
  }
}

/** Troca o modo e/ou a aba (sem aba: a última aberta naquele modo). */
export function showGm(mode: GmMode, tab: GmTab = useGmView.getState().tabs[mode]) {
  const view = useGmView.getState();
  const next: GmView = { mode, tabs: { ...view.tabs, [mode]: tab }, turnDot: view.turnDot && !(mode === "play" && tab === "combat") };
  useGmView.setState(next);
  saveView(next);
}

export function setGmMode(mode: GmMode) {
  showGm(mode);
  // Mapa aberto: preparar é com os painéis à mão; jogar é com o mapa livre.
  if (inOpenLayout()) setDrawer(mode === "prepare" ? useGmView.getState().tabs.prepare : null);
}

export const useGmMode = () => useGmView((view) => view.mode);
export const currentGmMode = () => useGmView.getState().mode;

/** Só troca o modo e a aba para onde o painel mora (sem casa: não muda nada e devolve `null`). */
export function showPanelHome(anchor: string) {
  const home = panelHome(anchor, useGmView.getState().mode);
  // No mapa aberto as gavetas valem nos dois modos: só os painéis do jogo trocam o modo (a barra e a vez moram nele).
  if (inOpenLayout()) {
    if (home?.mode === "play") showGm("play", home.tab);
    openDrawerOf(anchor);
  } else if (home) showGm(home.mode, home.tab);
  return home;
}

/** Leva ao painel (`anchor` do Panel): troca o modo e a aba onde ele mora, e faz ele piscar. */
export function openGmPanel(anchor: string) {
  const home = showPanelHome(anchor);
  // Espera a aba nova aparecer.
  window.setTimeout(() => flashPanel(anchor), home ? 60 : 0);
}
