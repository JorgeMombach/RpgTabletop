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

/** Até quantos minutos de diferença a luz do mapa troca na hora, sem a troca suave (B-38). */
export const SMALL_CLOCK_STEP_MINUTES = 45;

/**
 * Passo pequeno do relógio (girar o relógio do céu, rolar o mouse nele): a luz troca na hora. A troca suave redesenha
 * o chão inteiro por meio segundo, e passos seguidos a mantinham ligada o tempo todo (30 fps no giro). Salto grande
 * (*Passar 8 h*, outra cena) continua suave. Conta a volta da meia-noite (23h50 → 0h10 são 20 min).
 */
export function smallClockStep(fromMinutes: number, toMinutes: number): boolean {
  const difference = Math.abs(toMinutes - fromMinutes) % DAY_MINUTES;
  return Math.min(difference, DAY_MINUTES - difference) <= SMALL_CLOCK_STEP_MINUTES;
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
