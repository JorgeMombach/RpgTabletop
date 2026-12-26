// Formulário com algo digitado e não salvo (client/src/unsavedForms.ts): a ficha e o baú perguntam antes de fechar (B-84).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createUnsavedForms, formSnapshot } from "../../client/src/unsavedForms";

describe("formulários não salvos", () => {
  it("há algo a perder enquanto um formulário mudado estiver aberto", () => {
    const forms = createUnsavedForms();
    assert.equal(forms.any(), false);
    const removeSpell = forms.add();
    const removeCondition = forms.add();
    removeSpell();
    removeSpell(); // sair duas vezes não conta pelo outro
    assert.equal(forms.any(), true);
    removeCondition();
    assert.equal(forms.any(), false);
  });

  it("uma janela não responde pela outra", () => {
    const sheet = createUnsavedForms();
    const chest = createUnsavedForms();
    sheet.add();
    assert.equal(chest.any(), false);
  });

  it("a aba responde só pelos formulários dela, e a ficha por todos", () => {
    const sheet = createUnsavedForms();
    const tab = createUnsavedForms(sheet);
    const removeCondition = sheet.add();
    assert.equal(tab.any(), false, "a condição fica ao lado das abas: trocar de aba não a perde");
    const removeSpell = tab.add();
    removeCondition();
    assert.equal(tab.any(), true);
    assert.equal(sheet.any(), true, "fechar a ficha perde a magia da aba");
    removeSpell();
    assert.equal(sheet.any(), false);
  });

  it("digitar e voltar ao que era não conta como mudança", () => {
    const opened = formSnapshot({ name: "Baú", loot: [{ kind: "item", name: "Corda", qty: 1 }] });
    assert.notEqual(formSnapshot({ name: "Baú", loot: [{ kind: "item", name: "Corda", qty: 2 }] }), opened);
    // O campo de número devolve texto em alguns casos.
    assert.equal(formSnapshot({ name: "Baú", loot: [{ kind: "item", name: "Corda", qty: "1" }] }), opened);
    assert.notEqual(formSnapshot({ bonus: "" }), formSnapshot({ bonus: 0 }), "vazio não é zero");
  });
});
