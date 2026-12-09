import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MAP_TORCH_STYLES } from "@rpg/shared";
import { TORCH_ICON_PX, torchIconFrame, torchIconOnMap } from "../../client/src/map/torchIconFrame";

// Prévia da tocha que segue o mouse (B-24): a imagem do ícone do painel posta no mapa tem de sair no tamanho e no
// ponto da tocha posta, para cada modelo.

describe("ícone da fonte de luz posto no mapa", () => {
  for (const style of MAP_TORCH_STYLES) {
    it(`${style}: uma casa do ícone vira uma casa do mapa e a base cai no ponto da tocha`, () => {
      const mapCellPx = 140;
      const frame = torchIconFrame(style);
      const placed = torchIconOnMap(style, mapCellPx);
      const mapPxPerIconPx = placed.side / TORCH_ICON_PX;
      assert.ok(Math.abs(frame.cellPx * mapPxPerIconPx - mapCellPx) < 1e-9);
      assert.ok(Math.abs(placed.offsetX - frame.anchorX * mapPxPerIconPx) < 1e-9);
      assert.ok(Math.abs(placed.offsetY - frame.anchorY * mapPxPerIconPx) < 1e-9);
      // o ponto da fonte fica dentro do ícone
      assert.ok(frame.anchorX > 0 && frame.anchorX < TORCH_ICON_PX && frame.anchorY > 0 && frame.anchorY < TORCH_ICON_PX);
    });
  }
});
