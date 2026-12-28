import type { TurnClockView } from "@rpg/shared";
import { currentGroup } from "./combat";
import type { Store } from "./store";

/** Relógio da vez em andamento (B-96): corre até `endsAt` ou, na pausa (`endsAt` nulo), guarda o que falta. */
export interface TurnClock {
  /** De qual vez é (cena, turno e duração): mudou algum, começa outro. */
  key: string;
  endsAt: number | null;
  leftMs: number;
}

/** A vez é de um jogador: o personagem ou um invocado dele. Mob, NPC e aliado do mestre não têm relógio. */
function isPlayersCharacter(store: Store): boolean {
  return currentGroup(store).some((c) => c.type === "ally" && !!c.ownerId && store.players.get(c.ownerId)?.role === "player");
}

/** Acerta o relógio com a mesa (vez, pausa, duração). Chamado antes de cada envio do estado. */
export function syncTurnClock(store: Store, now = Date.now()) {
  const { turnSeconds, sceneId, battle } = store.game;
  if (turnSeconds === 0 || !isPlayersCharacter(store)) {
    store.turnClock = null;
    return;
  }
  const key = `${sceneId}:${battle.combat.turn}:${turnSeconds}`;
  if (store.turnClock?.key !== key) store.turnClock = { key, endsAt: now + turnSeconds * 1000, leftMs: turnSeconds * 1000 };
  const clock = store.turnClock;
  if (store.pause && clock.endsAt !== null) {
    clock.leftMs = Math.max(0, clock.endsAt - now);
    clock.endsAt = null;
  } else if (!store.pause && clock.endsAt === null) clock.endsAt = now + clock.leftMs;
}

/** O que cada um recebe: quanto falta (0 = acabou), e não a hora do fim, porque os relógios dos aparelhos divergem. */
export function turnClockView(clock: TurnClock | null, now = Date.now()): TurnClockView | null {
  if (!clock) return null;
  const remainingMs = clock.endsAt === null ? clock.leftMs : Math.max(0, clock.endsAt - now);
  return { key: clock.key, remainingMs, paused: clock.endsAt === null };
}
