/** Janelas e janelinhas: nelas o foco fica, porque é ele que faz o Esc fechá-las. */
const KEEPS_FOCUS = "[role=dialog], .mantine-Popover-dropdown, .token-menu";

/**
 * O clique num seletor solta o foco? As setas do teclado também disparam `click`, mas com `detail` 0: nelas o foco fica,
 * para seguir trocando. `findAround` procura em volta do campo clicado (sem DOM aqui: testado no servidor).
 */
export function clickFreesFocus(detail: number, findAround: (selector: string) => unknown): boolean {
  return detail > 0 && !findAround(KEEPS_FOCUS);
}
