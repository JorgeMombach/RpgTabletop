// Calendário e hora do jogo (Passo 15): o mestre liga, acerta e avança ("Dia 3, 14:00"); todos veem.
// Com "a luz acompanha a hora", a hora do dia da cena (e a luz) segue o relógio, e girar o relógio da cena move a hora
// do jogo (B-31, em weather.ts). Só registro: nada mais muda sozinho (ADR-06).
import { LIMITS, lightBand, type GameClock } from "@rpg/shared";
import type { Store } from "../store";
import { fail, requireInt } from "../validate";
import { requireGm } from "./combatants";
import { logSystem } from "./dice";
import type { HandlerMap } from "./types";

const DAY = 24 * 60;

export const clockTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** Hora do arquivo de sessão ou do mestre, conferida. */
export function parseClock(raw: unknown): GameClock | null {
  if (raw === null || raw === undefined) return null;
  const c = raw as Record<string, unknown>;
  const day = requireInt(c.day, "Dia", 1, LIMITS.clockDay);
  const minutes = requireInt(c.minutes, "Hora", 0, DAY - 1);
  return { day, minutes, ...(c.lightFollows === true && { lightFollows: true }) };
}

/** Com a luz acompanhando, põe na cena ativa a hora do jogo (também ao trocar de cena); a lua fica a da cena. */
export function syncLight(store: Store) {
  const clock = store.game.clock;
  if (!clock?.lightFollows) return;
  const weather = store.game.battle.weather;
  weather.minutes = clock.minutes;
  weather.light = lightBand(weather.minutes, weather.moon);
}

export const clockHandlers: HandlerMap = {
  "clock:set": (store, player, payload) => {
    requireGm(player);
    store.game.clock = parseClock(payload?.clock);
    syncLight(store);
  },

  "clock:advance": (store, player, payload) => {
    requireGm(player);
    const minutes = requireInt(payload?.minutes, "Minutos", 1, LIMITS.clockAdvance);
    const clock = store.game.clock ?? fail("Ligue a hora do jogo antes de avançar.");
    const total = clock.minutes + minutes;
    clock.day = Math.min(clock.day + Math.floor(total / DAY), LIMITS.clockDay);
    clock.minutes = total % DAY;
    syncLight(store);
    logSystem(store, "Agora é dia {day}, {time}.", { day: clock.day, time: clockTime(clock.minutes) });
  },
};
