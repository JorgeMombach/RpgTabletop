import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cellsAlong, endTrail, extendTrail, geometryOf, isTrail, startTrail, type GridKind, type GridPos, type Size } from "@rpg/shared";

/** Rastro do arraste (B-85): as casas por onde a mão levou o token. */

const cell = (col: number, row: number): GridPos => ({ col, row });
const keysOf = (cells: GridPos[]) => cells.map((one) => `${one.col},${one.row}`).join(" ");

/** Arrasta de `from` passando pelos pontos (em casas; o meio da casa 0,0 é 0.5,0.5) e devolve as casas. */
function drag(from: GridPos, points: [number, number][], options: { size?: Size; kind?: GridKind } = {}): GridPos[] {
  const { size, kind } = options;
  let trail = startTrail(from, size, kind);
  for (const [x, y] of points) trail = extendTrail(trail, { x, y }, size, kind);
  return trail.cells;
}

describe("rastro do arraste (B-85)", () => {
  it("reto, curva e volta por outro lado: todas as casas, na ordem", () => {
    const cells = drag(cell(0, 0), [
      [3.5, 0.5],
      [3.5, 2.5],
    ]);
    assert.equal(keysOf(cells), "0,0 1,0 2,0 3,0 3,1 3,2");
  });

  it("diagonal com a mão torta é um passo por casa, sem contar as casas raspadas na quina", () => {
    const cells = drag(cell(0, 0), [
      [1.3, 1.6],
      [2.7, 2.4],
      [3.4, 3.6],
    ]);
    assert.equal(keysOf(cells), "0,0 1,1 2,2 3,3");
  });

  it("reto rente à linha do grid ainda marca as casas e a curva", () => {
    const cells = drag(cell(0, 0), [
      [0.5, 0.9],
      [4.5, 0.9],
      [4.5, 3.5],
    ]);
    assert.equal(keysOf(cells), "0,0 1,0 2,0 3,0 4,0 4,1 4,2 4,3");
  });

  it("virar bem na quina entre quatro casas é cortar na diagonal", () => {
    const cells = drag(cell(0, 0), [
      [2.1, 0.9],
      [2.1, 2.5],
    ]);
    assert.equal(keysOf(cells), "0,0 1,0 2,1 2,2");
  });

  it("um pouco para a frente, um pouco para o lado e depois na diagonal: soma cada trecho", () => {
    const cells = drag(cell(0, 0), [
      [2.5, 0.5],
      [2.5, 2.5],
      [4.5, 4.5],
    ]);
    assert.equal(cells.length - 1, 6);
  });

  it("voltar por cima apaga o trecho; voltar à saída deixa só ela", () => {
    const back = drag(cell(0, 0), [
      [4.5, 0.5],
      [2.5, 0.5],
    ]);
    assert.equal(keysOf(back), "0,0 1,0 2,0");
    const home = drag(cell(0, 0), [
      [4.5, 0.5],
      [0.5, 0.5],
    ]);
    assert.equal(keysOf(home), "0,0");
  });

  it("um movimento só do mouse, bem longe, não deixa buraco", () => {
    const cells = drag(cell(0, 0), [[30.5, 11.5]]);
    assert.ok(isTrail(cells, undefined));
    assert.equal(keysOf(cells.slice(-1)), "30,11");
  });

  it("soltar perto da quina: o rastro vai até a casa em que o token encaixa", () => {
    const trail = extendTrail(startTrail(cell(0, 0), undefined, undefined), { x: 2.95, y: 1.95 }, undefined, undefined);
    const cells = endTrail(trail, cell(2, 1), undefined);
    assert.equal(keysOf(cells.slice(-1)), "2,1");
    assert.ok(isTrail(cells, undefined));
  });

  it("criatura grande: o rastro é o da casa de referência, medido pelo meio dela", () => {
    // Grande (2×2) em 0,0 tem o meio em 1,1.
    assert.equal(keysOf(drag(cell(0, 0), [[4, 1]], { size: "large" })), "0,0 1,0 2,0 3,0");
  });

  for (const kind of ["hexRows", "hexCols"] as const) {
    it(`hexagonal (${kind}): ida reta passa por hexes vizinhos e chega`, () => {
      const geometry = geometryOf(kind);
      const from = cell(1, 1);
      const to = cell(6, 4);
      const goal = geometry.center(to);
      const cells = drag(from, [[goal.x, goal.y]], { kind });
      assert.ok(isTrail(cells, kind));
      assert.equal(keysOf(cells.slice(-1)), "6,4");
      assert.equal(cells.length - 1, geometry.distance(from, to));
      assert.ok(isTrail(cellsAlong(from, to, kind), kind));
    });
  }

  it("caminho válido só tem casas vizinhas em seguida", () => {
    assert.ok(isTrail([cell(0, 0), cell(1, 1), cell(1, 2)], "square"));
    assert.ok(!isTrail([cell(0, 0), cell(2, 0)], "square"));
    assert.ok(!isTrail([cell(0, 0), cell(0, 0)], "square"));
    assert.ok(!isTrail([], "square"));
  });
});
