import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { repeatedSpell, spellsByLevel, usualSpellBonus, type SpellFilter } from "../../client/src/spellSearch";
import { SPELL_CATALOG } from "../src/catalog/srd51";

// B-90: busca da janela do catálogo de magias.
const none: SpellFilter = { query: "", level: null, school: null, spellClass: null };
const names = (filter: Partial<SpellFilter>, lang: "pt-BR" | "en" | "es" = "pt-BR") =>
  spellsByLevel(SPELL_CATALOG, { ...none, ...filter }, lang).flatMap((group) => group.spells.map((spell) => spell.name[lang]));

describe("busca no catálogo de magias", () => {
  it("sem filtro vem tudo, do truque ao 9º, em ordem alfabética no idioma", () => {
    const groups = spellsByLevel(SPELL_CATALOG, none, "pt-BR");
    assert.deepEqual(
      groups.map((group) => group.level),
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    );
    assert.equal(names({}).length, 319);
    const cantrips = groups[0].spells.map((spell) => spell.name["pt-BR"]);
    assert.deepEqual(cantrips, [...cantrips].sort(new Intl.Collator("pt-BR").compare));
  });

  it("acha sem acento, sem maiúscula e pelo nome em inglês", () => {
    assert.deepEqual(names({ query: " bencao " }), ["Bênção"]);
    assert.deepEqual(names({ query: "fireball" }), ["Bola de Fogo", "Bola de Fogo Adiada"]);
    assert.deepEqual(names({ query: "bola de fuego" }, "es")[0], "Bola de fuego");
    assert.deepEqual(names({ query: "xyz" }), []);
  });

  it("junta círculo, escola e classe", () => {
    assert.deepEqual(names({ level: 0, school: "evocation", spellClass: "cleric" }), ["Chama Sagrada", "Luz"]);
    assert.ok(names({ spellClass: "paladin" }).includes("Destruição Marcante"));
  });

  it("magia à mão com nome que a ficha já tem é apontada, menos ela mesma (B-98)", () => {
    const spells = [
      { id: "a", name: "Bênção", level: 1 },
      { id: "b", name: "Raio", level: 1 },
    ];
    assert.equal(repeatedSpell(spells, " bencao ")?.id, "a");
    assert.equal(repeatedSpell(spells, "Raio", "b"), undefined);
    assert.equal(repeatedSpell(spells, "Raio de Fogo"), undefined);
    assert.equal(repeatedSpell(spells, "  "), undefined);
    assert.equal(repeatedSpell(undefined, "Raio"), undefined);
  });

  it("o acerto sugerido é o de uma magia da ficha", () => {
    assert.equal(usualSpellBonus(undefined), undefined);
    assert.equal(
      usualSpellBonus([
        { id: "a", name: "Luz", level: 0 },
        { id: "b", name: "Raio", level: 1, bonus: 6 },
      ]),
      6,
    );
  });
});
