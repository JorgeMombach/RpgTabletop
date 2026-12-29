import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ITEM_KINDS, LIMITS, sameItemFields, WEAPON_PROPERTIES, type ActionResult, type ItemDetails, type ItemEntry, type ItemFields } from "@rpg/shared";
import { damageOf, itemInfoOf } from "../src/actions/sheet";
import { catalogItem, catalogItemDetails, ITEM_CATALOG } from "../src/catalog/srd51";
import { normalizeExpression } from "../src/dice";
import { countOf, numbersOf } from "./catalogText";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// Catálogo de itens do SRD 5.1 (B-100, docs/design/catalogo-itens.md).
const { ctx, client } = useServer();
const LANGS = ["pt-BR", "en", "es"] as const;
const entry = (id: string): ItemEntry => catalogItem(id) ?? assert.fail(`sem ${id}`);

/** Os mágicos são conferidos em magic-items.test.ts. */
const COMMON_ITEMS = ITEM_CATALOG.filter((item) => item.kind !== "magic");

describe("dados do catálogo de itens", () => {
  it("traz os 245 itens comuns, com nome nos três idiomas e valores que a ficha aceita", () => {
    assert.equal(COMMON_ITEMS.length, 245);
    assert.equal(new Set(COMMON_ITEMS.map((item) => item.id)).size, 245);
    const ofKind = (kind: ItemEntry["kind"]) => ITEM_CATALOG.filter((item) => item.kind === kind).length;
    assert.equal(ofKind("weapon"), 37);
    assert.equal(ofKind("armor"), 13, "12 armaduras e o escudo");
    for (const item of COMMON_ITEMS) {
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

describe("é o mesmo item?", () => {
  const sword: ItemFields = {
    name: "Espada Longa",
    note: "do avô",
    bonus: 5,
    damage: "1d8",
    element: "corte",
    source: "srd:longsword",
    ac: "+1",
    weight: 3,
    price: { amount: 15, coin: "gp" },
  };

  it("cada campo conta", () => {
    assert.ok(sameItemFields(sword, structuredClone(sword)));
    const changes: Partial<ItemFields>[] = [
      { name: "Espada" },
      { note: undefined },
      { bonus: 6 },
      { damage: "1d10" },
      { element: "fogo" },
      { source: undefined },
      { ac: "+2" },
      { weight: 4 },
      { price: { amount: 16, coin: "gp" } },
      { price: { amount: 15, coin: "sp" } },
      { price: undefined },
    ];
    for (const change of changes) {
      assert.equal(sameItemFields(sword, { ...sword, ...change }), false, JSON.stringify(change));
      assert.equal(sameItemFields({ ...sword, ...change }, sword), false, JSON.stringify(change));
    }
  });

  it("campo ausente e indefinido são iguais; id, quantidade e empunhada não contam", () => {
    assert.ok(sameItemFields({ name: "Corda", note: undefined }, { name: "Corda" }));
    const held = { id: "a", qty: 3, wielded: true as const, ...sword };
    assert.ok(sameItemFields(held, sword));
  });
});

describe("catálogo de itens na mesa", () => {
  let lastIp = 1;
  async function withAlly(name: string) {
    const socket: Client = await client(`10.91.0.${lastIp++}`);
    await join(socket, name);
    const created = await act(socket, "ally:create", { name: `${name} PC`, hpMax: 20, dexMod: 2 });
    const id = (created.ok && created.ids?.[0]) || assert.fail("aliado não criado");
    return { socket, id, items: () => ctx.server.store.game.allies.find((ally) => ally.id === id)?.inventory ?? [] };
  }
  const errorOf = (result: ActionResult) => (result.ok ? "" : result.error);

  it("jogador lê a lista e o texto; quem não entrou, não", async () => {
    const { socket } = await withAlly("Ana");
    const list: { ok: boolean; items?: ItemEntry[] } = await socket.timeout(5000).emitWithAck("catalog:items");
    assert.equal(list.items?.length, 485, "245 comuns e 240 mágicos");
    const read: { ok: boolean; details?: ItemDetails | null } = await socket.timeout(5000).emitWithAck("catalog:item", "srd:shield");
    assert.match(read.details?.text?.es ?? "", /Clase de Armadura en 2/);
    const unknown: { ok: boolean; details?: ItemDetails | null } = await socket.timeout(5000).emitWithAck("catalog:item", "srd:nada");
    assert.deepEqual(unknown, { ok: true, details: null });
    const outsider: Client = await client("10.91.1.1");
    assert.equal((await outsider.timeout(5000).emitWithAck("catalog:items")).ok, false);
    assert.equal((await outsider.timeout(5000).emitWithAck("catalog:item", "srd:shield")).ok, false);
  });

  it("copia para a ficha no idioma pedido, com tudo o que o catálogo sabe; a arma se empunha", async () => {
    const { socket, id, items } = await withAlly("Ana");
    const added = await act(socket, "item:addFromCatalog", { id, entryId: "srd:greatsword", lang: "es", qty: 1 });
    assert.ok(added.ok, errorOf(added));
    const [sword] = items();
    assert.deepEqual(added.ids, [sword.id]);
    assert.deepEqual(sword, {
      id: sword.id,
      name: "Mandoble",
      qty: 1,
      source: "srd:greatsword",
      damage: "2d6",
      element: "corte",
      weight: 6,
      price: { amount: 50, coin: "gp" },
    });
    assert.ok((await act(socket, "item:wield", { id, itemId: sword.id, wielded: true })).ok);
    assert.ok((await act(socket, "item:addFromCatalog", { id, entryId: "srd:shield", lang: "pt-BR", qty: 1 })).ok);
    assert.deepEqual([items()[1].name, items()[1].ac], ["Escudo", "+2"]);
  });

  it("bônus e dano são os da pessoa; dano apagado fica sem dano; valor ruim não entra", async () => {
    const { socket, id, items } = await withAlly("Ana");
    const add = (fields: { bonus?: number; damage?: string; qty?: number; entryId?: string }) =>
      act(socket, "item:addFromCatalog", { id, entryId: "srd:greatsword", lang: "pt-BR", qty: 1, ...fields });
    assert.ok((await add({ bonus: 7, damage: "2d6+4" })).ok);
    assert.deepEqual([items()[0].bonus, items()[0].damage], [7, "2d6+4"]);
    assert.ok((await add({ damage: "" })).ok);
    assert.deepEqual([items()[1].damage, items()[1].element], [undefined, undefined], "sem dano, sem efeito");
    for (const bad of [{ damage: "abc" }, { bonus: 99 }, { qty: 0 }, { qty: 10_000 }, { entryId: "srd:nada" }]) {
      assert.equal((await add(bad)).ok, false, JSON.stringify(bad));
    }
    assert.match(errorOf(await add({ entryId: "srd:nada" })), /não está no catálogo/);
    assert.equal(items().length, 2);
  });

  it("repetir soma na quantidade; na cópia editada ou em outro idioma, não", async () => {
    const { socket, id, items } = await withAlly("Ana");
    const addDagger = (lang: "pt-BR" | "en" = "pt-BR", qty = 1) => act(socket, "item:addFromCatalog", { id, entryId: "srd:dagger", lang, qty });
    await addDagger();
    const [dagger] = items();
    assert.ok((await act(socket, "item:wield", { id, itemId: dagger.id, wielded: true })).ok);
    const again = await addDagger("pt-BR", 2);
    assert.deepEqual(again.ok && again.ids, [dagger.id], "empunhada, soma do mesmo jeito");
    assert.deepEqual(
      items().map((item) => [item.qty, item.wielded]),
      [[3, true]],
    );
    const { name, damage, element } = dagger;
    await act(socket, "item:upsert", { id, itemId: dagger.id, name, qty: 3, damage, element, note: "de prata" });
    await addDagger();
    await addDagger("en");
    assert.deepEqual(
      items().map((item) => [item.name, item.qty, item.note]),
      [
        ["Adaga", 3, "de prata"],
        ["Adaga", 1, undefined],
        ["Dagger", 1, undefined],
      ],
    );
  });

  it("ficha cheia recusa item novo, mas ainda soma no que já tem; a quantidade tem teto", async () => {
    const { socket, id, items } = await withAlly("Ana");
    const add = (entryId: string, qty: number) => act(socket, "item:addFromCatalog", { id, entryId, lang: "pt-BR", qty });
    assert.ok((await add("srd:arrow-bow", LIMITS.itemQty - 1)).ok);
    const ally = ctx.server.store.game.allies.find((candidate) => candidate.id === id) ?? assert.fail("sem aliado");
    while (items().length < LIMITS.items) ally.inventory?.push({ id: `cheio-${items().length}`, name: "Pedra", qty: 1 });
    assert.match(errorOf(await add("srd:dagger", 1)), /Limite de 100 itens/);
    assert.match(errorOf(await add("srd:arrow-bow", 2)), /limite é 9999/);
    assert.equal(items()[0].qty, LIMITS.itemQty - 1, "nada mudou");
    assert.ok((await add("srd:arrow-bow", 1)).ok);
    assert.equal(items()[0].qty, LIMITS.itemQty);
    assert.equal(items().length, LIMITS.items);
  });

  it("a cópia é independente: editar a ficha guarda a origem e não muda o catálogo", async () => {
    const { socket, id, items } = await withAlly("Ana");
    await act(socket, "item:addFromCatalog", { id, entryId: "srd:dagger", lang: "pt-BR", qty: 1 });
    const [dagger] = items();
    const price = { amount: 9, coin: "pp" } as const;
    assert.ok((await act(socket, "item:upsert", { id, itemId: dagger.id, name: "Presa", qty: 1, price })).ok);
    assert.deepEqual([items()[0].name, items()[0].price, items()[0].source], ["Presa", price, "srd:dagger"]);
    if (items()[0].price) items()[0].price!.amount = 1;
    assert.deepEqual([entry("srd:dagger").name["pt-BR"], entry("srd:dagger").price], ["Adaga", { amount: 2, coin: "gp" }]);
    await act(socket, "item:addFromCatalog", { id, entryId: "srd:dagger", lang: "pt-BR", qty: 1 });
    assert.notEqual(items()[1].price, entry("srd:dagger").price, "o preço é uma cópia, não o objeto do catálogo");
  });

  it("só o dono e o mestre põem item na ficha, e outro jogador não o vê", async () => {
    const { id, items } = await withAlly("Ana");
    const bia = await withAlly("Bia");
    const payload = { id, entryId: "srd:dagger", lang: "pt-BR", qty: 1 } as const;
    assert.equal((await act(bia.socket, "item:addFromCatalog", payload)).ok, false);
    assert.equal(items().length, 0);
    const gm: Client = await client();
    await join(gm, "Mestre");
    const seen = stateWhere(bia.socket, (state) => state.allies.some((ally) => ally.id === bia.id && "inventory" in ally && !!ally.inventory?.length));
    assert.ok((await act(gm, "item:addFromCatalog", payload)).ok);
    assert.equal(items().length, 1);
    // O item dela, que ela vê, mostra que o estado já é o de depois.
    assert.ok((await act(bia.socket, "item:addFromCatalog", { ...payload, id: bia.id })).ok);
    const anaSeenByBia = (await seen).allies.find((ally) => ally.id === id) ?? assert.fail("sem aliado");
    assert.equal("inventory" in anaSeenByBia, false);
  });
});
