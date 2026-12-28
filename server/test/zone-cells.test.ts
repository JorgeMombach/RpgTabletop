import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  blocksOf,
  borderOf,
  brushed,
  cellsBetween,
  cellsOfFlat,
  flatOfCells,
  framed,
  joined,
  linesOf,
  tagSpot,
  without,
  middleOf,
  zoneHas,
} from "../../client/src/map/zones/zoneCells";

// Desenhar a zona com gatilho (B-93, etapa 2): as contas do retângulo, do pincel e do contorno.
describe("casas da zona no mapa", () => {
  it("o retângulo vale em qualquer sentido e inclui as duas pontas", () => {
    const cells = cellsBetween({ col: 3, row: 2 }, { col: 1, row: 1 });
    assert.deepEqual(flatOfCells(cells), [1, 1, 2, 1, 3, 1, 1, 2, 2, 2, 3, 2]);
    assert.deepEqual(cellsOfFlat(flatOfCells(cells)), cells);
    assert.equal(cellsBetween({ col: 4, row: 4 }, { col: 4, row: 4 }).length, 1, "um clique marca uma casa");
  });

  it("o pincel rápido não pula casas, nem repete", () => {
    const start = [{ col: 0, row: 0 }];
    const cells = brushed(start, { col: 0, row: 0 }, { col: 5, row: 0 }, undefined);
    assert.equal(cells.length, 6);
    assert.equal(brushed(cells, { col: 5, row: 0 }, { col: 0, row: 0 }, undefined).length, 6);
  });

  it("juntar, tirar e a moldura", () => {
    const base = cellsBetween({ col: 0, row: 0 }, { col: 1, row: 0 });
    assert.equal(
      joined(base, [
        { col: 1, row: 0 },
        { col: 2, row: 0 },
      ]).length,
      3,
    );
    assert.deepEqual(without(base, [{ col: 0, row: 0 }]), [{ col: 1, row: 0 }]);
    assert.deepEqual(framed(cellsBetween({ col: -1, row: 0 }, { col: 1, row: 0 }), { cols: 1, rows: 1, style: "stone" }), [{ col: 0, row: 0 }]);
    assert.equal(zoneHas([4, 5, 6, 7], { col: 6, row: 7 }), true);
    assert.equal(zoneHas([4, 5, 6, 7], { col: 5, row: 6 }), false);
  });

  it("o contorno em linhas inteiras tem o mesmo comprimento", () => {
    const ring = without(cellsBetween({ col: 0, row: 0 }, { col: 3, row: 3 }), [{ col: 1, row: 1 }]);
    const lines = linesOf(borderOf(ring, undefined));
    assert.equal(lines.length, 8, "quatro por fora e quatro no buraco");
    assert.equal(
      lines.reduce((sum, [fromX, fromY, toX, toY]) => sum + Math.hypot(toX - fromX, toY - fromY), 0),
      20,
    );
    const hexSides = borderOf(cellsBetween({ col: 0, row: 0 }, { col: 1, row: 1 }), "hexRows");
    assert.equal(linesOf(hexSides).length, hexSides.length);
  });

  it("os retângulos cobrem as mesmas casas, com buraco e fora de ordem", () => {
    const cells = [
      { col: 3, row: 1 },
      { col: 1, row: 1 },
      { col: 0, row: 0 },
      { col: 2, row: 1 },
      { col: 5, row: 1 },
    ];
    assert.deepEqual(blocksOf(cells), [
      { col: 0, row: 0, cols: 1, rows: 1 },
      { col: 1, row: 1, cols: 3, rows: 1 },
      { col: 5, row: 1, cols: 1, rows: 1 },
    ]);
    assert.deepEqual(blocksOf(cellsBetween({ col: 2, row: 3 }, { col: 5, row: 9 })), [{ col: 2, row: 3, cols: 4, rows: 7 }]);
  });

  it("o meio da zona, para levar a câmera", () => {
    assert.deepEqual(middleOf(flatOfCells(cellsBetween({ col: 2, row: 4 }, { col: 5, row: 4 })), undefined), { col: 4, row: 4.5 });
  });

  it("o contorno só tem as bordas de fora, também com buraco e no hex", () => {
    assert.equal(borderOf(cellsBetween({ col: 0, row: 0 }, { col: 2, row: 1 }), undefined).length, 10);
    const ring = without(cellsBetween({ col: 0, row: 0 }, { col: 2, row: 2 }), [{ col: 1, row: 1 }]);
    assert.equal(borderOf(ring, undefined).length, 12 + 4);
    for (const grid of ["hexRows", "hexCols"] as const) assert.equal(borderOf(cellsBetween({ col: 0, row: 0 }, { col: 1, row: 0 }), grid).length, 10, grid);
    assert.deepEqual(
      tagSpot(
        [
          { col: 4, row: 3 },
          { col: 2, row: 3 },
          { col: 1, row: 5 },
        ],
        undefined,
      ),
      { x: 2, y: 3 },
    );
  });
});
