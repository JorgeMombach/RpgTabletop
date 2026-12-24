import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BIOMES, WORLD_COLS, WORLD_ROWS, type Biome, type WorldLabel, type WorldPin } from "@rpg/shared";
import { labelKindAt, mergeItems, moved, sameItem, sceneKindAt, stillPending } from "../../client/src/map/world/worldItems";

const spot = { x: 300, y: 200 };

/** Uma terra só de um bioma, com a costa à mesma distância em todo lugar. */
function land(biome: Biome, coast: number) {
  return {
    coast: new Float32Array(WORLD_COLS * WORLD_ROWS).fill(coast),
    tint: new Uint8Array(WORLD_COLS * WORLD_ROWS).fill(BIOMES.indexOf(biome)),
    glyphs: [],
    rivers: [],
  };
}
const peak = { kind: "peak" as const, x: 304, y: 200, size: 6, seed: 1 };

describe("edição do mundo no client", () => {
  it("a cena sugerida segue o lugar, a água, a serra e o bioma", () => {
    assert.equal(sceneKindAt(land("forest", 40), [], spot), "forest");
    assert.equal(sceneKindAt(land("desert", 40), [], spot), "desert");
    assert.equal(sceneKindAt(land("grass", 40), [], spot), "field");
    assert.equal(sceneKindAt(land("forest", 2), [], spot), "coast");
    assert.equal(sceneKindAt(land("forest", -30), [], spot), "sea");
    assert.equal(sceneKindAt({ ...land("grass", 40), glyphs: [peak] }, [], spot), "cave");
    assert.equal(sceneKindAt({ ...land("grass", 40), rivers: [{ points: [{ x: 302, y: 201 }] }] }, [], spot), "river");
    const ruins = { symbol: "ruins" as const, x: 303, y: 200 };
    const mine = { symbol: "mine" as const, x: 306, y: 200 };
    assert.equal(sceneKindAt(land("forest", 40), [mine, ruins], spot), "dungeon", "vale o lugar mais perto");
    assert.equal(sceneKindAt(land("forest", 40), [{ ...ruins, x: 340 }], spot), "forest", "longe não conta");
    assert.equal(sceneKindAt(land("grass", 40), [{ ...ruins, symbol: "city" }], spot), "city", "a cidade do mundo abre a cena de cidade");
  });

  it("o nome novo já nasce como mar, montanha ou região", () => {
    assert.equal(labelKindAt(land("sea", -10), spot), "sea");
    assert.equal(labelKindAt({ ...land("grass", 40), glyphs: [peak] }, spot), "range");
    assert.equal(labelKindAt(land("grass", 40), spot), "region");
  });

  it("mover não sai do mundo, e o nome que seguia a serra fica reto", () => {
    const label: WorldLabel = { id: "n1", kind: "range", text: "Serra", x: 5, y: 5, size: "normal", path: [1, 2, 3, 4] };
    const { item } = moved({ list: "labels", item: label }, { x: -20, y: 123.456 });
    assert.ok(sameItem(item, { id: "n1", kind: "range", text: "Serra", x: 0, y: 123.5, size: "normal", fixed: true }));
  });

  it("a mudança vale na tela até o servidor devolver o mesmo", () => {
    const pin: WorldPin = { id: "m1", icon: "flag", text: "", x: 1, y: 1 };
    const other = { ...pin, id: "m2" };
    const changed = { ...pin, x: 9 };
    const added = { ...pin, id: "m3" };
    const pending = { m1: changed, m2: null, m3: added };
    assert.deepEqual(mergeItems([pin, other], pending), [changed, added]);
    assert.equal(stillPending([pin, other], pending), pending, "nada chegou");
    assert.deepEqual(stillPending([changed, other, added], pending), { m2: null });
    assert.deepEqual(stillPending([changed, added], pending), {});
  });
});
