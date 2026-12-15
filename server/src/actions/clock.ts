// Calendário e hora do jogo (Passo 15): o mestre acerta e avança ("Dia 3, 14:00"); o topo da mesa mostra se ele quiser.
// Relógio único (B-32): esta é a hora da luz de todas as cenas; girar o relógio do céu muda esta hora (em weather.ts).
// Só registro: nada mais muda sozinho (ADR-06).
import { LIGHT_PRESETS, LIMITS, lightBand, type GameClock } from "@rpg/shared";
import type { Store } from "../store";
import { fail, requireInt } from "../validate";
import { requireGm } from "./combatants";
import { logSystem } from "./dice";
import type { HandlerMap } from "./types";

const DAY = 24 * 60;

export const clockTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** Começo da sessão: dia 1, na hora do clima padrão (a luz "Dia" de antes), sem aparecer no topo. */
export const defaultClock = (): GameClock => ({ day: 1, minutes: LIGHT_PRESETS.day.minutes, shown: false });

/**
 * Hora do arquivo de sessão ou do mestre, conferida. Arquivo de antes do relógio único: `null` (hora desligada) devolve
 * `null` (quem lê decide a hora); hora ligada, sem `shown`, aparecia no topo, então continua aparecendo.
 */
export function parseClock(raw: unknown): GameClock | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "object") fail("Hora do jogo inválida.");
  const day = requireInt(Reflect.get(raw, "day"), "Dia", 1, LIMITS.clockDay);
  const minutes = requireInt(Reflect.get(raw, "minutes"), "Hora", 0, DAY - 1);
  const shown = Reflect.get(raw, "shown");
  if (shown !== undefined && typeof shown !== "boolean") fail("Hora do jogo inválida.");
  return { day, minutes, shown: shown ?? true };
}

/** Põe a hora do jogo na cena ativa (ao mudar a hora, ao abrir a cena e ao carregar o arquivo); a lua fica a da cena. */
export function syncLight(store: Store) {
  const weather = store.game.battle.weather;
  weather.minutes = store.game.clock.minutes;
  weather.light = lightBand(weather.minutes, weather.moon, weather.indoor);
}

export const clockHandlers: HandlerMap = {
  "clock:set": (store, player, payload) => {
    requireGm(player);
    store.game.clock = parseClock(payload?.clock) ?? fail("Hora do jogo inválida.");
    syncLight(store);
  },

  "clock:advance": (store, player, payload) => {
    requireGm(player);
    const minutes = requireInt(payload?.minutes, "Minutos", 1, LIMITS.clockAdvance);
    const clock = store.game.clock;
    const total = clock.minutes + minutes;
    clock.day = Math.min(clock.day + Math.floor(total / DAY), LIMITS.clockDay);
    clock.minutes = total % DAY;
    syncLight(store);
    logSystem(store, "Agora é dia {day}, {time}.", { day: clock.day, time: clockTime(clock.minutes) });
  },
};
