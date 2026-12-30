import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionPayloads, ActionResult, Area, ClientState } from "@rpg/shared";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

/** Efeito no chão avisa e rola o dano (B-27): no início do turno e ao entrar na área, uma vez por turno por efeito. */

const { ctx, client } = useServer();

function idsOf(res: ActionResult): string[] {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.ids ?? [];
}
function errorOf(res: ActionResult): string {
  assert.equal(res.ok, false);
  return res.ok ? "" : res.error;
}

async function gm(): Promise<Client> {
  const s = await client();
  await join(s, "Mestre");
  return s;
}
let ipSeq = 1;
async function player(name: string): Promise<Client> {
  const s = await client(`10.9.0.${ipSeq++}`);
  await join(s, name);
  return s;
}

/** Cubo de 20 ft: casas de (2,0) a (5,3). */
const AREA: Area = { kind: "cube", origin: { col: 2, row: 2 }, angle: 0, feet: 20 };
const FIRE: ActionPayloads["effect:add"] = { name: "Muralha de fogo", preset: "fire", area: AREA, damage: { dice: "2d6", type: "fogo" } };
const battle = () => ctx.server.store.game.battle;
const hazards = () => (battle().combat.hazards ?? []).map((h) => `${find(h.combatantId).name}:${h.reason}`);
const find = (id: string) => [...ctx.server.store.game.allies, ...battle().mobs, ...battle().npcs].find((c) => c.id === id)!;
const move = (socket: Client, id: string, col: number, row: number) => act(socket, "token:move", { id, pos: { col, row } });
/** Última rolagem do log. */
const lastRoll = () => [...ctx.server.store.game.log].reverse().find((entry) => entry.roll);

/** Ordem: Thorin (Ana) → Goblin → Lia (Bia). Todos fora do fogo. */
async function setup() {
  const g = await gm();
  const ana = await player("Ana");
  const bia = await player("Bia");
  const [thorin] = idsOf(await act(ana, "ally:create", { name: "Thorin", hpMax: 30, dexMod: 1 }));
  const [lia] = idsOf(await act(bia, "ally:create", { name: "Lia", hpMax: 30, dexMod: 3 }));
  const [goblin] = idsOf(await act(g, "mob:add", { name: "Goblin", hpMax: 30, dexMod: 2 }));
  await act(ana, "init:set", { id: thorin, value: 20 });
  await act(g, "init:set", { id: goblin, value: 15 });
  await act(bia, "init:set", { id: lia, value: 10 });
  await move(g, thorin, 10, 10);
  await move(g, goblin, 12, 10);
  await move(g, lia, 14, 10);
  const [fire] = idsOf(await act(g, "effect:add", FIRE));
  return { g, ana, bia, thorin, lia, goblin, fire };
}

describe("aviso de efeito no chão (B-27)", () => {
  it("quem começa o turno dentro da área recebe o aviso; some quando a vez passa", async () => {
    const { g, goblin } = await setup();
    await move(g, goblin, 3, 2);
    await act(g, "combat:start", {}); // vez de Thorin, fora do fogo
    assert.deepEqual(hazards(), []);
    await act(g, "combat:next", {}); // vez do Goblin, dentro
    assert.deepEqual(hazards(), ["Goblin:start"]);
    const [warning] = battle().combat.hazards!;
    assert.deepEqual(warning.damage, { dice: "2d6", type: "fogo" });
    assert.equal(warning.effectName, "Muralha de fogo");
    await act(g, "combat:next", {});
    assert.deepEqual(hazards(), [], "o aviso não aplicado some na vez seguinte");
  });

  it("token grande pegando só a borda também recebe", async () => {
    const { g, goblin } = await setup();
    find(goblin).size = "large";
    await move(g, goblin, 1, 3); // casas (1,3), (2,3), (1,4), (2,4): só (2,3) no fogo
    await act(g, "combat:start", {});
    await act(g, "combat:next", {});
    assert.deepEqual(hazards(), ["Goblin:start"]);
  });

  it("entrar na área avisa na hora, em qualquer turno, uma vez por turno por efeito", async () => {
    const { g, ana, thorin } = await setup();
    await act(g, "combat:start", {}); // vez de Thorin
    idsOf(await move(ana, thorin, 3, 3));
    assert.deepEqual(hazards(), ["Thorin:enter"]);
    await move(ana, thorin, 4, 3); // anda dentro do fogo
    await move(ana, thorin, 8, 3); // sai
    await move(ana, thorin, 3, 3); // e entra de novo
    assert.deepEqual(hazards(), ["Thorin:enter"], "um aviso só neste turno");
    await move(ana, thorin, 8, 3);
    await act(g, "combat:next", {}); // vez do Goblin: empurrado para o fogo
    await move(g, thorin, 3, 3);
    assert.deepEqual(hazards(), ["Thorin:enter"], "turno novo, aviso novo");
  });

  it("a aura que anda com o dono avisa quem ela alcança parado, uma vez, e nunca o próprio dono", async () => {
    const { g, ana, thorin, goblin, lia } = await setup();
    const aura: Area = { kind: "sphere", origin: { col: 10.5, row: 10.5 }, angle: 0, feet: 5 };
    await act(ana, "effect:add", { name: "Espíritos", preset: "custom", area: aura, casterId: thorin, follow: true, damage: { dice: "3d8", type: "" } });
    await act(g, "combat:start", {}); // o próprio Thorin começa dentro da aura dele, como sempre
    const entered = () => hazards().filter((warning) => warning.endsWith(":enter"));
    await move(ana, thorin, 11, 10); // o Goblin, em 12, passa a ficar dentro; a Lia, em 14, não
    assert.deepEqual(entered(), ["Goblin:enter"]);
    await move(ana, thorin, 10, 10);
    await move(ana, thorin, 11, 10);
    assert.deepEqual(entered(), ["Goblin:enter"], "uma vez por turno");
    // em grupo, quem anda junto do dono já estava dentro ou fora dela; quem ficou parado recebe
    await act(g, "group:move", { leaderId: thorin, ids: [thorin, goblin], pos: { col: 14, row: 11 } });
    assert.deepEqual(entered(), ["Goblin:enter", "Lia:enter"]);
    assert.equal(find(lia).pos?.col, 14);
  });

  it("efeito desligado, efeito sem dano e fora de combate não avisam", async () => {
    const { g, ana, thorin, goblin, fire } = await setup();
    await move(g, goblin, 3, 2);
    await move(ana, thorin, 3, 3);
    assert.deepEqual(hazards(), [], "fora de combate, nada");
    await act(g, "effect:toggle", { id: fire, active: false });
    await act(g, "effect:add", { name: "Teia", preset: "web", area: AREA });
    await act(g, "combat:start", {});
    await act(g, "combat:next", {});
    assert.deepEqual(hazards(), []);
  });

  it("dois efeitos com dano no mesmo lugar: um aviso para cada", async () => {
    const { g, goblin } = await setup();
    await act(g, "effect:add", { name: "Nuvem ácida", preset: "acid", area: AREA, damage: { dice: "1d6", type: "ácido" } });
    await move(g, goblin, 3, 2);
    await act(g, "combat:start", {});
    await act(g, "combat:next", {});
    assert.deepEqual(
      battle().combat.hazards!.map((h) => h.effectName),
      ["Muralha de fogo", "Nuvem ácida"],
    );
  });
});

describe("rolar e aplicar o dano do efeito (B-27)", () => {
  it("o mestre rola e aplica no mob: tira da vida, vai ao log só para o mestre, o aviso sai", async () => {
    const { g, goblin } = await setup();
    await move(g, goblin, 3, 2);
    await act(g, "combat:start", {});
    await act(g, "combat:next", {});
    const [warning] = battle().combat.hazards!;
    idsOf(await act(g, "hazard:apply", { id: warning.id }));
    const rollEntry = lastRoll();
    assert.ok(rollEntry?.roll);
    assert.equal(rollEntry.hidden, true, "dano em mob só o mestre vê");
    assert.equal(rollEntry.as, "Goblin");
    assert.equal(find(goblin).hp, 30 - rollEntry.roll.total);
    assert.deepEqual(hazards(), []);
  });

  it("metade arredonda para baixo; valor digitado vale no lugar da rolagem", async () => {
    const { g, goblin } = await setup();
    await act(g, "effect:add", { name: "Nuvem ácida", preset: "acid", area: AREA, damage: { dice: "1d6", type: "ácido" } });
    await move(g, goblin, 3, 2);
    await act(g, "combat:start", {});
    await act(g, "combat:next", {});
    const [fireWarning, acidWarning] = battle().combat.hazards!;
    idsOf(await act(g, "hazard:apply", { id: fireWarning.id, half: true }));
    const total = lastRoll()!.roll!.total;
    assert.equal(find(goblin).hp, 30 - Math.floor(total / 2));
    const before = find(goblin).hp;
    idsOf(await act(g, "hazard:apply", { id: acidWarning.id, value: 4 }));
    assert.equal(find(goblin).hp, before - 4);
    assert.match(errorOf(await act(g, "hazard:apply", { id: acidWarning.id })), /não está mais/);
  });

  it("o jogador aplica e ignora só os avisos dos próprios aliados; o mestre, todos", async () => {
    const { g, ana, bia, thorin, lia } = await setup();
    await act(g, "combat:start", {});
    await move(ana, thorin, 3, 3);
    await move(g, lia, 4, 3);
    const [thorinWarning, liaWarning] = battle().combat.hazards!;
    assert.match(errorOf(await act(bia, "hazard:apply", { id: thorinWarning.id })), /Sem permissão/);
    assert.match(errorOf(await act(bia, "hazard:dismiss", { id: thorinWarning.id })), /Sem permissão/);
    idsOf(await act(ana, "hazard:apply", { id: thorinWarning.id }));
    assert.equal(lastRoll()!.hidden, undefined, "dano em aliado todos veem");
    idsOf(await act(g, "hazard:dismiss", { id: liaWarning.id }));
    assert.deepEqual(hazards(), []);
    assert.equal(find(lia).hp, 30, "ignorar não mexe na vida");
  });

  it("quem concentra e toma o dano recebe o lembrete do teste de Concentração", async () => {
    const { g, ana, thorin } = await setup();
    await act(ana, "condition:add", { id: thorin, name: "Concentração" });
    await act(g, "combat:start", {});
    await move(ana, thorin, 3, 3);
    idsOf(await act(ana, "hazard:apply", { id: battle().combat.hazards![0].id, value: 6 }));
    assert.ok(ctx.server.store.game.log.some((l) => l.system && l.text === "Teste de Concentração para Thorin: CD 10 (resistência de CON)."));
  });
});

describe("avisos de efeito no chão para cada papel (B-27)", () => {
  it("jogador recebe só os avisos dos próprios aliados; o mestre, todos", async () => {
    const { g, ana, bia, thorin, goblin } = await setup();
    await act(g, "combat:start", {});
    await move(g, goblin, 3, 2); // aviso do Goblin (só o mestre)
    // Os três esperam o estado em que o Thorin já está no fogo.
    const thorinInFire = (s: ClientState) => s.allies.some((a) => a.id === thorin && a.pos?.col === 3 && a.pos.row === 3);
    const anaState = stateWhere(ana, thorinInFire);
    const biaState = stateWhere(bia, thorinInFire);
    const gmState = stateWhere(g, thorinInFire);
    await move(ana, thorin, 3, 3);
    assert.deepEqual(
      (await anaState).battle.combat.hazards?.map((h) => h.combatantId),
      [thorin],
      "o aviso do Goblin não vai para a Ana",
    );
    assert.deepEqual((await biaState).battle.combat.hazards ?? [], [], "a Bia não recebe aviso de ninguém");
    assert.equal((await gmState).battle.combat.hazards?.length, 2);
  });
});
