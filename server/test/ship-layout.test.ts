import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SHIP_KINDS, shipOutline, shipSizes } from "@rpg/shared";
import { SHIP_FAR_POINTS, shipBakeRows, shipBakeSize, shipBounds, shipNear, shipPointsFor, shipShapeKey } from "../../client/src/map/ship/shipLayout";

// Contas do desenho do navio (docs/design/navio.md, fase 2): nitidez, faixas do preparo e caixa no mapa.
describe("navio: preparo do desenho", () => {
  it("de longe só a forma leve; de perto a leve primeiro e depois a nítida, menor na Leve", () => {
    assert.deepEqual(shipPointsFor(40, "auto"), [SHIP_FAR_POINTS]);
    assert.deepEqual(shipPointsFor(100, "auto"), [SHIP_FAR_POINTS, 128]);
    assert.deepEqual(shipPointsFor(100, "light"), [SHIP_FAR_POINTS, 96]);
  });

  it("a escuna guarda o tamanho de textura medido na placa alvo", () => {
    assert.deepEqual(shipBakeSize({ kind: "schooner", size: "large" }, 128), { width: 2240, height: 569 });
    assert.deepEqual(shipBakeSize({ kind: "schooner", size: "small" }, 128), { width: 1370, height: 441 });
  });

  it("as faixas cobrem a textura inteira, cada uma dentro do orçamento", () => {
    for (const size of shipSizes("schooner")) {
      for (const points of [48, 96, 128]) {
        const { width, height } = shipBakeSize({ kind: "schooner", size }, points);
        let done = 0;
        let frames = 0;
        while (done < height) {
          const rows = shipBakeRows(width, height, done);
          assert.ok(rows >= 1 && rows * width <= 90_000);
          done += rows;
          frames++;
        }
        assert.equal(done, height);
        assert.ok(frames <= 16, `${size} a ${points}: ${frames} quadros`);
      }
    }
    assert.equal(shipBakeRows(5000, 10, 4, 100), 1, "sempre anda ao menos uma linha");
  });

  it("navios iguais dividem a forma; variação, tamanho e peça separam", () => {
    const ship = { kind: "schooner", size: "large", seed: 5 } as const;
    assert.equal(shipShapeKey(ship, "hull", 48), shipShapeKey({ ...ship }, "hull", 48));
    const keys = [shipShapeKey(ship, "rig", 48), shipShapeKey(ship, "hull", 128), shipShapeKey({ ...ship, seed: 6 }, "hull", 48)];
    assert.equal(new Set([shipShapeKey(ship, "hull", 48), ...keys]).size, 4);
  });

  it("a caixa no mapa contém o casco em qualquer giro, e o perto da tocha segue o navio", () => {
    for (const kind of SHIP_KINDS) {
      for (const rotation of [0, 45, 90, 200]) {
        const ship = { kind, size: "large", col: 10, row: 8, rotation } as const;
        const box = shipBounds(ship);
        assert.ok(shipOutline(ship).every(({ x, y }) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom));
      }
    }
    const ship = { kind: "schooner", size: "large", col: 10, row: 8, rotation: 90 } as const;
    assert.ok(shipNear(ship, 10, 16, 1));
    assert.ok(!shipNear(ship, 16, 8, 1));
  });
});
