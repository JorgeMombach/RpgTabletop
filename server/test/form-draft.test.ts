import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { restoreFields } from "../../client/src/formDraft";
import { matchScore, rankResults } from "../../client/src/palette/search";

describe("rascunho de formulário (B-84)", () => {
  const blank = { name: "", hpMax: "" as string | number, animal: false, scores: { str: "" as string | number } };

  it("volta o que foi digitado, inclusive número em campo que começa vazio", () => {
    assert.deepEqual(restoreFields(blank, { name: "Lia", hpMax: 12, animal: true, scores: { str: 14 } }), {
      name: "Lia",
      hpMax: 12,
      animal: true,
      scores: { str: 14 },
    });
  });

  it("ignora lixo, tipo errado e campo que não existe", () => {
    assert.deepEqual(restoreFields(blank, { name: { a: 1 }, animal: "sim", outro: 1, scores: 3 }), blank);
    assert.deepEqual(restoreFields(blank, null), blank);
    assert.deepEqual(restoreFields(blank, "texto"), blank);
  });
});

describe("busca por outras palavras (B-84)", () => {
  it("acha pela palavra-chave, abaixo de quem tem no nome", () => {
    const log = { label: "Dados", words: "chat sussurro" };
    const named = { label: "Chat de voz" };
    assert.deepEqual(
      rankResults("chat", [log, named], [], () => "Painéis").map((item) => item.label),
      ["Chat de voz", "Dados"],
    );
    assert.equal(matchScore("sussurro", "Dados", "Painéis"), -1);
  });
});
