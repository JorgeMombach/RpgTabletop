import { groupRange, type ClientState, type CombatantView, type TableRules } from "@rpg/shared";

/** Todos os combatentes da sessão: aliados, mobs e NPCs. */
export function allCombatants(state: ClientState): CombatantView[] {
  return [...state.allies, ...state.battle.mobs, ...state.battle.npcs];
}

/** Está no mapa, neste andar ou em outro (B-88)? Quem está em outro chega sem a posição, só com o andar. */
export const isPlaced = ({ pos, storeyId }: Pick<CombatantView, "pos" | "storeyId">): boolean => pos !== null || storeyId !== undefined;

/** Quem está na vez: o combatente da vez ou, num grupo de mobs iguais, todos eles (agem juntos). */
export function currentGroup(state: ClientState): CombatantView[] {
  const { combat } = state.battle;
  if (!combat.active || combat.order.length === 0) return [];
  const byId = new Map(allCombatants(state).map((c) => [c.id, c]));
  const [start, end] = groupRange(combat.order, combat.turnIndex, (id) => byId.get(id));
  return combat.order.slice(start, end).flatMap((id) => byId.get(id) ?? []);
}

/**
 * Regra da mesa travando esta pessoa agora: em combate, com a regra ligada, fora da vez dela
 * (a vez do personagem ou de um invocado dele). O mestre nunca é travado. O servidor confere de novo.
 */
export function turnLocked(state: ClientState, rule: keyof TableRules): boolean {
  if (state.self.role === "gm" || !state.rules[rule] || !state.battle.combat.active) return false;
  return !currentGroup(state).some((c) => c.ownerId === state.self.id);
}
