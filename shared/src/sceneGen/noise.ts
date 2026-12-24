/**
 * Ruído com semente do gerador de cena (docs/design/gerador.md): contornos de caverna, manchas de terreno, margens.
 * Ruído de valor numa grade inteira: cada ponto da grade ganha um valor por hash inteiro (`Math.imul`), e entre os
 * pontos a interpolação usa só soma e produto. Assim a mesma semente dá o mesmo valor no Node e no navegador (nada de
 * `Math.random`, `Math.sin` ou outra função que pode diferir no último bit entre motores).
 */

/** Valor em [0, 1) para um ponto (x, y) do plano. */
export type Noise = (x: number, y: number) => number;

/** Embaralha os bits de um inteiro de 32 bits (o final do murmur3). */
function scramble(value: number): number {
  let mixed = value >>> 0;
  mixed = Math.imul(mixed ^ (mixed >>> 16), 0x85ebca6b);
  mixed = Math.imul(mixed ^ (mixed >>> 13), 0xc2b2ae35);
  return (mixed ^ (mixed >>> 16)) >>> 0;
}

/** A curva t²(3 − 2t): liga dois pontos da grade sem quina. */
function ease(fraction: number): number {
  return fraction * fraction * (3 - 2 * fraction);
}

/** Os valores da grade inteira do ruído, em [0, 1): o gerador de mundo os lê em linha, para o mapa todo de uma vez. */
export function createLattice(seed: number): (latticeX: number, latticeY: number) => number {
  const seedMix = scramble(seed ^ 0x9e3779b9);
  return (latticeX, latticeY) => scramble(seedMix ^ Math.imul(latticeX | 0, 0x27d4eb2d) ^ Math.imul(latticeY | 0, 0x165667b1)) / 4294967296;
}

export function createNoise(seed: number): Noise {
  const latticeValue = createLattice(seed);
  return (x, y) => {
    const left = Math.floor(x);
    const top = Math.floor(y);
    const alongX = ease(x - left);
    const alongY = ease(y - top);
    const upper = latticeValue(left, top) + (latticeValue(left + 1, top) - latticeValue(left, top)) * alongX;
    const lower = latticeValue(left, top + 1) + (latticeValue(left + 1, top + 1) - latticeValue(left, top + 1)) * alongX;
    return upper + (lower - upper) * alongY;
  };
}

/** Deslocamento de cada oitava, para os pontos da grade das oitavas não coincidirem na origem. */
export const OCTAVE_SHIFT = 17.31;

/**
 * Soma de oitavas (cada uma com o dobro da frequência e metade da força), normalizada para [0, 1]: manchas grandes
 * com borda recortada. `scale` é a frequência da primeira oitava (0,1 = manchas de umas 10 casas).
 */
export function fractalNoise(noise: Noise, x: number, y: number, { octaves, scale }: { octaves: number; scale: number }): number {
  let total = 0;
  let weight = 0;
  let amplitude = 1;
  let frequency = scale;
  for (let octave = 0; octave < octaves; octave++) {
    const shift = octave * OCTAVE_SHIFT;
    total += noise(x * frequency + shift, y * frequency - shift) * amplitude;
    weight += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return weight > 0 ? total / weight : 0;
}
