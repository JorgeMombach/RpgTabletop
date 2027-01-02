/**
 * O que se fecha com Esc por cima do mapa: janelas, menus, janelinhas com o foco dentro e o relógio do céu. A janela entra
 * aqui porque pode sair da página no meio da tecla, e o mesmo Esc abriria o menu do jogo (B-110).
 */
const MENU = ".mantine-Modal-content, .token-menu, .mantine-Menu-dropdown, .mantine-Popover-dropdown:focus-within, .sky-clock.open";

/** Teclas Esc que já fecharam algo: quem ouve depois não acha mais o menu na tela. */
const used = new WeakSet<Event>();

/** Esc que só fecha o que está aberto por cima: não solta a seleção nem a ferramenta do mapa. */
export const closesMenu = (event: Event) => used.has(event);

/**
 * Este Esc já cancelou algo: ninguém depois o usa. Só parar a tecla não basta: com uma dica aberta ela segue adiante
 * (tipGuard.ts), e abriria o menu do jogo.
 */
export function spendEscape(event: Event) {
  used.add(event);
  event.stopPropagation();
}

/** Olha antes de todos (captura na janela), com o menu ainda na tela. `find` procura na página; quem chama passa os dois, para o teste. */
export function watchMenuEscape(page: EventTarget, find: (selector: string) => unknown) {
  page.addEventListener("keydown", (event) => "key" in event && event.key === "Escape" && find(MENU) && used.add(event), true);
}
