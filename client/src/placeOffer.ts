import type { ClientState, CombatantView } from "@rpg/shared";
import { isPlaced, turnLocked } from "./combatants";

/**
 * Jogador com o combate andando: os personagens dele sem iniciativa ou fora do mapa, que a faixa *JoinFightBanner* mostra.
 * Invocados entram pela vez de quem invocou: só os personagens.
 */
export function joiningFight(state: ClientState) {
  if (state.self.role === "gm" || !state.battle.combat.active) return [];
  return state.allies.filter((ally) => ally.ownerId === state.self.id && !ally.summonerId && (ally.initiative === null || !isPlaced(ally)));
}

/**
 * O botão *Colocar no mapa* de quem está fora dele (B-71): `null` = não aparece (já está no mapa, é de outra pessoa, ou a
 * faixa de quem chega na luta já tem o dela); `locked` = a regra da mesa não deixa agora, e a dica diz por quê.
 */
export function placeOffer(state: ClientState, combatant: CombatantView): "ready" | "locked" | null {
  if (isPlaced(combatant)) return null;
  if (state.self.role !== "gm" && combatant.ownerId !== state.self.id) return null;
  if (joiningFight(state).some(({ id }) => id === combatant.id)) return null;
  return turnLocked(state, "moveOnTurn") ? "locked" : "ready";
}
