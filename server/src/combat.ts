import { groupRange, type Combatant } from "@rpg/shared";
import { closeFight, noteTurn } from "./moments";
import type { Store } from "./store";

export function allCombatants(store: Store): Combatant[] {
  const { allies, battle } = store.game;
  return [...allies, ...battle.mobs, ...battle.npcs];
}

export function byId(store: Store, id: string): Combatant | undefined {
  return allCombatants(store).find((c) => c.id === id);
}

/** Faixa `[início, fim)` da ordem com o grupo de mobs iguais em `index` (só ele, se não tiver grupo). */
export function groupAt(store: Store, index: number): [number, number] {
  return groupRange(store.game.battle.combat.order, index, (id) => byId(store, id));
}

/** Quem está na vez: o combatente da vez ou, num grupo de mobs iguais, todos eles (agem juntos). */
export function currentGroup(store: Store): Combatant[] {
  const { combat } = store.game.battle;
  if (!combat.active || combat.order.length === 0) return [];
  const [start, end] = groupAt(store, combat.turnIndex);
  return combat.order.slice(start, end).flatMap((id) => byId(store, id) ?? []);
}

/** Com combate ativo, é a vez de algum combatente deste jogador (o personagem ou um invocado dele). */
export function isPlayersTurn(store: Store, playerId: string): boolean {
  return currentGroup(store).some((c) => c.ownerId === playerId);
}

/** Para o combate e esquece pedidos e reações (o modo fora de combate continua). `turn` continua contando, para nunca repetir o número de um turno antigo. */
export function resetCombat(store: Store) {
  const { battle } = store.game;
  closeFight(store);
  Object.assign(battle.combat, { active: false, round: 0, turnIndex: 0, order: [] });
  delete battle.combat.delayed;
  delete battle.combat.hazards;
  for (const c of allCombatants(store)) delete c.walked;
  store.startedTurn = null;
  store.rewound = [];
  battle.rolls = { request: null, reactions: [], outside: battle.rolls.outside };
}

/**
 * Troca de turno: o pedido de rolagem do mestre acaba e as reações abertas fecham (SPEC E16). Os avisos de efeito no
 * chão (B-27) que ninguém aplicou somem.
 */
export function newTurn(store: Store) {
  const { battle } = store.game;
  battle.combat.turn++;
  battle.rolls.request = null;
  delete battle.combat.hazards;
  noteTurn(store);
}

/** Ordem de iniciativa: total maior primeiro; empate → maior mod. DES (SPEC F5). */
export function compareInitiative(a: Combatant, b: Combatant): number {
  return (b.initiative ?? -Infinity) - (a.initiative ?? -Infinity) || b.dexMod - a.dexMod;
}

/**
 * Executa uma mudança na ordem preservando quem está na vez:
 * o índice do turno passa a apontar para o mesmo combatente de antes.
 */
function keepingTurn(store: Store, change: () => void) {
  const combat = store.game.battle.combat;
  const currentId = combat.active ? combat.order[combat.turnIndex] : undefined;
  change();
  if (currentId === undefined) return;
  const idx = combat.order.indexOf(currentId);
  if (idx >= 0) combat.turnIndex = idx;
}

/**
 * (Re)coloca o combatente na posição certa da ordem. Empate total mantém quem já estava
 * antes (o mestre pode reordenar à mão). Quem entra no meio do combate não muda a vez.
 */
export function placeInOrder(store: Store, c: Combatant) {
  if (c.initiative === null) return removeFromOrder(store, c.id);
  const { order } = store.game.battle.combat;
  keepingTurn(store, () => {
    const at = order.indexOf(c.id);
    if (at >= 0) order.splice(at, 1);
    const others = order.map((id) => byId(store, id));
    const idx = others.findIndex((o) => !o || compareInitiative(c, o) < 0);
    order.splice(idx < 0 ? order.length : idx, 0, c.id);
  });
}

/** Só tira o combatente da ordem. No jogo, use `leaveOrder` (`actions/turn.ts`), que também passa a vez dele. */
export function removeFromOrder(store: Store, id: string): number | null {
  const combat = store.game.battle.combat;
  const idx = combat.order.indexOf(id);
  if (idx < 0) return null;
  combat.order.splice(idx, 1);
  if (idx < combat.turnIndex) combat.turnIndex--;
  if (combat.turnIndex >= combat.order.length) combat.turnIndex = 0;
  return idx;
}

export function moveInOrder(store: Store, id: string, toIndex: number) {
  const { order } = store.game.battle.combat;
  keepingTurn(store, () => {
    const from = order.indexOf(id);
    if (from < 0) return;
    order.splice(from, 1);
    order.splice(Math.max(0, Math.min(order.length, toIndex)), 0, id);
  });
}
