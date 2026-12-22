import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult, ClientState } from "@rpg/shared";
import { createBroadcastQueue } from "../src/broadcastQueue";
import { act, join, useServer } from "./helpers";

// B-70: as ações de uma rajada saem num envio só do estado, e a resposta de cada uma continua chegando depois dele.
const { client } = useServer();

const nextTurn = () => new Promise((resolve) => setImmediate(resolve));

describe("fila de envios do estado", () => {
  it("junta os pedidos do mesmo instante num envio, e as respostas saem depois dele, na ordem", async () => {
    const events: string[] = [];
    const queue = createBroadcastQueue(() => events.push("envio"));
    queue.soon(() => events.push("resposta 1"));
    queue.soon(() => events.push("resposta 2"));
    queue.reply(() => events.push("recusa"));
    queue.soon();
    assert.deepEqual(events, [], "nada sai antes de terminar o que já chegou");
    await nextTurn();
    assert.deepEqual(events, ["envio", "resposta 1", "resposta 2", "recusa"]);
    await nextTurn();
    assert.equal(events.length, 4, "o envio pedido não se repete");
  });

  it("recusa sem envio pedido responde na hora", () => {
    const events: string[] = [];
    const queue = createBroadcastQueue(() => events.push("envio"));
    queue.reply(() => events.push("recusa"));
    assert.deepEqual(events, ["recusa"]);
  });

  it("envio na hora leva o pedido junto e responde quem esperava", async () => {
    const events: string[] = [];
    const queue = createBroadcastQueue(() => events.push("envio"));
    queue.soon(() => events.push("resposta"));
    queue.now();
    assert.deepEqual(events, ["envio", "resposta"]);
    await nextTurn();
    assert.deepEqual(events, ["envio", "resposta"], "o envio pedido foi cancelado");
  });
});

describe("rajada de ações no servidor", () => {
  it("cada resposta chega depois do estado com a mudança dela, e a rajada manda menos estados que ações", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    const added = await act(gm, "mob:add", { name: "Goblin", hpMax: 40, dexMod: 0 });
    assert.ok(added.ok && added.ids);
    const [goblin] = added.ids;
    await new Promise((resolve) => setTimeout(resolve, 50));

    let latest: ClientState | null = null;
    let states = 0;
    gm.on("state:full", (state) => {
      latest = state;
      states++;
    });
    const hpSeen: number[] = [];
    const burst = Array.from({ length: 10 }, () =>
      act(gm, "hp:change", { id: goblin, delta: -1 }).then((result: ActionResult) => {
        assert.ok(result.ok);
        const current: ClientState | null = latest;
        const mob = current?.battle.mobs.find((candidate) => candidate.id === goblin);
        const hp = mob && "hp" in mob ? mob.hp : undefined;
        assert.ok(hp !== undefined, "o estado chegou antes da resposta");
        hpSeen.push(hp);
      }),
    );
    await Promise.all(burst);
    assert.equal(hpSeen.length, 10);
    assert.equal(Math.min(...hpSeen), 30, "as 10 ações entraram");
    assert.ok(states < 10, `a rajada mandou ${states} estados para 10 ações`);
  });

  it("ação recusada no meio da rajada continua respondendo com o erro", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    const results = await Promise.all([
      act(gm, "hp:change", { id: "nao-existe", delta: -1 }),
      act(gm, "mob:add", { name: "Orc", hpMax: 10, dexMod: 0 }),
    ]);
    assert.equal(results[0].ok, false);
    assert.equal(results[1].ok, true);
  });
});
