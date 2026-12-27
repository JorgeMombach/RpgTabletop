import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult, ClientState } from "@rpg/shared";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// Relógio da vez (B-96): só nos turnos dos jogadores, para na pausa e nunca passa a vez.
const { ctx, client } = useServer();
const game = () => ctx.server.store.game;

function idsOf(result: ActionResult): string[] {
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ids ?? [];
}

let ipSeq = 1;

/** Ordem: Thorin (Ana, 20) → Goblin (15). Começa na vez de Thorin. */
async function setup(seconds: number) {
  const gm = await client();
  await join(gm, "Mestre");
  const ana = await client(`10.96.0.${ipSeq++}`);
  await join(ana, "Ana");
  const [thorin] = idsOf(await act(ana, "ally:create", { name: "Thorin", hpMax: 30, dexMod: 1, ac: 18 }));
  const [goblin] = idsOf(await act(gm, "mob:add", { name: "Goblin", hpMax: 7, dexMod: 2, ac: 15 }));
  await act(ana, "init:set", { id: thorin, value: 20 });
  await act(gm, "init:set", { id: goblin, value: 15 });
  assert.ok((await act(gm, "turn:seconds", { seconds })).ok);
  return { gm, ana };
}

/** Faz a ação e devolve o primeiro estado que satisfaz a condição. */
async function after(socket: Client, action: () => Promise<ActionResult>, wanted: (state: ClientState) => boolean): Promise<ClientState> {
  const arrived = stateWhere(socket, wanted);
  const result = await action();
  assert.ok(result.ok, result.ok ? "" : result.error);
  return arrived;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("relógio da vez (B-96)", () => {
  it("aparece para todos na vez do jogador e some na do mestre", async () => {
    const { gm, ana } = await setup(60);
    const started = stateWhere(ana, (state) => state.battle.combat.active);
    const forGm = await after(
      gm,
      () => act(gm, "combat:start", {}),
      (state) => state.battle.combat.active,
    );
    for (const state of [await started, forGm]) {
      const clock = state.battle.turnClock;
      assert.ok(clock && clock.remainingMs > 58_000 && clock.remainingMs <= 60_000);
      assert.equal(clock.paused, false);
    }
    const goblinTurn = await after(
      ana,
      () => act(ana, "combat:pass", {}),
      (state) => state.battle.combat.turnIndex === 1,
    );
    assert.equal(goblinTurn.battle.turnClock, null, "vez do mob: sem relógio");
    const again = await after(
      ana,
      () => act(gm, "combat:next", {}),
      (state) => state.battle.combat.turnIndex === 0,
    );
    assert.ok(again.battle.turnClock!.remainingMs > 58_000, "vez nova começa cheia");
    const ended = await after(
      ana,
      () => act(gm, "combat:end", {}),
      (state) => !state.battle.combat.active,
    );
    assert.equal(ended.battle.turnClock, null);
  });

  it("outra ação não recomeça o relógio, e a pausa segura o que falta", async () => {
    const { gm } = await setup(60);
    await act(gm, "combat:start", {});
    await wait(120);
    const paused = await after(
      gm,
      () => act(gm, "pause:set", { paused: true }),
      (state) => state.pause !== null,
    );
    const left = paused.battle.turnClock!.remainingMs;
    assert.equal(paused.battle.turnClock!.paused, true);
    assert.ok(left <= 59_900, "o tempo já corria antes da pausa");
    await wait(150);
    const resumed = await after(
      gm,
      () => act(gm, "pause:set", { paused: false }),
      (state) => state.pause === null,
    );
    assert.equal(resumed.battle.turnClock!.paused, false);
    assert.ok(Math.abs(resumed.battle.turnClock!.remainingMs - left) < 60, "o tempo da pausa não conta");
  });

  it("acabou o tempo: fica em zero e a vez não passa", async () => {
    const { gm } = await setup(1);
    await act(gm, "combat:start", {});
    const { turn } = game().battle.combat;
    await wait(1100);
    const late = await after(
      gm,
      () => act(gm, "chat:send", { text: "e agora?" }),
      (state) => state.log.some((entry) => entry.chat),
    );
    assert.equal(late.battle.turnClock!.remainingMs, 0);
    assert.equal(late.battle.combat.turn, turn);
    assert.equal(late.battle.combat.turnIndex, 0);
  });

  it("desligado por padrão; só o mestre muda, dentro do limite", async () => {
    assert.equal(game().turnSeconds, 0);
    const { gm, ana } = await setup(0);
    const state = await after(
      gm,
      () => act(gm, "combat:start", {}),
      (arrived) => arrived.battle.combat.active,
    );
    assert.equal(state.battle.turnClock, null);
    assert.equal((await act(ana, "turn:seconds", { seconds: 30 })).ok, false);
    assert.equal((await act(gm, "turn:seconds", { seconds: 5000 })).ok, false);
    const on = await after(
      gm,
      () => act(gm, "turn:seconds", { seconds: 30 }),
      (arrived) => arrived.turnSeconds === 30,
    );
    assert.ok(on.battle.turnClock!.remainingMs > 28_000, "ligar no meio da vez começa a contar");
  });
});
