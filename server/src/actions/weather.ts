import { DAY_MINUTES, LIGHT_PRESETS, LIGHTS, LIMITS, WEATHERS, lightBand, type LightId, type WeatherId, type WeatherState } from "@rpg/shared";
import { fail, requireInt, requireNumber } from "../validate";
import { defaultWeather } from "../weather";
import { sceneWeather, setIndoor, storeyOf, weatherAt } from "../storey";
import { requireGm } from "./combatants";
import { followWeatherSound } from "./sound";
import type { HandlerMap } from "./types";

function weatherKind(raw: unknown): WeatherId | null {
  if (raw === null) return null;
  return typeof raw === "string" && raw in WEATHERS ? (raw as WeatherId) : fail("Clima desconhecido.");
}

function lightOf(raw: unknown): LightId {
  return typeof raw === "string" && raw in LIGHTS ? (raw as LightId) : fail("Luz desconhecida.");
}

const minutesOf = (raw: unknown) => requireInt(raw, "Hora", 0, DAY_MINUTES - 1);
const moonOf = (raw: unknown) => (typeof raw === "boolean" ? raw : fail("Lua desconhecida."));
const indoorOf = (raw: unknown) => (typeof raw === "boolean" ? raw : fail("Cena fechada inválida."));

/** Clima vindo de arquivo de sessão (E18); arquivo antigo, sem clima, começa sem nenhum; sem hora (antes do B-31), a da luz. */
export function weatherFromFile(raw: unknown): WeatherState {
  if (raw === undefined) return defaultWeather();
  const w = (raw ?? {}) as Record<string, unknown>;
  const preset = w.minutes === undefined ? LIGHT_PRESETS[lightOf(w.light)] : null;
  const minutes = preset ? preset.minutes : minutesOf(w.minutes);
  const moon = preset ? preset.moon : moonOf(w.moon);
  const indoor = w.indoor === undefined ? false : indoorOf(w.indoor);
  return {
    kind: weatherKind(w.kind),
    intensity: requireNumber(w.intensity, "Intensidade do clima", LIMITS.weatherIntensity.min, LIMITS.weatherIntensity.max),
    wind: requireNumber(w.wind, "Vento", LIMITS.weatherWind.min, LIMITS.weatherWind.max),
    minutes,
    moon,
    ...(indoor && { indoor: true as const }),
    light: lightBand(minutes, moon, indoor),
    startedAt: typeof w.startedAt === "number" && Number.isFinite(w.startedAt) ? w.startedAt : 0,
  };
}

export const weatherHandlers: HandlerMap = {
  // Clima e hora do dia do mapa (E26, B-31): só o mestre muda; todos veem igual.
  "weather:set": (store, player, payload) => {
    requireGm(player);
    const { battle } = store.game;
    const storey = storeyOf(store, player);
    const next = weatherAt(battle.weather, storey);
    if (payload?.kind !== undefined) next.kind = weatherKind(payload.kind);
    if (payload?.intensity !== undefined) {
      next.intensity = requireNumber(payload.intensity, "Intensidade", LIMITS.weatherIntensity.min, LIMITS.weatherIntensity.max);
    }
    if (payload?.wind !== undefined) next.wind = Math.round(requireNumber(payload.wind, "Vento", LIMITS.weatherWind.min, LIMITS.weatherWind.max));
    if (payload?.light !== undefined) Object.assign(next, LIGHT_PRESETS[lightOf(payload.light)]);
    if (payload?.minutes !== undefined) next.minutes = minutesOf(payload.minutes);
    if (payload?.moon !== undefined) next.moon = moonOf(payload.moon);
    if (payload?.indoor === true) next.indoor = true;
    else if (payload?.indoor !== undefined && !indoorOf(payload.indoor)) delete next.indoor;
    // Clima novo: relâmpagos com semente nova (a mesma para todos); o som do clima acompanha (B-53).
    if (next.kind !== battle.weather.kind) {
      next.startedAt = Date.now();
      followWeatherSound(store, battle.weather.kind, next.kind);
    }
    // Relógio único (B-32): girar o relógio do céu move a hora do jogo (no mesmo dia).
    store.game.clock.minutes = next.minutes;
    battle.weather = sceneWeather(next);
    setIndoor(storey, next.indoor);
  },
};
