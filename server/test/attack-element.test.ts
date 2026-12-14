import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { elementFor } from "../../client/src/attackElement";

// B-30: o efeito de ataque sem elemento escolhido na ficha sai pelo nome da arma ou magia.
describe("palpite do efeito pelo nome", () => {
  it("o elemento escolhido na ficha vale mais que o nome", () => {
    assert.equal(elementFor({ name: "Bola de fogo", element: "frio", spell: true }), "frio");
  });

  it("acerta armas e magias comuns em português, inglês e espanhol", () => {
    const cases: [string, boolean, string][] = [
      ["Bola de fogo", true, "fogo"],
      ["Fire Bolt", true, "fogo"],
      ["Raio de gelo", true, "frio"],
      ["Ray of Frost", true, "frio"],
      ["Relâmpago", true, "relampago"],
      ["Chama sagrada", true, "radiante"],
      ["Sacred Flame", true, "radiante"],
      ["Míssil mágico", true, "forca"],
      ["Curar ferimentos", true, "cura"],
      ["Cure Wounds", true, "cura"],
      ["Onda trovejante", true, "trovao"],
      ["Espada longa", false, "corte"],
      ["Longsword", false, "corte"],
      ["Machado grande", false, "corte"],
      ["Arco longo", false, "perfuracao"],
      ["Longbow", false, "perfuracao"],
      ["Adaga", false, "perfuracao"],
      ["Martelo de guerra", false, "impacto"],
      ["Warhammer", false, "impacto"],
      ["Mordida", false, "perfuracao"],
      ["Lâmina flamejante", false, "fogo"],
    ];
    for (const [name, spell, element] of cases) assert.equal(elementFor({ name, spell }), element, name);
  });

  it("pedaço de palavra no meio não conta (Justice não é gelo)", () => {
    assert.equal(elementFor({ name: "Justice", spell: false }), "corte");
  });

  it("sem palavra conhecida: corte para arma, força para magia", () => {
    assert.equal(elementFor({ name: "Coisa estranha", spell: false }), "corte");
    assert.equal(elementFor({ name: "Coisa estranha", spell: true }), "forca");
    assert.equal(elementFor({ spell: true }), "forca");
  });
});
