// Fluxos confusos do QA de aparência (B-106): o que a tela decide sem precisar dela.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult, ClientState, CombatantView } from "@rpg/shared";
import { actorOf, currentGroup, leadOf, rollRequested, unplacedMobs } from "../../client/src/combatants";
import { act, join, useServer } from "./helpers";
import { viewFor } from "../src/view";

const { ctx, client } = useServer();

function idsOf(result: ActionResult): string[] {
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ids ?? [];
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
  const ana = await client("10.54.0.1");
  await join(ana, "Ana");
  const [templateId] = idsOf(await act(gm, "template:upsert", { name: "Goblin", hpMax: 7, dexMod: 2 }));
  assert.ok(templateId);
  const goblins = idsOf(await act(gm, "mob:addFromTemplate", { templateId, qty: 3 }));
  return { gm, ana, goblins };
}

const mobsOf = (state: ClientState, ids: string[]): CombatantView[] => ids.flatMap((id) => state.battle.mobs.find((mob) => mob.id === id) ?? []);

describe("grupo de inimigos iguais", () => {
  it("com o primeiro caído, a ordem e a vez pegam o seguinte, para o mestre e o jogador", async () => {
    const { gm, goblins } = await setup();
    for (const [index, id] of goblins.entries()) await act(gm, "token:move", { id, pos: { col: index + 1, row: 1 } });
    await act(gm, "init:rollMobs", { grouped: true });
    await act(gm, "combat:start", {});
    const [first, second, third] = currentGroup(seenBy("Mestre")).map(({ id }) => id);
    assert.ok(first && second && third);
    assert.equal(actorOf(currentGroup(seenBy("Mestre")), null)?.id, first);
    await act(gm, "hp:change", { id: first, delta: -7 });
    for (const name of ["Mestre", "Ana"]) {
      const group = currentGroup(seenBy(name));
      assert.equal(leadOf(group).id, second, name);
      assert.equal(actorOf(group, null)?.id, second, name);
    }
    // O escolhido no mapa age por ele mesmo; escolher alguém de fora do grupo não muda nada.
    const group = currentGroup(seenBy("Mestre"));
    assert.equal(actorOf(group, third)?.id, third);
    assert.equal(actorOf(group, "outro")?.id, second);
    assert.equal(actorOf([], null), undefined);
  });
});

describe("reforços fora do mapa", () => {
  it("ficam na lista até entrar; o oculto conta, o caído não", async () => {
    const { gm, goblins } = await setup();
    const [first, second, third] = goblins;
    assert.ok(first && second && third);
    const missing = () => unplacedMobs(mobsOf(seenBy("Mestre"), goblins)).map(({ id }) => id);
    assert.deepEqual(missing(), goblins);
    await act(gm, "token:move", { id: first, pos: { col: 1, row: 1 } });
    await act(gm, "combatant:setHidden", { id: second, hidden: true });
    assert.deepEqual(missing(), [second, third]);
    await act(gm, "hp:change", { id: third, delta: -7 });
    assert.deepEqual(missing(), [second]);
    await act(gm, "token:move", { id: second, pos: { col: 3, row: 1 } });
    assert.deepEqual(missing(), []);
  });
});

describe("pedido de rolagem", () => {
  it("acaba para quem já rolou, mesmo com outro jogador faltando", async () => {
    const { gm, ana } = await setup();
    const bia = await client("10.54.0.2");
    await join(bia, "Bia");
    assert.equal(rollRequested(seenBy("Ana")), false);
    await act(gm, "roll:request", { label: "Percepção", playerIds: [] });
    assert.equal(rollRequested(seenBy("Ana")), true);
    await act(ana, "dice:roll", { expr: "1d20" });
    assert.equal(rollRequested(seenBy("Ana")), false);
    assert.equal(rollRequested(seenBy("Bia")), true);
    await act(gm, "roll:cancel", {});
    assert.equal(rollRequested(seenBy("Bia")), false);
  });
});
