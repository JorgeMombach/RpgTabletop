import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ITEM_KINDS, type CatalogLang, type InventoryItem } from "@rpg/shared";
import { en } from "../../client/src/i18n/en";
import { es } from "../../client/src/i18n/es";
import { ptBR, type MessageKey } from "../../client/src/i18n/pt-BR";
import { damageKey, infoText, itemLabel, itemStat, priceText, rarityText, weightText } from "../../client/src/itemFacts";
import { copyOnSheet, itemsByKind, ownedQty, qtyOf, searchedChoice, type ItemFilter } from "../../client/src/itemSearch";
import { catalogItem, ITEM_CATALOG } from "../src/catalog/srd51";

// B-100: busca e textos curtos da janela do catálogo de itens.
const none: ItemFilter = { query: "", kind: null, rarity: null };
const names = (filter: Partial<ItemFilter>, lang: CatalogLang = "pt-BR") =>
  itemsByKind(ITEM_CATALOG, { ...none, ...filter }, lang).flatMap((group) => group.items.map((item) => item.name[lang]));
const entry = (id: string) => catalogItem(id) ?? assert.fail(`sem ${id}`);

describe("busca no catálogo de itens", () => {
  it("sem filtro vem tudo, por tipo e em ordem alfabética no idioma", () => {
    for (const lang of ["pt-BR", "en", "es"] as const) {
      const groups = itemsByKind(ITEM_CATALOG, none, lang);
      assert.deepEqual(
        groups.map((group) => group.kind),
        [...ITEM_KINDS],
      );
      assert.equal(names({}, lang).length, ITEM_CATALOG.length);
      for (const group of groups) {
        const found = group.items.map((item) => item.name[lang]);
        assert.deepEqual(found, [...found].sort(new Intl.Collator(lang).compare), `${lang} ${group.kind}`);
      }
    }
  });

  it("acha sem acento, sem maiúscula e pelo nome em inglês", () => {
    assert.deepEqual(names({ query: "espada", kind: "weapon" }), ["Espada Curta", "Espada Grande", "Espada Longa"]);
    assert.deepEqual(names({ query: " greatsword ", kind: "weapon" }), ["Espada Grande"]);
    assert.deepEqual(names({ query: "mandoble", kind: "weapon" }, "es"), ["Mandoble"]);
    assert.ok(names({ query: "acido" }).includes("Ácido (frasco)"));
    assert.deepEqual(names({ query: "xyz" }), []);
  });

  it("junta tipo e busca", () => {
    assert.deepEqual(names({ kind: "poison", query: "verme" }), ["Veneno de Verme Púrpura"]);
    assert.equal(names({ kind: "weapon" }).length, 37);
  });

  it("nome de versão acha o item mágico, uma vez só e depois do comum", () => {
    const groups = itemsByKind(ITEM_CATALOG, { ...none, query: "espada longa" }, "pt-BR");
    assert.deepEqual(
      groups.map((group) => group.kind),
      ["weapon", "magic"],
    );
    assert.deepEqual(
      groups[0].items.map((item) => item.id),
      ["srd:longsword"],
    );
    const magic = groups[1].items.map((item) => item.id);
    assert.equal(new Set(magic).size, magic.length);
    for (const id of ["srd:weapon-plus", "srd:flame-tongue"]) assert.ok(magic.includes(id), id);
    assert.deepEqual(names({ query: "espada longa +2" }), ["Arma +1, +2 ou +3"]);
    assert.deepEqual(names({ query: "pocao de cura maior" }), ["Poção de Cura"]);
    assert.deepEqual(names({ query: "longsword +2" }), ["Arma +1, +2 ou +3"], "em inglês também");
  });

  it("o item mágico abre na versão que a busca achou", () => {
    const group = (id: string) => ITEM_CATALOG.find((item) => item.id === id) ?? assert.fail(`sem ${id}`);
    const choice = (id: string, filter: Partial<ItemFilter>) => searchedChoice(ITEM_CATALOG, group(id), { ...none, ...filter }, "pt-BR");
    assert.deepEqual(choice("srd:weapon-plus", { query: "espada longa +2" }), { variant: "2", base: "srd:longsword" });
    assert.deepEqual(choice("srd:weapon-plus", { query: "espada longa", rarity: "rare" }), { variant: "2", base: "srd:longsword" });
    assert.deepEqual(choice("srd:potion-of-healing", { query: "cura maior" }), { variant: "greater" });
    assert.deepEqual(choice("srd:weapon-plus", { rarity: "rare" }), { variant: "2" }, "sem nome buscado, a arma fica na primeira da lista");
    assert.deepEqual(choice("srd:weapon-plus", { query: "arma" }), { variant: "1" }, "o nome é o do item, não de uma versão");
    assert.deepEqual(choice("srd:weapon-plus", { query: "xyz" }), {}, "aberto por fora da busca");
    assert.deepEqual(choice("srd:dagger", { query: "adaga" }), {});
  });

  it("raridade mostra só mágicos, e vale para a versão buscada", () => {
    const rare = itemsByKind(ITEM_CATALOG, { ...none, rarity: "rare" }, "pt-BR");
    assert.deepEqual(
      rare.map((group) => group.kind),
      ["magic"],
    );
    const ids = rare[0].items.map((item) => item.id);
    for (const id of ["srd:ring-of-protection", "srd:weapon-plus", "srd:potion-of-healing"]) assert.ok(ids.includes(id), id);
    assert.ok(!ids.includes("srd:bag-of-holding"));
    assert.deepEqual(names({ query: "espada longa +2", rarity: "rare" }), ["Arma +1, +2 ou +3"]);
    assert.deepEqual(names({ query: "espada longa +2", rarity: "uncommon" }), [], "a +2 não é incomum");
    assert.deepEqual(names({ rarity: "artifact" }), ["Orbe dos Dragões"]);
  });
});

describe("o item do catálogo que já está na ficha", () => {
  const inventory: InventoryItem[] = [
    { id: "a", name: "Adaga", qty: 2, source: "srd:dagger" },
    { id: "b", name: "Adaga", qty: 5 },
    { id: "c", name: "Adaga de prata", qty: 1, source: "srd:dagger", bonus: 5, damage: "1d4+3" },
  ];

  it("soma as linhas da mesma origem e ignora o item feito à mão", () => {
    assert.deepEqual([...ownedQty(inventory)], [["srd:dagger", 3]]);
    assert.equal(ownedQty(undefined).size, 0);
  });

  it("na lista, as versões do mesmo item mágico somam na linha dele; no item aberto, cada uma conta a sua", () => {
    const magic: Pick<InventoryItem, "source" | "qty">[] = [
      { source: "srd:weapon-plus/1/dagger", qty: 2 },
      { source: "srd:weapon-plus/2/dagger", qty: 1 },
      { source: "srd:dagger", qty: 4 },
    ];
    assert.deepEqual(
      [...ownedQty(magic)],
      [
        ["srd:weapon-plus", 3],
        ["srd:dagger", 4],
      ],
    );
    assert.deepEqual([qtyOf(magic, "srd:weapon-plus/1/dagger"), qtyOf(magic, "srd:weapon-plus/3/dagger"), qtyOf(undefined, "srd:dagger")], [2, 0, 0]);
  });

  it("a sugestão de bônus e dano vem da última cópia", () => {
    assert.equal(copyOnSheet(inventory, "srd:dagger")?.id, "c");
    assert.equal(copyOnSheet(inventory, "srd:shield"), undefined);
    assert.equal(copyOnSheet(undefined, "srd:dagger"), undefined);
  });
});

describe("peso, preço e o resumo da linha", () => {
  const LANGS = { "pt-BR": ptBR, en, es };
  const texts =
    (lang: CatalogLang) =>
    (key: MessageKey, params: Record<string, string | number> = {}) =>
      Object.entries(params).reduce((text, [name, value]) => text.replace(`{${name}}`, String(value)), LANGS[lang][key] ?? ptBR[key]);
  const stat = (id: string, lang: CatalogLang = "pt-BR") => itemStat(entry(id), lang, texts(lang));

  it("o número segue o idioma; o peso é sempre em lb", () => {
    assert.deepEqual([weightText(1.5, "pt-BR"), weightText(1.5, "en"), weightText(1.5, "es")], ["1,5 lb", "1.5 lb", "1,5 lb"]);
    assert.equal(weightText(0.075, "pt-BR"), "0,075 lb", "o virote pesa pouco, mas não zero");
    const price = entry("srd:keelboat").price ?? assert.fail("sem preço");
    assert.equal(priceText(price, "pt-BR", texts("pt-BR")), "3.000 PO");
    assert.equal(priceText(price, "en", texts("en")), `3,000 ${en["coin.gp"]}`);
  });

  it("CA, peso e preço numa linha, só com o que o item tem", () => {
    const shield = { ac: "+2", weight: 1.5, price: { amount: 1000, coin: "gp" } } as const;
    assert.equal(infoText(shield, "pt-BR", texts("pt-BR")), "CA +2 · 1,5 lb · 1.000 PO");
    assert.equal(infoText(shield, "en", texts("en")), `${en["form.ac"]} +2 · 1.5 lb · 1,000 ${en["coin.gp"]}`);
    assert.equal(infoText(shield, "es", texts("es")).split(" · ").length, 3);
    assert.equal(infoText({ weight: 0 }, "pt-BR", texts("pt-BR")), "0 lb");
    assert.equal(infoText({}, "pt-BR", texts("pt-BR")), "");
  });

  it("na comparação de fichas, a troca de CA aparece", () => {
    const t = texts("pt-BR");
    assert.equal(itemLabel({ name: "Escudo", qty: 1, ac: "+2" }, t), "Escudo (CA +2)");
    assert.equal(itemLabel({ name: "Espada", qty: 2, bonus: 5, damage: "1d8+3" }, t), "Espada +5 (1d8+3) ×2");
    assert.equal(itemLabel({ name: "Corda", qty: 1 }, t), "Corda");
    const secret = { name: "Espada Longa +2", damage: "1d8+2" };
    assert.equal(itemLabel({ name: "Espada com runas", qty: 2, secret }, t), "Espada com runas ×2 (é: Espada Longa +2)");
  });

  it("a linha mostra dano e tipo, CA ou, sem os dois, o preço", () => {
    assert.equal(stat("srd:greatsword"), "2d6 · Corte");
    assert.equal(stat("srd:shield"), "CA +2");
    assert.equal(stat("srd:rope-hempen-50-feet"), "1 PO");
    assert.equal(stat("srd:blowgun"), "10 PO", "sem dado para rolar");
    for (const lang of ["pt-BR", "en", "es"] as const) for (const item of ITEM_CATALOG) assert.ok(itemStat(item, lang, texts(lang)), `${lang} ${item.id}`);
  });

  it("a raridade é uma só ou, quando depende da versão, da menor à maior", () => {
    const group = (id: string) => ITEM_CATALOG.find((item) => item.id === id) ?? assert.fail(`sem ${id}`);
    const rarity = (id: string, lang: CatalogLang = "pt-BR") => rarityText(group(id), texts(lang));
    assert.deepEqual(
      [rarity("srd:ring-of-protection"), rarity("srd:ring-of-protection", "en"), rarity("srd:ring-of-protection", "es")],
      ["Raro", "Rare", "Raro"],
    );
    assert.deepEqual(
      [rarity("srd:weapon-plus"), rarity("srd:weapon-plus", "en"), rarity("srd:weapon-plus", "es")],
      ["Incomum a muito raro", "Uncommon to very rare", "Infrecuente a muy raro"],
    );
    assert.equal(rarity("srd:potion-of-healing"), "Comum a muito raro");
    assert.equal(rarityText(entry("srd:weapon-plus/2/longsword"), texts("pt-BR")), "Raro", "a versão tem a sua");
    assert.equal(rarityText(entry("srd:longsword"), texts("pt-BR")), "", "comum não tem");
    assert.equal(itemStat(group("srd:flame-tongue"), "pt-BR", texts("pt-BR")), "Raro");
  });

  it("dado de item de cura se chama Cura, não Dano", () => {
    assert.equal(damageKey({ name: "Poção de Cura Maior", damage: "4d4+4", element: "cura" }), "magic.heal");
    assert.equal(damageKey({ name: "Espada Longa +2", damage: "1d8+2", element: "corte" }), "magic.damage");
  });
});
