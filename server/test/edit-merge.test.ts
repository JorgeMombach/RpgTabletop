import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult, Combatant } from "@rpg/shared";
import { mergeEdit, settleEdit, sheetDraftOf, sheetFieldsOf, sheetUpdateOf, spellFieldsOf, type AskConflicts } from "../../client/src/editMerge";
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
