import type { RollTerm } from "./types";

/** Valor natural do d20 que valeu, para destacar 20 e 1. */
export function naturalD20(terms: RollTerm[]): number | null {
  // Um d20 só que valeu: 1d20, vantagem/desvantagem ou "fica com um" (2d20kh1, Ordem Paranormal). Explodindo, não.
  const d20 = terms.find(
    (term) =>
      term.kind === "dice" && term.faces === 20 && !term.explode && (term.keptIndex !== undefined || (term.keep ? term.keep.n === 1 : term.count === 1)),
  );
  if (!d20 || d20.kind !== "dice") return null;
  if (d20.keptIndex !== undefined) return d20.rolls[d20.keptIndex];
  return d20.rolls.find((_, index) => !d20.dropped?.includes(index)) ?? null;
}
