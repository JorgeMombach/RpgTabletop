/** Contas de plano do gerador do ar livre (`outdoor.ts`, `waterGen.ts`), só com soma, produto e divisão. */

export interface PlanePoint {
  x: number;
  y: number;
}

/** 0 abaixo da faixa, 1 acima, reta no meio: metade exatamente no corte. */
export function blendAcross(value: number, threshold: number, halfWidth: number): number {
  return Math.min(1, Math.max(0, 0.5 + (value - threshold) / (2 * halfWidth)));
}

/** Distância ao quadrado do ponto ao segmento `start`–`end`. */
export function squaredDistanceToSegment(x: number, y: number, start: PlanePoint, end: PlanePoint): number {
  const alongX = end.x - start.x;
  const alongY = end.y - start.y;
  const lengthSquared = alongX * alongX + alongY * alongY;
  const fraction = lengthSquared > 0 ? Math.min(1, Math.max(0, ((x - start.x) * alongX + (y - start.y) * alongY) / lengthSquared)) : 0;
  const nearX = start.x + alongX * fraction - x;
  const nearY = start.y + alongY * fraction - y;
  return nearX * nearX + nearY * nearY;
}
