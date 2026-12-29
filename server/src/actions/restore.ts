import { isRecord } from "../validate";

/**
 * O *Desfazer* do chão só repõe o pedaço que ainda está como a passada deixou (`after`): o que alguém pintou depois fica.
 * Quem compara é o servidor, porque a tela só tem o chão do andar que mostra (B-88). Sem `after`, vão todos.
 */
export function untouched<Chunk>(
  entries: [string, unknown][],
  after: unknown,
  current: Record<string, Chunk> = {},
  same: (left: unknown, now: Chunk) => boolean,
): [string, unknown][] {
  if (!isRecord(after)) return entries;
  return entries.filter(([key]) => {
    const left = after[key] ?? null;
    const now = current[key];
    return now === undefined ? left === null : left !== null && same(left, now);
  });
}
