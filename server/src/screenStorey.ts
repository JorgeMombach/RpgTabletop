import { groupRange, type Combatant, type Storey } from "@rpg/shared";
import { allCombatants } from "./combat";
import type { Store } from "./store";
import { entryStorey, homeOf, onStorey, storeyById, storeyOf } from "./storey";
import { outOfFog } from "./view";

/**
 * O andar que os telões mostram (B-88): ninguém escolhe. Em combate, o de quem está na vez, se a mesa puder ver essa pessoa;
 * fora dele, o que tem mais personagens. Na dúvida, fica onde estava. Vale até a próxima conta, então todos os telões
 * mostram o mesmo, e o que abrir depois também. Roda antes de cada envio, com a visão de cada andar já em dia.
 */
export function settleScreens(store: Store) {
  const { battle } = store.game;
  const current = storeyById(store, store.screenStoreyId) ?? entryStorey(battle);
  if (battle.storeys.length === 1) store.screenStoreyId = current.id;
  else store.screenStoreyId = ((battle.combat.active ? storeyOnTurn(store) : fullestStorey(store, current)) ?? current).id;
}

/** O andar de quem está na vez; no grupo de criaturas, o da primeira que a mesa vê. */
function storeyOnTurn(store: Store): Storey | undefined {
  const { order, turnIndex } = store.game.battle.combat;
  const byId = new Map(allCombatants(store).map((combatant) => [combatant.id, combatant]));
  const [start, end] = groupRange(order, turnIndex, (id) => byId.get(id));
  const acting = order.slice(start, end).flatMap((id) => byId.get(id) ?? []);
  const shown = acting.find((combatant) => tableSees(store, combatant));
  return shown && homeOf(store, shown);
}

/** O andar com mais personagens (invocado não conta); se o de agora empata com ele, nenhum outro. */
function fullestStorey(store: Store, current: Storey): Storey | undefined {
  const characters = store.game.allies.filter(({ summonerId }) => !summonerId);
  const countOf = (storey: Storey) => onStorey(storey, characters).length;
  const most = Math.max(...store.game.battle.storeys.map(countOf));
  return countOf(current) === most ? current : store.game.battle.storeys.find((storey) => countOf(storey) === most);
}

/** No mapa e à vista da mesa: o próprio telão não conta, senão o andar em que ele está seria sempre visto. */
function tableSees(store: Store, combatant: Combatant): boolean {
  const home = homeOf(store, combatant);
  if (!home) return false;
  if (combatant.type === "ally") return true;
  if (combatant.hidden) return false;
  const someoneThere =
    onStorey(home, store.game.allies).length > 0 || [...store.players.values()].some((player) => player.role === "player" && storeyOf(store, player) === home);
  return someoneThere && outOfFog(store, home, combatant);
}
