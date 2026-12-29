import type { StoreyContent } from "@rpg/shared";
import type { Store } from "./store";

/**
 * O andar da cena aberta (B-88): mapa, peças e névoa. É o único caminho até eles no servidor
 * (`server/test/storey-path.test.ts` cobra). Ainda há um andar só, guardado em `battle`.
 */
export function storeyOf(store: Store): StoreyContent {
  return store.game.battle;
}

/** Os andares de todas as cenas, a aberta e as guardadas: para o que vale na sessão inteira (alguém que saiu da mesa). */
export function everyStorey(store: Store): StoreyContent[] {
  return [storeyOf(store), ...store.game.scenes.flatMap((scene) => scene.stored ?? [])];
}
