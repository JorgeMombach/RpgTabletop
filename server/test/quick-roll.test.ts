import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildExpr, quickRollOf } from "../../client/src/quickRoll";

// B-42: escolher no painel Dados um ataque ou magia salvos. Com acerto rola o d20; sem acerto (magia de
// salvaguarda, "Raio de fogo" só com dano) rola o dano direto, em vez de só preencher o campo.
describe("escolha rápida no painel Dados", () => {
  it("com acerto rola o d20 com o bônus", () => {
    assert.deepEqual(quickRollOf({ bonus: 5, damage: "1d8+3" }), { kind: "attack", expr: "1d20+5" });
    assert.deepEqual(quickRollOf({ bonus: -1 }), { kind: "attack", expr: "1d20-1" });
    assert.deepEqual(quickRollOf({ bonus: 0, damage: "1d6" }), { kind: "attack", expr: "1d20" });
  });

  it("sem acerto rola o dano direto", () => {
    assert.deepEqual(quickRollOf({ damage: "1d10" }), { kind: "damage", expr: "1d10" });
    assert.deepEqual(quickRollOf({ damage: " 8d6 " }), { kind: "damage", expr: "8d6" });
  });

  it("sem acerto nem dano não rola nada", () => {
    assert.equal(quickRollOf({}), null);
    assert.equal(quickRollOf({ damage: "  " }), null);
  });

  it("monta a fórmula do d20 com o modificador", () => {
    assert.equal(buildExpr(1, 20, 0), "1d20");
    assert.equal(buildExpr(2, 6, 3), "2d6+3");
    assert.equal(buildExpr(1, 20, -2), "1d20-2");
  });
});
