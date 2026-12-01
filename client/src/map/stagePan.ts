/**
 * Andar com o mapa sem redesenhar tudo (docs/design/desempenho.md; sem DOM, para o teste rodar no Node). O arraste e o
 * W A S D (B-07) mexem só no palco do Konva; a visão vai para o React quando o palco se afasta da última visão gravada
 * mais do que `fraction` da tela, num eixo, e o chão então pinta um desenho com folga em volta.
 */

export interface PanPoint {
  x: number;
  y: number;
}

/** O palco já saiu da folga desde a última visão gravada: hora de gravar a nova no React. */
export function panNeedsSync(stage: PanPoint, synced: PanPoint, screen: { width: number; height: number }, fraction: number): boolean {
  return Math.abs(stage.x - synced.x) > screen.width * fraction || Math.abs(stage.y - synced.y) > screen.height * fraction;
}

/**
 * Quanto o mapa anda num quadro com as teclas `held` (letras minúsculas) seguradas: `speed` pixels da tela por
 * segundo, a mesma velocidade na diagonal. W/A puxam o mapa para baixo/direita (a câmera vai para cima/esquerda).
 */
export function keyPanStep(held: ReadonlySet<string>, seconds: number, speed: number): PanPoint {
  const dx = (held.has("a") ? 1 : 0) - (held.has("d") ? 1 : 0);
  const dy = (held.has("w") ? 1 : 0) - (held.has("s") ? 1 : 0);
  const k = (speed * seconds) / (Math.hypot(dx, dy) || 1);
  return { x: dx * k, y: dy * k };
}
