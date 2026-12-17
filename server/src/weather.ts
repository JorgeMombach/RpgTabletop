import { LIGHT_PRESETS, type WeatherState } from "@rpg/shared";

/** Sem clima, de dia (E26): começo da sessão e campo limpo. A hora é a da luz "Dia" de antes (B-31). */
export function defaultWeather(): WeatherState {
  const { minutes, moon } = LIGHT_PRESETS.day;
  return { kind: null, intensity: 0.6, wind: 0, minutes, moon, light: "day", startedAt: 0 };
}
