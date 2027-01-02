import assert from "node:assert/strict";
import { test } from "node:test";
import { nextCloseStep } from "../../client/src/closeStep";

test("fechar o app no meio do download da atualização pergunta antes, depois de salvar a sessão", () => {
  assert.equal(nextCloseStep({ unsaved: true, downloading: true }), "save");
  assert.equal(nextCloseStep({ unsaved: false, downloading: true }), "download");
});

test("sem nada pendente, o app fecha direto; só com a sessão por salvar, pergunta só dela", () => {
  assert.equal(nextCloseStep({ unsaved: false, downloading: false }), "close");
  assert.equal(nextCloseStep({ unsaved: true, downloading: false }), "save");
});
