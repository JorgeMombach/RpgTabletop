import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ITEM_KINDS, LIMITS, WEAPON_PROPERTIES, type ItemEntry } from "@rpg/shared";
import { damageOf, itemInfoOf } from "../src/actions/sheet";
import { catalogItem, catalogItemDetails, ITEM_CATALOG } from "../src/catalog/srd51";
import { normalizeExpression } from "../src/dice";
import { countOf, numbersOf } from "./catalogText";

// Catálogo de itens do SRD 5.1 (B-100, docs/design/catalogo-itens.md).
const LANGS = ["pt-BR", "en", "es"] as const;
const entry = (id: string): ItemEntry => catalogItem(id) ?? assert.fail(`sem ${id}`);

describe("dados do catálogo de itens", () => {
  it("traz os 245 itens, com nome nos três idiomas e valores que a ficha aceita", () => {
    assert.equal(ITEM_CATALOG.length, 245);
    assert.equal(new Set(ITEM_CATALOG.map((item) => item.id)).size, 245);
    const ofKind = (kind: ItemEntry["kind"]) => ITEM_CATALOG.filter((item) => item.kind === kind).length;
    assert.equal(ofKind("weapon"), 37);
    assert.equal(ofKind("armor"), 13, "12 armaduras e o escudo");
    for (const item of ITEM_CATALOG) {
      assert.match(item.id, /^srd:[a-z0-9-]+$/);
      assert.ok(ITEM_KINDS.includes(item.kind), item.id);
      for (const lang of LANGS) {
        assert.ok(item.name[lang] && item.name[lang].length <= LIMITS.spellName, `${item.id} ${lang}`);
        assert.deepEqual(itemInfoOf({ ac: item.ac?.[lang], weight: item.weight, price: item.price }), {
          ...(item.ac && { ac: item.ac[lang] }),
          ...(item.weight !== undefined && { weight: item.weight }),
          price: item.price,
        });
      }
      for (const damage of [item.damage, item.weapon?.versatile]) {
        if (damage !== undefined) assert.equal(normalizeExpression(damageOf(damage) ?? ""), damage, item.id);
      }
      assert.equal(!!item.weapon, item.kind === "weapon", item.id);
      assert.equal(!!item.armor, item.kind === "armor", item.id);
      for (const property of item.weapon?.properties ?? []) assert.ok(WEAPON_PROPERTIES.includes(property), item.id);
      assert.equal(!!item.weapon?.versatile, !!item.weapon?.properties.includes("versatile"), item.id);
    }
  });

  it("nomes não se repetem em nenhum idioma", () => {
    for (const lang of LANGS) {
      const names = ITEM_CATALOG.map((item) => item.name[lang].toLowerCase());
      assert.deepEqual(
        names.filter((name, index) => names.indexOf(name) !== index),
        [],
        lang,
      );
    }
  });

  it("arma, armadura e escudo trazem o que o livro diz", () => {
    assert.deepEqual(entry("srd:greatsword"), {
      id: "srd:greatsword",
      name: { "pt-BR": "Espada Grande", en: "Greatsword", es: "Mandoble" },
      kind: "weapon",
      damage: "2d6",
      element: "corte",
      weight: 6,
      price: { amount: 50, coin: "gp" },
      weapon: { martial: true, properties: ["heavy", "twoHanded"] },
    });
    assert.equal(entry("srd:longsword").weapon?.versatile, "1d10");
    assert.deepEqual(entry("srd:longbow").weapon?.range, [150, 600]);
    assert.equal(entry("srd:dagger").weapon?.martial, undefined);
    assert.deepEqual(entry("srd:breastplate").ac, { "pt-BR": "14 + DES (máx. 2)", en: "14 + Dex (max 2)", es: "14 + DES (máx. 2)" });
    assert.deepEqual([entry("srd:breastplate").weight, entry("srd:breastplate").price], [20, { amount: 400, coin: "gp" }]);
    assert.equal(entry("srd:leather-armor").ac?.en, "11 + Dex");
    assert.deepEqual(entry("srd:chain-mail").armor, { category: "heavy", strength: 13, stealth: true });
    const shield = entry("srd:shield");
    assert.deepEqual([shield.ac?.es, shield.weight, shield.price, shield.armor], ["+2", 6, { amount: 10, coin: "gp" }, { category: "shield" }]);
  });

  it("arruma o que a fonte erra", () => {
    for (const id of ["acid", "copper-piece", "silver-piece", "electrum-piece", "gold-piece", "platinum-piece", "essense-of-ether"])
      assert.equal(catalogItem(`srd:${id}`), undefined, id);
    assert.equal(entry("srd:rod").weight, 2);
    assert.deepEqual(entry("srd:arrow-bow").price, { amount: 5, coin: "cp" });
    assert.deepEqual([entry("srd:sling-bullets").price, entry("srd:sling-bullets").weight], [{ amount: 4, coin: "cp" }, 1.5], "20 balas");
    assert.equal(entry("srd:cow").weight, undefined, "o SRD não pesa os animais");
    for (const id of ["blowgun", "net"]) assert.equal(entry(`srd:${id}`).damage, undefined, id);
    assert.deepEqual([entry("srd:acid-vial").damage, entry("srd:acid-vial").element], ["2d6", "acido"]);
    assert.ok(ITEM_CATALOG.filter((item) => item.kind === "poison").every((item) => !item.damage));
    assert.deepEqual(entry("srd:explorers-pack").price, { amount: 10, coin: "gp" });
  });
});

describe("textos dos itens", () => {
  const texts = ITEM_CATALOG.flatMap(({ id }) => {
    const text = catalogItemDetails(id)?.text;
    return text ? [{ id, text }] : [];
  });

  it("só fica sem texto o que não tem nada a dizer além do nome", () => {
    assert.equal(catalogItemDetails("srd:nada"), null);
    assert.deepEqual(catalogItemDetails("srd:dagger"), {});
    const kindsWithAllTexts = new Set(["armor", "tool", "poison"]);
    const withText = new Set(texts.map(({ id }) => id));
    for (const item of ITEM_CATALOG) if (kindsWithAllTexts.has(item.kind)) assert.ok(withText.has(item.id), item.id);
    for (const id of ["blowgun", "net", "lance", "explorers-pack", "torch"]) assert.ok(withText.has(`srd:${id}`), id);
    assert.match(catalogItemDetails("srd:blowgun")?.text?.["pt-BR"] ?? "", /\b1 de dano perfurante/);
  });

  it("têm os mesmos números, itens de lista e negritos do inglês", () => {
    const wrong: string[] = [];
    for (const { id, text } of texts) {
      for (const lang of ["pt-BR", "es"] as const) {
        const same =
          numbersOf(text[lang]).join(" ") === numbersOf(text.en).join(" ") &&
          countOf(text[lang], /^\* /gm) === countOf(text.en, /^\* /gm) &&
          countOf(text[lang], /\*\*/g) === countOf(text.en, /\*\*/g);
        if (!same) wrong.push(`${id} ${lang}`);
      }
    }
    assert.deepEqual(wrong, []);
  });

  it("a janela sabe mostrar a formatação, e nenhum texto fala de outra parte do livro", () => {
    for (const { id, text } of texts) {
      for (const lang of LANGS) {
        assert.ok(text[lang], `${id} ${lang}`);
        assert.doesNotMatch(text[lang], /^[|#-]|_/m, `${id} ${lang}`);
        for (const line of text[lang].split("\n")) assert.equal(countOf(line, /\*\*/g) % 2, 0, `${id} ${lang}`);
      }
      assert.doesNotMatch(text.en, /this section|on the table|Tools table|\bDM\b/, id);
    }
  });
});
