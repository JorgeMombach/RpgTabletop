import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SHIP_KINDS, shipOutline, shipSizes, type Ship } from "@rpg/shared";
import {
  GALLEON_HULL_SPLIT,
  SHIP_FAR_POINTS,
  SHIP_MEMORY_LIMIT,
  SHIP_PIECES,
  shipBakeBudget,
  shipBakeParts,
  shipBakeRows,
  shipBakeSize,
  shipBounds,
  shipBox,
  shipMemory,
  shipNear,
  shipPointsFor,
  shipsCrowded,
  shipShapeKey,
} from "../../client/src/map/ship/shipLayout";

type ShipModel = Pick<Ship, "kind" | "size">;
const schooner: ShipModel = { kind: "schooner", size: "large" };
const galleon: ShipModel = { kind: "galleon", size: "large" };
const fleet = (ship: ShipModel, count: number) => Array.from({ length: count }, () => ship);

// Contas do desenho do navio (docs/design/navio.md, fase 2): nitidez, faixas do preparo e caixa no mapa.
describe("navio: preparo do desenho", () => {
  it("de longe só a forma leve; de perto a leve primeiro e depois a nítida, menor na Leve", () => {
    const near = { pixelsPerCell: 100, quality: "auto", crowded: false } as const;
    for (const kind of SHIP_KINDS)
      for (const piece of SHIP_PIECES) assert.deepEqual(shipPointsFor(kind, piece, { ...near, pixelsPerCell: 40 }), [SHIP_FAR_POINTS]);
    for (const piece of SHIP_PIECES) {
      assert.deepEqual(shipPointsFor("schooner", piece, near), [SHIP_FAR_POINTS, 128]);
      assert.deepEqual(shipPointsFor("schooner", piece, { ...near, quality: "light" }), [SHIP_FAR_POINTS, 96]);
      assert.deepEqual(shipPointsFor("schooner", piece, { ...near, crowded: true }), [SHIP_FAR_POINTS, 128], "a escuna não cede");
    }
    assert.deepEqual(shipPointsFor("galleon", "hull", near), [SHIP_FAR_POINTS, 128]);
    assert.deepEqual(shipPointsFor("galleon", "rig", near), [SHIP_FAR_POINTS, 96]);
    for (const reduced of [{ ...near, crowded: true }, { ...near, quality: "light" } as const]) {
      assert.deepEqual(shipPointsFor("galleon", "hull", reduced), [SHIP_FAR_POINTS, 96]);
      assert.deepEqual(shipPointsFor("galleon", "rig", reduced), [SHIP_FAR_POINTS, 64]);
    }
  });

  it("teto de memória: um ou dois galeões na nitidez cheia; com mais, eles cedem e a cena cabe", () => {
    for (const ships of [fleet(schooner, 4), fleet(galleon, 1), fleet(galleon, 2)]) assert.ok(!shipsCrowded(ships), `${ships.length} ${ships[0].kind}`);
    for (const ships of [fleet(galleon, 3), fleet(galleon, 4), [...fleet(galleon, 2), schooner], [...fleet(galleon, 1), ...fleet(schooner, 3)]]) {
      assert.ok(shipsCrowded(ships));
      assert.ok(shipMemory(ships, true) <= SHIP_MEMORY_LIMIT, `${shipMemory(ships, true).toFixed(1)} MB`);
    }
  });

  it("galeão: a caixa da mastreação contém a do casco, e o corte do preparo fica dentro dela", () => {
    const hull = shipBox(galleon, "hull");
    const rig = shipBox(galleon, "rig");
    assert.ok(rig.centerX - rig.reachX <= hull.centerX - hull.reachX && rig.centerX + rig.reachX >= hull.centerX + hull.reachX);
    assert.ok(rig.reachY >= hull.reachY);
    assert.ok(GALLEON_HULL_SPLIT > hull.centerX - hull.reachX && GALLEON_HULL_SPLIT < hull.centerX + hull.reachX);
    assert.deepEqual(shipBakeParts("galleon", "hull"), [1, 2]);
    for (const piece of SHIP_PIECES) assert.deepEqual(shipBakeParts("schooner", piece), [0]);
    assert.deepEqual(shipBox(schooner, "hull"), shipBox(schooner, "rig"));
  });

  it("a escuna guarda o tamanho de textura medido na placa alvo", () => {
    for (const piece of SHIP_PIECES) {
      assert.deepEqual(shipBakeSize(schooner, piece, 128), { width: 2240, height: 569 });
      assert.deepEqual(shipBakeSize({ kind: "schooner", size: "small" }, piece, 128), { width: 1370, height: 441 });
    }
  });

  it("as faixas cobrem a textura inteira, cada uma dentro do orçamento", () => {
    for (const kind of SHIP_KINDS) {
      for (const size of shipSizes(kind)) {
        for (const piece of SHIP_PIECES) {
          for (const points of [48, 64, 96, 128]) {
            const { width, height } = shipBakeSize({ kind, size }, piece, points);
            const budget = shipBakeBudget(kind, piece);
            let done = 0;
            let frames = 0;
            while (done < height) {
              const rows = shipBakeRows(width, height, done, budget);
              assert.ok(rows >= 1 && rows * width <= budget);
              done += rows;
              frames++;
            }
            assert.equal(done, height);
            // a forma de longe sai em no máximo 8 quadros; a de perto pode levar até um segundo, com a outra na tela
            const most = points === SHIP_FAR_POINTS ? 8 : kind === "schooner" ? 16 : 60;
            assert.ok(frames <= most, `${kind} ${size} ${piece} a ${points}: ${frames} quadros`);
          }
        }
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
