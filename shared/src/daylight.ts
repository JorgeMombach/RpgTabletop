import type { LightId } from "./types";

/**
 * Hora do dia da cena (B-31, docs/design/hora-clima-teste.html): a luz do mapa é contínua pela hora; a faixa (`LightId`)
 * sai da hora e da lua e é o que o servidor usa para o alcance da visão na névoa (a regra não muda, ADR-06).
 */

/** Minutos de um dia. */
export const DAY_MINUTES = 24 * 60;

/**
 * Faixa de luz da hora: dia das 7h às 18h; entardecer das 5h às 7h e das 18h às 20h; no resto, luar ou noite pela lua.
 * Cena fechada (B-32): sempre noite, a qualquer hora.
 */
export function lightBand(minutes: number, moon: boolean, indoor = false): LightId {
  if (indoor) return "night";
  const hour = minutes / 60;
  if (hour >= 7 && hour < 18) return "day";
  if ((hour >= 5 && hour < 7) || (hour >= 18 && hour < 20)) return "dusk";
  return moon ? "moon" : "night";
}

/**
 * Hora e lua de cada luz de antes (arquivo de sessão antigo e `weather:set` com `light`): a hora em que a luz contínua é
 * igual à luz daquele nome.
 */
export const LIGHT_PRESETS: Record<LightId, { minutes: number; moon: boolean }> = {
  day: { minutes: 15 * 60 + 30, moon: false },
  dusk: { minutes: 18 * 60 + 30, moon: false },
  night: { minutes: 22 * 60, moon: false },
  moon: { minutes: 22 * 60, moon: true },
};
