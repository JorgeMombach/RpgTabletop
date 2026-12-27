import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult } from "@rpg/shared";
import { act, join, useServer, type Client } from "./helpers";

// B-84: aplicar o dano rolado pelo log e desfazer a última mudança de vida.
const { ctx, client } = useServer();

const idsOf = (result: ActionResult) => (result.ok ? (result.ids ?? []) : assert.fail(result.error));
const mob = (id: string) => ctx.server.store.game.battle.mobs.find((one) => one.id === id)!;

async function withMob(extra: object = {}): Promise<{ gm: Client; goblin: string }> {
  const gm = await client();
  await join(gm, "Mestre");
  const [goblin] = idsOf(await act(gm, "mob:add", { name: "Goblin", hpMax: 20, dexMod: 2, ...extra }));
  return { gm, goblin };
}

describe("aplicar dano pelo log", () => {
  it("tira o total uma vez, a vida temporária primeiro", async () => {
    const { gm, goblin } = await withMob();
    await act(gm, "hp:temp", { id: goblin, value: 2 });
    const [logId] = idsOf(await act(gm, "dice:roll", { expr: "1d2+4", kind: "damage", targetIds: [goblin] }));
    idsOf(await act(gm, "roll:apply", { logId, targetIds: [goblin] }));
    const total = ctx.server.store.game.log.find((entry) => entry.id === logId)!.roll!.total;
    assert.equal(mob(goblin).hp, 22 - total);
    assert.equal(mob(goblin).tempHp, undefined);
    assert.equal((await act(gm, "roll:apply", { logId, targetIds: [goblin] })).ok, false);
  });

  it("jogador não aplica dano em mob", async () => {
    const { gm, goblin } = await withMob();
    const ana = await client("10.8.0.1");
    await join(ana, "Ana");
    const [logId] = idsOf(await act(gm, "dice:roll", { expr: "1d2+4", kind: "damage", targetIds: [goblin] }));
    assert.equal((await act(ana, "roll:apply", { logId, targetIds: [goblin] })).ok, false);
    assert.equal(mob(goblin).hp, 20);
  });
});

describe("desfazer a vida", () => {
  it("volta vida e temporária, uma vez só", async () => {
    const { gm, goblin } = await withMob();
    await act(gm, "hp:temp", { id: goblin, value: 5 });
    await act(gm, "hp:change", { id: goblin, delta: -12 });
    assert.equal(mob(goblin).hp, 13);
    idsOf(await act(gm, "hp:undo", { id: goblin }));
    assert.equal(mob(goblin).hp, 20);
    assert.equal(mob(goblin).tempHp, 5);
    assert.equal((await act(gm, "hp:undo", { id: goblin })).ok, false);
  });

  it("volta a fase anterior do chefe, com nome e vida máxima", async () => {
    const { gm, goblin } = await withMob({ name: "Dragão", phases: [{ hpMax: 50, name: "Dragão furioso", ac: 18 }] });
    await act(gm, "hp:change", { id: goblin, delta: -20 });
    assert.equal(mob(goblin).name, "Dragão furioso");
    idsOf(await act(gm, "hp:undo", { id: goblin }));
    assert.deepEqual([mob(goblin).name, mob(goblin).hp, mob(goblin).hpMax, mob(goblin).phase, mob(goblin).phases?.length], ["Dragão", 20, 20, undefined, 1]);
  });

  it("recusa se a vida temporária mudou depois", async () => {
    const { gm, goblin } = await withMob();
    await act(gm, "hp:change", { id: goblin, delta: -3 });
    await act(gm, "hp:temp", { id: goblin, value: 4 });
    assert.equal((await act(gm, "hp:undo", { id: goblin })).ok, false);
  });
});
