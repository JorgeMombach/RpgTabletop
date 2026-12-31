import type { ClientState } from "@rpg/shared";

/** O ataque que ofereceu o dano: a linha dele no log, quem rolou e o turno em que saiu. */
export interface DamageOffer {
  logId: string;
  authorId: string;
  turn: number;
}

/**
 * O convite *Rolar dano* depois do ataque (B-71) perdeu o sentido: a pessoa já rolou outro ataque, dano ou cura, o
 * ataque foi marcado como erro, a vez passou, ou a linha saiu do log.
 */
export function offerIsOver(state: Pick<ClientState, "log" | "battle">, { logId, authorId, turn }: DamageOffer): boolean {
  if (state.battle.combat.turn !== turn) return true;
  const at = state.log.findIndex(({ id }) => id === logId);
  if (at < 0 || state.log[at].outcome === "miss") return true;
  return state.log.slice(at + 1).some((entry) => entry.authorId === authorId && (entry.kind === "attack" || entry.kind === "damage" || entry.kind === "heal"));
}
