import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fieldNumber, integerInput } from "../../client/src/integerInput";

/** Digita tecla por tecla ("⌫" apaga) e devolve o que o campo mostra. */
function typed(keys: string): string {
  let fraction = "";
  let shown = "";
  for (const key of keys) {
    const erase = key === "⌫";
    const result = integerInput(fraction, erase ? "deleteContentBackward" : "insertText", erase ? null : key);
    fraction = result.fraction;
    if (!result.block) shown = erase ? shown.slice(0, -1) : shown + key;
  }
  return shown;
}

describe("vírgula em campo de número inteiro (B-84)", () => {
  it("o que vem depois da vírgula ou do ponto é ignorado, em vez de juntar os dígitos", () => {
    assert.equal(typed("7,5"), "7");
    assert.equal(typed("1.25"), "1");
    assert.equal(typed("120"), "120");
    assert.equal(typed("-3,5"), "-3");
  });

  it("apagar desfaz primeiro o que foi ignorado", () => {
    assert.equal(typed("7,5⌫⌫2"), "72");
    assert.equal(typed("75⌫"), "7");
  });

  it("colar fica com a parte inteira", () => {
    assert.deepEqual(integerInput("", "insertFromPaste", "12,75"), { fraction: ",75", block: true, insert: "12" });
    assert.deepEqual(integerInput("", "insertFromPaste", "12"), { fraction: "", block: false });
  });
});

describe("campo decimal, o peso do item (B-100)", () => {
  it("lê a fração, para só avisar de um ajuste que houve", () => {
    assert.equal(fieldNumber("7,5", true), 7.5);
    assert.equal(fieldNumber("0.075", true), 0.075);
    assert.equal(fieldNumber("1,50", true), fieldNumber("1,5", true));
    assert.notEqual(fieldNumber("7,5", true), fieldNumber("75", true));
    assert.ok(Number.isNaN(fieldNumber("", true)));
  });
});

describe("campo com unidade (B-97)", () => {
  it("lê o número sem a unidade, para não avisar de um ajuste que não houve", () => {
    assert.equal(fieldNumber("45 s"), 45);
    assert.equal(fieldNumber("-10 ft"), -10);
    assert.equal(fieldNumber("45"), 45);
    assert.notEqual(fieldNumber("9999 s"), fieldNumber("600 s"));
    assert.ok(Number.isNaN(fieldNumber(" s")));
  });
});
