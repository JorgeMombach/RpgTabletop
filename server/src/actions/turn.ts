import { sameGroup, type Combatant } from "@rpg/shared";
import { byId, currentGroup, groupAt, newTurn, removeFromOrder } from "../combat";
import type { Store } from "../store";
import { startTurn } from "./conditions";
import { tickRoundEffects } from "./effects";

/** Mob a 0 de vida: fica na ordem até o mestre remover, mas não recebe a vez nem iniciativa (B-84). Personagem caído recebe. */
export function isFallen(c: Combatant): boolean {
  return c.type === "mob" && c.hp <= 0;
}

/**
 * Começa a vez de quem está em `turnIndex`, virando a rodada se passou do fim da lista. Mob abatido é pulado: as
 * durações dele contam, e a vez segue. Com todos abatidos, ninguém é pulado.
 */
export function beginTurn(store: Store) {
  const { combat } = store.game.battle;
  // Depois do "Desfazer" de quem estava na vez, o começo do turno do próximo (e a rodada, se virou) já rodou.
  const already = store.startedTurn?.turn === combat.turn ? store.startedTurn : null;
  store.startedTurn = null;
  store.rewound = store.rewound.filter((mark) => mark.round >= combat.round);
  const someoneStands = combat.order.some((id) => {
    const c = byId(store, id);
    return !!c && !isFallen(c);
  });
  for (let left = combat.order.length; left > 0; left--) {
    if (combat.turnIndex >= combat.order.length) {
      combat.turnIndex = 0;
      combat.round++;
      if (combat.delayed?.round !== combat.round) delete combat.delayed;
      // Rodada em que a mesa já esteve antes do *Voltar turno*: os efeitos dela já contaram.
      if (!already && !store.rewound.some((mark) => mark.round >= combat.round)) tickRoundEffects(store);
    }
    newTurn(store);
    if (combat.order[combat.turnIndex] !== already?.id) startTurn(store);
    if (!someoneStands || !currentGroup(store).every(isFallen)) return;
    combat.turnIndex = groupAt(store, combat.turnIndex)[1];
  }
}

/** Avança para o próximo da ordem (rodada nova no fim da lista) e começa a vez dele. Grupo de mobs iguais passa inteiro. */
export function advance(store: Store) {
  const { combat } = store.game.battle;
  combat.turnIndex = groupAt(store, combat.turnIndex)[1];
  beginTurn(store);
}

/**
 * Tira da ordem quem saiu, foi ocultado ou ficou sem iniciativa. Se era a vez dele, passa para o próximo como no
 * *Próximo turno*: vira a rodada no fim da lista e começa a vez de quem entra. Num grupo, a vez segue com os outros.
 */
export function leaveOrder(store: Store, c: Combatant): number | null {
  const { combat } = store.game.battle;
  const wasTurn = combat.active && combat.order[combat.turnIndex] === c.id;
  const index = removeFromOrder(store, c.id);
  if (!wasTurn || index === null || combat.order.length === 0) return index;
  const wrapped = index >= combat.order.length;
  const next = byId(store, combat.order[combat.turnIndex]);
  if (!wrapped && next && sameGroup(c, next)) return index;
  combat.turnIndex = index;
  beginTurn(store);
  return index;
}
