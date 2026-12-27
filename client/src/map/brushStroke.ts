/** Distância entre os carimbos de um traço, em raios do pincel: abaixo disto a beira não fica ondulada. */
const JOIN_STEP = 0.5;

/**
 * Os pontos novos de um traço de pincel quando o mouse chega a `x, y` (em casas), ligando com o último: rápido, o mouse
 * pula casas entre um aviso e outro, e o traço saía em manchas soltas. Vazio enquanto não anda `minGap` ou um pedaço do
 * raio: a força da passada não depende da velocidade do mouse.
 */
export function strokePointsTo(points: readonly number[], x: number, y: number, radius: number, minGap: number): number[] {
  if (points.length < 2) return [x, y];
  const fromX = points[points.length - 2];
  const fromY = points[points.length - 1];
  const distance = Math.hypot(x - fromX, y - fromY);
  if (distance < Math.max(minGap, radius * 0.3)) return [];
  const steps = Math.ceil(distance / Math.max(minGap, radius * JOIN_STEP));
  return Array.from({ length: steps }, (_, step) => [fromX + ((x - fromX) * (step + 1)) / steps, fromY + ((y - fromY) * (step + 1)) / steps]).flat();
}
