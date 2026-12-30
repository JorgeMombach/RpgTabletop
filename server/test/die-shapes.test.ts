import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DIE_SHAPES, dieShapeOf, mainDie } from "../../client/src/dieShapes";

describe("ícones dos dados (B-106)", () => {
  it("o dado de uma fórmula é o de mais faces", () => {
    assert.equal(mainDie("1d8+3"), 8);
    assert.equal(mainDie("4d6 + 1d4 + 2"), 6);
    assert.equal(mainDie("d%"), 100);
    assert.equal(mainDie("4dF"), 6);
    assert.equal(mainDie("2d20kh1"), 20);
    assert.equal(mainDie("7"), null);
    assert.equal(mainDie(""), null);
  });

  it("todo dado tem uma forma: a própria ou a do próximo com faces que bastem", () => {
    for (const faces of [4, 6, 8, 10, 12, 20, 100]) assert.equal(dieShapeOf(faces), faces);
    assert.equal(dieShapeOf(3), 4);
    assert.equal(dieShapeOf(30), 100);
    for (const faces of [1, 7, 1000]) assert.ok(DIE_SHAPES[dieShapeOf(faces)]);
  });

  it("as facetas se dividem por igual entre os contornos e cabem no quadro", () => {
    for (const shape of Object.values(DIE_SHAPES)) {
      assert.equal(shape.facets.length % shape.outlines.length, 0);
      for (const points of [...shape.outlines, ...shape.facets.map((facet) => facet.points)])
        for (const value of points.split(/[ ,]/)) assert.ok(Number(value) >= 0 && Number(value) <= 100, points);
    }
  });
});
