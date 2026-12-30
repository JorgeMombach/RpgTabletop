import type { ClientState, Combatant } from "@rpg/shared";
import { allCombatants } from "./combatants";

/** Personagem com 0 de vida que ainda testa contra a morte: três sucessos ou três falhas encerram. */
const stillSaving = ({ hp, deathSaves }: Pick<Combatant, "hp" | "deathSaves">) =>
  hp <= 0 && (deathSaves?.successes ?? 0) < 3 && (deathSaves?.failures ?? 0) < 3;

const turnOf = ({ battle: { combat } }: ClientState) => (combat.active ? combat.order[combat.turnIndex] : undefined);

export interface DownedNews {
  id: string;
  name: string;
  /** Acabou de cair, ou já estava caído e a vez dele começou; `allyFell`: caiu, e é de outra pessoa (B-105). */
  when: "fell" | "turn" | "allyFell";
}

/** Personagens que pedem aviso: os do jogador, pelo teste contra a morte (B-102), e os dos outros, para quem pode ajudar. Invocado não testa; quem cai na própria vez recebe um só. */
export function downedNews(previous: ClientState, state: ClientState): DownedNews[] {
  if (state.self.role !== "player") return [];
  const standing = new Set(allCombatants(previous).flatMap((combatant) => ((combatant.hp ?? 0) > 0 ? [combatant.id] : [])));
  const turn = turnOf(state);
  const turnStarted = turn !== undefined && (turnOf(previous) !== turn || previous.battle.combat.round !== state.battle.combat.round);
  return state.allies
    .filter((ally) => !ally.summonerId && stillSaving(ally))
    .flatMap(({ id, name, ownerId }): DownedNews[] => {
      if (ownerId !== state.self.id) return standing.has(id) ? [{ id, name, when: "allyFell" }] : [];
      if (standing.has(id)) return [{ id, name, when: "fell" }];
      return turnStarted && turn === id ? [{ id, name, when: "turn" }] : [];
    });
}
