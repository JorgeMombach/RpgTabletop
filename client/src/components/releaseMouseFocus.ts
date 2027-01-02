import type { MouseEvent } from "react";
import { clickFreesFocus } from "./focusRule";

/** Clique do mouse num seletor (`SegmentedControl`, em todos pelo tema): solta o foco do rádio, que senão segura as setas do mapa. */
export function releaseMouseFocus(event: MouseEvent<HTMLDivElement>) {
  const input = event.target;
  if (input instanceof HTMLInputElement && clickFreesFocus(event.detail, (selector) => input.closest(selector))) input.blur();
}
