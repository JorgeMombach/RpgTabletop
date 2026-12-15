/**
 * Sorteio com semente do gerador de cena (docs/design/gerador.md): mesma semente, mesma sequência, no Node e no
 * navegador (só contas inteiras de 32 bits; nada de `Math.random`).
 */
export interface Random {
  /** Número em [0, 1). */
  next(): number;
  /** Inteiro de `min` a `max`, os dois inclusive. */
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  /** Verdadeiro com a probabilidade dada (0 a 1). */
  chance(probability: number): boolean;
}

/** mulberry32: curto, rápido e bom o bastante para desenhar mapas. */
export function createRandom(seed: number): Random {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => items[Math.floor(next() * items.length)],
    chance: (probability) => next() < probability,
  };
}
