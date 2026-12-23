import { WORLD_PALETTES } from "./palettes";
import type { Pencil } from "./pen";
import { drawPlace } from "./placeSymbols";
import type { InkBand } from "./worldJobs";
import { HIDDEN_ALPHA } from "./worldLabels";
import { drawGlyph } from "./worldTerrain";

/** Desenha as montanhas, a mata e os lugares de uma faixa da folha, com o canto dela no (0, 0) do contexto. */
export function drawInk(context: Pencil, { style, x, y, scale, glyphs, places, unit }: InkBand) {
  const palette = WORLD_PALETTES[style];
  context.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
  for (const glyph of glyphs) drawGlyph(context, glyph, palette, style === "illustrated");
  for (const place of places) {
    context.globalAlpha = place.hidden ? HIDDEN_ALPHA : 1;
    drawPlace(context, place, palette, unit);
  }
  context.globalAlpha = 1;
}

/** A faixa como imagem, rasterizada pelo processador (roda no Worker). `null` = o navegador não desenha no Worker. */
export function inkBitmap(band: InkBand): ImageBitmap | null {
  if (typeof OffscreenCanvas === "undefined") return null;
  const canvas = new OffscreenCanvas(band.width, band.height);
  // `willReadFrequently`: sem a placa. São dezenas de milhares de formas pequenas, que nela atrasam os quadros do mapa
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  drawInk(context, band);
  return canvas.transferToImageBitmap();
}
