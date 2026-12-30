import { LIMITS, type Combatant, type GridPos, type Storey } from "@rpg/shared";
import type { ServerPlayer, Store } from "../store";
import { homeOf, putAt } from "../storey";
import { fail } from "../validate";
import { moveFollowers } from "./effects";

/**
 * Leva cada um para a casa dele em outro andar (B-88), com os efeitos que andam com ele. Só isto troca alguém de andar:
 * mover (`token:move`) não troca. Recusa antes de mudar qualquer coisa. Levado pelo mestre (`by`), o dono é avisado.
 */
export function changeStorey(store: Store, by: ServerPlayer, target: Storey, spots: ReadonlyMap<Combatant, GridPos>) {
  const moves = [...spots].map(([member, to]) => {
    const source = homeOf(store, member);
    return { member, to, source, carried: source?.effects.filter(({ followId }) => followId === member.id) ?? [] };
  });
  const arriving = moves.reduce((total, { carried }) => total + carried.length, 0);
  // Acima do limite, o arquivo de sessão não abriria.
  if (arriving > 0 && target.effects.length + arriving > LIMITS.effects) fail("Limite de {n} efeitos no mapa.", { n: LIMITS.effects });

  for (const { member, to, source, carried } of moves) {
    const from = member.pos;
    if (source) source.effects = source.effects.filter((effect) => !carried.includes(effect));
    target.effects.push(...carried);
    putAt(target, member, to);
    moveFollowers(store, member, from, to);
    followCharacter(store, member);
    if (by.role === "gm") store.taken.set(member.id, target.id);
  }
}

/** A tela do jogador segue o personagem dele: o andar que ele tinha escolhido ver deixa de valer. */
function followCharacter(store: Store, { type, ownerId, summonerId }: Combatant) {
  const owner = type === "ally" && !summonerId && ownerId ? store.players.get(ownerId) : undefined;
  if (owner?.role === "player") delete owner.storeyId;
}
