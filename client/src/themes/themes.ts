import type { MessageKey } from "../i18n/pt-BR";

/**
 * Temas da interface (B-106, ADR-31): só dado, sem React nem DOM. Os valores de cada um ficam em `themes.css`, no
 * `data-theme` do <html>. Tema novo: um nome aqui, os textos, um bloco no CSS e, se quiser, um medalhão em `medals.tsx`.
 */
export const THEME_IDS = ["forja", "astrolabio", "biombo", "grimorio"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const DEFAULT_THEME: ThemeId = "forja";

export const THEME_LABEL: Record<ThemeId, MessageKey> = {
  forja: "theme.forja",
  astrolabio: "theme.astrolabio",
  biombo: "theme.biombo",
  grimorio: "theme.grimorio",
};

export const THEME_HINT: Record<ThemeId, MessageKey> = {
  forja: "theme.forjaHint",
  astrolabio: "theme.astrolabioHint",
  biombo: "theme.biomboHint",
  grimorio: "theme.grimorioHint",
};

/** O que veio do navegador: desconhecido (de outra versão, mexido à mão) vira o padrão. */
export function parseTheme(value: unknown): ThemeId {
  return THEME_IDS.find((id) => id === value) ?? DEFAULT_THEME;
}
