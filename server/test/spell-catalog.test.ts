import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LIMITS, SPELL_CLASSES, SPELL_SCHOOLS, type ActionResult, type SpellDetails, type SpellEntry } from "@rpg/shared";
import { damageOf } from "../src/actions/sheet";
import { catalogSpellDetails, SPELL_CATALOG } from "../src/catalog/srd51";
import { validSpellArea } from "../src/validate";
import { act, join, useServer, type Client } from "./helpers";

// B-90 (docs/design/catalogo-magias.md): catálogo de magias do SRD 5.1, aberto a todos, copiado para a ficha.
const { ctx, client } = useServer();
const LANGS = ["pt-BR", "en", "es"] as const;
const entry = (id: string) => SPELL_CATALOG.find((spell) => spell.id === id)!;
const ally = (id: string) => ctx.server.store.game.allies.find((one) => one.id === id)!;

function idsOf(res: ActionResult): string[] {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.ids ?? [];
}

function errorOf(res: ActionResult): string {
  assert.equal(res.ok, false, "deveria recusar");
  return res.ok ? "" : res.error;
}

let lastIp = 1;
async function withAlly(name: string) {
  const socket: Client = await client(`10.90.0.${lastIp++}`);
  await join(socket, name);
  const [id] = idsOf(await act(socket, "ally:create", { name: `${name} PC`, hpMax: 20, dexMod: 2 }));
  return { socket, id };
}

describe("dados do catálogo de magias", () => {
  it("traz as 319 do SRD, com nome nos três idiomas e valores que a ficha aceita", () => {
    assert.equal(SPELL_CATALOG.length, 319);
    assert.equal(new Set(SPELL_CATALOG.map((spell) => spell.id)).size, 319);
    for (const spell of SPELL_CATALOG) {
      for (const lang of LANGS) assert.ok(spell.name[lang] && spell.name[lang].length <= LIMITS.spellName, `${spell.id} ${lang}`);
      assert.ok(spell.level >= 0 && spell.level <= 9, spell.id);
      assert.ok(SPELL_SCHOOLS.includes(spell.school), spell.id);
      assert.ok(spell.classes.length > 0 && spell.classes.every((one) => SPELL_CLASSES.includes(one)), spell.id);
      if (spell.damage) {
        assert.equal(damageOf(spell.damage), spell.damage, spell.id);
        assert.match(spell.damage, /\dd\d/, spell.id);
      }
      if (spell.area) assert.deepEqual(validSpellArea(spell.area), spell.area, spell.id);
    }
  });

  it("nomes não se repetem em nenhum idioma", () => {
    for (const lang of LANGS) assert.equal(new Set(SPELL_CATALOG.map((spell) => spell.name[lang])).size, 319, lang);
  });

  it("toda magia tem os dados de leitura e o texto inteiro nos três idiomas", () => {
    for (const spell of SPELL_CATALOG) {
      const details = catalogSpellDetails(spell.id);
      assert.ok(details, spell.id);
      assert.ok(details.text, spell.id);
      assert.equal(details.components.includes("M"), !!details.material, spell.id);
      for (const part of [details.casting, details.range, details.duration, details.text, details.higher, details.material])
        if (part) for (const lang of LANGS) assert.ok(part[lang], `${spell.id} ${lang}`);
    }
    assert.equal(catalogSpellDetails("srd:nada"), null);
    assert.equal(catalogSpellDetails("constructor"), null);
  });

  it("corrige o que a fonte erra: classes, área e dano", () => {
    assert.deepEqual(entry("srd:bless").classes, ["cleric", "paladin"]);
    assert.deepEqual(entry("srd:fireball").classes, ["sorcerer", "wizard"]);
    assert.deepEqual(entry("srd:burning-hands").classes, ["sorcerer", "wizard"], "sem as de subclasse");
    assert.deepEqual(entry("srd:lightning-bolt").area, { kind: "line", feet: 100 });
    assert.deepEqual(entry("srd:flaming-sphere").area, { kind: "sphere", feet: 5 }, "20 é a luz");
    assert.equal(entry("srd:meteor-swarm").damage, "40d6");
    assert.equal(entry("srd:teleport").damage, undefined);
    assert.equal(entry("srd:cure-wounds").element, "cura");
  });
});

/** Números e dados de um texto, sem o separador de milhar, para comparar os idiomas. */
const numbersOf = (text: string) =>
  (
    text
      .toLowerCase()
      .replace(/(\d)[.,](\d{3})(?!\d)/g, "$1$2")
      .match(/\d+(d\d+)?/g) ?? []
  ).sort();
const countOf = (text: string, pattern: RegExp) => (text.match(pattern) ?? []).length;

describe("textos traduzidos das magias", () => {
  it("têm os mesmos números, itens de lista e negritos do inglês", () => {
    const wrong: string[] = [];
    for (const spell of SPELL_CATALOG) {
      const details = catalogSpellDetails(spell.id)!;
      for (const part of [details.text, details.higher, details.material]) {
        if (!part) continue;
        for (const lang of ["pt-BR", "es"] as const) {
          const same =
            numbersOf(part[lang]).join(" ") === numbersOf(part.en).join(" ") &&
            countOf(part[lang], /^\* /gm) === countOf(part.en, /^\* /gm) &&
            countOf(part[lang], /\*\*/g) === countOf(part.en, /\*\*/g);
          if (!same) wrong.push(`${spell.id} ${lang}`);
        }
      }
    }
    assert.deepEqual(wrong, []);
  });

  it("a janela sabe mostrar a formatação: sem tabela, título nem marca solta", () => {
    for (const spell of SPELL_CATALOG) {
      const { text } = catalogSpellDetails(spell.id)!;
      for (const lang of LANGS) {
        assert.doesNotMatch(text[lang], /^[|#-]/m, `${spell.id} ${lang}`);
        for (const line of text[lang].split("\n")) assert.equal(countOf(line, /\*\*/g) % 2, 0, `${spell.id} ${lang}: ${line.slice(0, 40)}`);
      }
    }
    assert.match(catalogSpellDetails("srd:teleport")!.text.en, /Very familiar:\*\* mishap 01-05/, "a tabela que a fonte perdeu");
  });
});

describe("catálogo de magias na mesa", () => {
  it("jogador lê a lista e o texto; quem não entrou, não", async () => {
    const { socket } = await withAlly("Ana");
    const list: { ok: boolean; spells?: SpellEntry[] } = await socket.timeout(5000).emitWithAck("catalog:spells");
    assert.equal(list.spells?.length, 319);
    const read: { ok: boolean; details?: SpellDetails | null } = await socket.timeout(5000).emitWithAck("catalog:spell", "srd:bless");
    assert.equal(read.details?.duration["pt-BR"], "Concentração, até 1 minuto");
    assert.match(read.details?.text?.es ?? "", /Bendices/);
    const outsider: Client = await client("10.90.1.1");
    assert.equal((await outsider.timeout(5000).emitWithAck("catalog:spells")).ok, false);
    assert.equal((await outsider.timeout(5000).emitWithAck("catalog:spell", "srd:bless")).ok, false);
  });

  it("copia para a ficha no idioma pedido, com dano, efeito, concentração e área", async () => {
    const { socket, id } = await withAlly("Bia");
    const [ball] = idsOf(await act(socket, "spell:addFromCatalog", { id, entryId: "srd:fireball", lang: "es" }));
    assert.deepEqual(ally(id).spells, [
      { id: ball, name: "Bola de fuego", level: 3, source: "srd:fireball", damage: "8d6", element: "fogo", area: { kind: "sphere", feet: 20 } },
    ]);
    idsOf(await act(socket, "spell:addFromCatalog", { id, entryId: "srd:bless", lang: "pt-BR" }));
    assert.equal(ally(id).spells![0].name, "Bênção", "em ordem de círculo");
    assert.equal(ally(id).spells![0].concentration, true);
    assert.match(errorOf(await act(socket, "spell:addFromCatalog", { id, entryId: "srd:fireball", lang: "pt-BR" })), /já está na ficha/);
    assert.match(errorOf(await act(socket, "spell:addFromCatalog", { id, entryId: "srd:goblin", lang: "pt-BR" })), /não está no catálogo/);
  });

  it("acerto e dano são os da pessoa; dano apagado fica sem dano; valor ruim não entra", async () => {
    const { socket, id } = await withAlly("Caio");
    idsOf(await act(socket, "spell:addFromCatalog", { id, entryId: "srd:fire-bolt", lang: "pt-BR", bonus: 7, damage: "2d10" }));
    assert.equal(ally(id).spells![0].bonus, 7);
    assert.equal(ally(id).spells![0].damage, "2d10");
    errorOf(await act(socket, "spell:addFromCatalog", { id, entryId: "srd:fireball", lang: "pt-BR", bonus: 99 }));
    errorOf(await act(socket, "spell:addFromCatalog", { id, entryId: "srd:fireball", lang: "pt-BR", damage: "muito" }));
    assert.equal(ally(id).spells!.length, 1);
    idsOf(await act(socket, "spell:addFromCatalog", { id, entryId: "srd:fireball", lang: "pt-BR", damage: "" }));
    assert.equal(ally(id).spells![1].damage, undefined);
  });

  it("a cópia é independente: editar a ficha guarda a origem e não muda o catálogo", async () => {
    const { socket, id } = await withAlly("Davi");
    const [web] = idsOf(await act(socket, "spell:addFromCatalog", { id, entryId: "srd:web", lang: "pt-BR" }));
    idsOf(await act(socket, "spell:add", { id, spellId: web, name: "Teia da Aranha", level: 3, note: "CD 15" }));
    const spell = ally(id).spells![0];
    assert.deepEqual([spell.name, spell.level, spell.note], ["Teia da Aranha", 3, "CD 15"]);
    assert.deepEqual([spell.source, spell.concentration, spell.area], ["srd:web", true, { kind: "cube", feet: 20 }]);
    spell.area!.feet = 5;
    assert.equal(entry("srd:web").area!.feet, 20);
    assert.equal(entry("srd:web").name["pt-BR"], "Teia");
  });

  it("só o dono e o mestre põem magia na ficha, até o limite", async () => {
    const { id } = await withAlly("Eva");
    const { socket: other } = await withAlly("Fábio");
    assert.equal((await act(other, "spell:addFromCatalog", { id, entryId: "srd:light", lang: "pt-BR" })).ok, false);
    const gm: Client = await client();
    await join(gm, "Mestre");
    idsOf(await act(gm, "spell:addFromCatalog", { id, entryId: "srd:light", lang: "pt-BR" }));
    ally(id).spells = Array.from({ length: LIMITS.spells }, (_, index) => ({ id: `m${index}`, name: `Magia ${index}`, level: 1 }));
    assert.match(errorOf(await act(gm, "spell:addFromCatalog", { id, entryId: "srd:light", lang: "pt-BR" })), /Limite/);
  });
});
