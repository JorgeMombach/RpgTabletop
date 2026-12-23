/**
 * Preparo da próxima visão do chão em faixas (docs/design/desempenho.md; sem DOM, para o teste rodar no Node). Refazer
 * terreno, pisos, relevo, pontes e água de uma vez, ao soltar o arraste ou ao passar da folga, travava o mapa por um
 * quadro longo; em faixas, uma por quadro, o desenho de antes continua na tela até a visão nova ficar pronta.
 */

/** Faixas do desenho nítido (ao soltar ou ao parar o zoom): sem pressa, o de antes já cobre a tela. */
export const SETTLED_STRIPS = 6;
/** Faixas do desenho do meio do arraste: menos pixels, e tem que chegar antes de a folga acabar. */
export const GESTURE_STRIPS = 4;
/** Com o mapa parado este tempo (ms), o desenho com folga do próximo arraste já é preparado (começar a arrastar só troca). */
export const AHEAD_DELAY_MS = 250;
/** Espera máxima (ms) por uma visão em preparo: passou disso (cena mudando sem parar), desenha de uma vez. */
export const PREPARE_LIMIT_MS = 500;

/** As linhas de pixels da faixa `index` de `count`, da linha 0 (a de baixo no WebGL) à `height`: juntas, cobrem tudo sem repetir. */
export function stripRows(height: number, count: number, index: number): { from: number; to: number } {
  return { from: Math.floor((height * index) / count), to: Math.floor((height * (index + 1)) / count) };
}
