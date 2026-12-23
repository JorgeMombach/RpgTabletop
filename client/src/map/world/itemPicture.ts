import { FULL_WORLD, type WorldLabel, type WorldPlace, type WorldStyle } from "@rpg/shared";
import { WORLD_PALETTES } from "./palettes";
import { drawPlace, REACH } from "./placeSymbols";
import { drawNames, HIDDEN_ALPHA } from "./worldLabels";
import { placeUnit, type SheetView } from "./worldSheet";

/** Um nome ou lugar sozinho, para andar com o ponteiro sem refazer a folha. */
export interface ItemPicture {
  canvas: HTMLCanvasElement;
  /** Em pontos do mundo, a partir do ponto do item. */
  left: number;
  top: number;
  width: number;
  height: number;
}

export type SheetItem = { list: "labels"; item: WorldLabel } | { list: "places"; item: WorldPlace };

/** Quem está sendo mexido aparece sempre (`fixed`): não olha a costa. */
const NO_COAST = { size: FULL_WORLD, coast: new Float32Array() };
/** No meio do mundo: longe da borda, que empurra os nomes para dentro. */
const MIDDLE = { x: FULL_WORLD.cols / 2, y: FULL_WORLD.rows / 2 };

/** `null` = nada para mostrar (nome em branco). `scale` = pixels de tela por ponto do mundo. */
export function itemPicture(sheetItem: SheetItem, style: WorldStyle, scale: number): ItemPicture | null {
  const palette = WORLD_PALETTES[style];
  const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
  const names =
    sheetItem.list === "labels"
      ? { labels: [{ ...sheetItem.item, ...MIDDLE, fixed: true as const }], places: [] }
      : { labels: [], places: [{ ...sheetItem.item, ...MIDDLE, fixed: true as const }] };
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return null;
  const view: SheetView = { ...MIDDLE, scale: scale * pixelRatio, width: 0, height: 0, pixelRatio };
  // primeiro só mede: a folha cresce para caber o que foi escrito
  const boxes = drawNames(context, names, NO_COAST, view, palette).map(({ box }) => box);
  const unit = placeUnit(view);
  if (sheetItem.list === "places") {
    const cell = unit * view.scale;
    boxes.push([-REACH.left * cell, -REACH.top * cell, REACH.right * cell, REACH.bottom * cell]);
  }
  if (boxes.length === 0) return null;
  const left = Math.floor(Math.min(...boxes.map((box) => box[0]))) - 2;
  const top = Math.floor(Math.min(...boxes.map((box) => box[1]))) - 2;
  canvas.width = Math.ceil(Math.max(...boxes.map((box) => box[2]))) + 2 - left;
  canvas.height = Math.ceil(Math.max(...boxes.map((box) => box[3]))) + 2 - top;
  const fitted: SheetView = { ...view, x: MIDDLE.x + left / view.scale, y: MIDDLE.y + top / view.scale, width: canvas.width, height: canvas.height };
  const [place] = names.places;
  if (place) {
    context.setTransform(view.scale, 0, 0, view.scale, -fitted.x * view.scale, -fitted.y * view.scale);
    context.globalAlpha = place.hidden ? HIDDEN_ALPHA : 1;
    drawPlace(context, place, palette, unit);
    context.globalAlpha = 1;
  }
  drawNames(context, names, NO_COAST, fitted, palette);
  return { canvas, left: left / view.scale, top: top / view.scale, width: canvas.width / view.scale, height: canvas.height / view.scale };
}
