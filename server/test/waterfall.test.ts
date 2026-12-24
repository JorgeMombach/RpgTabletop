import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FALL_FIELD_MAX_SIDE,
  fallField,
  findWaterfalls,
  paintRelief,
  paintTerrain,
  RELIEF_FACE,
  type FallField,
  type ReliefChunks,
  type TerrainChunks,
  type TerrainId,
} from "@rpg/shared";

// Cachoeira (docs/design/cachoeira.md): onde a água pintada cruza uma escarpa. Cada caso da tabela da regra.

type Corner = [number, number];

class MapSketch {
  readonly terrain: TerrainChunks = {};
  readonly relief: ReliefChunks = {};

  water([fromX, fromY]: Corner, [toX, toY]: Corner, terrain: TerrainId = "water") {
    paintTerrain(this.terrain, { terrain, radius: 1, strength: 1, points: [], rect: { from: { x: fromX, y: fromY }, to: { x: toX, y: toY } } });
    return this;
  }
  /** Nível em todo ponto fino do retângulo que passa em `inside`. */
  level(level: number, [fromX, fromY]: Corner, [toX, toY]: Corner, soft = false, inside: (x: number, y: number) => boolean = () => true) {
    const points: number[] = [];
    for (let y = fromY; y <= toY; y += 0.25) for (let x = fromX; x <= toX; x += 0.25) if (inside(x, y)) points.push(x, y);
    paintRelief(this.relief, { level, soft, radius: 0.13, points });
    return this;
  }
  falls() {
    return findWaterfalls(this.terrain, this.relief);
  }
}

/** Planalto de nível 1 nas linhas de cima (até a 6) e chão embaixo. */
const plateau = (level = 1, soft = false) => new MapSketch().level(level, [0, 0], [20, 6], soft);

const near = (actual: number, expected: number, slack: number, what: string) =>
  assert.ok(Math.abs(actual - expected) <= slack, `${what}: ${actual}, esperado ${expected} ± ${slack}`);

describe("cachoeira: onde há queda", () => {
  it("rio que cruza a escarpa cai uma vez, na beira, para o lado baixo", () => {
    const falls = plateau().water([8, 0], [11, 14]).falls();
    assert.equal(falls.length, 1);
    near(falls[0].width, 3, 0.5, "largura");
    near(falls[0].col, 9.5, 0.3, "coluna do meio");
    near(falls[0].row, 6, 0.3, "linha da beira");
    assert.equal(falls[0].drop, 1);
    for (const point of falls[0].lip) assert.ok(point.dy > 0.9, "a água desce o mapa");
  });

  it("sem relevo ou sem água não há queda", () => {
    assert.deepEqual(new MapSketch().water([8, 0], [11, 14]).falls(), []);
    assert.deepEqual(plateau().falls(), []);
  });

  it("dois rios, um largo e um estreito: uma queda para cada", () => {
    const falls = plateau().water([2, 0], [3, 14]).water([8, 0], [17, 14]).falls();
    assert.equal(falls.length, 2);
    const [narrow, wide] = falls.map((fall) => fall.width).sort((a, b) => a - b);
    near(narrow, 1, 0.5, "estreita");
    near(wide, 9, 0.5, "larga");
  });

  it("fio de água mais fino que a beira mínima não cai", () => {
    assert.deepEqual(plateau().water([8, 0], [8.25, 14]).falls(), []);
  });

  it("dois degraus: uma queda em cada", () => {
    const sketch = new MapSketch().level(1, [0, 0], [20, 10]).level(2, [0, 0], [20, 5]);
    const falls = sketch.water([8, 0], [11, 16]).falls();
    assert.deepEqual(
      falls.map((fall) => fall.drop),
      [1, 1],
    );
  });

  it("três níveis na mesma beira: uma queda só, com o desnível inteiro", () => {
    const falls = plateau(3).water([8, 0], [11, 14]).falls();
    assert.equal(falls.length, 1);
    assert.equal(falls[0].drop, 3);
  });

  it("relevo suave é rampa: sem queda", () => {
    assert.deepEqual(plateau(1, true).water([8, 0], [11, 14]).falls(), []);
  });

  it("beira diagonal: a queda segue a beira", () => {
    const sketch = new MapSketch().level(1, [0, 0], [16, 16], false, (x, y) => x + y < 16);
    const falls = sketch.water([6, 6], [10, 10]).falls();
    assert.equal(falls.length, 1);
    const [middle] = falls[0].lip.filter((point) => Math.abs(point.i - point.j) <= 2);
    near(middle.dx, Math.SQRT1_2, 0.1, "direção x");
    near(middle.dy, Math.SQRT1_2, 0.1, "direção y");
  });

  it("água funda em cima e mar embaixo contam como água", () => {
    const falls = plateau().water([8, 0], [11, 6.25], "waterDark").water([0, 6.25], [20, 14], "sea").falls();
    assert.equal(falls.length, 1);
    near(falls[0].width, 3, 0.75, "só onde há água em cima");
  });

  it("lago encostado no pé e água que para na beira não caem", () => {
    assert.deepEqual(plateau().water([8, 6.5], [11, 12]).falls(), []);
    assert.deepEqual(plateau().water([8, 0], [11, 6]).falls(), []);
  });

  it("a água precisa passar do pé da rocha", () => {
    const foot = 6 + RELIEF_FACE.cliff;
    assert.deepEqual(
      plateau()
        .water([8, 0], [11, foot - 0.25])
        .falls(),
      [],
    );
    assert.equal(
      plateau()
        .water([8, 0], [11, foot + 1])
        .falls().length,
      1,
    );
  });

  it("lago num buraco com sobra de pincel na borda não cai; rio que entra no buraco cai", () => {
    const hole = () => new MapSketch().level(-1, [6, 6], [14, 14]).water([5.5, 5.5], [14.5, 14.5]);
    assert.deepEqual(hole().falls(), []);
    assert.equal(hole().water([9, 0], [11, 6]).falls().length, 1);
  });

  it("vale do outro lado do zero e na junção dos pedaços (8 casas)", () => {
    const sketch = new MapSketch().level(1, [-12, -14], [12, -8]).water([-2, -14], [2, 0]);
    const falls = sketch.falls();
    assert.equal(falls.length, 1);
    near(falls[0].col, 0, 0.3, "coluna do meio");
    near(falls[0].row, -8, 0.3, "linha da beira");
  });

  it("não muda o terreno nem o relevo", () => {
    const sketch = plateau().water([8, 0], [11, 14]);
    const before = JSON.stringify([sketch.terrain, sketch.relief]);
    sketch.falls();
    assert.equal(JSON.stringify([sketch.terrain, sketch.relief]), before);
  });
});

describe("cachoeira: campo para a placa", () => {
  /** [distância até a beira, força, desnível, distância até a ponta] no ponto do mapa. */
  const sample = (field: FallField, x: number, y: number) => {
    const column = Math.floor(((x - field.col) / field.cols) * field.width);
    const line = Math.floor(((y - field.row) / field.rows) * field.height);
    const start = (line * field.width + column) * 4;
    return { distance: field.data[start], strength: field.data[start + 1], drop: field.data[start + 2], side: field.data[start + 3] };
  };

  it("negativo rio acima, cresce queda abaixo e some longe", () => {
    const field = fallField(plateau(2).water([8, 0], [11, 14]).falls()[0]);
    near(sample(field, 9.5, 5).distance, -1, 0.2, "uma casa acima");
    near(sample(field, 9.5, 8).distance, 2, 0.2, "duas casas abaixo");
    assert.ok(sample(field, 9.5, 7).strength > 0.95);
    assert.equal(sample(field, 9.5, 7).drop, 2);
    near(sample(field, 9.5, 10.98).strength, 0, 0.01, "no fim do campo");
    near(sample(field, 9.5, 3).strength, 0, 0.01, "rio acima");
    assert.deepEqual(
      field.flow.map((value) => Math.round(value)),
      [0, 1],
    );
  });

  it("no mar, a queda não se abre por cima da rocha ao lado do rio", () => {
    const field = fallField(plateau().water([8, 0], [11, 14]).water([0, 6.25], [20, 14], "sea").falls()[0]);
    assert.ok(sample(field, 9.5, 6.6).side > 1, "no meio");
    for (const y of [6.4, 6.8, 7.1]) {
      assert.ok(sample(field, 12, y).side < -0.5, `à direita, linha ${y}`);
      assert.ok(sample(field, 7, y).side < -0.5, `à esquerda, linha ${y}`);
    }
    // a face é medida da beira do penhasco, não da ponta da queda: ao lado, a distância é a mesma do meio
    near(sample(field, 12, 7).distance, sample(field, 9.5, 7).distance, 0.1, "face ao lado");
  });

  it("queda enorme perde detalhe em vez de estourar a textura", () => {
    const sketch = new MapSketch().level(1, [0, 0], [170, 170], false, (x, y) => x + y < 170).water([0, 0], [170, 170]);
    const falls = sketch.falls();
    assert.equal(falls.length, 1);
    const field = fallField(falls[0]);
    assert.ok(Math.max(field.width, field.height) <= FALL_FIELD_MAX_SIDE, `${field.width} × ${field.height}`);
    near(sample(field, 86, 86).distance, Math.SQRT2, 0.5, "abaixo da beira");
    assert.ok(sample(field, 86, 86).strength > 0.8);
  });
});
