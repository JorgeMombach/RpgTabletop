import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { refitShip, SHIP_KINDS, shipSizes, snapShip, snapShipTurn, type Ship } from "@rpg/shared";
import { SHIP_MODELS, shipModelOf } from "../../client/src/map/ship/shipLayout";

// As contas da ferramenta Navio (docs/design/navio.md, fase 3): o encaixe no grid e o giro pela alça.
const schooner: Ship = { id: "s1", kind: "schooner", size: "large", col: 20, row: 10.5, rotation: 0, seed: 11, rigging: true };

describe("ferramenta Navio: encaixe", () => {
  it("reto, as fileiras do convés caem nas casas: o meio depende do tamanho", () => {
    // três fileiras: o meio do casco no meio de uma casa; ao comprido (14 casas), numa linha
    assert.deepEqual(snapShip({ ...schooner, col: 20.3, row: 10.8 }, false), { col: 20, row: 10.5 });
    // duas fileiras por 8 casas: numa linha nos dois sentidos
    assert.deepEqual(snapShip({ ...schooner, size: "small", col: 20.3, row: 10.8 }, false), { col: 20, row: 11 });
  });

  it("de lado (90° e 270°), a conta troca de sentido", () => {
    for (const rotation of [90, 270]) assert.deepEqual(snapShip({ ...schooner, rotation, col: 20.3, row: 10.8 }, false), { col: 20.5, row: 11 });
    assert.deepEqual(snapShip({ ...schooner, rotation: 180, col: 20.3, row: 10.8 }, false), { col: 20, row: 10.5 });
  });

  it("torto, encaixa na meia casa; com Shift, livre em centésimos", () => {
    assert.deepEqual(snapShip({ ...schooner, rotation: 45, col: 20.3, row: 10.8 }, false), { col: 20.5, row: 11 });
    assert.deepEqual(snapShip({ ...schooner, col: 20.3041, row: 10.8 }, true), { col: 20.3, row: 10.8 });
  });

  it("casas negativas encaixam igual", () => {
    assert.deepEqual(snapShip({ ...schooner, col: -3.2, row: -4.1 }, false), { col: -3, row: -4.5 });
  });
});

describe("ferramenta Navio: girar e trocar o tamanho", () => {
  it("navio encaixado continua encaixado, e desfazer o giro na mão volta ao mesmo lugar", () => {
    const turned = { ...schooner, ...refitShip(schooner, { rotation: 90 }) };
    assert.deepEqual([turned.col, turned.row, turned.rotation], [20.5, 10, 90]);
    const back = { ...turned, ...refitShip(turned, { rotation: 0 }) };
    assert.deepEqual([back.col, back.row, back.rotation], [20, 10.5, 0], "ir e voltar não faz o navio andar");
  });

  it("trocar o tamanho e voltar também não faz o navio andar", () => {
    const small = { ...schooner, ...refitShip(schooner, { size: "small" }) };
    assert.deepEqual([small.size, small.col, small.row], ["small", 20, 10]);
    const large = { ...small, ...refitShip(small, { size: "large" }) };
    assert.deepEqual([large.size, large.col, large.row], ["large", 20, 10.5]);
  });

  it("o galeão (24 casas por 5 fileiras) encaixa como a escuna grande, e trocar de navio mantém o lugar", () => {
    assert.deepEqual(snapShip({ ...schooner, kind: "galleon", col: 20.3, row: 10.8 }, false), { col: 20, row: 10.5 });
    assert.deepEqual(refitShip(schooner, { kind: "galleon" }), { kind: "galleon" });
    const small: Ship = { ...schooner, size: "small", row: 11 };
    assert.deepEqual(refitShip(small, { kind: "galleon", size: "large" }), { kind: "galleon", size: "large", row: 11.5 });
  });

  it("o seletor oferece todos os navios do contrato, e cada um é reconhecido", () => {
    const offered = SHIP_MODELS.map(({ kind, size }) => `${kind} ${size}`).sort();
    assert.deepEqual(offered, SHIP_KINDS.flatMap((kind) => shipSizes(kind).map((size) => `${kind} ${size}`)).sort());
    for (const model of SHIP_MODELS) assert.equal(shipModelOf({ ...schooner, kind: model.kind, size: model.size }), model);
  });

  it("escuna pequena vira galeão e volta sem o navio andar", () => {
    const small: Ship = { ...schooner, size: "small", col: 20, row: 11 };
    const galleon: Ship = { ...small, ...refitShip(small, { kind: "galleon", size: "large" }) };
    const back: Ship = { ...galleon, ...refitShip(galleon, { kind: "schooner", size: "small" }) };
    assert.deepEqual([back.kind, back.size, back.col, back.row], ["schooner", "small", 20, 11]);
  });

  it("navio posto livre fica onde está, e só vai o que mudou", () => {
    const loose = { ...schooner, col: 20.37 };
    assert.deepEqual(refitShip(loose, { rotation: 90 }), { rotation: 90 });
    assert.deepEqual(refitShip(schooner, { rotation: 180 }), { rotation: 180 });
  });

  it("a alça gruda nos giros retos e nas diagonais; com Shift, vale qualquer grau", () => {
    assert.equal(snapShipTurn(86.4, false), 90);
    assert.equal(snapShipTurn(-3, false), 0);
    assert.equal(snapShipTurn(357, false), 0);
    assert.equal(snapShipTurn(100.4, false), 100);
    assert.equal(snapShipTurn(86.4, true), 86);
    assert.equal(snapShipTurn(-10, true), 350);
    assert.equal(snapShipTurn(359.8, true), 0);
  });
});
