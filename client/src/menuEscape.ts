/** O que se fecha com Esc por cima do mapa: menus, janelinhas com o foco dentro e o relógio do céu. */
const MENU = ".mantine-Menu-dropdown, .mantine-Popover-dropdown:focus-within, .sky-clock.open";

/** Teclas Esc que já fecharam algo: quem ouve depois não acha mais o menu na tela. */
const used = new WeakSet<Event>();

/** Esc que só fecha o que está aberto por cima: não solta a seleção nem a ferramenta do mapa. */
export const closesMenu = (event: Event) => used.has(event);

/** Olha antes de todos (captura na janela), com o menu ainda na tela. `find` procura na página; quem chama passa os dois, para o teste. */
export function watchMenuEscape(page: EventTarget, find: (selector: string) => unknown) {
  page.addEventListener("keydown", (event) => "key" in event && event.key === "Escape" && find(MENU) && used.add(event), true);
}
