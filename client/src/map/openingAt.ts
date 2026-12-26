import type { GridPos, Wall } from "@rpg/shared";

/** Até quantas casas do clique a parede ainda conta. */
const REACH = 0.5;
/** Tamanho do vão feito com um clique, e o menor que ainda vale. */
const SPAN = 1;
const MIN_SPAN = 0.4;

const cent = (value: number) => Math.round(value * 100) / 100;

/**
 * Porta ou janela com um clique (B-84): o vão de uma casa na parede comum mais perto do ponto, sem sair dela. Numa parede
 * que segue o grid ele cai certinho entre dois cantos; nas outras, centrado no clique. Longe de parede, `null`.
 */
export function openingAt(point: GridPos, walls: readonly Wall[]): { from: GridPos; to: GridPos } | null {
  let best: { wall: Wall; along: number; length: number; distance: number } | null = null;
  for (const wall of walls) {
    if (wall.door || wall.window) continue;
    const [spanX, spanY] = [wall.to.col - wall.from.col, wall.to.row - wall.from.row];
    const length = Math.hypot(spanX, spanY);
    if (length < MIN_SPAN) continue;
    const along = Math.min(length, Math.max(0, ((point.col - wall.from.col) * spanX + (point.row - wall.from.row) * spanY) / length));
    const distance = Math.hypot(wall.from.col + (spanX / length) * along - point.col, wall.from.row + (spanY / length) * along - point.row);
    if (distance <= REACH && (!best || distance < best.distance)) best = { wall, along, length, distance };
  }
  if (!best) return null;
  const { wall, along, length } = best;
  const span = Math.min(SPAN, length);
  const onGrid =
    (wall.from.col === wall.to.col || wall.from.row === wall.to.row) && [wall.from.col, wall.from.row, wall.to.col, wall.to.row].every(Number.isInteger);
  const start = Math.min(length - span, Math.max(0, onGrid ? Math.floor(along) : along - span / 2));
  const at = (distance: number): GridPos => ({
    col: cent(wall.from.col + ((wall.to.col - wall.from.col) / length) * distance),
    row: cent(wall.from.row + ((wall.to.row - wall.from.row) / length) * distance),
  });
  return { from: at(start), to: at(start + span) };
}
