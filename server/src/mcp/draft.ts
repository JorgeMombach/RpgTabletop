import { randomUUID } from "node:crypto";
import type { ActionName, ActionPayloads, Storey, StoredScene, WeatherState } from "@rpg/shared";
import { applyAction } from "../actions/apply";
import { storeActive } from "../actions/scenes";
import { Store, type ServerPlayer } from "../store";
import { storeyOf, weatherAt } from "../storey";
import { refuse } from "./refuse";

/**
 * Cena de rascunho (B-69, ADR-29): as ações do app só mexem na cena aberta na mesa. Aqui elas rodam numa `Store`
 * temporária, que tem só a cópia de uma cena: a mesma validação e os mesmos limites, sem encostar na mesa.
 */
export interface SceneDraft {
  /** Como o andar de entrada e o clima estão agora no rascunho; só para ler: quem muda é `act`. */
  readonly storey: Readonly<Storey>;
  readonly weather: Readonly<WeatherState>;
  /** Uma ação do app. Devolve os ids do que criou; recusada, lança a mensagem do app e não muda nada. */
  act<Name extends ActionName>(name: Name, payload: ActionPayloads[Name]): string[];
}

/** Quem assina as ações da IA: tem o papel de mestre, mas não está na mesa nem na lista de jogadores. */
export function aiPlayer(): ServerPlayer {
  return { id: randomUUID(), name: "IA", role: "gm", token: randomUUID(), sockets: new Set() };
}

/** Roda `edit` numa cópia de `content` e devolve o conteúdo novo. Se `edit` lançar, nada valeu: `content` nunca muda. */
export function editDraft(content: StoredScene, edit: (draft: SceneDraft) => void): StoredScene {
  const store = new Store(0);
  const player = aiPlayer();
  const { allyPos, ...scene } = structuredClone(content);
  Object.assign(store.game.battle, scene);
  edit({
    get storey() {
      return storeyOf(store, player);
    },
    get weather() {
      return weatherAt(store.game.battle.weather, storeyOf(store, player));
    },
    act(name, payload) {
      const result = applyAction(store, player, name, payload);
      return result.ok ? (result.ids ?? []) : refuse(result.error);
    },
  });
  // onde os aliados estavam é da mesa: volta como veio
  return { ...storeActive(store), allyPos };
}
