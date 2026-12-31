import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult, ClientState } from "@rpg/shared";
import { joiningFight, placeOffer } from "../../client/src/placeOffer";
import { act, join, useServer } from "./helpers";
import { viewFor } from "../src/view";

// B-71: *Colocar no mapa* à vista para quem está fora dele.
const { ctx, client } = useServer();

function idOf(result: ActionResult): string {
  assert.ok(result.ok, result.ok ? "" : result.error);
  const [id] = result.ids ?? [];
  assert.ok(id);
  return id;
}

/** O que esta pessoa recebe agora. */
function seenBy(name: string): ClientState {
  const { store } = ctx.server;
  const player = [...store.players.values()].find((candidate) => candidate.name === name);
  assert.ok(player);
  return structuredClone(viewFor(store, player, { port: 0, addresses: [], gmKey: "" }));
}

/** O botão que esta pessoa vê para o personagem. */
function offerFor(name: string, allyId: string) {
  const state = seenBy(name);
  const ally = state.allies.find(({ id }) => id === allyId);
  assert.ok(ally);
  return placeOffer(state, ally);
}

async function setup() {
  const gm = await client();
  await join(gm, "Mestre");
  const ana = await client("10.52.0.1");
  await join(ana, "Ana");
  const bia = await client("10.52.0.2");
  await join(bia, "Bia");
  const lyra = idOf(await act(ana, "ally:create", { name: "Lyra", hpMax: 20, dexMod: 2 }));
  return { gm, ana, bia, lyra };
}

describe("botão Colocar no mapa (B-71)", () => {
  it("aparece para o mestre e o dono de quem está fora, e some quando entra no mapa", async () => {
    const { ana, lyra } = await setup();
    assert.equal(offerFor("Mestre", lyra), "ready");
    assert.equal(offerFor("Ana", lyra), "ready");
    assert.equal(offerFor("Bia", lyra), null);
    assert.ok((await act(ana, "token:move", { id: lyra, pos: { col: 1, row: 1 } })).ok);
    assert.equal(offerFor("Mestre", lyra), null);
    assert.equal(offerFor("Ana", lyra), null);
  });

  it("quem chega com a luta andando já tem o botão na faixa: não aparece duas vezes", async () => {
    const { gm, lyra } = await setup();
    const goblin = idOf(await act(gm, "mob:add", { name: "Goblin", hpMax: 7, dexMod: 0 }));
    assert.ok((await act(gm, "init:set", { id: goblin, value: 20 })).ok);
    assert.ok((await act(gm, "combat:start", {})).ok);
    assert.deepEqual(
      joiningFight(seenBy("Ana")).map(({ id }) => id),
      [lyra],
    );
    assert.equal(offerFor("Ana", lyra), null);
    // O mestre não tem a faixa.
    assert.equal(offerFor("Mestre", lyra), "ready");
  });

  it("movimento só na vez: o invocado do jogador fica com o botão travado, e o mestre não", async () => {
    const { gm, ana, lyra } = await setup();
    const goblin = idOf(await act(gm, "mob:add", { name: "Goblin", hpMax: 7, dexMod: 0 }));
    const wolf = idOf(await act(ana, "summon:add", { summonerId: lyra, qty: 1, name: "Lobo", hpMax: 5, dexMod: 0 }));
    assert.ok((await act(gm, "init:set", { id: goblin, value: 20 })).ok);
    assert.ok((await act(gm, "combat:start", {})).ok);
    assert.equal(offerFor("Ana", wolf), "ready");
    assert.ok((await act(gm, "rules:set", { moveOnTurn: true })).ok);
    assert.equal(offerFor("Ana", wolf), "locked");
    assert.equal(offerFor("Mestre", wolf), "ready");
  });
});
