import type { MessageKey } from "./i18n/pt-BR";

/**
 * Disposição da tela no computador (ADR-32): `columns` = painéis fixos dos dois lados; `open` = o mapa na tela toda, com os
 * painéis por cima. Só dado, sem React nem DOM. É outra coisa que o `layout.ts`, que decide entre celular e computador.
 */
export const SCREEN_LAYOUTS = ["columns", "open"] as const;
export type ScreenLayout = (typeof SCREEN_LAYOUTS)[number];

export const DEFAULT_SCREEN_LAYOUT: ScreenLayout = "columns";

export const SCREEN_LAYOUT_LABEL: Record<ScreenLayout, MessageKey> = {
  columns: "settings.layoutColumns",
  open: "settings.layoutOpen",
};

export const SCREEN_LAYOUT_HINT: Record<ScreenLayout, MessageKey> = {
  columns: "settings.layoutColumnsHint",
  open: "settings.layoutOpenHint",
};

/** O que veio do navegador: desconhecido vira o padrão. */
export function parseScreenLayout(value: unknown): ScreenLayout {
  return SCREEN_LAYOUTS.find((id) => id === value) ?? DEFAULT_SCREEN_LAYOUT;
}
