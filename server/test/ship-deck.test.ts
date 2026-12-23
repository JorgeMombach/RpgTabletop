import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { paintTerrain, SHIP_HULLS, shipAt, shipDeckHeight, shipHalfWidth, shipHull, shipOutline, type House, type Ship, type TerrainChunks } from "@rpg/shared";
import { landingGroundAt } from "../../client/src/map/landingGround";

// O convés como chão (docs/design/navio.md, fase 2): onde ele está e o que o token faz ao pousar nele.
const schooner: Ship = { id: "s1", kind: "schooner", size: "large", col: 20, row: 10.5, rotation: 0, seed: 11, rigging: true };
const galleon: Ship = { ...schooner, id: "g1", kind: "galleon" };

describe("navio: convés", () => {
  it("o casco é largo no meio, fecha na proa e cabe na boca do tamanho", () => {
    for (const size of ["large", "small"] as const) {
      const look = { kind: "schooner", size } as const;
      const { length, beam } = shipHull(look);
      const widest = Math.max(...Array.from({ length: 101 }, (_, step) => shipHalfWidth(look, (step / 100 - 0.5) * length)));
      assert.ok(widest <= beam && widest > beam * 0.97, `${size}: ${widest}`);
      assert.ok(shipHalfWidth(look, length / 2) < 0.01, "a proa fecha em ponta");
      assert.ok(shipHalfWidth(look, -length / 2) > beam * 0.7, "a popa é cortada reta");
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
    assert.ok(outline.every((point) => Math.abs(point.x - 20) <= SHIP_HULLS.schooner.large.beam + 1e-9));
  });
});

describe("galeão: contorno e alturas do convés", () => {
  // o centro do casco está na linha 20 e no meio da casa 10; a altura na casa que começa em (col, row)
  const heightAt = (x: number, y: number) => Math.round(shipDeckHeight(galleon, { x, y }) * 1000) / 1000;

  it("cinco fileiras no meio, popa mais estreita e o beque fino até a ponta da proa", () => {
    assert.equal(shipHalfWidth(galleon, 0), 3);
    assert.ok(Math.abs(shipHalfWidth(galleon, -12) - 2.4) < 1e-9, "popa com 80% da boca");
    assert.ok(shipHalfWidth(galleon, 10.4) < 1 && shipHalfWidth(galleon, 10.4) > 0.5, "onde o casco fecha, só o beque");
    assert.ok(shipHalfWidth(galleon, 12) < 0.2);
    assert.equal(shipAt([galleon], { x: 20, y: 13.4 }), galleon, "a borda da quinta fileira");
    assert.equal(shipAt([galleon], { x: 20, y: 13.6 }), null);
    assert.equal(shipAt([galleon], { x: 31, y: 10.5 }), galleon, "o beque faz parte do casco");
    assert.equal(shipAt([galleon], { x: 31, y: 12 }), null, "do lado do beque já é água");
  });

  it("tombadilho, castelo de popa, convés do meio, castelo de proa e beque, com as quinas em linha do grid", () => {
    // colunas de 24 casas, de popa a proa, na fileira do meio
    const middle = Array.from({ length: 24 }, (_, cell) => heightAt(8.5 + cell, 10.5));
    assert.deepEqual(middle, [...Array(4).fill(1.65), ...Array(4).fill(1.15), ...Array(10).fill(0.6), ...Array(4).fill(1.15), 0.4, 0.4]);
  });

  it("as escadas descem em rampa, dos dois lados, dentro de uma casa", () => {
    for (const side of [-1, 1]) {
      // do castelo de popa (quina em x = 16) para o convés do meio, na fileira de fora
      const row = 10.5 + side * 2;
      assert.equal(heightAt(15.9, row), 1.15);
      assert.equal(heightAt(16.5, row), 0.875);
      assert.equal(heightAt(17.1, row), 0.6);
      // do castelo de proa (quina em x = 26), para trás
      assert.equal(heightAt(25.5, row), 0.875);
      // do tombadilho (quina em x = 12) para o castelo de popa, entre as fileiras
      assert.equal(heightAt(12.5, 10.5 + side * 1.5), 1.4);
    }
    assert.equal(heightAt(16.5, 10.5), 0.6, "ao lado da escada o convés já é o de baixo");
  });

  it("a altura acompanha o lugar e o giro; a escuna tem uma só; fora do casco, 0", () => {
    const turned: Ship = { ...galleon, col: 40, row: 30, rotation: 90 };
    assert.equal(shipDeckHeight(turned, { x: 40, y: 19 }), 1.65, "popa para cima na tela");
    assert.equal(shipDeckHeight(turned, { x: 40, y: 37 }), 1.15);
    assert.equal(shipDeckHeight(turned, { x: 40, y: 30 }), 0.6);
    for (const size of ["large", "small"] as const) assert.equal(shipDeckHeight({ ...schooner, size }, { x: 20, y: 10.5 }), 0.42);
    assert.equal(heightAt(20, 14), 0);
    assert.equal(heightAt(33, 10.5), 0);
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
    const house: House = { id: "h", model: "house", cover: "clay", col: 6, row: 4, rotation: 0, seed: 1, blocks: true };
    assert.equal(landingGroundAt({ ...scene, houses: [house] }, 6, 4), null);
    assert.equal(landingGroundAt({ ...scene, houses: [house] }, 6, 7), "water");
  });
});
