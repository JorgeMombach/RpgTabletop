/** Retângulo em pixels do mundo (as coordenadas do palco antes do zoom). */
export interface ContentBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Folga do enquadramento: o conteúdo ocupa 95% da tela no lado mais apertado. */
const FIT_FILL = 0.95;

/** Zoom e deslocamento que põem o conteúdo inteiro na tela, centrado (o botão *Enquadrar o mapa inteiro*). */
export function fitView(content: ContentBox, viewport: { width: number; height: number }): { x: number; y: number; scale: number } {
  const scale = Math.min(viewport.width / content.width, viewport.height / content.height) * FIT_FILL;
  return {
    scale,
    x: (viewport.width - content.width * scale) / 2 - content.x * scale,
    y: (viewport.height - content.height * scale) / 2 - content.y * scale,
  };
}

/** A moldura da cena em pixels do mundo, com uma casa em volta para a madeira dela aparecer (grid quadrado). */
export function frameContent(frame: { cols: number; rows: number }, grid: { offsetX: number; offsetY: number; cellPx: number }): ContentBox {
  return {
    x: grid.offsetX - grid.cellPx,
    y: grid.offsetY - grid.cellPx,
    width: (frame.cols + 2) * grid.cellPx,
    height: (frame.rows + 2) * grid.cellPx,
  };
}
