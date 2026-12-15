/**
 * Onde cada painel do mestre mora (B-32, modos *Preparar* e *Jogar*): o modo e a aba. Dado puro, testado no servidor
 * (todo painel com `anchor` tem casa). Quem leva a um painel (busca Ctrl+K, cartão *Preparar a mesa*, atalho de
 * ferramenta) lê daqui, em vez de cada um saber a aba.
 */
export const GM_MODES = ["play", "prepare"] as const;
export type GmMode = (typeof GM_MODES)[number];

export const GM_TABS = ["combat", "scene", "maps", "bestiary", "table"] as const;
export type GmTab = (typeof GM_TABS)[number];

/** Abas de cada modo, na ordem da tela. */
export const MODE_TABS: Record<GmMode, readonly GmTab[]> = {
  play: ["combat", "scene"],
  prepare: ["maps", "bestiary", "table"],
};

export interface PanelHome {
  mode: GmMode;
  tab: GmTab;
}

/**
 * Casa de cada painel, pela âncora do `Panel`. *Tabelas* mora nos dois modos (rolar no jogo, editar na preparação):
 * vale a do modo aberto, senão a primeira.
 */
export const PANEL_HOMES: Record<string, readonly PanelHome[]> = {
  initiative: [{ mode: "play", tab: "combat" }],
  mobs: [{ mode: "play", tab: "combat" }],
  npcs: [{ mode: "play", tab: "combat" }],
  allies: [{ mode: "play", tab: "combat" }],
  effects: [{ mode: "play", tab: "combat" }],
  clock: [{ mode: "play", tab: "scene" }],
  weather: [{ mode: "play", tab: "scene" }],
  sound: [{ mode: "play", tab: "scene" }],
  handout: [{ mode: "play", tab: "scene" }],
  tables: [
    { mode: "play", tab: "scene" },
    { mode: "prepare", tab: "table" },
  ],
  players: [{ mode: "play", tab: "scene" }],
  scenes: [{ mode: "prepare", tab: "maps" }],
  build: [{ mode: "prepare", tab: "maps" }],
  map: [{ mode: "prepare", tab: "maps" }],
  bestiary: [{ mode: "prepare", tab: "bestiary" }],
  journal: [{ mode: "prepare", tab: "table" }],
  session: [{ mode: "prepare", tab: "table" }],
  invite: [{ mode: "prepare", tab: "table" }],
};

/** Onde abrir o painel: no modo aberto, se ele mora lá; senão, na primeira casa. Sem casa (painel de jogador): null. */
export function panelHome(anchor: string, mode: GmMode): PanelHome | null {
  const homes = PANEL_HOMES[anchor];
  if (!homes) return null;
  return homes.find((home) => home.mode === mode) ?? homes[0] ?? null;
}
