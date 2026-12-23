import type { MapTorchStyle } from "@rpg/shared";
import { TORCH_CELLS } from "./torchModels";

/** Lado do ícone das fontes de luz, em pixels (mostrado com metade no painel, nítido em tela de densidade 2). */
export const TORCH_ICON_PX = 72;

/**
 * Enquadramento de cada modelo no ícone (1 = o desenho no tamanho dele): os pequenos (lanterna, lamparina, castiçal)
 * aparecem maiores, para todos terem mais ou menos o mesmo peso no painel.
 */
const ICON_ZOOM: Record<MapTorchStyle, number> = {
  stick: 1.1,
  iron: 1.1,
  brazier: 1.05,
  sconce: 1.5,
  campfire: 1,
  lantern: 1.7,
  candles: 1.45,
  candelabra: 1.1,
  oilLamp: 1.6,
  orb: 1.35,
};

/** Onde o modelo cai no ícone: pixels por casa, o ponto da fonte (a base) e até onde o desenho vai, em casas. */
export interface TorchIconFrame {
  cellPx: number;
  anchorX: number;
  anchorY: number;
  reach: number;
}

export function torchIconFrame(style: MapTorchStyle): TorchIconFrame {
  const cells = TORCH_CELLS[style];
  const zoom = ICON_ZOOM[style];
  // o desenho ocupa uns 80% do ícone, com a base um pouco abaixo do meio (as chamas sobem)
  return {
    cellPx: ((TORCH_ICON_PX * 0.8) / cells) * zoom,
    anchorX: TORCH_ICON_PX / 2,
    anchorY: TORCH_ICON_PX * 0.56,
    reach: (cells * 1.4) / zoom + cells * 0.4,
  };
}

/**
 * O ícone posto no mapa (B-24, a prévia da tocha que segue o mouse): lado da imagem e o deslocamento até o ponto da
 * fonte, em pixels do mapa, para o modelo sair no tamanho e no lugar da tocha posta.
 */
export function torchIconOnMap(style: MapTorchStyle, mapCellPx: number): { side: number; offsetX: number; offsetY: number } {
  const frame = torchIconFrame(style);
  const scale = mapCellPx / frame.cellPx;
  return { side: TORCH_ICON_PX * scale, offsetX: frame.anchorX * scale, offsetY: frame.anchorY * scale };
}
