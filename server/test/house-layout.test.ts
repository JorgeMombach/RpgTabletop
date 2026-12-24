import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HOUSE_COVERS, HOUSE_MODELS, HOUSE_SIZE, houseCorners, type House } from "@rpg/shared";
import {
  HOUSE_FAR_POINTS,
  HOUSE_TINTS,
  HOUSE_VARIANTS,
  houseBounds,
  houseLookKey,
  houseNear,
  housePointsFor,
  roofHeight,
  houseShapeBytes,
  houseShapeKey,
} from "../../client/src/map/house/houseLayout";
import { HOUSE_PARTS } from "../../client/src/map/house/houseShapes";

// Contas do desenho das casas de telhado (docs/design/gerador.md, B-68).
describe("casa de telhado: preparo do desenho", () => {
  it("as peças de cada formato cabem no lote dele", () => {
    for (const model of HOUSE_MODELS) {
      const { cols, rows } = HOUSE_SIZE[model];
      const { wings, chimneys, dormers } = HOUSE_PARTS[model];
      assert.ok(wings.length >= 1 && wings.length <= 3 && chimneys.length <= 2 && dormers.length <= 2, `${model}: o desenho lê até 3 alas`);
      for (const [x, y, halfX, halfY] of wings) {
        assert.ok(Math.abs(x) + halfX <= cols / 2 && Math.abs(y) + halfY <= rows / 2, `${model}: ala fora do lote`);
      }
      for (const [x, y] of chimneys)
        assert.ok(
          wings.some((wing) => Math.abs(x - wing[0]) < wing[2] && Math.abs(y - wing[1]) < wing[3]),
          model,
        );
    }
  });

  it("até o zoom normal, só a forma leve; de perto, ela primeiro e depois a nítida, menor na Leve", () => {
    assert.deepEqual(housePointsFor(62, "auto"), [HOUSE_FAR_POINTS]);
    assert.deepEqual(housePointsFor(110, "auto"), [HOUSE_FAR_POINTS, 128]);
    assert.deepEqual(housePointsFor(110, "light"), [HOUSE_FAR_POINTS, 96]);
  });

  it("uma cena cheia divide poucas formas: a semente muda o tom sem outra textura", () => {
    const keys = new Set<string>();
    const looks = new Set<string>();
    let bytes = 0;
    for (const model of HOUSE_MODELS)
      for (const cover of HOUSE_COVERS)
        for (let seed = 0; seed < 500; seed++) {
          const key = houseShapeKey({ model, cover, seed }, HOUSE_FAR_POINTS);
          if (!keys.has(key)) bytes += houseShapeBytes(model, HOUSE_FAR_POINTS);
          keys.add(key);
          looks.add(houseLookKey({ model, cover, seed }));
        }
    assert.equal(keys.size, HOUSE_MODELS.length * HOUSE_COVERS.length * HOUSE_VARIANTS);
    assert.equal(looks.size, keys.size * HOUSE_TINTS.length, "cada versão sai em todos os tons");
    assert.ok(bytes < 130 * 1024 * 1024, `todas as formas de longe: ${Math.round(bytes / 1024 / 1024)} MB`);
  });

  it("a caixa no mapa contém o lote em qualquer giro, e o perto da tocha segue a casa", () => {
    for (const rotation of [0, 45, 90, 200]) {
      const house = { model: "inn", col: 10, row: 8, rotation } as const;
      const box = houseBounds(house);
      assert.ok(houseCorners(house).every(({ x, y }) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom));
    }
    const house = { model: "inn", col: 10, row: 8, rotation: 90 } as const;
    assert.ok(houseNear(house, 10, 14, 1));
    assert.ok(!houseNear(house, 15, 8, 1));
  });

  it("altura do telhado num ponto: a cumeeira é o alto, a beira é o pé-direito e fora não há telhado", () => {
    const house: House = { id: "h", model: "house", cover: "clay", col: 10, row: 6, rotation: 0, seed: 1, blocks: true };
    const [, , , halfY, , , eave] = HOUSE_PARTS.house.wings[0];
    assert.ok(Math.abs(roofHeight([house], 10, 6) - (eave + halfY * 0.66)) < 1e-9);
    assert.ok(Math.abs(roofHeight([house], 10, 6 + halfY - 0.01) - eave) < 0.02);
    assert.equal(roofHeight([house], 10, 9), 0);
    // de pé, a cumeeira gira junto; a palha é mais íngreme
    assert.ok(Math.abs(roofHeight([{ ...house, rotation: 90 }], 10, 8.5) - roofHeight([house], 10, 6)) < 1e-9);
    assert.ok(roofHeight([{ ...house, cover: "thatch" }], 10, 6) > roofHeight([house], 10, 6));
  });
});
