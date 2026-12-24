/**
 * Uniform que nunca é preenchido (vale 0) para somar ao limite dos laços dos shaders: `k < 4 + uNoUnroll` dá as
 * mesmas voltas, mas o compilador não sabe o limite e não desenrola o laço. No Direct3D (Windows, pelo ANGLE) o
 * laço desenrolado copia o corpo a cada volta, e compilar a água levava ~13 s na placa integrada (medido em
 * 2026-11-19: água 13,6 s → 1,1 s; paredes ~1,2 → ~0,35 s; pisos ~2 → ~1,1 s), com a placa parada no meio.
 * Vai logo depois do `precision` de cada shader de fragmento.
 */
export const NO_UNROLL = "uniform int uNoUnroll;";
