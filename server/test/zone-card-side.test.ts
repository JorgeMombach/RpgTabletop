import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { boxOfStair, boxOfZone, sideOfCard, type ScreenBox } from "../../client/src/map/zones/cardSide";
import { revealWith } from "../../client/src/map/zones/zoneCells";

// B-98, fase 2: o cartão que abria em cima da própria zona.
const MAP = { width: 900 };
const CARD = { top: 64, width: 300, height: 400, leftGap: 12, rightGap: 12 };
const at = (left: number, top = 200, size = 100): ScreenBox => ({ left, top, right: left + size, bottom: top + size });

describe("de que lado abre o cartão da zona", () => {
  it("fica no lado de sempre quando a zona está livre", () => {
    assert.equal(sideOfCard("right", MAP, CARD, [at(50)], []), "right");
    assert.equal(sideOfCard("left", MAP, CARD, [at(700)], []), "left");
  });

  it("vai para o outro quando tapa a zona", () => {
    assert.equal(sideOfCard("right", MAP, CARD, [at(700)], []), "left");
    assert.equal(sideOfCard("left", MAP, CARD, [at(50)], []), "right");
  });

  it("zona mais embaixo que o cartão não conta", () => {
    assert.equal(sideOfCard("right", MAP, CARD, [at(700, 500)], []), "right");
  });

  it("tapando dos dois lados, fica onde sempre foi", () => {
    assert.equal(sideOfCard("right", MAP, CARD, [{ left: 0, top: 100, right: 900, bottom: 300 }], []), "right");
    assert.equal(sideOfCard("left", { width: 480 }, CARD, [at(190)], []), "left");
  });

  it("tapando um pouco dos dois lados, vai para o que tapa menos (B-104)", () => {
    const stairs = { left: 144, top: 100, right: 345, bottom: 200 };
    assert.equal(sideOfCard("left", { width: 689 }, { top: 60, width: 320, height: 370, leftGap: 62, rightGap: 12 }, [stairs], []), "right");
  });

  it("nunca abre em cima do outro cartão para livrar a zona", () => {
    assert.equal(sideOfCard("right", MAP, CARD, [at(700)], [at(12, 64, 300)]), "right");
    assert.equal(sideOfCard("right", MAP, CARD, [at(50)], [at(588, 64, 300)]), "left");
  });

  it("mapa estreito, em que os dois cartões não cabem lado a lado: o lado em que se cobrem menos", () => {
    assert.equal(sideOfCard("right", { width: 480 }, CARD, [at(12)], [at(168, 64, 300)]), "left");
    assert.equal(sideOfCard("left", { width: 480 }, CARD, [at(12)], [at(168, 64, 300)]), "left");
  });

  it("a caixa da escada tem a largura dela para os dois lados (B-104)", () => {
    const grid = { cellPx: 50, offsetX: 0, offsetY: 0 };
    const points = [
      { x: 2, y: 4 },
      { x: 5, y: 4 },
    ];
    assert.deepEqual(boxOfStair({ points, width: 2 }, grid, { x: 10, y: 0, scale: 1 }), { left: 60, top: 150, right: 310, bottom: 250 });
  });

  it("a caixa da zona na tela segue o grid, a posição e o zoom do mapa", () => {
    const grid = { cellPx: 50, offsetX: 10, offsetY: 20 };
    assert.deepEqual(boxOfZone([2, 1, 3, 1, 3, 2], grid, { x: 100, y: 0, scale: 2 }), { left: 320, top: 140, right: 520, bottom: 340 });
  });
});

describe("escolher de uma vez quem a zona revela", () => {
  it("soma aos escolhidos, sem repetir", () => {
    assert.deepEqual(revealWith(["a", "b"], ["b", "c"], 30), ["a", "b", "c"]);
  });

  it("para no limite, sem perder quem já estava", () => {
    assert.deepEqual(revealWith(["a", "b"], ["c", "d"], 3), ["a", "b", "c"]);
  });
});
