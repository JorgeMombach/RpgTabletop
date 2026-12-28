import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cellsAlong, translatedCell, type GridKind, type GridPos } from "@rpg/shared";
import { dragFollowers, formationCells, idsOnMap, NO_FOLLOWERS, straightTrail } from "../../client/src/map/groupDrag";

// Seleção múltipla (B-86, fase 4): quem anda junto no arraste, onde cada um cai e o fio em linha reta, sem tela.
const token = (id: string, pos: GridPos | null = { col: 0, row: 0 }) => ({ id, pos });

describe("quem anda junto", () => {
  const combatants = [token("a"), token("b"), token("fora-do-mapa", null), token("sozinho")];

  it("alguém do grupo leva os outros que estão no mapa", () => {
    assert.deepEqual(dragFollowers("b", ["a", "b", "fora-do-mapa", "removido"], combatants), ["a"]);
  });

  it("alguém de fora do grupo, ou um grupo que só tem ele no mapa, anda sozinho, sempre com a mesma lista vazia", () => {
    assert.equal(dragFollowers("sozinho", ["a", "b"], combatants), NO_FOLLOWERS);
    assert.equal(dragFollowers("a", [], combatants), NO_FOLLOWERS);
    assert.equal(dragFollowers("a", ["a", "fora-do-mapa"], combatants), NO_FOLLOWERS);
  });

  it("na hora de soltar, só quem ainda existe e está no mapa", () => {
    assert.deepEqual(idsOnMap(["a", "removido", "fora-do-mapa", "b"], combatants), ["a", "b"]);
  });
});

describe("casas previstas", () => {
  for (const kind of ["square", "hexRows", "hexCols"] satisfies GridKind[]) {
    it(`cada um na formação (${kind}), como o servidor calcula`, () => {
      const combatants = [token("a", { col: 3, row: 2 }), token("b", { col: 2, row: 5 }), token("fora", null)];
      const from = { col: 2, row: 2 };
      const to = { col: 7, row: 7 };
      const cells = formationCells(from, to, ["a", "b", "fora", "removido"], combatants, kind);
      assert.deepEqual(
        [...cells],
        [
          ["a", translatedCell({ col: 3, row: 2 }, from, to, kind)],
          ["b", translatedCell({ col: 2, row: 5 }, from, to, kind)],
        ],
      );
    });
  }
});

describe("fio do grupo", () => {
  const from = { col: 1, row: 1 };

  it("é a linha reta da saída até a mão, e só muda quando a casa muda", () => {
    const start = [from];
    assert.equal(straightTrail(start, from, from, "square"), start);
    const drawn = straightTrail(start, from, { col: 5, row: 3 }, "square");
    assert.deepEqual(drawn, cellsAlong(from, { col: 5, row: 3 }, "square"));
    assert.equal(straightTrail(drawn, from, { col: 5, row: 3 }, "square"), drawn);
    assert.deepEqual(straightTrail(drawn, from, from, "square"), [from]);
  });

  it("refaz se a saída mudou", () => {
    const drawn = cellsAlong({ col: 0, row: 0 }, { col: 4, row: 4 }, "square");
    assert.deepEqual(straightTrail(drawn, from, { col: 4, row: 4 }, "square"), cellsAlong(from, { col: 4, row: 4 }, "square"));
  });
});
