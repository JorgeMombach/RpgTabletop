import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { integerInput } from "../../client/src/integerInput";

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
