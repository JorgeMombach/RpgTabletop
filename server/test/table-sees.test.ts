import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { groupRange, LIMITS, type ActionResult, type Area, type AreaBroadcast, type ClientState, type CombatantView } from "@rpg/shared";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// B-98, fase 4: o que a mesa vê. Iniciativa dos inimigos (opção da mesa) e nome da magia na área.
const { ctx, client } = useServer();

const idsOf = (result: ActionResult) => (result.ok ? (result.ids ?? []) : assert.fail(result.error));

async function screen(): Promise<Client> {
  const socket = await client();
  const entered = await socket.timeout(2000).emitWithAck("screen:join", {});
  assert.ok(entered.ok);
  return socket;
}

/** Mestre, Ana com Thorin, telão, dois goblins em grupo (iniciativa 47), um capitão (53) e um NPC (41). */
async function setup() {
  const gm = await client();
  await join(gm, "Mestre");
  const ana = await client("10.98.0.1");
  await join(ana, "Ana");
  const [thorin] = idsOf(await act(ana, "ally:create", { name: "Thorin", hpMax: 30, dexMod: 1 }));
  const [template] = idsOf(await act(gm, "template:upsert", { name: "Goblin", hpMax: 7, dexMod: 2 }));
  const goblins = idsOf(await act(gm, "mob:addFromTemplate", { templateId: template, qty: 2 }));
  const [captain] = idsOf(await act(gm, "mob:add", { name: "Capitão", hpMax: 40, dexMod: 1 }));
  const [guide] = idsOf(await act(gm, "npc:add", { name: "Guia", hpMax: 10, dexMod: 0 }));
  const values: [string, number][] = [[captain, 53], ...goblins.map((id): [string, number] => [id, 47]), [guide, 41], [thorin, 12]];
  for (const [id, value] of values) idsOf(await act(gm, "init:set", { id, value }));
  return { gm, ana, tv: await screen(), thorin, goblins, captain, guide };
}

const everyone = ({ allies, battle }: ClientState): CombatantView[] => [...allies, ...battle.mobs, ...battle.npcs];
const initOf = (state: ClientState, id: string) => everyone(state).find((one) => one.id === id)?.initiative;

async function hideInitiative(gm: Client, watcher: Client, hide = true): Promise<ClientState> {
  const arrived = stateWhere(watcher, (state) => state.rules.hideFoeInitiative === hide);
  idsOf(await act(gm, "rules:set", { hideFoeInitiative: hide }));
  return arrived;
}

describe("esconder a iniciativa dos inimigos", () => {
  it("começa desligada: o jogador recebe os números, como sempre", async () => {
    const { gm, ana, captain } = await setup();
    assert.equal(ctx.server.store.game.rules.hideFoeInitiative, false);
    const arrived = stateWhere(ana, () => true);
    await act(gm, "pause:set", { paused: false });
    assert.equal(initOf(await arrived, captain), 53);
  });

  it("ligada: nem jogador nem telão recebem número ou d20 de mob e NPC; a ordem, os grupos e os aliados continuam", async () => {
    const { gm, ana, tv, thorin, goblins, captain, guide } = await setup();
    for (const mob of ctx.server.store.game.battle.mobs) mob.initRoll = 19;
    for (const watcher of [ana, tv]) {
      const state = await hideInitiative(gm, watcher);
      for (const id of [captain, ...goblins, guide]) {
        const foe = everyone(state).find((one) => one.id === id)!;
        assert.deepEqual([foe.initiative, foe.initRoll], [null, null]);
        assert.ok(foe.initHidden);
      }
      assert.equal(initOf(state, thorin), 12);
      const text = JSON.stringify(state);
      for (const secret of [/"initiative":(53|47|41)/, /"initRoll":19/]) assert.doesNotMatch(text, secret);
      assert.deepEqual(state.battle.combat.order, [captain, ...goblins, guide, thorin]);
      const byId = new Map(everyone(state).map((one) => [one.id, one]));
      assert.deepEqual(
        [0, 1, 3, 4].map((index) => groupRange(state.battle.combat.order, index, (id) => byId.get(id))),
        [
          [0, 1],
          [1, 3],
          [3, 4],
          [4, 5],
        ],
      );
    }
  });

  it("o mestre continua vendo tudo, e desligar devolve os números", async () => {
    const { gm, ana, captain } = await setup();
    assert.equal(initOf(await hideInitiative(gm, gm), captain), 53);
    assert.equal(initOf(await hideInitiative(gm, ana, false), captain), 53);
  });

  it("o sinal do grupo não leva o id de quem o jogador não vê", async () => {
    const { gm, ana, goblins } = await setup();
    // O primeiro goblin fica na névoa; o segundo, à vista.
    await act(gm, "token:move", { id: goblins[0], pos: { col: 30, row: 30 } });
    await act(gm, "token:move", { id: goblins[1], pos: { col: 2, row: 2 } });
    await act(gm, "fog:set", { enabled: true });
    await act(gm, "fog:paint", { reveal: true, rects: [{ col: 0, row: 0, w: 6, h: 6 }] });
    const state = await hideInitiative(gm, ana);
    assert.deepEqual(
      state.battle.mobs.filter(({ id }) => goblins.includes(id)).map(({ id, initHidden }) => [id, initHidden]),
      [[goblins[1], goblins[1]]],
    );
  });

  it("agir depois de um inimigo não conta o número dele pelo do aliado", async () => {
    const { gm, ana, thorin, goblins } = await setup();
    idsOf(await act(gm, "init:set", { id: thorin, value: 60 }));
    await hideInitiative(gm, ana);
    idsOf(await act(gm, "combat:start", {}));
    const arrived = stateWhere(ana, (state) => state.battle.combat.delayed?.ids.includes(thorin) ?? false);
    idsOf(await act(ana, "combat:delay", { afterId: goblins[1] }));
    const state = await arrived;
    assert.equal(state.battle.combat.order.indexOf(thorin), 3);
    assert.equal(initOf(state, thorin), 60);
  });
});

describe("nome da magia na área", () => {
  const sphere: Area = { kind: "sphere", origin: { col: 4, row: 4 }, angle: 0, feet: 20 };
  const nextArea = (watcher: Client) =>
    new Promise<AreaBroadcast>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("a área não chegou")), 2000);
      watcher.once("area", (broadcast) => (clearTimeout(timer), resolve(broadcast)));
    });

  it("a do jogador, todos leem: mestre e telão", async () => {
    const { gm, ana, tv } = await setup();
    const arrived = Promise.all([nextArea(gm), nextArea(tv)]);
    ana.emit("area:update", sphere, "Bola de Fogo");
    for (const broadcast of await arrived) assert.deepEqual([broadcast.area, broadcast.spell], [sphere, "Bola de Fogo"]);
  });

  it("a do mestre chega sem o nome", async () => {
    const { gm, ana, tv } = await setup();
    const arrived = Promise.all([nextArea(ana), nextArea(tv)]);
    gm.emit("area:update", sphere, "Desintegrar");
    for (const broadcast of await arrived) {
      assert.deepEqual(broadcast.area, sphere);
      assert.doesNotMatch(JSON.stringify(broadcast), /Desintegrar|spell/);
    }
  });

  it("sem nome, vazio, de outro tipo ou comprido demais", async () => {
    const { gm, ana } = await setup();
    const sent = async (spell: unknown) => {
      const arrived = nextArea(gm);
      ana.emit("area:update", sphere, spell as string);
      return (await arrived).spell;
    };
    for (const nothing of [undefined, null, "   ", 7, { name: "x" }]) assert.equal(await sent(nothing), undefined);
    assert.equal((await sent("A".repeat(500)))?.length, LIMITS.spellName);
    const cleared = nextArea(gm);
    ana.emit("area:update", null, "Bola de Fogo");
    assert.equal((await cleared).spell, undefined, "apagar não leva nome");
  });
});
