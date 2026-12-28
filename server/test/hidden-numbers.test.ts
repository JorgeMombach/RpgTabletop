import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult } from "@rpg/shared";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// Ocultos no fim da numeração (B-97): o salto em "Bandido 1, Bandido 3" não entrega o Bandido 2 oculto.
const { ctx, client } = useServer();
const game = () => ctx.server.store.game;
const creature = (id: string) => [...game().battle.mobs, ...game().battle.npcs].find((found) => found.id === id)!;
const namesOf = (ids: string[]) => ids.map((id) => creature(id).name);

function idsOf(res: ActionResult): string[] {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.ids ?? [];
}

async function setup() {
  const gm = await client();
  await join(gm, "Mestre");
  const [templateId] = idsOf(await act(gm, "template:upsert", { name: "Bandido", hpMax: 11, dexMod: 1 }));
  const add = async (qty: number, hidden = false) => idsOf(await act(gm, "mob:addFromTemplate", { templateId, qty, hidden }));
  return { gm, add };
}
const hide = async (gm: Client, id: string, hidden = true) => idsOf(await act(gm, "combatant:setHidden", { id, hidden }));

describe("ocultos no fim da numeração", () => {
  it("ocultar antes do combate passa o oculto para o último número; o jogador vê a sequência inteira", async () => {
    const { gm, add } = await setup();
    const ana = await client("10.43.0.1");
    await join(ana, "Ana");
    const ids = await add(3);
    const arrived = stateWhere(ana, (state) => state.battle.mobs.length === 2);
    await hide(gm, ids[1]);
    assert.deepEqual(namesOf(ids), ["Bandido 1", "Bandido 3", "Bandido 2"]);
    assert.deepEqual((await arrived).battle.mobs.map(({ name }) => name).sort(), ["Bandido 1", "Bandido 2"]);
  });

  it("visível que entra depois dos ocultos pega o número antes deles, até com o combate andando", async () => {
    const { gm, add } = await setup();
    const [first] = await add(1);
    const ambush = await add(2, true);
    await act(gm, "init:set", { id: first, value: 10 });
    await act(gm, "combat:start", {});
    const [late] = await add(1);
    assert.deepEqual(namesOf([first, late, ...ambush]), ["Bandido 1", "Bandido 2", "Bandido 3", "Bandido 4"]);
  });

  it("quem é revelado primeiro pega o menor número dos ocultos, e a iniciativa já sai com ele", async () => {
    const { gm, add } = await setup();
    const [first] = await add(1);
    const ambush = await add(3, true);
    await act(gm, "init:set", { id: first, value: 10 });
    await act(gm, "combat:start", {});
    await hide(gm, ambush[2], false);
    assert.deepEqual(namesOf([first, ...ambush]), ["Bandido 1", "Bandido 3", "Bandido 4", "Bandido 2"]);
    assert.equal(game().log.find((entry) => entry.subjectId === ambush[2])?.as, "Bandido 2");
  });

  it("ocultar no meio do combate não muda nome nenhum, e ele volta com o mesmo", async () => {
    const { gm, add } = await setup();
    const ids = await add(3);
    const [ambush] = await add(1, true);
    for (const [index, id] of ids.entries()) await act(gm, "init:set", { id, value: 10 + index });
    await act(gm, "combat:start", {});
    await hide(gm, ids[2]);
    assert.deepEqual(namesOf([...ids, ambush]), ["Bandido 1", "Bandido 2", "Bandido 3", "Bandido 4"]);
    // Outro é revelado: não toma o número de quem os jogadores já conheciam.
    await hide(gm, ambush, false);
    await hide(gm, ids[2], false);
    assert.deepEqual(namesOf([...ids, ambush]), ["Bandido 1", "Bandido 2", "Bandido 3", "Bandido 4"]);
    assert.ok([...ids, ambush].every((id) => creature(id).keepNumber === undefined));
  });

  it("ocultar de novo quem já estava oculto, com o combate andando, não prende o número", async () => {
    const { gm, add } = await setup();
    const [first] = await add(1);
    const ambush = await add(2, true);
    await act(gm, "init:set", { id: first, value: 10 });
    await act(gm, "combat:start", {});
    await hide(gm, ambush[0]);
    await hide(gm, ambush[1], false);
    assert.deepEqual(namesOf(ambush), ["Bandido 3", "Bandido 2"]);
  });

  it("não mexe em nome próprio, em outro nome nem no buraco de quem foi removido", async () => {
    const { gm, add } = await setup();
    const ids = await add(4);
    const [captain] = idsOf(await act(gm, "mob:add", { name: "Capitão Vargo", hpMax: 30, dexMod: 1 }));
    const [wolf] = idsOf(await act(gm, "mob:add", { name: "Lobo 7", hpMax: 9, dexMod: 1 }));
    await act(gm, "mob:remove", { id: ids[1] });
    await hide(gm, ids[0]);
    await hide(gm, captain);
    assert.deepEqual(namesOf([ids[2], ids[3], ids[0], captain, wolf]), ["Bandido 1", "Bandido 3", "Bandido 4", "Capitão Vargo", "Lobo 7"]);
  });
});
