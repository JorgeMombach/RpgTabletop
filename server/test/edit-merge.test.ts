import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult, Combatant } from "@rpg/shared";
import {
  attackFieldsOf,
  followTable,
  itemFieldsOf,
  journalDraftOf,
  journalFieldsOf,
  journalPayloadOf,
  mergeEdit,
  rollFieldsOf,
  settleEdit,
  sheetDraftOf,
  sheetFieldsOf,
  sheetUpdateOf,
  spellFieldsOf,
  type AskConflicts,
} from "../../client/src/editMerge";
import { act, join, useServer } from "./helpers";

// Duas pessoas editando a mesma ficha ou magia (B-84, fichas 1): quem salva por último não apaga o que a outra salvou.
const { ctx, client } = useServer();
const ally = () => ctx.server.store.game.allies[0];
const snapshot = () => structuredClone(ally());

/** O que o formulário manda quando ninguém mexe em nada além de `changes`. */
const formValues = (opened: Combatant, changes: object) => ({
  name: opened.name,
  hpMax: opened.hpMax,
  ac: opened.ac ?? null,
  dexMod: opened.dexMod,
  abilities: opened.abilities ?? {},
  color: opened.color,
  description: opened.description ?? "",
  ...changes,
});

const neverAsk = () => assert.fail("não devia perguntar");

function idsOf(result: ActionResult): string[] {
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ids ?? [];
}

async function tableWithThorin() {
  const gm = await client();
  await join(gm, "Mestre");
  const ana = await client("10.55.0.1");
  await join(ana, "Ana");
  const [id] = idsOf(await act(ana, "ally:create", { name: "Thorin", hpMax: 27, dexMod: 1, ac: 12, abilities: { str: 15, dex: 12 } }));
  return { gm, ana, id };
}

describe("juntar edições", () => {
  it("campo que só um mudou fica com a mudança dele; os dois iguais não é conflito", () => {
    const opened = { hpMax: 27, ac: 12, note: "a" };
    assert.deepEqual(mergeEdit(opened, { hpMax: 27, ac: 12, note: "b" }, { hpMax: 40, ac: 14, note: "a" }), {
      merged: { hpMax: 40, ac: 14, note: "b" },
      conflicts: [],
    });
    assert.deepEqual(mergeEdit(opened, { ...opened, ac: 14 }, { ...opened, ac: 14 }).conflicts, []);
    assert.deepEqual(mergeEdit(opened, { ...opened, ac: 16 }, { ...opened, ac: 14 }).conflicts, ["ac"]);
  });

  it("listas são comparadas pelo conteúdo", () => {
    const opened = { phases: [{ hpMax: 40 }] };
    assert.deepEqual(mergeEdit(opened, { phases: [{ hpMax: 40 }] }, { phases: [] }), { merged: { phases: [] }, conflicts: [] });
  });

  it("pergunta só os conflitos e aplica cada escolha; voltar a editar não devolve nada", async () => {
    const opened = { hpMax: 27, ac: 12, name: "Thorin" };
    const edit = { opened, draft: { hpMax: 30, ac: 16, name: "Thorin II" }, latest: () => ({ hpMax: 40, ac: 14, name: "Thorin" }) };
    const asked: string[][] = [];
    const keepTableAc: AskConflicts<typeof opened> = async (conflicts) => {
      asked.push(conflicts);
      return new Set(["ac"] as const);
    };
    assert.deepEqual(await settleEdit({ ...edit, ask: keepTableAc }), { hpMax: 30, ac: 14, name: "Thorin II" });
    assert.deepEqual(asked, [["hpMax", "ac"]]);
    assert.equal(await settleEdit({ ...edit, ask: async () => null }), null);
  });

  it("a mesa muda de novo durante a pergunta: pergunta outra vez só o que mudou", async () => {
    const opened = { ac: 12, hpMax: 27 };
    let table = { ac: 14, hpMax: 27 };
    let questions = 0;
    const settled = await settleEdit({
      opened,
      draft: { ac: 16, hpMax: 27 },
      latest: () => table,
      ask: async () => {
        questions++;
        if (questions === 1) table = { ac: 15, hpMax: 40 };
        return new Set<keyof typeof opened>();
      },
    });
    assert.equal(questions, 2);
    assert.deepEqual(settled, { ac: 16, hpMax: 40 });
  });
});

describe("ficha e magia editadas ao mesmo tempo", () => {
  it("o mestre muda vida, CA e FOR; a dona, com o formulário já aberto, muda DES e descrição: fica tudo", async () => {
    const { gm, ana, id } = await tableWithThorin();
    const opened = snapshot();
    idsOf(await act(gm, "combatant:update", { id, hpMax: 40, ac: 14, abilities: { str: 9, dex: 12 }, gmNotes: "segredo" }));

    const current = sheetFieldsOf(snapshot());
    const draft = sheetDraftOf(formValues(opened, { description: "Anão", abilities: { str: 15, dex: 14 } }), sheetFieldsOf(opened));
    const merged = await settleEdit({ opened: sheetFieldsOf(opened), draft, latest: () => current, ask: neverAsk });
    assert.ok(merged);
    const update = sheetUpdateOf(merged, current);
    assert.deepEqual(update, { abilities: { str: 9, dex: 14 }, description: "Anão" }, "só o que mudou vai para o servidor");
    idsOf(await act(ana, "combatant:update", { id, ...update }));

    const { hpMax, ac, abilities, description, gmNotes } = ally();
    assert.deepEqual(
      { hpMax, ac, abilities, description, gmNotes },
      { hpMax: 40, ac: 14, abilities: { str: 9, dex: 14 }, description: "Anão", gmNotes: "segredo" },
    );
  });

  it("apagar CA, atributos e descrição continua valendo", async () => {
    const { ana, id } = await tableWithThorin();
    idsOf(await act(ana, "combatant:update", { id, description: "Anão" }));
    const opened = snapshot();
    const fields = sheetFieldsOf(opened);
    const draft = sheetDraftOf(formValues(opened, { ac: null, abilities: {}, description: "" }), fields);
    idsOf(await act(ana, "combatant:update", { id, ...sheetUpdateOf(mergeEdit(fields, draft, fields).merged, fields) }));
    assert.equal(ally().ac, undefined);
    assert.equal(ally().abilities, undefined);
    assert.equal(ally().description, undefined);
  });

  it("magia: o dano que o mestre salvou não volta quando a dona salva só a nota", async () => {
    const { gm, ana, id } = await tableWithThorin();
    const [spellId] = idsOf(await act(ana, "spell:add", { id, name: "Bola de fogo", level: 3, damage: "8d6" }));
    const opened = spellFieldsOf(snapshot().spells![0]);
    idsOf(await act(gm, "spell:add", { id, spellId, name: "Bola de fogo", level: 3, damage: "10d6" }));
    const merged = await settleEdit({
      opened,
      draft: { ...opened, note: "36 m" },
      latest: () => spellFieldsOf(snapshot().spells![0]),
      ask: neverAsk,
    });
    assert.ok(merged);
    idsOf(await act(ana, "spell:add", { id, spellId, ...merged }));
    assert.equal(ally().spells![0].damage, "10d6");
    assert.equal(ally().spells![0].note, "36 m");
  });
});

describe("ataque, item e rolagem salva editados ao mesmo tempo", () => {
  it("ataque: o bônus e o efeito que o mestre salvou ficam quando a dona salva só o dano", async () => {
    const { gm, ana, id } = await tableWithThorin();
    const [attackId] = idsOf(await act(ana, "attack:upsert", { id, name: "Machado", bonus: 5, damage: "1d8+3" }));
    const latest = () => attackFieldsOf(snapshot().attacks![0]);
    const opened = latest();
    idsOf(await act(gm, "attack:upsert", { id, attackId, name: "Machado", bonus: 7, damage: "1d8+3", element: "fogo" }));
    const merged = await settleEdit({ opened, draft: { ...opened, damage: "1d12+3" }, latest, ask: neverAsk });
    assert.ok(merged);
    idsOf(await act(ana, "attack:upsert", { id, attackId, ...merged }));
    assert.deepEqual(ally().attacks, [{ id: attackId, name: "Machado", bonus: 7, damage: "1d12+3", element: "fogo" }]);
  });

  it("item: a poção usada durante a edição da nota não volta, e a arma segue empunhada", async () => {
    const { gm, ana, id } = await tableWithThorin();
    const [itemId] = idsOf(await act(ana, "item:upsert", { id, name: "Poção de cura", qty: 3, damage: "2d4+2", element: "cura" }));
    const [swordId] = idsOf(await act(ana, "item:upsert", { id, name: "Espada", qty: 1, bonus: 5 }));
    const itemNow = (wanted: string) => () => itemFieldsOf(snapshot().inventory!.find((item) => item.id === wanted)!);
    const potion = itemNow(itemId)();
    const sword = itemNow(swordId)();
    idsOf(await act(gm, "item:use", { id, itemId }));
    idsOf(await act(gm, "item:wield", { id, itemId: swordId, wielded: true }));

    const mergedPotion = await settleEdit({ opened: potion, draft: { ...potion, note: "vermelha" }, latest: itemNow(itemId), ask: neverAsk });
    const mergedSword = await settleEdit({ opened: sword, draft: { ...sword, note: "do avô" }, latest: itemNow(swordId), ask: neverAsk });
    assert.ok(mergedPotion && mergedSword);
    idsOf(await act(ana, "item:upsert", { id, itemId, ...mergedPotion }));
    idsOf(await act(ana, "item:upsert", { id, itemId: swordId, ...mergedSword }));
    assert.deepEqual(ally().inventory, [
      { id: itemId, name: "Poção de cura", qty: 2, note: "vermelha", damage: "2d4+2", element: "cura" },
      { id: swordId, name: "Espada", qty: 1, note: "do avô", bonus: 5, wielded: true },
    ]);
  });

  it("item: um muda a CA e o outro o preço, ficam os dois; o mesmo preço para valores diferentes pergunta (B-100)", async () => {
    const { gm, ana, id } = await tableWithThorin();
    const [itemId] = idsOf(await act(ana, "item:addFromCatalog", { id, entryId: "srd:shield", lang: "pt-BR", qty: 1 }));
    const shieldNow = () => itemFieldsOf(snapshot().inventory![0]);
    const opened = shieldNow();
    assert.deepEqual([opened.ac, opened.weight, opened.price], ["+2", 6, { amount: 10, coin: "gp" }]);
    idsOf(await act(gm, "item:upsert", { id, itemId, ...opened, price: { amount: 25, coin: "gp" } }));

    const merged = await settleEdit({ opened, draft: { ...opened, ac: "+3" }, latest: shieldNow, ask: neverAsk });
    assert.ok(merged);
    idsOf(await act(ana, "item:upsert", { id, itemId, ...merged }));
    const [shield] = snapshot().inventory!;
    assert.deepEqual([shield.ac, shield.weight, shield.price, shield.source], ["+3", 6, { amount: 25, coin: "gp" }, "srd:shield"]);

    assert.deepEqual(mergeEdit(opened, { ...opened, price: { amount: 5, coin: "sp" } }, shieldNow()).conflicts, ["price"]);
  });

  it("item da 2.24, sem CA, peso nem preço: salvar sem mexer não os cria, e apagar tira (B-100)", async () => {
    const { ana, id } = await tableWithThorin();
    const [itemId] = idsOf(await act(ana, "item:upsert", { id, name: "Corda", qty: 1 }));
    const opened = itemFieldsOf(snapshot().inventory![0]);
    assert.deepEqual([opened.ac, opened.weight, opened.price], ["", null, null]);
    idsOf(await act(ana, "item:upsert", { id, itemId, ...opened }));
    assert.deepEqual(snapshot().inventory, [{ id: itemId, name: "Corda", qty: 1 }]);
    idsOf(await act(ana, "item:upsert", { id, itemId, ...opened, ac: "12", weight: 1.5, price: { amount: 3, coin: "cp" } }));
    assert.deepEqual(snapshot().inventory, [{ id: itemId, name: "Corda", qty: 1, ac: "12", weight: 1.5, price: { amount: 3, coin: "cp" } }]);
    idsOf(await act(ana, "item:upsert", { id, itemId, ...opened }));
    assert.deepEqual(snapshot().inventory, [{ id: itemId, name: "Corda", qty: 1 }]);
  });

  it("item: os dois mudaram a quantidade, então pergunta", async () => {
    const opened = itemFieldsOf({ id: "a", name: "Flecha", qty: 20 });
    const asked: string[][] = [];
    const ask: AskConflicts<typeof opened> = async (conflicts) => {
      asked.push(conflicts);
      return new Set(["qty"] as const);
    };
    const settled = await settleEdit({ opened, draft: { ...opened, qty: 30, note: "de prata" }, latest: () => ({ ...opened, qty: 18 }), ask });
    assert.deepEqual(asked, [["qty"]]);
    assert.deepEqual(settled, { ...opened, qty: 18, note: "de prata" });
  });

  it("apagar bônus, dano, nota e efeito continua valendo", async () => {
    const { ana, id } = await tableWithThorin();
    const [itemId] = idsOf(await act(ana, "item:upsert", { id, name: "Tocha", qty: 1, note: "acesa", bonus: 2, damage: "1d4", element: "fogo" }));
    const opened = itemFieldsOf(snapshot().inventory![0]);
    const draft = { ...opened, note: "", bonus: null, damage: "", element: null };
    idsOf(await act(ana, "item:upsert", { id, itemId, ...mergeEdit(opened, draft, opened).merged }));
    assert.deepEqual(ally().inventory, [{ id: itemId, name: "Tocha", qty: 1 }]);
  });

  it("rolagem salva: um troca o nome e o outro a fórmula", async () => {
    const { gm, ana, id } = await tableWithThorin();
    const [rollId] = idsOf(await act(ana, "savedRoll:upsert", { id, name: "Furtividade", expr: "1d20+7" }));
    const latest = () => rollFieldsOf(snapshot().rolls![0]);
    const opened = latest();
    idsOf(await act(gm, "savedRoll:upsert", { id, rollId, name: "Furtividade", expr: "1d20+9" }));
    const merged = await settleEdit({ opened, draft: { ...opened, name: "Esconder-se" }, latest, ask: neverAsk });
    assert.ok(merged);
    idsOf(await act(ana, "savedRoll:upsert", { id, rollId, ...merged }));
    assert.deepEqual(ally().rolls, [{ id: rollId, name: "Esconder-se", expr: "1d20+9" }]);
  });
});

describe("diário aberto em duas abas", () => {
  const entries = () => ctx.server.store.game.journal;
  const fieldsNow = () => journalFieldsOf(structuredClone(entries()[0]));

  async function twoTabs() {
    const first = await client();
    await join(first, "Mestre");
    const second = await client();
    await join(second, "Mestre");
    const [id] = idsOf(await act(first, "journal:upsert", { title: "A ponte", tag: "quest", text: "Caiu.", day: 3 }));
    return { first, second, id, opened: fieldsNow() };
  }

  it("uma aba salva o texto e libera; a outra salva só a nota: fica tudo", async () => {
    const { first, second, id, opened } = await twoTabs();
    idsOf(await act(first, "journal:upsert", { id, ...journalPayloadOf({ ...opened, text: "Caiu de vez." }) }));
    idsOf(await act(first, "journal:share", { id, shared: true }));
    const merged = await settleEdit({ opened, draft: { ...opened, note: "foi sabotagem" }, latest: fieldsNow, ask: neverAsk });
    assert.ok(merged);
    idsOf(await act(second, "journal:upsert", { id, ...journalPayloadOf(merged) }));
    const { updatedAt: _updatedAt, ...saved } = entries()[0];
    assert.deepEqual(saved, { id, title: "A ponte", tag: "quest", text: "Caiu de vez.", note: "foi sabotagem", shared: true, day: 3 });
  });

  it("uma aba conclui a missão e a outra troca a etiqueta: grava sem o servidor recusar", async () => {
    const { first, second, id, opened } = await twoTabs();
    idsOf(await act(first, "journal:upsert", { id, ...journalPayloadOf({ ...opened, done: true }) }));
    const merged = await settleEdit({ opened, draft: { ...opened, tag: "place" as const }, latest: fieldsNow, ask: neverAsk });
    assert.ok(merged);
    idsOf(await act(second, "journal:upsert", { id, ...journalPayloadOf(merged) }));
    assert.equal(entries()[0].tag, "place");
    assert.equal(entries()[0].done, undefined);
  });

  it("entrada apagada: o texto digitado volta inteiro, para gravar como nova", async () => {
    const { first, second, id, opened } = await twoTabs();
    idsOf(await act(first, "journal:remove", { id }));
    const draft = { ...opened, text: "Caiu.\n\nDuas horas de texto." };
    const settled = await settleEdit({ opened, draft, latest: () => null, ask: neverAsk });
    assert.deepEqual(settled, draft);
    idsOf(await act(second, "journal:upsert", journalPayloadOf(draft)));
    assert.equal(entries().length, 1);
    assert.deepEqual(fieldsNow(), draft);
  });

  it("o formulário aberto acompanha a mesa no que não foi mexido, e guarda o que foi", async () => {
    const { opened } = await twoTabs();
    const draft = { ...opened, text: "Meu texto" };
    const table = { ...opened, title: "A ponte velha", text: "Texto da mesa", shared: true };
    assert.deepEqual(followTable(opened, draft, table), {
      opened: { ...table, text: "Caiu." },
      draft: { ...table, text: "Meu texto" },
    });
    assert.deepEqual(followTable(opened, draft, draft), { opened: draft, draft }, "já salvo igual: nada pendente");
  });

  it("o digitado é comparado como o servidor grava (espaços das pontas, dia vazio)", async () => {
    const { opened } = await twoTabs();
    const typed = { title: " A  ponte ", tag: "quest" as const, day: 3, text: "Caiu.\r\n", note: " ", shared: false, done: false };
    assert.deepEqual(journalDraftOf(typed), opened);
    assert.equal(journalDraftOf({ ...typed, day: "" }).day, null);
    assert.equal(journalDraftOf({ ...typed, tag: "npc", done: true }).done, false);
  });
});
