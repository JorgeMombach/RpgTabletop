import { randomUUID } from "node:crypto";
import {
  emptyFog,
  FIRST_STOREY_NAME,
  lightBand,
  type Combatant,
  type GameState,
  type GridPos,
  type SceneContent,
  type SceneWeather,
  type Storey,
  type StoreyContent,
  type StoreyPos,
  type WeatherState,
} from "@rpg/shared";
import type { Store } from "./store";

/**
 * O andar da cena aberta (B-88): mapa, peças e névoa. É o único caminho até eles no servidor
 * (`server/test/storey-path.test.ts` cobra). Por enquanto toda cena tem um andar só, o primeiro.
 */
export function storeyOf(store: Store): Storey {
  return entryStorey(store.game.battle);
}

/** O andar de entrada de uma cena, aberta ou guardada. */
export function entryStorey(scene: Pick<SceneContent, "storeys">): Storey {
  return scene.storeys[0];
}

/** Os andares de todas as cenas, a aberta e as guardadas: para o que vale na sessão inteira (alguém que saiu da mesa). */
export function everyStorey({ game }: { game: GameState }): Storey[] {
  return [game.battle, ...game.scenes.flatMap((scene) => scene.stored ?? [])].flatMap(({ storeys }) => storeys);
}

/** Andar sem nada além do mapa. */
export function emptyStorey(map: StoreyContent["map"], name = FIRST_STOREY_NAME): Storey {
  return {
    id: randomUUID(),
    name,
    map,
    effects: [],
    drawings: [],
    walls: [],
    torches: [],
    markers: [],
    zones: [],
    chests: [],
    props: [],
    bridges: [],
    ships: [],
    houses: [],
    stairs: [],
    currents: [],
    fog: emptyFog(),
  };
}

/** Põe o combatente numa casa do andar aberto, ou tira do mapa: quem está fora dele não tem andar. */
export function putAt(store: Store, combatant: Combatant, pos: GridPos | null) {
  combatant.pos = pos;
  if (pos) combatant.storeyId = storeyOf(store).id;
  else delete combatant.storeyId;
}

/** Devolve o aliado ao lugar em que estava quando a cena foi guardada; sem lugar, fica fora do mapa. */
export function putBack(ally: Combatant, place: StoreyPos | undefined) {
  if (place) {
    ally.pos = { col: place.col, row: place.row };
    ally.storeyId = place.storeyId;
  } else {
    ally.pos = null;
    delete ally.storeyId;
  }
}

/** O clima como se vê num andar: o da cena, com a luz do andar (o fechado não tem luz do dia, B-32). */
export function weatherAt(weather: SceneWeather, { indoor }: Pick<StoreyContent, "indoor">): WeatherState {
  return { ...weather, ...(indoor && { indoor }), light: lightBand(weather.minutes, weather.moon, indoor) };
}

/** O que a IA do mestre lê de uma cena (MCP): o andar de entrada, com o clima como se vê nele. */
export type StoreyScene = Storey & { weather: WeatherState };

export function entryScene(scene: SceneContent): StoreyScene {
  const storey = entryStorey(scene);
  return { ...storey, weather: weatherAt(scene.weather, storey) };
}

/** Só o que é da cena: o *lugar fechado* e a luz são do andar. */
export function sceneWeather({ indoor: _indoor, light: _light, ...weather }: WeatherState): SceneWeather {
  return weather;
}

/** Liga ou desliga o *lugar fechado* do andar. */
export function setIndoor(storey: StoreyContent, indoor: boolean | undefined) {
  if (indoor) storey.indoor = true;
  else delete storey.indoor;
}
