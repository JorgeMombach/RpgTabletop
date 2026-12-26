import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult } from "@rpg/shared";
import { act, join, useServer } from "./helpers";

// Pedido de rolagem do mestre a todos (B-84): quem está na vez também responde, e quem saiu não segura o pedido.
const { ctx, client } = useServer();

function idsOf(res: ActionResult): string[] {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.ids ?? [];
}

const request = () => ctx.server.store.game.battle.rolls.request;
const lastLabel = () => ctx.server.store.game.log.at(-1)?.label;

describe("pedido de rolagem", () => {
  it("na própria vez, o teste responde ao pedido; o ataque, não", async () => {
    ctx.server.store.rollCooldownMs = 0;
    const g = await client();
    await join(g, "Mestre");
    const ana = await client("10.51.0.1");
    await join(ana, "Ana");
    const [lia] = idsOf(await act(ana, "ally:create", { name: "Lia", hpMax: 20, dexMod: 0 }));
    await act(g, "init:set", { id: lia, value: 10 });
    await act(g, "combat:start", {});
    await act(g, "roll:request", { label: "Resistência DES", playerIds: [] });
    await act(ana, "dice:roll", { expr: "1d20", kind: "attack" });
    assert.deepEqual([request()?.done, lastLabel()], [[], "Ataque"]);
    await act(ana, "dice:roll", { expr: "1d20" });
    assert.deepEqual([request(), lastLabel()], [null, "Resistência DES"]);
  });

  it("a todos = só os conectados; mudar a regra fora de combate avisa a mesa uma vez", async () => {
    const g = await client();
    await join(g, "Mestre");
    const ana = await client("10.51.0.2");
    await join(ana, "Ana");
    const bia = await client("10.51.0.3");
    await join(bia, "Bia");
    bia.disconnect();
    while ([...ctx.server.store.players.values()].some((p) => p.name === "Bia" && p.sockets.size > 0)) await new Promise((ok) => setTimeout(ok, 10));
    await act(g, "roll:request", { label: "Percepção", playerIds: [] });
    assert.equal(request()?.playerIds.length, 1);

    await act(g, "roll:outside", { mode: "locked" });
    await act(g, "roll:outside", { mode: "locked" });
    const notices = ctx.server.store.game.log.filter((entry) => entry.system && entry.text.startsWith("Rolagens fora de combate"));
    assert.deepEqual(
      notices.map((entry) => entry.text),
      ["Rolagens fora de combate: travadas."],
    );
  });
});
