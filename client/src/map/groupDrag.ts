// Seleção múltipla (B-86, fase 4): quem anda junto no arraste, onde cada um cai e o fio em linha reta. Só contas, sem
// Konva nem store.
import { cellsAlong, translatedCell, type CombatantView, type GridKind, type GridPos } from "@rpg/shared";

/** Arraste de um só: sempre a mesma lista vazia, para quem assina o arraste não redesenhar. */
export const NO_FOLLOWERS: readonly string[] = [];

type Placed = Pick<CombatantView, "id" | "pos">;

/** Dos `ids`, quem continua existindo e está no mapa. */
export function idsOnMap(ids: readonly string[], combatants: readonly Placed[]): string[] {
  const onMap = new Set(combatants.filter((combatant) => combatant.pos).map((combatant) => combatant.id));
  return ids.filter((id) => onMap.has(id));
}

/** Os companheiros de quem foi pego: alguém do grupo leva o resto que está no mapa; alguém de fora anda sozinho. */
export function dragFollowers(draggedId: string, groupIds: readonly string[], combatants: readonly Placed[]): readonly string[] {
  if (!groupIds.includes(draggedId)) return NO_FOLLOWERS;
  const followers = idsOnMap(groupIds, combatants).filter((id) => id !== draggedId);
  return followers.length ? followers : NO_FOLLOWERS;
}

/** A casa de cada companheiro quando o líder vai de `leaderFrom` a `leaderTo`, como o servidor faz a formação. */
export function formationCells(
  leaderFrom: GridPos,
  leaderTo: GridPos,
  ids: readonly string[],
  combatants: readonly Placed[],
  kind: GridKind | undefined,
): Map<string, GridPos> {
  const byId = new Map(combatants.map((combatant) => [combatant.id, combatant]));
  return new Map(
    ids.flatMap((id) => {
      const pos = byId.get(id)?.pos;
      return pos ? [[id, translatedCell(pos, leaderFrom, leaderTo, kind)] as const] : [];
    }),
  );
}

/**
 * O fio do grupo: linha reta da saída até a casa onde a mão está, que é o que o servidor soma. Devolve a mesma lista
 * enquanto a casa não muda (o fio só é refeito quando muda).
 */
export function straightTrail(drawn: GridPos[], from: GridPos, hand: GridPos, kind: GridKind | undefined): GridPos[] {
  const first = drawn[0];
  const last = drawn[drawn.length - 1];
  // A lista de partida (só a saída) também serve enquanto a mão não sai da casa.
  if (first?.col === from.col && first.row === from.row && last.col === hand.col && last.row === hand.row) return drawn;
  return cellsAlong(from, hand, kind);
}
