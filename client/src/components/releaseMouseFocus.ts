import type { MouseEvent } from "react";

/**
 * Clique do mouse num seletor (`SegmentedControl`): solta o foco do rádio, que senão segura as teclas do mapa.
 * As setas do teclado também disparam `click`, mas com `detail` 0: nelas o foco fica, para seguir trocando.
 */
export function releaseMouseFocus(event: MouseEvent<HTMLDivElement>) {
  if (event.detail > 0 && event.target instanceof HTMLInputElement) event.target.blur();
}
