import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult, ClientState } from "@rpg/shared";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// B-64: o mestre passa um personagem de um jogador para outro (amigo que voltou com outro nome).
const { ctx, client } = useServer();

function idsOf(res: ActionResult): string[] {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.ids ?? [];
}

function errorOf(res: ActionResult): string {
  assert.ok(!res.ok, "deveria recusar");
  return res.error;
}

async function gm(): Promise<Client> {
  const socket = await client();
  await join(socket, "Mestre");
  return socket;
}

let ipSeq = 1;
async function player(name: string): Promise<{ socket: Client; id: string }> {
  const socket = await client(`10.6.4.${ipSeq++}`);
  const joined = await join(socket, name);
  assert.ok(joined.ok);
  return { socket, id: joined.self.id };
}

const ally = (id: string) => ctx.server.store.game.allies.find((a) => a.id === id)!;
const allyIn = (state: ClientState, id: string) => state.allies.find((a) => a.id === id);

/** Personagem do jogador com magia e item (a ficha que tem que ir junto). */
async function hero(owner: Client) {
  const [id] = idsOf(await act(owner, "ally:create", { name: "Thalia", hpMax: 20, dexMod: 2 }));
  assert.ok((await act(owner, "spell:add", { id, name: "Mísseis Mágicos", level: 1 })).ok);
  assert.ok((await act(owner, "item:upsert", { id, name: "Corda", qty: 1 })).ok);
  return id;
}

describe("passar personagem (B-64)", () => {
  it("o mestre passa: o novo dono recebe a ficha e o antigo deixa de receber", async () => {
    const g = await gm();
    const ana = await player("Ana");
    const bia = await player("Bia");
    const heroId = await hero(ana.socket);

    const anaState = stateWhere(ana.socket, (s) => allyIn(s, heroId)?.ownerId === bia.id);
    const biaState = stateWhere(bia.socket, (s) => allyIn(s, heroId)?.ownerId === bia.id);
    assert.ok((await act(g, "ally:transfer", { id: heroId, playerId: bia.id })).ok);

    assert.equal(ally(heroId).ownerId, bia.id);
    assert.equal(ally(heroId).spells?.length, 1, "magias vão junto");
    assert.equal(ally(heroId).inventory?.length, 1, "itens vão junto");
    const forBia = allyIn(await biaState, heroId)!;
    assert.equal(forBia.spells?.[0]?.name, "Mísseis Mágicos", "o novo dono vê as magias");
    assert.equal(forBia.inventory?.[0]?.name, "Corda", "o novo dono vê os itens");
    const forAna = allyIn(await anaState, heroId)!;
    assert.equal(forAna.spells, undefined, "o antigo dono não vê mais as magias");
    assert.equal(forAna.inventory, undefined, "o antigo dono não vê mais os itens");

    // E quem manda nele agora é o novo dono.
    assert.ok((await act(bia.socket, "combatant:update", { id: heroId, name: "Thalia, a Nova" })).ok);
    assert.ok(!(await act(ana.socket, "combatant:update", { id: heroId, name: "Minha" })).ok);
  });

  it("conjurados e efeitos do personagem vão junto", async () => {
    const g = await gm();
    const ana = await player("Ana");
    const bia = await player("Bia");
    const heroId = await hero(ana.socket);
    const [wolfId] = idsOf(await act(ana.socket, "summon:add", { summonerId: heroId, qty: 1, name: "Lobo", hpMax: 11, dexMod: 2 }));
    const effect = await act(ana.socket, "effect:add", {
      name: "Teia",
      preset: "web",
      area: { kind: "cube", origin: { col: 2, row: 2 }, angle: 0, feet: 20 },
      casterId: heroId,
      concentration: true,
    });
    const [effectId] = idsOf(effect);

    assert.ok((await act(g, "ally:transfer", { id: heroId, playerId: bia.id })).ok);
    assert.equal(ally(wolfId).ownerId, bia.id, "o conjurado acompanha o personagem");
    const fx = ctx.server.store.game.battle.storeys[0].effects.find((e) => e.id === effectId)!;
    assert.equal(fx.ownerId, bia.id, "o efeito do personagem passa a ser do novo dono");
  });

  it("só o mestre passa", async () => {
    await gm();
    const ana = await player("Ana");
    const bia = await player("Bia");
    const heroId = await hero(ana.socket);

    assert.match(errorOf(await act(ana.socket, "ally:transfer", { id: heroId, playerId: bia.id })), /permissão/);
    assert.match(errorOf(await act(bia.socket, "ally:transfer", { id: heroId, playerId: bia.id })), /permissão/);
    assert.equal(ally(heroId).ownerId, ana.id);
  });

  it("recusa novo dono que não serve: já tem personagem, desconectado, mestre, o mesmo, conjurado", async () => {
    const g = await gm();
    const ana = await player("Ana");
    const bia = await player("Bia");
    const cai = await player("Caio");
    const heroId = await hero(ana.socket);
    await act(bia.socket, "ally:create", { name: "Borin", hpMax: 30, dexMod: 0 });
    const gmId = [...ctx.server.store.players.values()].find((p) => p.role === "gm")!.id;

    assert.match(errorOf(await act(g, "ally:transfer", { id: heroId, playerId: bia.id })), /já tem um personagem/);
    assert.match(errorOf(await act(g, "ally:transfer", { id: heroId, playerId: gmId })), /jogador conectado/);
    assert.match(errorOf(await act(g, "ally:transfer", { id: heroId, playerId: ana.id })), /já é de/);
    assert.match(errorOf(await act(g, "ally:transfer", { id: heroId, playerId: "ninguem" })), /jogador conectado/);

    const [wolfId] = idsOf(await act(ana.socket, "summon:add", { summonerId: heroId, qty: 1, name: "Lobo", hpMax: 11, dexMod: 2 }));
    assert.match(errorOf(await act(g, "ally:transfer", { id: wolfId, playerId: cai.id })), /[Cc]onjurado/);

    cai.socket.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.match(errorOf(await act(g, "ally:transfer", { id: heroId, playerId: cai.id })), /jogador conectado/);
    assert.equal(ally(heroId).ownerId, ana.id);
  });
});
