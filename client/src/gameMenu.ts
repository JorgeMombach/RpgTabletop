// Menu do jogo (B-110): o que se abre com Esc ou pelo nome, no topo. Aqui ficam o estado e as regras; a tela é o
// components/GameMenu.tsx.
import { create } from "zustand";

/** As telas que abrem dentro do menu, no lugar da lista. */
export type MenuScreen = "copies" | "invite" | "settings" | "tours" | "keys" | "about";
export type MenuItem = MenuScreen | "continue" | "save" | "load" | "leave";

interface GameMenuState {
  open: boolean;
  screen: MenuScreen | null;
  /** Foi direto para a tela (engrenagem, `?`, busca), sem passar pela lista: o Esc fecha em vez de voltar. */
  direct: boolean;
}

export const useGameMenu = create<GameMenuState>(() => ({ open: false, screen: null, direct: false }));

export function openGameMenu(screen: MenuScreen | null = null) {
  useGameMenu.setState((menu) => ({ open: true, screen, direct: menu.open ? menu.direct : screen !== null }));
}

// A tela continua a mesma enquanto a janela some: trocá-la aqui mostraria a lista num piscar.
export const closeGameMenu = () => useGameMenu.setState({ open: false });

export const backToMenu = () => useGameMenu.setState({ screen: null, direct: false });

/** Esc com o menu aberto: da tela para a lista; da lista (ou de quem foi direto à tela), fecha. */
export function escapeGameMenu() {
  const { screen, direct } = useGameMenu.getState();
  if (screen && !direct) backToMenu();
  else closeGameMenu();
}

/** O que há para o Esc cancelar no mapa. */
export interface EscapeScene {
  aiming: boolean;
  tool: string;
  /** Pôr alguém no mapa ou levar o grupo: esperando o clique na casa. */
  waitingClick: boolean;
  selected: boolean;
}

/** Um Esc, um passo: primeiro o que a pessoa está fazendo; sem nada para cancelar, o menu. */
export function escapeStep({ aiming, tool, waitingClick, selected }: EscapeScene): "aim" | "tool" | "waiting" | "selection" | "menu" {
  if (aiming) return "aim";
  if (tool !== "move") return "tool";
  if (waitingClick) return "waiting";
  return selected ? "selection" : "menu";
}

/** Os itens de quem abre, na ordem da tela. `app`: app do mestre; `host`: há endereço de convite; `tours`: há trilha para o papel. */
export function menuItems({ gm, app, host, tours, mobile }: Record<"gm" | "app" | "host" | "tours" | "mobile", boolean>): MenuItem[] {
  const shown: [MenuItem, boolean][] = [
    ["continue", true],
    ["save", gm],
    ["load", gm],
    ["copies", gm && app],
    ["invite", gm && host],
    ["settings", true],
    ["tours", tours],
    ["keys", !mobile],
    ["about", true],
    ["leave", true],
  ];
  return shown.filter(([, visible]) => visible).map(([item]) => item);
}
