import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionPayloads, ActionResult, Area } from "@rpg/shared";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// Regras decididas pelo dono depois do QA (B-84, 2026-12-26).
const { ctx, client } = useServer();
const store = () => ctx.server.store;
const game = () => store().game;

function idsOf(result: ActionResult): string[] {
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ids ?? [];
}
const errorOf = (result: ActionResult) => (result.ok ? "" : result.error);

const AREA: Area = { kind: "cube", origin: { col: 2, row: 2 }, angle: 0, feet: 20 };
const web = (extra: Partial<ActionPayloads["effect:add"]> = {}): ActionPayloads["effect:add"] => ({ name: "Teia", preset: "web", area: AREA, ...extra });
const combatant = (id: string) => [...game().allies, ...game().battle.mobs].find((one) => one.id === id)!;
const roundsOf = (id: string) => combatant(id).conditions.map((condition) => `${condition.name} ${condition.rounds}`);

let nextIp = 1;
async function enter(name: string): Promise<Client> {
  const socket = await client(`10.62.0.${nextIp++}`);
  await join(socket, name);
  return socket;
}
async function master(): Promise<Client> {
  const socket = await client();
  await join(socket, "Mestre");
  return socket;
}

describe("voltar o turno e avançar de novo", () => {
  async function fight() {
    const gm = await master();
    const mob = async (name: string, value: number) => {
      const [id] = idsOf(await act(gm, "mob:add", { name, hpMax: 10, dexMod: 0 }));
      idsOf(await act(gm, "init:set", { id, value }));
      idsOf(await act(gm, "condition:add", { id, name: "Cego", rounds: 9 }));
      return id;
    };
    const first = await mob("Goblin", 20);
    const second = await mob("Orc", 15);
    const third = await mob("Ogro", 10);
    idsOf(await act(gm, "combat:start", {}));
    return { gm, first, second, third };
  }

  it("não desconta a condição outra vez, mesmo voltando vários turnos; a rodada seguinte desconta", async () => {
    const { gm, first, second, third } = await fight();
    for (let turn = 0; turn < 2; turn++) await act(gm, "combat:next", {});
    assert.deepEqual([first, second, third].map(roundsOf), [["Cego 8"], ["Cego 8"], ["Cego 8"]]);
    for (let turn = 0; turn < 2; turn++) await act(gm, "combat:prev", {});
    for (let turn = 0; turn < 2; turn++) await act(gm, "combat:next", {});
    assert.deepEqual([first, second, third].map(roundsOf), [["Cego 8"], ["Cego 8"], ["Cego 8"]]);
    await act(gm, "combat:next", {});
    assert.deepEqual(roundsOf(first), ["Cego 7"]);
  });

  it("atravessando a rodada, o efeito do ambiente também conta uma vez só", async () => {
    const { gm, first } = await fight();
    idsOf(await act(gm, "effect:add", web({ rounds: 5 })));
    for (let turn = 0; turn < 3; turn++) await act(gm, "combat:next", {});
    assert.equal(game().battle.storeys[0].effects[0].rounds, 4);
    await act(gm, "combat:prev", {});
    assert.equal(game().battle.combat.round, 1);
    await act(gm, "combat:next", {});
    assert.deepEqual([game().battle.combat.round, game().battle.storeys[0].effects[0].rounds, roundsOf(first)], [2, 4, ["Cego 7"]]);
    for (let turn = 0; turn < 3; turn++) await act(gm, "combat:next", {});
    assert.deepEqual([game().battle.storeys[0].effects[0].rounds, roundsOf(first)], [3, ["Cego 6"]]);
  });

  it("combate novo começa contando do zero", async () => {
    const { gm, first } = await fight();
    await act(gm, "combat:next", {});
    await act(gm, "combat:prev", {});
    await act(gm, "combat:end", {});
    idsOf(await act(gm, "init:set", { id: first, value: 20 }));
    idsOf(await act(gm, "combat:start", {}));
    assert.deepEqual(roundsOf(first), ["Cego 7"]);
    assert.deepEqual(store().rewound, []);
  });

  it("o aviso de efeito no chão que estava aberto volta com a vez", async () => {
    const { gm, second } = await fight();
    idsOf(await act(gm, "token:move", { id: second, pos: { col: 2, row: 2 } }));
    idsOf(await act(gm, "effect:add", web({ damage: { dice: "1d6", type: "fogo" } })));
    await act(gm, "combat:next", {});
    assert.equal(game().battle.combat.hazards?.length, 1);
    await act(gm, "combat:prev", {});
    assert.equal(game().battle.combat.hazards, undefined);
    await act(gm, "combat:next", {});
    assert.equal(game().battle.combat.hazards?.length, 1);
  });
});

describe("tirar da lista quem já saiu", () => {
  it("só o mestre, só quem saiu; o personagem fica sem dono e pode passar a quem voltar", async () => {
    const gm = await master();
    const ana = await enter("Ana");
    const bia = await enter("Bia");
    const [thorin] = idsOf(await act(ana, "ally:create", { name: "Thorin", hpMax: 20, dexMod: 1 }));
    const [teia] = idsOf(await act(ana, "effect:add", web({ casterId: thorin })));
    const anaId = combatant(thorin).ownerId!;
    assert.match(errorOf(await act(gm, "player:remove", { id: anaId })), /Ana está na mesa/);
    idsOf(await act(gm, "roll:request", { label: "Percepção", playerIds: [anaId] }));

    const left = stateWhere(gm, (state) => state.players.some((player) => player.id === anaId && !player.connected));
    ana.disconnect();
    await left;
    assert.equal((await act(bia, "player:remove", { id: anaId })).ok, false);
    idsOf(await act(gm, "player:remove", { id: anaId }));
    assert.ok(!store().players.has(anaId));
    assert.equal(combatant(thorin).ownerId, undefined);
    assert.equal(game().battle.storeys[0].effects.find((effect) => effect.id === teia)?.ownerId, store().findGm()?.id);
    assert.equal(game().battle.rolls.request, null, "ninguém mais espera o pedido");
    assert.match(errorOf(await act(gm, "player:remove", { id: anaId })), /não encontrado/);
    assert.equal((await act(gm, "player:remove", { id: store().findGm()!.id })).ok, false, "o mestre não sai");

    await enter("Ana");
    const back = [...store().players.values()].find((player) => player.name === "Ana")!;
    idsOf(await act(gm, "ally:transfer", { id: thorin, playerId: back.id }));
    assert.equal(combatant(thorin).ownerId, back.id);
  });
});

describe("descanso longo e Concentração", () => {
  it("tira a condição e o efeito que dependia dela; o curto não", async () => {
    await master();
    const ana = await enter("Ana");
    const [thorin] = idsOf(await act(ana, "ally:create", { name: "Thorin", hpMax: 20, dexMod: 1 }));
    idsOf(await act(ana, "effect:add", web({ casterId: thorin, concentration: true })));
    idsOf(await act(ana, "condition:add", { id: thorin, name: "Caído" }));
    idsOf(await act(ana, "rest", { id: thorin, kind: "short" }));
    assert.equal(game().battle.storeys[0].effects.length, 1);
    idsOf(await act(ana, "rest", { id: thorin, kind: "long" }));
    assert.deepEqual(roundsOf(thorin), ["Caído null"], "as outras condições ficam");
    assert.equal(game().battle.storeys[0].effects.length, 0);
  });
});

describe("transformar o efeito do mestre", () => {
  it("o jogador muda o efeito, mas ele continua do mestre; o de outro jogador passa a quem transformou", async () => {
    const gm = await master();
    const ana = await enter("Ana");
    const bia = await enter("Bia");
    const [thorin] = idsOf(await act(ana, "ally:create", { name: "Thorin", hpMax: 20, dexMod: 1 }));
    const [lia] = idsOf(await act(bia, "ally:create", { name: "Lia", hpMax: 20, dexMod: 1 }));
    const [ofMaster] = idsOf(await act(gm, "effect:add", web()));
    idsOf(await act(ana, "effect:transform", { id: ofMaster, name: "Fogaréu", preset: "fire", casterId: thorin }));
    assert.equal(game().battle.storeys[0].effects[0].name, "Fogaréu");
    assert.equal((await act(ana, "effect:remove", { id: ofMaster })).ok, false);
    assert.equal((await act(ana, "effect:toggle", { id: ofMaster, active: false })).ok, false);

    const [ofBia] = idsOf(await act(bia, "effect:add", web({ casterId: lia })));
    idsOf(await act(ana, "effect:transform", { id: ofBia, name: "", preset: "fire", casterId: thorin }));
    idsOf(await act(ana, "effect:remove", { id: ofBia }));
  });
});

describe("rolagem aberta de quem os jogadores não veem", () => {
  it("chega como do mestre, sem o nome, mesmo depois de aparecer; a de quem está à vista continua com o nome", async () => {
    const gm = await master();
    const ana = await enter("Ana");
    const [spy] = idsOf(await act(gm, "mob:add", { name: "Espião", hpMax: 7, dexMod: 0, hidden: true }));
    const [guard] = idsOf(await act(gm, "mob:add", { name: "Guarda", hpMax: 7, dexMod: 0 }));
    idsOf(await act(gm, "combatant:setHidden", { id: spy, hidden: true }));
    const [secretId] = idsOf(await act(gm, "dice:roll", { expr: "1d20", kind: "attack", asId: spy }));
    const seen = stateWhere(ana, (state) => state.log.filter((entry) => entry.roll).length === 2);
    const [openId] = idsOf(await act(gm, "dice:roll", { expr: "1d20", kind: "attack", asId: guard }));
    const { log } = await seen;
    const entry = log.find((one) => one.id === secretId)!;
    assert.ok(!JSON.stringify(entry).includes("Espião"));
    assert.ok(!("unseen" in entry) && !("as" in entry) && !("color" in entry));
    assert.equal(log.find((one) => one.id === openId)?.as, "Guarda");
    const mine = game().log.find((one) => one.id === secretId)!;
    assert.deepEqual([mine.as, mine.unseen], ["Espião", true], "o mestre vê o nome e a marca");

    const later = stateWhere(ana, (state) => state.battle.mobs.some((mob) => mob.id === spy));
    idsOf(await act(gm, "combatant:setHidden", { id: spy, hidden: false }));
    assert.equal((await later).log.find((one) => one.id === secretId)?.as, undefined);
  });
});
