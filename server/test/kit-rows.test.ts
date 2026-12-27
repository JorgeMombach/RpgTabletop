import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { kitPiecesIn, type KitPieces } from "@rpg/shared";
import { kitRows } from "../../client/src/map/kits/kitRows";

// B-89, etapa 3: a lista que o mestre confere antes de guardar.
const NOTHING: KitPieces = { mobs: [], npcs: [], props: [], torches: [], chests: [], effects: [], walls: [], houses: [], bridges: [], stairs: [], ships: [] };
const barrel = (id: string, col: number) => ({ id, kind: "barrel" as const, col, row: 2, size: 1, rotation: 0, seed: 1, above: false, blocks: false });
const SCENE: KitPieces = {
  ...NOTHING,
  props: [barrel("b1", 1), barrel("b2", 2), barrel("longe", 40)],
  walls: [
    { id: "w1", from: { col: 1, row: 1 }, to: { col: 5, row: 1 } },
    { id: "porta", from: { col: 5, row: 1 }, to: { col: 6, row: 1 }, door: { open: false } },
  ],
  torches: [{ id: "arandela", col: 3, row: 1.12, style: "sconce", facing: 90 }],
  chests: [{ id: "bau", col: 4, row: 4, name: "Cofre", style: "wood", loot: [] }],
};
const AREA = { from: { col: 0, row: 0 }, to: { col: 10, row: 10 } };

function rowsWithout(...ids: string[]) {
  const without = new Set(ids);
  const inArea = (left: ReadonlySet<string>) => kitPiecesIn(SCENE, AREA, "square", { without: left, playerIds: new Set() });
  return kitRows(inArea(new Set()), inArea(without), without, (effect) => effect.name);
}
const summary = (...ids: string[]) =>
  rowsWithout(...ids).map(({ label, ids: pieces, state }) => ["name" in label ? label.name : label.message, pieces.length, state]);

describe("lista do conjunto", () => {
  it("junta as peças iguais, separa parede de porta e deixa de fora o que não está na área", () => {
    assert.deepEqual(summary(), [
      ["Cofre", 1, "in"],
      ["kits.wall", 1, "in"],
      ["kits.door", 1, "in"],
      ["torches.sconce", 1, "in"],
      ["props.barrel", 2, "in"],
    ]);
  });

  it("desmarcar a parede mostra que a arandela sai junto; o resto fica", () => {
    assert.deepEqual(
      summary("w1", "b1", "b2").map(([label, , state]) => [label, state]),
      [
        ["Cofre", "in"],
        ["kits.wall", "out"],
        ["kits.door", "in"],
        ["torches.sconce", "follows"],
        ["props.barrel", "out"],
      ],
    );
  });
});
