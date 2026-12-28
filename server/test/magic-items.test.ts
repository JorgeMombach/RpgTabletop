import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  choiceOf,
  groupIdOf,
  isHealingItem,
  itemFromEntry,
  LIMITS,
  MAGIC_TYPES,
  RARITIES,
  versionId,
  versionsOf,
  type ActionResult,
  type ItemDetails,
  type ItemEntry,
} from "@rpg/shared";
import { parseLoot } from "../src/actions/chests";
import { damageOf, itemInfoOf } from "../src/actions/sheet";
import { catalogItem, catalogItemDetails, ITEM_CATALOG, SPELL_CATALOG } from "../src/catalog/srd51";
import { normalizeExpression } from "../src/dice";
import { exportSession, importSession } from "../src/session-file";
import { countOf, numbersOf } from "./catalogText";
import { lootFromEntry } from "../../client/src/lootRows";
import { act, join, useServer, type Client } from "./helpers";

// Itens mágicos do SRD 5.1 (B-100, fase 4): um por título do livro, com as versões calculadas do item comum.
const { ctx, client } = useServer();
const LANGS = ["pt-BR", "en", "es"] as const;
const MAGIC = ITEM_CATALOG.filter((item) => item.kind === "magic");
const group = (id: string): ItemEntry => MAGIC.find((item) => item.id === id) ?? assert.fail(`sem o grupo ${id}`);
const version = (id: string): ItemEntry => catalogItem(id) ?? assert.fail(`sem a versão ${id}`);
const ALL_VERSIONS = MAGIC.flatMap((item) => versionsOf(item, catalogItem));

describe("itens mágicos do catálogo", () => {
  it("um por título do SRD, sem nome repetido, com tipo e raridade", () => {
    assert.equal(MAGIC.length, 240);
    assert.equal(new Set(ITEM_CATALOG.map((item) => item.id)).size, ITEM_CATALOG.length);
    for (const lang of LANGS) {
      const names = ITEM_CATALOG.map((item) => item.name[lang].toLowerCase());
      assert.deepEqual(
        names.filter((name, index) => names.indexOf(name) !== index),
        [],
        lang,
      );
    }
    for (const { id, magic } of MAGIC) {
      assert.ok(magic && MAGIC_TYPES.includes(magic.type), id);
      const rarities = magic.rarity ? [magic.rarity] : (magic.variants ?? []).map((variant) => variant.rarity);
      assert.ok(rarities.length > 0 && rarities.every((rarity) => rarity && RARITIES.includes(rarity)), `raridade ${id}`);
    }
  });

  it("arma +N: nome, dano e peso da arma; o +N já vem no dano, com uma e com duas mãos", () => {
    const sword = version("srd:weapon-plus/2/longsword");
    assert.deepEqual(sword.name, { "pt-BR": "Espada Longa +2", en: "Longsword +2", es: "Espada larga +2" });
    assert.deepEqual([sword.damage, sword.weapon?.versatile, sword.element, sword.weight, sword.price], ["1d8+2", "1d10+2", "corte", 3, undefined]);
    assert.deepEqual([sword.magic?.rarity, sword.magic?.plus], ["rare", 2], "o +2 fica para a dica do ataque");
    for (const id of ["blowgun", "net"]) assert.equal(version(`srd:weapon-plus/1/${id}`).damage, undefined, "sem dado para rolar");
    assert.equal(group("srd:weapon-plus").magic?.bases?.length, 37);
  });

  it("armadura e escudo: o +N soma na CA, no idioma", () => {
    const { ac } = version("srd:armor-plus/1/half-plate");
    assert.deepEqual(ac, { "pt-BR": "16 + DES (máx. 2)", en: "16 + Dex (max 2)", es: "16 + DES (máx. 2)" });
    assert.equal(version("srd:armor-plus/3/plate-armor").ac?.en, "21");
    assert.deepEqual([version("srd:shield-plus/1").ac?.es, version("srd:shield-plus/1").name["pt-BR"]], ["+3", "Escudo +1"]);
    assert.equal(version("srd:dwarven-plate").ac?.en, "20", "o texto dela dá +2");
    assert.deepEqual(version("srd:mithral-armor/plate-armor").armor, { category: "heavy" }, "sem força mínima nem desvantagem");
    assert.equal(version("srd:adamantine-armor/plate-armor").armor?.stealth, true);
    for (const id of ["mithral-armor", "adamantine-armor"]) {
      assert.equal(group(`srd:${id}`).magic?.bases?.length, 8);
      assert.equal(catalogItem(`srd:${id}/hide-armor`), undefined);
    }
  });

  it("arma com nome próprio: as bases são as do livro", () => {
    assert.equal(version("srd:flame-tongue/scimitar").name["pt-BR"], "Língua de Fogo (Cimitarra)");
    assert.equal(version("srd:flame-tongue/longsword").damage, "1d8", "o fogo é só com ela acesa: fica no texto");
    assert.equal(version("srd:giant-slayer/greataxe").damage, "1d12+1");
    assert.equal(version("srd:holy-avenger/greatsword").damage, "2d6+3");
    assert.equal(catalogItem("srd:sword-of-sharpness/shortsword"), undefined, "a espada curta não corta");
    assert.ok(catalogItem("srd:berserker-axe/handaxe"));
    const sun = version("srd:sun-blade");
    assert.deepEqual([sun.name["pt-BR"], sun.damage, sun.element], ["Lâmina Solar", "1d8+2", "radiante"], "uma base só: sem escolha nem parênteses");
  });

  it("poções de cura trazem o dado e o efeito, e só a comum tem preço", () => {
    const potions = versionsOf(group("srd:potion-of-healing"), catalogItem);
    assert.deepEqual(
      potions.map((potion) => [potion.damage, potion.element, potion.magic?.rarity, potion.price?.amount, potion.weight]),
      [
        ["2d4+2", "cura", "common", 50, 0.5],
        ["4d4+4", "cura", "uncommon", undefined, undefined],
        ["8d4+8", "cura", "rare", undefined, undefined],
        ["10d4+20", "cura", "veryRare", undefined, undefined],
      ],
    );
    for (const potion of potions) for (const lang of LANGS) assert.ok(isHealingItem(itemFromEntry(potion, lang)), potion.id);
  });

  it("raridade certa onde a fonte erra", () => {
    assert.equal(group("srd:staff-of-the-python").magic?.rarity, "uncommon");
    assert.equal(group("srd:staff-of-swarming-insects").magic?.rarity, "rare");
    assert.equal(version("srd:ioun-stone/agility").magic?.rarity, "veryRare");
    assert.ok(catalogItem("srd:ioun-stone/fortitude"));
  });

  it("toda versão cabe na ficha e no baú, nos três idiomas, sem cortar nada", () => {
    assert.ok(ALL_VERSIONS.length > 499, `${ALL_VERSIONS.length} versões`);
    assert.equal(new Set(ALL_VERSIONS.map(({ id }) => id)).size, ALL_VERSIONS.length);
    for (const entry of ALL_VERSIONS) {
      assert.match(entry.id, /^srd:[a-z0-9-]+(\/[a-z0-9-]+){0,2}$/);
      assert.ok(entry.id.length <= 64, entry.id);
      if (entry.damage) assert.equal(normalizeExpression(damageOf(entry.damage) ?? ""), entry.damage, entry.id);
      for (const lang of LANGS) {
        const { damage, element, ...item } = itemFromEntry(entry, lang);
        assert.ok(item.name.length <= LIMITS.spellName, `${item.name} (${item.name.length})`);
        assert.deepEqual(itemInfoOf(item), {
          ...(item.ac && { ac: item.ac }),
          ...(item.weight && { weight: item.weight }),
          ...(item.price && { price: item.price }),
        });
        const loot = damage ? { kind: "weapon", qty: 1, ...item, damage, ...(element && { element }) } : { kind: "item", qty: 1, ...item };
        assert.deepEqual(parseLoot(loot), loot, entry.id);
      }
    }
  });
});

describe("id da versão", () => {
  it("vai e volta, e só aceita o que existe", () => {
    assert.equal(groupIdOf("srd:weapon-plus/2/longsword"), "srd:weapon-plus");
    assert.equal(groupIdOf("srd:dagger"), "srd:dagger");
    const weapon = group("srd:weapon-plus");
    assert.deepEqual(choiceOf(weapon, "srd:weapon-plus/2/longsword"), { variant: "2", base: "srd:longsword" });
    assert.equal(versionId(weapon, { variant: "2", base: "srd:longsword" }), "srd:weapon-plus/2/longsword");
    for (const id of ["srd:weapon-plus", "srd:weapon-plus/2", "srd:weapon-plus/4/longsword", "srd:weapon-plus/2/shield", "srd:weapon-plus/2/longsword/x"])
      assert.equal(choiceOf(weapon, id), undefined, id);
    assert.deepEqual(choiceOf(group("srd:bag-of-holding"), "srd:bag-of-holding"), {});
    assert.equal(catalogItem("srd:bag-of-holding/2"), undefined);
    assert.equal(catalogItem("srd:longsword/2"), undefined);
    for (const item of MAGIC)
      for (const one of versionsOf(item, catalogItem)) {
        const choice = choiceOf(item, one.id) ?? assert.fail(one.id);
        assert.equal(versionId(item, choice), one.id);
      }
  });
});

describe("textos dos itens mágicos", () => {
  // Enquanto a tradução não termina (Tarefas 3 e 4), confere os que já têm texto.
  const texts = MAGIC.flatMap(({ id }) => {
    const text = catalogItemDetails(id)?.text;
    return text ? [{ id, text }] : [];
  });

  it("a primeira metade está completa: de Adamantine Armor a Marvelous Pigments", () => {
    const translated = new Set(texts.map(({ id }) => id));
    const missing = MAGIC.filter(({ id, name }) => name.en <= "Marvelous Pigments" && !translated.has(id));
    assert.deepEqual(
      missing.map(({ id }) => id),
      [],
    );
  });

  it("a amostra está completa", () => {
    const sample = `weapon-plus armor-plus potion-of-healing flame-tongue holy-avenger bag-of-devouring cloak-of-elvenkind ring-of-protection
      wand-of-fireballs ioun-stone berserker-axe deck-of-illusions`.split(/\s+/);
    const translated = new Set(texts.map(({ id }) => id));
    for (const key of sample) assert.ok(translated.has(`srd:${key}`), key);
  });

  it("têm os mesmos números, itens de lista e negritos do inglês", () => {
    const wrong: string[] = [];
    for (const { id, text } of texts)
      for (const lang of ["pt-BR", "es"] as const) {
        const same =
          numbersOf(text[lang]).join(" ") === numbersOf(text.en).join(" ") &&
          countOf(text[lang], /^\* /gm) === countOf(text.en, /^\* /gm) &&
          countOf(text[lang], /\*\*/g) === countOf(text.en, /\*\*/g) &&
          text[lang].split("\n\n").length === text.en.split("\n\n").length;
        if (!same) wrong.push(`${id} ${lang}`);
      }
    assert.deepEqual(wrong, []);
  });

  it("nome de magia é o do catálogo de magias, em cada idioma", () => {
    // Do nome maior para o menor: "prismatic spray" antes de "spray".
    const spells = [...SPELL_CATALOG].sort((one, other) => other.name.en.length - one.name.en.length);
    const wrong: string[] = [];
    let cited = 0;
    for (const { id, text } of texts)
      for (const { name } of spells) {
        const spell = name.en.toLowerCase();
        if (!new RegExp(`\\b${spell} spell\\b|\\bcast(ing)? (the )?${spell}\\b`, "i").test(text.en)) continue;
        cited++;
        for (const lang of ["pt-BR", "es"] as const) if (!text[lang].includes(name[lang])) wrong.push(`${id} ${lang}: ${name[lang]}`);
      }
    assert.ok(cited > 0);
    assert.deepEqual(wrong, []);
  });

  it("nenhum texto manda ler outra parte do livro, nem sobra inglês ou frase quebrada", () => {
    for (const { id, text } of texts) {
      assert.doesNotMatch(text.en, /\bchapter\b|Monster Manual|\btables?\b|[a-z0-9]- [a-z]|[a-z0-9,]\n\n[a-z]/, id);
      assert.doesNotMatch(text["pt-BR"], /cap[ií]tulo|(?<!\p{L})(the|with|feet|pounds|foot|metros?)(?!\p{L})/iu, id);
      assert.doesNotMatch(text.es, /cap[ií]tulo|(?<!\p{L})(the|with|feet|pounds|foot|metros?)(?!\p{L})/iu, id);
    }
  });

  it("a janela sabe mostrar a formatação: nada de tabela, itálico ou título", () => {
    for (const { id, text } of texts)
      for (const lang of LANGS) {
        assert.ok(text[lang], `${id} ${lang}`);
        assert.doesNotMatch(text[lang], /[|_\\]|^[#-]|  /m, `${id} ${lang}`);
        for (const line of text[lang].split("\n")) assert.equal(countOf(line, /\*\*/g) % 2, 0, `${id} ${lang}`);
      }
  });

  it("quem pode se sintonizar vem nos três idiomas", () => {
    assert.deepEqual(catalogItemDetails("srd:holy-avenger")?.attunement, { "pt-BR": "por um paladino", en: "by a paladin", es: "por un paladín" });
    assert.equal(group("srd:holy-avenger").magic?.attunement, true);
    assert.equal(catalogItemDetails("srd:ring-of-protection")?.attunement, undefined, "qualquer um");
    assert.equal(group("srd:bag-of-holding").magic?.attunement, undefined);
  });
});

describe("item mágico na ficha", () => {
  let lastIp = 1;
  async function withAlly(name: string) {
    const socket: Client = await client(`10.92.0.${lastIp++}`);
    await join(socket, name);
    const created = await act(socket, "ally:create", { name: `${name} PC`, hpMax: 20, dexMod: 2 });
    const id = (created.ok && created.ids?.[0]) || assert.fail("aliado não criado");
    const add = (entryId: string) => act(socket, "item:addFromCatalog", { id, entryId, lang: "pt-BR", qty: 1 });
    return { socket, id, add, items: () => ctx.server.store.game.allies.find((ally) => ally.id === id)?.inventory ?? [] };
  }
  const errorOf = (result: ActionResult) => (result.ok ? "" : result.error);

  it("entra na versão escolhida, soma se repetir e não se mistura com a comum", async () => {
    const { socket, id, add, items } = await withAlly("Ana");
    await add("srd:longsword");
    assert.ok((await add("srd:weapon-plus/1/longsword")).ok);
    assert.ok((await add("srd:weapon-plus/1/longsword")).ok);
    assert.deepEqual(
      items().map((item) => [item.name, item.qty, item.damage, item.source]),
      [
        ["Espada Longa", 1, "1d8", "srd:longsword"],
        ["Espada Longa +1", 2, "1d8+1", "srd:weapon-plus/1/longsword"],
      ],
    );
    assert.equal(items()[1].bonus, undefined, "o bônus de ataque é da pessoa (ADR-06)");
    assert.ok((await act(socket, "item:wield", { id, itemId: items()[1].id, wielded: true })).ok);
  });

  it("poção de cura levada do baú cura com Usar e não se empunha", async () => {
    const { socket, id, items } = await withAlly("Ana");
    const gm: Client = await client();
    await join(gm, "Mestre");
    const made = await act(gm, "chest:add", { col: 2, row: 2, style: "wood" });
    const chestId = (made.ok && made.ids?.[0]) || assert.fail("sem baú");
    const loot = lootFromEntry(version("srd:potion-of-healing/greater"), { lang: "pt-BR", qty: 2, damage: "4d4+4" });
    assert.ok((await act(gm, "chest:update", { id: chestId, name: "Baú", style: "wood", locked: false, hidden: false, loot: [loot] })).ok);
    const lootId = ctx.server.store.game.battle.chests.find((chest) => chest.id === chestId)?.loot[0].id ?? assert.fail("sem loot");
    assert.ok((await act(gm, "loot:give", { chestId, lootId, to: id, qty: 2 })).ok);
    const [potion] = items();
    assert.deepEqual([potion.name, potion.source, potion.qty, isHealingItem(potion)], ["Poção de Cura Maior", "srd:potion-of-healing/greater", 2, true]);
    assert.match(errorOf(await act(socket, "item:wield", { id, itemId: potion.id, wielded: true })), /não se empunha/);
    assert.ok((await act(socket, "item:use", { id, itemId: potion.id })).ok);
    assert.equal(items()[0].qty, 1);
  });

  it("sem escolher a versão, ou com uma que não existe, recusa sem mexer na ficha", async () => {
    const { add, items } = await withAlly("Ana");
    assert.match(errorOf(await add("srd:weapon-plus")), /Escolha a versão do item/);
    assert.match(errorOf(await add("srd:weapon-plus/2")), /não está no catálogo/);
    assert.match(errorOf(await add("srd:flame-tongue/net")), /não está no catálogo/);
    assert.equal(items().length, 0);
  });

  it("o texto se pede pelo grupo ou pela versão; o arquivo de sessão guarda a versão", async () => {
    const { socket, add, items } = await withAlly("Ana");
    const read = (entryId: string): Promise<{ ok: boolean; details?: ItemDetails | null }> => socket.timeout(5000).emitWithAck("catalog:item", entryId);
    const text = (await read("srd:weapon-plus")).details?.text;
    assert.ok(text);
    assert.deepEqual((await read("srd:weapon-plus/2/longsword")).details?.text, text);
    assert.equal((await read("srd:weapon-plus/9/longsword")).details, null);

    await add("srd:potion-of-healing/greater");
    const before = structuredClone(items());
    const gm: Client = await client();
    await join(gm, "Mestre");
    const host = [...ctx.server.store.players.values()].find((one) => one.role === "gm") ?? assert.fail("sem mestre");
    importSession(ctx.server.store, host, JSON.parse(JSON.stringify(exportSession(ctx.server.store))));
    assert.deepEqual(ctx.server.store.game.allies[0].inventory, before);
  });
});
