import assert from "node:assert/strict";
import { test } from "node:test";
import { nextCloseStep } from "../../client/src/closeStep";

const nothing = { unsaved: false, downloading: false, playersAtTable: 0 };

test("fechar o app no meio do download da atualização pergunta antes, depois de salvar a sessão", () => {
  assert.equal(nextCloseStep({ ...nothing, unsaved: true, downloading: true }), "save");
  assert.equal(nextCloseStep({ ...nothing, downloading: true }), "download");
});

test("sem nada pendente, o app fecha direto; só com a sessão por salvar, pergunta só dela", () => {
  assert.equal(nextCloseStep(nothing), "close");
  assert.equal(nextCloseStep({ ...nothing, unsaved: true }), "save");
});

test("com jogador na mesa, confirma uma vez só: as outras perguntas já avisam que vai fechar", () => {
  assert.equal(nextCloseStep({ ...nothing, playersAtTable: 2 }), "players");
  assert.equal(nextCloseStep({ unsaved: true, downloading: true, playersAtTable: 2 }), "save");
  assert.equal(nextCloseStep({ ...nothing, downloading: true, playersAtTable: 2 }), "download");
});
