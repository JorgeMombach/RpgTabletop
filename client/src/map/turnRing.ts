/** Um bloco da ordem que a pessoa vê (uma criatura, ou um grupo de mobs que age junto). */
interface Seat<Member extends { id: string }> {
  members: Member[];
}

export interface TurnRing<Block> {
  /** A partir da vez: `done` marca quem já agiu e só volta na rodada seguinte. */
  ring: (Block & { done: boolean })[];
  /** A vez é do primeiro da lista. `false`: é de alguém que esta pessoa não vê (outro andar, névoa, oculto). */
  current: boolean;
}

/**
 * A trilha de iniciativa em volta da vez. A ordem do combate traz também quem a pessoa não vê: na vez de um desses, a
 * trilha começa no próximo que ela vê, sem destacar ninguém (o QA viu um aliado marcado na vez de um inimigo de outro andar).
 */
export function turnRing<Block extends Seat<{ id: string }>>(blocks: readonly Block[], order: readonly string[], turnIndex: number): TurnRing<Block> {
  const has = (block: Block, id: string) => block.members.some((member) => member.id === id);
  const acting = blocks.findIndex((block) => has(block, order[turnIndex]));
  const later = new Set(order.slice(turnIndex));
  const next = blocks.findIndex(({ members }) => members.some(({ id }) => later.has(id)));
  const start = acting >= 0 ? acting : next;
  // Ninguém mais à vista nesta rodada: todos já agiram.
  const left = start < 0 ? 0 : blocks.length - start;
  const first = Math.max(0, start);
  return {
    ring: [...blocks.slice(first), ...blocks.slice(0, first)].map((block, place) => ({ ...block, done: place >= left })),
    current: acting >= 0,
  };
}
