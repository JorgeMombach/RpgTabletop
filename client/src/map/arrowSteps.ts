import type { GridPos } from "@rpg/shared";

/** Casas de cada seta (coluna, linha), no quadrado e no hexagonal. */
export const ARROW_STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as const;
export type ArrowKey = keyof typeof ARROW_STEPS;

export const isArrowKey = (key: string): key is ArrowKey => Object.hasOwn(ARROW_STEPS, key);

/** Uma na horizontal e outra na vertical: juntas, andam na diagonal. */
export const arrowsJoin = (one: ArrowKey, other: ArrowKey) => (ARROW_STEPS[one][0] === 0) !== (ARROW_STEPS[other][0] === 0);

/** Casa a que `keys` (uma seta, ou duas na diagonal) leva a partir de `from`. */
export function stepOf(from: GridPos, keys: readonly ArrowKey[]): GridPos {
  return keys.reduce((pos, key) => ({ col: pos.col + ARROW_STEPS[key][0], row: pos.row + ARROW_STEPS[key][1] }), from);
}
