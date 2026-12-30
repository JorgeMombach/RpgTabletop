import { TERRAIN_CHUNK_CELLS } from "@rpg/shared";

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

/** O que as placas da tela aberta cobrem de cada lado do mapa, em pixels (ADR-32). */
export interface Insets {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
export const NO_INSETS: Insets = { left: 0, right: 0, top: 0, bottom: 0 };
/** O livre nunca some: com as placas todas abertas numa janela pequena, enquadrar ainda mostra o mapa. */
const FREE_MIN = 160;

/** O pedaço da tela que sobra entre as placas. */
export function freeArea(viewport: { width: number; height: number }, { left, right, top, bottom }: Insets): ContentBox {
  return { x: left, y: top, width: Math.max(FREE_MIN, viewport.width - left - right), height: Math.max(FREE_MIN, viewport.height - top - bottom) };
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

/** Zoom máximo ao enquadrar pelo que está posto no mapa: uma sala pequena não enche a tela com meia dúzia de casas. */
const CONTENT_MAX_SCALE = 1;
/** Folga em volta do que está posto, em casas. */
const CONTENT_MARGIN = 1;

/** O que `sceneContent` olha: pontos soltos e pedaços pintados (terreno, piso, relevo). */
export interface SceneContent {
  /** Pontos em casas (canto de parede, centro de objeto), com o raio da peça. */
  points: { col: number; row: number; reach?: number }[];
  /** Chaves "x,y" dos pedaços pintados. */
  chunks: string[];
}

/** O retângulo do que está posto numa cena sem imagem e sem moldura, em pixels do mundo; vazia, `null`. */
export function sceneContent({ points, chunks }: SceneContent, grid: { offsetX: number; offsetY: number; cellPx: number }): ContentBox | null {
  const corners = [
    ...points.flatMap(({ col, row, reach = 0 }) => [
      { col: col - reach, row: row - reach },
      { col: col + reach, row: row + reach },
    ]),
    ...chunks.flatMap((key) => {
      const [x, y] = key.split(",").map(Number);
      return [
        { col: x * TERRAIN_CHUNK_CELLS, row: y * TERRAIN_CHUNK_CELLS },
        { col: (x + 1) * TERRAIN_CHUNK_CELLS, row: (y + 1) * TERRAIN_CHUNK_CELLS },
      ];
    }),
  ];
  if (corners.length === 0) return null;
  const range = (values: number[]) => {
    let min = Infinity;
    let max = -Infinity;
    for (const value of values) {
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
    return { start: min - CONTENT_MARGIN, length: max - min + 2 * CONTENT_MARGIN };
  };
  const cols = range(corners.map((corner) => corner.col));
  const rows = range(corners.map((corner) => corner.row));
  return {
    x: grid.offsetX + cols.start * grid.cellPx,
    y: grid.offsetY + rows.start * grid.cellPx,
    width: cols.length * grid.cellPx,
    height: rows.length * grid.cellPx,
  };
}

/** Enquadra o que está posto no mapa, sem aproximar mais que o tamanho natural. */
export function fitContent(content: ContentBox, viewport: { width: number; height: number }): { x: number; y: number; scale: number } {
  const fitted = fitView(content, viewport);
  if (fitted.scale <= CONTENT_MAX_SCALE) return fitted;
  const scale = CONTENT_MAX_SCALE;
  return {
    scale,
    x: viewport.width / 2 - (content.x + content.width / 2) * scale,
    y: viewport.height / 2 - (content.y + content.height / 2) * scale,
  };
}
