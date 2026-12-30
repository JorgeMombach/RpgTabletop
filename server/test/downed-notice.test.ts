import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult, ClientState } from "@rpg/shared";
import { darkNews } from "../../client/src/darkNews";
import { downedNews } from "../../client/src/downedNews";
import { stowedWeapons } from "../../client/src/weapons";
import { act, join, useServer, type Client } from "./helpers";
import { viewFor } from "../src/view";

// B-102: o jogador é avisado quando o personagem dele cai e quando a vez dele começa com ele caído.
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

async function setup() {
  const gm = await client();
  await join(gm, "Mestre");
  const ana = await client("10.51.0.1");
  await join(ana, "Ana");
  const bia = await client("10.51.0.2");
  await join(bia, "Bia");
  const theo = idOf(await act(ana, "ally:create", { name: "Theo", hpMax: 20, dexMod: 2 }));
  return { gm, ana, theo };
}

/** As notícias de cada pessoa por causa da ação. */
async function newsAfter(change: () => Promise<ActionResult>) {
  const before = { ana: seenBy("Ana"), bia: seenBy("Bia"), gm: seenBy("Mestre") };
  assert.ok((await change()).ok);
  const kinds = (previous: ClientState, name: string) => downedNews(previous, seenBy(name)).map(({ when }) => when);
  return { ana: kinds(before.ana, "Ana"), bia: kinds(before.bia, "Bia"), gm: kinds(before.gm, "Mestre") };
}

const NOBODY = { ana: [], bia: [], gm: [] };
const damage = (who: Client, id: string, delta: number) => () => act(who, "hp:change", { id, delta });

describe("aviso do personagem caído (B-102)", () => {
  it("cair avisa o dono e, de outro jeito, os outros jogadores (B-105); ferir de leve, apanhar caído e levantar, não", async () => {
    const { gm, theo } = await setup();
    assert.deepEqual(await newsAfter(damage(gm, theo, -5)), NOBODY);
    assert.deepEqual(await newsAfter(damage(gm, theo, -15)), { ...NOBODY, ana: ["fell"], bia: ["allyFell"] });
    assert.deepEqual(await newsAfter(damage(gm, theo, -3)), NOBODY);
    assert.deepEqual(await newsAfter(damage(gm, theo, 4)), NOBODY);
  });

  it("a vez do caído avisa de novo; estável, não", async () => {
    const { gm, ana, theo } = await setup();
    const goblin = idOf(await act(gm, "mob:add", { name: "Goblin", hpMax: 7, dexMod: 0 }));
    await act(gm, "token:move", { id: goblin, pos: { col: 1, row: 1 } });
    assert.ok((await act(gm, "init:set", { id: goblin, value: 20 })).ok);
    assert.ok((await act(ana, "init:set", { id: theo, value: 5 })).ok);
    assert.ok((await act(gm, "combat:start", {})).ok);
    await act(gm, "hp:change", { id: theo, delta: -20 });
    const next = () => act(gm, "combat:next", {});
    assert.deepEqual(await newsAfter(next), { ...NOBODY, ana: ["turn"] });
    assert.deepEqual(await newsAfter(next), NOBODY);
    assert.ok((await act(ana, "death:set", { id: theo, successes: 3, failures: 0 })).ok);
    assert.deepEqual(await newsAfter(next), NOBODY);
  });
});

describe("aviso do escuro (B-105)", () => {
  /** Quem a Ana lê que ficou no escuro por causa das ações. */
  async function darkAfter(...changes: (() => Promise<ActionResult>)[]) {
    const before = seenBy("Ana");
    for (const change of changes) assert.ok((await change()).ok);
    return darkNews(before, seenBy("Ana"))?.name;
  }

  it("levada a um lugar fechado sem luz, uma vez; com tocha, visão no escuro ou luz de um colega, não", async () => {
    const { gm, ana, theo } = await setup();
    const { battle } = ctx.server.store.game;
    const [home] = battle.storeys;
    assert.ok((await act(gm, "token:move", { id: theo, pos: { col: 3, row: 3 } })).ok);
    const cellar = idOf(await act(gm, "storey:add", { name: "Porão", below: true }));
    const goTo = (storeyId: string) => () => act(gm, "group:storey", { ids: [theo], storeyId });
    assert.equal(await darkAfter(goTo(cellar)), "Theo");
    assert.equal(await darkAfter(damage(gm, theo, -1)), undefined, "continua lá: não repete");
    assert.equal(await darkAfter(goTo(home.id)), undefined, "voltou para a luz");
    assert.ok((await act(ana, "torch:set", { id: theo, lit: true })).ok);
    assert.equal(await darkAfter(goTo(cellar)), undefined);
  });
});

describe("arma guardada na aba Ataques (B-102)", () => {
  it("mostra a arma do inventário até ela ser empunhada; poção, tocha e arma sem unidade ficam de fora", async () => {
    const { ana, theo } = await setup();
    const sword = idOf(await act(ana, "item:upsert", { id: theo, name: "Espada longa", qty: 1, bonus: 5, damage: "1d8+3" }));
    await act(ana, "item:upsert", { id: theo, name: "Poção de cura", qty: 2, damage: "2d4+2", element: "cura" });
    await act(ana, "item:upsert", { id: theo, name: "Tocha", qty: 3 });
    await act(ana, "item:upsert", { id: theo, name: "Adaga", qty: 0, damage: "1d4" });
    const names = () => stowedWeapons(seenBy("Ana").allies[0]).map(({ name }) => name);
    assert.deepEqual(names(), ["Espada longa"]);
    assert.ok((await act(ana, "item:wield", { id: theo, itemId: sword, wielded: true })).ok);
    assert.deepEqual(names(), []);
  });
});
