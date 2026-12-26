import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult } from "@rpg/shared";
import { act, join, useServer, type Client } from "./helpers";

// B-84: trocar personagens entre dois jogadores, nomes iguais nos avisos e número do chefe na fase 2.
const { ctx, client } = useServer();

const idsOf = (result: ActionResult) => (result.ok ? (result.ids ?? []) : assert.fail(result.error));
const game = () => ctx.server.store.game;
const owner = (allyId: string) => ctx.server.store.players.get(game().allies.find((ally) => ally.id === allyId)?.ownerId ?? "")?.name;
const playerId = (name: string) => [...ctx.server.store.players.values()].find((player) => player.name === name)!.id;

async function table() {
  const gm = await client();
  await join(gm, "Mestre");
  const enter = async (name: string, ip: string, character: string): Promise<{ socket: Client; character: string }> => {
    const socket = await client(ip);
    await join(socket, name);
    return { socket, character: idsOf(await act(socket, "ally:create", { name: character, hpMax: 10, dexMod: 0 }))[0] };
  };
  return { gm, ana: await enter("Ana", "10.7.0.1", "Lia"), bia: await enter("Bia", "10.7.0.2", "Lia") };
}

describe("trocar personagens", () => {
  it("com `swap` os dois trocam, e o conjurado acompanha", async () => {
    const { gm, ana, bia } = await table();
    const [wolf] = idsOf(await act(ana.socket, "summon:add", { summonerId: ana.character, name: "Lobo", hpMax: 5, dexMod: 1, qty: 1 }));
    idsOf(await act(gm, "ally:transfer", { id: ana.character, playerId: playerId("Bia"), swap: true }));
    assert.deepEqual([owner(ana.character), owner(wolf), owner(bia.character)], ["Bia", "Bia", "Ana"]);
  });

  it("sem `swap` continua recusando quem já tem personagem", async () => {
    const { gm, ana } = await table();
    assert.equal((await act(gm, "ally:transfer", { id: ana.character, playerId: playerId("Bia") })).ok, false);
    assert.equal(owner(ana.character), "Ana");
  });

  it("jogador não troca", async () => {
    const { ana } = await table();
    assert.equal((await act(ana.socket, "ally:transfer", { id: ana.character, playerId: playerId("Bia"), swap: true })).ok, false);
  });
});

describe("nomes nos avisos", () => {
  it("com dois personagens de mesmo nome, diz o dono", async () => {
    const { gm, bia } = await table();
    idsOf(await act(gm, "ally:remove", { id: bia.character }));
    assert.equal(game().log.at(-1)?.textParams?.name, "Lia (Bia)");
  });

  it("dois chefes iguais continuam numerados na fase 2", async () => {
    const { gm } = await table();
    const [templateId] = idsOf(await act(gm, "template:upsert", { name: "Orc", hpMax: 5, dexMod: 0, phases: [{ hpMax: 9, name: "Orc furioso" }] }));
    const mobIds = idsOf(await act(gm, "mob:addFromTemplate", { templateId, qty: 2 }));
    for (const id of mobIds) idsOf(await act(gm, "hp:change", { id, delta: -5 }));
    assert.deepEqual(
      game().battle.mobs.map((mob) => mob.name),
      ["Orc furioso 1", "Orc furioso 2"],
    );
  });
});
