import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CellGrid, createRandom, largestOpenSquare, outlineWalls, parseSceneGenOptions, reachableFrom } from "@rpg/shared";

// Gerador de cena (B-35, docs/design/gerador.md): mesma semente, mesmo mapa; tudo alcançável; dentro dos limites.

describe("gerador de cena: base", () => {
  it("o sorteio repete com a mesma semente e muda com outra", () => {
    const first = createRandom(42);
    const second = createRandom(42);
    const other = createRandom(43);
    const firstValues = Array.from({ length: 100 }, () => first.next());
    const secondValues = Array.from({ length: 100 }, () => second.next());
    const otherValues = Array.from({ length: 100 }, () => other.next());
    assert.deepEqual(firstValues, secondValues);
    assert.notDeepEqual(firstValues, otherValues);
    for (const value of firstValues) assert.ok(value >= 0 && value < 1, `fora de [0, 1): ${value}`);
  });

  it("int fica entre os limites, inclusive", () => {
    const random = createRandom(7);
    const seen = new Set<number>();
    for (let attempt = 0; attempt < 500; attempt++) seen.add(random.int(2, 5));
    assert.deepEqual([...seen].sort(), [2, 3, 4, 5]);
  });

  it("aceita opções válidas e recusa as inválidas com mensagem", () => {
    assert.deepEqual(parseSceneGenOptions({ kind: "dungeon", size: "small", levels: [1, 1], seed: 7 }), { kind: "dungeon", size: "small", levels: [1, 1], seed: 7 });
    const invalid: unknown[] = [
      { kind: "taverna", size: "small", levels: [1, 1], seed: 7 },
      { kind: "dungeon", size: "huge", levels: [1, 1], seed: 7 },
      { kind: "dungeon", size: "small", levels: [3, 1], seed: 7 },
      { kind: "dungeon", size: "small", levels: [1], seed: 7 },
      { kind: "dungeon", size: "small", levels: [1, 1], seed: -1 },
      { kind: "dungeon", size: "small", levels: [1, 1], seed: 2 ** 31 },
      { kind: "dungeon", size: "small", levels: [1, 1], seed: 1.5 },
      null,
    ];
    for (const raw of invalid) assert.equal(typeof parseSceneGenOptions(raw), "string", JSON.stringify(raw));
  });

  it("o contorno de um retângulo são 4 paredes", () => {
    const grid = new CellGrid(10, 10);
    grid.fillRect(1, 1, 3, 2);
    const segments = outlineWalls(grid).map((wall) => {
      const [start, end] = [wall.from, wall.to].sort((left, right) => left.col - right.col || left.row - right.row);
      return `${start.col},${start.row}-${end.col},${end.row}`;
    });
    assert.deepEqual(segments.sort(), ["1,1-1,3", "1,1-4,1", "1,3-4,3", "4,1-4,3"]);
  });

  it("o alcance não atravessa casa vazia", () => {
    const grid = new CellGrid(10, 4);
    grid.fillRect(0, 0, 3, 3);
    grid.fillRect(5, 0, 3, 3);
    const reached = reachableFrom(grid, { col: 0, row: 0 });
    assert.equal(reached.count(), 9);
    assert.equal(reached.get(5, 0), false);
  });

  it("a maior área aberta encolhe com uma casa bloqueada no meio", () => {
    const grid = new CellGrid(10, 10);
    grid.fillRect(0, 0, 8, 8);
    const blocked = new CellGrid(10, 10);
    assert.equal(largestOpenSquare(grid, blocked), 8);
    blocked.set(4, 4, true);
    assert.ok(largestOpenSquare(grid, blocked) < 8);
  });
});
