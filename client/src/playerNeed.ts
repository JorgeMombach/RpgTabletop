import type { ClientState, CombatantView } from "@rpg/shared";
import { fightComing } from "./components/open/fightStep";
import { isPlaced } from "./combatants";

export interface PlayerNeed {
  kind: "initiative" | "place";
  combatant: CombatantView;
}

/**
 * O que falta o jogador fazer, para a faixa do celular (B-71): cada coisa morava numa aba, e quem estava em outra não
 * sabia. A iniciativa, desde que alguém já tenha a sua, em qualquer aba; o personagem fora do mapa, no *Mapa* e, com a
 * luta andando, em qualquer aba. Uma por vez, a iniciativa antes. Invocados ficam de fora: entram pela vez de quem invocou.
 */
export function playerNeed(state: ClientState, onMap: boolean): PlayerNeed | null {
  if (state.self.role === "gm") return null;
  const { battle } = state;
  const mine = state.allies.filter((ally) => ally.ownerId === state.self.id && !ally.summonerId && !ally.hidden);
  if (battle.combat.active || fightComing(battle)) {
    const waiting = mine.find((ally) => ally.initiative === null);
    if (waiting) return { kind: "initiative", combatant: waiting };
  }
  const outside = onMap || battle.combat.active ? mine.find((ally) => !isPlaced(ally)) : undefined;
  return outside ? { kind: "place", combatant: outside } : null;
}

/** É a vez de um personagem (ou invocado) deste jogador. */
export function isMyTurn({ self, allies, battle }: Pick<ClientState, "self" | "allies" | "battle">): boolean {
  const { combat } = battle;
  if (!combat.active) return false;
  return allies.some((ally) => ally.id === combat.order[combat.turnIndex] && ally.ownerId === self.id);
}
