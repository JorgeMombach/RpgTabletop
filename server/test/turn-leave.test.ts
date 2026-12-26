import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult } from "@rpg/shared";
import { act, join, useServer } from "./helpers";

// A vez e a rodada quando alguém sai da ordem, volta ou cai (B-84).
const { ctx, client } = useServer();

function idsOf(res: ActionResult): string[] {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.ids ?? [];
}

const combat = () => ctx.server.store.game.battle.combat;
const current = () => combat().order[combat().turnIndex];

/** Lyra (20), Orc (10) e Lobo (5), nesta ordem, todos no mapa. */
async function setup() {
  const g = await client();
  await join(g, "Mestre");
  const add = async (event: "ally:create" | "mob:add", name: string, col: number) => {
    const [id] = idsOf(await act(g, event, { name, hpMax: 20, dexMod: 0 }));
    await act(g, "token:move", { id, pos: { col, row: 2 } });
    return id;
  };
  const lyra = await add("ally:create", "Lyra", 2);
  const orc = await add("mob:add", "Orc", 4);
  const lobo = await add("mob:add", "Lobo", 6);
  for (const [id, value] of [
    [lyra, 20],
    [orc, 10],
    [lobo, 5],
  ] as const)
    await act(g, "init:set", { id, value });
  const start = async () => assert.ok((await act(g, "combat:start", {})).ok);
  const next = async () => assert.ok((await act(g, "combat:next", {})).ok);
  const conditionOf = (id: string) => [...ctx.server.store.game.allies, ...ctx.server.store.game.battle.mobs].find((c) => c.id === id)!.conditions[0]?.rounds;
  return { g, lyra, orc, lobo, start, next, conditionOf };
}

describe("quem está na vez sai da ordem", () => {
  for (const way of ["remover", "ocultar", "tirar a iniciativa"] as const)
    it(`${way} o último, na vez dele, vira a rodada e começa a vez do primeiro`, async () => {
      const { g, lyra, lobo, start, next, conditionOf } = await setup();
      await start();
      await act(g, "condition:add", { id: lyra, name: "Envenenado", rounds: 4 });
      await next();
      await next();
      assert.equal(current(), lobo);
      const res =
        way === "remover"
          ? await act(g, "mob:remove", { id: lobo })
          : way === "ocultar"
            ? await act(g, "combatant:setHidden", { id: lobo, hidden: true })
            : await act(g, "init:set", { id: lobo, value: null });
      assert.ok(res.ok);
      assert.deepEqual([combat().round, current(), conditionOf(lyra)], [2, lyra, 3]);
    });

  it("no meio da ordem, a vez do próximo começa na mesma rodada; fora da vez, nada muda", async () => {
    const { g, orc, lobo, lyra, start, next, conditionOf } = await setup();
    await start();
    await act(g, "condition:add", { id: lobo, name: "Cego", rounds: 3 });
    await next();
    await act(g, "mob:remove", { id: orc });
    assert.deepEqual([combat().round, current(), conditionOf(lobo)], [1, lobo, 2]);
    await act(g, "ally:remove", { id: lyra });
    assert.deepEqual([combat().round, current(), conditionOf(lobo)], [1, lobo, 2]);
  });

  it("*Desfazer* devolve a vez e a rodada, e o próximo não desconta de novo", async () => {
    const { g, lyra, lobo, start, next, conditionOf } = await setup();
    await start();
    await act(g, "condition:add", { id: lyra, name: "Envenenado", rounds: 4 });
    await next();
    await next();
    await act(g, "mob:remove", { id: lobo });
    await act(g, "mob:restore", { id: lobo });
    assert.deepEqual([combat().round, current()], [1, lobo]);
    await next();
    assert.deepEqual([combat().round, current(), conditionOf(lyra)], [2, lyra, 3]);
    // Depois que a vez andou, desfazer só devolve o lugar na ordem.
    await act(g, "mob:remove", { id: lobo });
    await next();
    await act(g, "mob:restore", { id: lobo });
    assert.notEqual(current(), lobo);
  });
});

describe("mob abatido", () => {
  it("não recebe iniciativa nem a vez; levantado, volta a jogar", async () => {
    const { g, lyra, orc, lobo, start, next } = await setup();
    await start();
    await act(g, "hp:change", { id: orc, delta: -99 });
    await next();
    assert.equal(current(), lobo);
    await act(g, "combat:prev", {});
    assert.equal(current(), lyra);
    await act(g, "hp:change", { id: orc, delta: 5 });
    await next();
    assert.equal(current(), orc);

    await act(g, "hp:change", { id: orc, delta: -99 });
    await act(g, "combat:end", {});
    await act(g, "init:rollMobs", {});
    assert.deepEqual(combat().order, [lobo]);
  });
});
