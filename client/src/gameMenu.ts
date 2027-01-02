// Menu do jogo (B-110): o que se abre com Esc, pelo nome no topo ou pelo ☰ do celular. Aqui ficam o estado e as regras; a tela é o
// components/GameMenu.tsx.
import type { ClientState } from "@rpg/shared";
import { create } from "zustand";

/** As telas que abrem dentro do menu, no lugar da lista. */
export type MenuScreen = "copies" | "invite" | "settings" | "tours" | "keys" | "about";
export type MenuItem = MenuScreen | "continue" | "save" | "load" | "world" | "desktop" | "leave";

interface GameMenuState {
  open: boolean;
  screen: MenuScreen | null;
  /** Foi direto para a tela (`?`, busca, *Convidar*), sem passar pela lista: o Esc fecha em vez de voltar. */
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

/** Os itens de quem abre, na ordem da tela. `app`: app do mestre; `host`: há endereço de convite; `tours`: há trilha para o papel; `world`: há mapa do mundo para ver (no computador, ele tem botão no topo). */
export function menuItems({ gm, app, host, tours, world, mobile }: Record<"gm" | "app" | "host" | "tours" | "world" | "mobile", boolean>): MenuItem[] {
  const shown: [MenuItem, boolean][] = [
    ["continue", true],
    ["save", gm],
    ["load", gm],
    ["copies", gm && app],
    ["invite", gm && host],
    ["world", mobile && world],
    ["settings", true],
    ["tours", tours],
    ["keys", !mobile],
    ["desktop", mobile],
    ["about", true],
    ["leave", true],
  ];
  return shown.filter(([, visible]) => visible).map(([item]) => item);
}

/**
 * O menu só redesenha quando muda o que ele mostra: quem abre, convite, mapa do mundo, regras da mesa, rolagens e tempos.
 * Item novo que dependa do estado da mesa entra aqui, senão a tela fica velha.
 */
export function sameMenu({ state: before }: { state: ClientState }, { state: after }: { state: ClientState }): boolean {
  return (
    before.self.role === after.self.role &&
    before.self.name === after.self.name &&
    before.host === after.host &&
    before.worlds.length === after.worlds.length &&
    before.rules === after.rules &&
    before.battle.rolls.outside === after.battle.rolls.outside &&
    before.lootSeconds === after.lootSeconds &&
    before.turnSeconds === after.turnSeconds
  );
}
