// Tempo do desenho do chão (docs/design/desempenho.md), lido pelo medidor de fps: o GroundLayer anota cada desenho e o
// medidor recolhe a média e o pior a cada leitura. É o tempo do processador para mandar o desenho; a placa de vídeo
// trabalha depois, e quando ela é o gargalo o que cai é o fps.

let total = 0;
let count = 0;
let worst = 0;

/** Um desenho do chão levou `ms`. */
export function recordGroundPaint(ms: number) {
  total += ms;
  count++;
  worst = Math.max(worst, ms);
}

/** Média e pior desde a última leitura (`null`: nenhum desenho, o chão está parado); zera para a próxima. */
export function takeGroundPaint(): { average: number; worst: number } | null {
  const result = count > 0 ? { average: total / count, worst } : null;
  total = 0;
  count = 0;
  worst = 0;
  return result;
}
