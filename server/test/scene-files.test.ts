import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LIMITS, type ActionName, type ActionPayloads, type SceneContent, type SceneFile } from "@rpg/shared";
import { act, join, useServer, type Client } from "./helpers";

// B-89 (docs/design/biblioteca-de-cenas.md): duplicar cena e cena em arquivo.
const { ctx, client } = useServer();
const game = () => ctx.server.store.game;

async function ok<Name extends ActionName>(socket: Client, name: Name, payload: ActionPayloads[Name]): Promise<string> {
  const answer = await act(socket, name, payload);
  assert.ok(answer.ok, answer.ok ? "" : `${name}: ${answer.error}`);
  return answer.ids?.[0] ?? "";
}

async function errorOf<Name extends ActionName>(socket: Client, name: Name, payload: ActionPayloads[Name]): Promise<string> {
  const answer = await act(socket, name, payload);
  assert.ok(!answer.ok, "deveria recusar");
  return answer.error;
}

const stored = (id: string): SceneContent => game().scenes.find((scene) => scene.id === id)?.stored ?? assert.fail("sem a cena");
const nameOf = (id: string) => game().scenes.find((scene) => scene.id === id)?.name;

async function download(socket: Client, id = game().sceneId): Promise<SceneFile> {
  const answer = await socket.timeout(2000).emitWithAck("scene:export", id);
  assert.ok(answer.ok, answer.ok ? "" : answer.error);
  return answer.file;
}

async function table() {
  const g = await client();
  await join(g, "Mestre");
  const ana = await client("10.89.0.1");
  await join(ana, "Ana");
  await ok(g, "scene:rename", { id: game().sceneId, name: "Taverna" });
  const goblin = await ok(g, "mob:add", { name: "Goblin", hpMax: 7, dexMod: 2 });
  await ok(g, "token:move", { id: goblin, pos: { col: 3, row: 4 } });
  return { g, ana, goblin };
}

describe("duplicar cena", () => {
  it("mob volta a ficar novo em folha, no mesmo lugar e oculto; a original não muda", async () => {
    const { g, goblin } = await table();
    await ok(g, "init:set", { id: goblin, value: 12 });
    await ok(g, "hp:change", { id: goblin, delta: -5 });
    await ok(g, "condition:add", { id: goblin, name: "Caído" });
    await ok(g, "combatant:setHidden", { id: goblin, hidden: true });
    const before = structuredClone(game().battle.mobs);
    const copy = stored(await ok(g, "scene:duplicate", { id: game().sceneId })).mobs[0];
    assert.notEqual(copy.id, goblin);
    assert.deepEqual([copy.hp, copy.conditions, copy.initiative, copy.hidden, copy.pos], [7, [], null, true, { col: 3, row: 4 }]);
    assert.deepEqual(game().battle.mobs, before);
  });

  it("vale em combate, e mexer na cópia não mexe na original", async () => {
    const { g, goblin } = await table();
    await ok(g, "init:set", { id: goblin, value: 12 });
    await ok(g, "combat:start", {});
    const id = await ok(g, "scene:duplicate", { id: game().sceneId });
    assert.equal(game().battle.combat.active, true);
    await ok(g, "combat:end", {});
    const original = game().sceneId;
    await ok(g, "scene:switch", { id });
    await ok(g, "hp:change", { id: game().battle.mobs[0].id, delta: -7 });
    assert.equal(stored(original).mobs[0].hp, 7);
  });

  it("chefe volta à primeira fase pelo modelo; sem o modelo, fica na fase em que está, com a vida cheia", async () => {
    const { g } = await table();
    const templateId = await ok(g, "template:upsert", {
      name: "Dragão",
      hpMax: 10,
      dexMod: 0,
      boss: true,
      ac: 15,
      phases: [{ hpMax: 20, name: "Dragão em fúria", ac: 18 }],
    });
    const boss = await ok(g, "mob:addFromTemplate", { templateId, qty: 1 });
    await ok(g, "hp:change", { id: boss, delta: -10 });
    const bossIn = (id: string) => stored(id).mobs.find((mob) => mob.boss) ?? assert.fail("sem o chefe");
    const fresh = bossIn(await ok(g, "scene:duplicate", { id: game().sceneId }));
    assert.deepEqual([fresh.name, fresh.hp, fresh.hpMax, fresh.ac, fresh.phase, fresh.phases?.length], ["Dragão", 10, 10, 15, undefined, 1]);
    game().templates = [];
    const orphan = bossIn(await ok(g, "scene:duplicate", { id: game().sceneId }));
    assert.deepEqual([orphan.hp, orphan.hpMax, orphan.phase, orphan.templateId], [20, 20, 2, undefined]);
  });

  it("nada dos jogadores vai: aliado, seta, efeito e o que foi descoberto na névoa", async () => {
    const { g, ana } = await table();
    const lia = await ok(ana, "ally:create", { name: "Lia", hpMax: 10, dexMod: 0 });
    await ok(ana, "token:move", { id: lia, pos: { col: 1, row: 1 } });
    await ok(ana, "draw:add", { kind: "arrow", points: [0, 0, 50, 50], color: "#c94a52", width: 4 });
    await ok(g, "draw:add", { kind: "arrow", points: [0, 0, 50, 50], color: "#c94a52", width: 4 });
    const { battle } = game();
    const base = { name: "", preset: "fire" as const, color: "#c94a52", rounds: null, concentration: false, active: true, casterId: null };
    const area = { kind: "cube" as const, origin: { col: 2, row: 2 }, feet: 10, angle: 0 };
    const gmId = [...ctx.server.store.players.values()].find((player) => player.role === "gm")?.id ?? "";
    const anaId = [...ctx.server.store.players.values()].find((player) => player.role === "player")?.id ?? "";
    battle.storeys[0].effects = [
      { ...base, id: "do-mestre", ownerId: gmId, area },
      { ...base, id: "da-ana", ownerId: anaId, area },
      { ...base, id: "aura-da-lia", ownerId: gmId, followId: lia, area },
      { ...base, id: "aura-do-mob", ownerId: gmId, followId: battle.mobs[0].id, casterId: battle.mobs[0].id, area },
    ];
    battle.storeys[0].fog = { ...battle.storeys[0].fog, enabled: true, vision: true, revealed: { "0": [0, 4] }, explored: { "1": [0, 4] }, foundNpcs: ["x"] };
    const id = await ok(g, "scene:duplicate", { id: game().sceneId });
    const copy = stored(id);
    assert.equal(copy.storeys[0].drawings.length, 1);
    assert.equal(copy.storeys[0].effects.length, 2);
    assert.deepEqual([copy.storeys[0].effects[1].followId, copy.storeys[0].effects[1].casterId], [copy.mobs[0].id, copy.mobs[0].id]);
    assert.deepEqual(
      [copy.storeys[0].fog.enabled, copy.storeys[0].fog.vision, copy.storeys[0].fog.revealed, copy.storeys[0].fog.explored, copy.storeys[0].fog.foundNpcs],
      [true, true, {}, {}, []],
    );
    assert.deepEqual(game().scenes.find((scene) => scene.id === id)?.stored?.allyPos, {});
  });

  it("nome livre, limite de cenas e só o mestre", async () => {
    const { g, ana } = await table();
    const { sceneId } = game();
    const second = await ok(g, "scene:duplicate", { id: sceneId });
    assert.equal(nameOf(second), "Taverna (2)");
    assert.equal(nameOf(await ok(g, "scene:duplicate", { id: second })), "Taverna (3)");
    await ok(g, "scene:rename", { id: sceneId, name: "T".repeat(LIMITS.sceneName) });
    assert.equal(nameOf(await ok(g, "scene:duplicate", { id: sceneId }))?.length, LIMITS.sceneName);
    await errorOf(ana, "scene:duplicate", { id: sceneId });
    assert.equal(await errorOf(g, "scene:duplicate", { id: "nada" }), "Cena não encontrada.");
    while (game().scenes.length < LIMITS.scenes) await ok(g, "scene:duplicate", { id: sceneId });
    assert.match(await errorOf(g, "scene:duplicate", { id: sceneId }), /Limite/);
    assert.match(await errorOf(g, "scene:import", { file: await download(g) }), /Limite/);
  });
});

describe("cena em arquivo", () => {
  it("abre em outra campanha como cena nova, duas vezes se quiser", async () => {
    const { g } = await table();
    await ok(g, "journal:upsert", { title: "Segredo", tag: "place", text: "x" });
    const journalId = game().journal[0].id;
    game().battle.storeys[0].markers = [{ id: "m", col: 1, row: 1, icon: "star", name: "Alçapão", text: "", note: "armadilha", journalId }];
    const file: SceneFile = JSON.parse(JSON.stringify(await download(g)));
    assert.equal(JSON.stringify(file).includes(journalId), false);
    // Outra campanha: sem o diário nem o bestiário desta.
    game().journal = [];
    game().templates = [];
    const mesa = structuredClone(game().battle);
    const first = await ok(g, "scene:import", { file });
    const second = await ok(g, "scene:import", { file });
    assert.deepEqual(game().battle, mesa, "a mesa não muda");
    assert.deepEqual([nameOf(first), nameOf(second)], ["Taverna (2)", "Taverna (3)"]);
    assert.notEqual(stored(first).mobs[0].id, stored(second).mobs[0].id);
    assert.equal(stored(first).storeys[0].markers[0].note, "armadilha");
    await ok(g, "scene:switch", { id: second });
    assert.equal(game().battle.mobs[0].name, "Goblin");
  });

  it("a sessão com a cena aberta de arquivo salva e carrega", async () => {
    const { g } = await table();
    const id = await ok(g, "scene:import", { file: await download(g) });
    const session = await g.timeout(2000).emitWithAck("session:export");
    assert.ok(session.ok);
    assert.ok((await g.timeout(5000).emitWithAck("session:import", session.file)).ok);
    assert.equal(stored(id).mobs.length, 1);
  });

  it("jogador não baixa nem abre, e a recusa não conta nada da cena", async () => {
    const { g, ana } = await table();
    const file = await download(g);
    const refused = await ana.timeout(2000).emitWithAck("scene:export", game().sceneId);
    assert.equal(refused.ok, false);
    assert.equal(JSON.stringify(refused).includes("Goblin"), false);
    await errorOf(ana, "scene:import", { file });
    const missing = await g.timeout(2000).emitWithAck("scene:export", "nada");
    assert.equal(missing.ok, false);
  });

  it("arquivo errado é recusado inteiro, sem criar cena", async () => {
    const { g } = await table();
    const file = await download(g);
    const session = await g.timeout(2000).emitWithAck("session:export");
    assert.ok(session.ok);
    assert.match(await errorOf(g, "scene:import", { file: session.file }), /não é uma cena/);
    assert.match(await errorOf(g, "scene:import", { file: { ...file, format: 99 } }), /versão mais nova/);
    for (const bad of [null, "texto", {}, { ...file, name: "" }, { ...file, scene: null }, { ...file, scene: { ...file.scene, mobs: [{ name: "x" }] } }])
      await errorOf(g, "scene:import", { file: bad });
    assert.equal(game().scenes.length, 1);
  });
});
