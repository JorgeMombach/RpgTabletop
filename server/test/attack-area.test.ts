import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Area } from "@rpg/shared";
import { effectFxArea } from "../../client/src/map/effectFxArea";

// B-30, fase 5: o clarão do ataque em área cobre a forma da área do mapa, em pixels do mapa.
const grid = { cellPx: 50, offsetX: 10, offsetY: 20, feetPerCell: 5 };
const area = (kind: Area["kind"], feet: number, angle = 0): Area => ({ kind, origin: { col: 2, row: 3 }, angle, feet });

describe("forma do clarão do ataque em área", () => {
  it("esfera e cilindro viram círculo com o raio em pixels", () => {
    assert.deepEqual(effectFxArea({ area: area("sphere", 20) }, grid), { kind: "circle", x: 110, y: 170, radius: 200 });
    assert.deepEqual(effectFxArea({ area: area("cylinder", 10) }, grid), { kind: "circle", x: 110, y: 170, radius: 100 });
  });

  it("cone do 5e: largura no fim igual ao comprimento", () => {
    const cone = effectFxArea({ area: area("cone", 15, Math.PI / 2) }, grid);
    assert.ok(cone && cone.kind === "cone");
    assert.equal(cone.length, 150);
    assert.equal(cone.angle, Math.PI / 2);
    assert.ok(Math.abs(Math.tan(cone.half) * 2 - 1) < 1e-9);
  });

  it("linha de 5 ft de largura e cubo cheio, sem o raio correndo", () => {
    assert.deepEqual(effectFxArea({ area: area("line", 30) }, grid), { kind: "line", x: 110, y: 170, angle: 0, length: 300, width: 50 });
    assert.deepEqual(effectFxArea({ area: area("cube", 15) }, grid), { kind: "line", x: 110, y: 170, angle: 0, length: 150, width: 150, solid: true });
  });

  it("pintura do mestre (casas soltas) não tem forma para o clarão", () => {
    assert.equal(effectFxArea({ area: area("sphere", 5), cells: [1, 1, 2, 1] }, grid), null);
  });
});
