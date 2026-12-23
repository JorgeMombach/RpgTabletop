import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { paintTerrain, SHIP_HULLS, shipAt, shipHalfWidth, shipOutline, type House, type Ship, type TerrainChunks } from "@rpg/shared";
import { landingGroundAt } from "../../client/src/map/landingGround";

// O convés como chão (docs/design/navio.md, fase 2): onde ele está e o que o token faz ao pousar nele.
const schooner: Ship = { id: "s1", kind: "schooner", size: "large", col: 20, row: 10.5, rotation: 0, seed: 11, rigging: true };

describe("navio: convés", () => {
  it("o casco é largo no meio, fecha na proa e cabe na boca do tamanho", () => {
    for (const size of ["large", "small"] as const) {
      const { length, beam } = SHIP_HULLS[size];
      const widest = Math.max(...Array.from({ length: 101 }, (_, step) => shipHalfWidth(size, (step / 100 - 0.5) * length)));
      assert.ok(widest <= beam && widest > beam * 0.97, `${size}: ${widest}`);
      assert.ok(shipHalfWidth(size, length / 2) < 0.01, "a proa fecha em ponta");
      assert.ok(shipHalfWidth(size, -length / 2) > beam * 0.7, "a popa é cortada reta");
    }
  });

  it("acha o navio no ponto, também girado", () => {
    assert.equal(shipAt([schooner], { x: 20, y: 10.5 }), schooner);
    assert.equal(shipAt([schooner], { x: 20, y: 12.1 }), schooner, "terceira fileira");
    assert.equal(shipAt([schooner], { x: 20, y: 12.5 }), null, "fora da borda");
    assert.equal(shipAt([schooner], { x: 26.8, y: 11.5 }), null, "do lado da proa já é água");
    assert.equal(shipAt([schooner], { x: 28, y: 10.5 }), null, "o gurupés não é convés");
    const turned = { ...schooner, rotation: 90 };
    assert.equal(shipAt([turned], { x: 20, y: 16 }), turned);
    assert.equal(shipAt([turned], { x: 25, y: 10.5 }), null);
    const above = { ...schooner, id: "s2" };
    assert.equal(shipAt([schooner, above], { x: 20, y: 10.5 }), above, "o último da lista fica por cima");
  });

  it("o contorno passa pela proa e pela popa, no lugar e no giro do navio", () => {
    const outline = shipOutline({ ...schooner, rotation: 90 });
    const rows = outline.map((point) => point.y);
    assert.ok(Math.abs(Math.max(...rows) - 17.5) < 0.01 && Math.abs(Math.min(...rows) - 3.5) < 0.01);
    assert.ok(outline.every((point) => Math.abs(point.x - 20) <= SHIP_HULLS.large.beam + 1e-9));
  });
});

describe("navio: pouso do token", () => {
  const terrain: TerrainChunks = {};
  paintTerrain(terrain, { terrain: "water", radius: 1, strength: 1, points: [], rect: { from: { x: 0, y: 0 }, to: { x: 40, y: 20 } } });
  const scene = { terrain, floors: {}, bridges: [], ships: [schooner], houses: [] };

  it("no convés não respinga; ao lado do casco, sim", () => {
    assert.equal(landingGroundAt(scene, 20.5, 10.5), null);
    assert.equal(landingGroundAt(scene, 20.5, 14.5), "water");
    assert.equal(landingGroundAt({ ...scene, ships: [] }, 20.5, 10.5), "water");
  });

  it("no telhado de uma casa também não", () => {
    const house: House = { id: "h", model: "house", cover: "clay", col: 6, row: 4, rotation: 0, seed: 1 };
    assert.equal(landingGroundAt({ ...scene, houses: [house] }, 6, 4), null);
    assert.equal(landingGroundAt({ ...scene, houses: [house] }, 6, 7), "water");
  });
});
