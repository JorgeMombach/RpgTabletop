import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { encodeLayer, type ActionName, type ActionPayloads, type ActionResult, type Area, type ClientState, type StoreyContent } from "@rpg/shared";
import { stillValid, type UndoTable } from "../../client/src/map/undoSteps";
import type { ServerPlayer } from "../src/store";
import { viewFor } from "../src/view";
import { act, join, useServer, type Client } from "./helpers";

// B-88, fase 2, tarefa 4: uma luta com o grupo dividido, o andar do telão e o Desfazer de quem já trocou de andar.
const { ctx, client } = useServer();
const store = () => ctx.server.store;
const battle = () => store().game.battle;
const NO_STOREY = "Andar não encontrado.";
const FIRE: Area = { kind: "sphere", origin: { col: 5.5, row: 5.5 }, angle: 0, feet: 10 };

async function done<Name extends ActionName>(socket: Client, name: Name, payload: ActionPayloads[Name]): Promise<string[]> {
  const result: ActionResult = await act(socket, name, payload);
  assert.ok(result.ok, `${name}: ${result.ok ? "" : result.error}`);
  return result.ids ?? [];
}

async function refused<Name extends ActionName>(socket: Client, name: Name, payload: ActionPayloads[Name], error: string) {
  const before = structuredClone(store().game);
  const result = await act(socket, name, payload);
  assert.equal(result.ok ? "aceitou" : result.error, error);
  assert.deepEqual(store().game, before, "a recusa não muda nada");
}

const seat = (name: string): ServerPlayer => [...store().players.values()].find((player) => player.name === name) ?? assert.fail(name);
const viewOf = (viewer: ServerPlayer): ClientState => viewFor(store(), viewer, { port: 0, addresses: [], gmKey: "" });
const screenState = () => viewOf([...store().screens.values()][0] ?? assert.fail("sem telão"));
const storeyAt = (id: string) => battle().storeys.find((storey) => storey.id === id) ?? assert.fail(id);
const turnOf = ({ battle: { combat } }: ClientState) => combat.order[combat.turnIndex];

/** Thorin, da Ana, no térreo; Lia, da Bia, no porão. O mestre fica vendo o térreo. */
async function dividedParty() {
  const gm = await client();
  await join(gm, "Mestre");
  const ana = await client("10.90.0.1");
  await join(ana, "Ana");
  const bia = await client("10.90.0.2");
  await join(bia, "Bia");
  const hall = battle().storeys[0].id;
  const [cellar] = await done(gm, "storey:add", { name: "Porão" });
  const [thorin] = await done(ana, "ally:create", { name: "Thorin", hpMax: 20, dexMod: 1 });
  const [lia] = await done(bia, "ally:create", { name: "Lia", hpMax: 15, dexMod: 2 });
  await done(gm, "token:move", { id: thorin, pos: { col: 5, row: 5 } });
  await done(gm, "storey:view", { id: cellar });
  await done(gm, "token:move", { id: lia, pos: { col: 5, row: 5 } });
  await done(gm, "storey:view", { id: hall });
  return { gm, ana, bia, hall, cellar, thorin, lia };
}

/** Uma criatura no andar, com o mestre de volta ao térreo. */
async function creature(gm: Client, name: string, storeyId: string, back: string) {
  const [id] = await done(gm, "mob:add", { name, hpMax: 30, dexMod: 1 });
  await done(gm, "storey:view", { id: storeyId });
  await done(gm, "token:move", { id, pos: { col: 9, row: 5 } });
  await done(gm, "storey:view", { id: back });
  return id;
}

async function openScreen() {
  const screen = await client("10.90.0.9");
  const opened = await screen.timeout(2000).emitWithAck("screen:join", {});
  assert.ok(opened.ok);
  return screen;
}

describe("combate com o grupo dividido", () => {
  it("uma ordem só: a vez passa por todos os andares, e de quem não se vê chega o id e mais nada", async () => {
    const { gm, hall, cellar, thorin, lia } = await dividedParty();
    const spider = await creature(gm, "Aranha", cellar, hall);
    for (const [id, value] of [
      [thorin, 18],
      [spider, 14],
      [lia, 9],
    ] as const)
      await done(gm, "init:set", { id, value });
    await done(gm, "combat:start", {});
    const turns: string[] = [];
    for (let turn = 0; turn < 3; turn++) {
      const seenByAna = viewOf(seat("Ana"));
      const seenByBia = viewOf(seat("Bia"));
      assert.deepEqual(seenByAna.battle.combat.order, [thorin, spider, lia]);
      assert.equal(turnOf(seenByAna), turnOf(seenByBia));
      assert.equal(seenByAna.storeys?.seen, hall, "a vez de alguém de outro andar não leva a tela de ninguém");
      assert.deepEqual(seenByAna.battle.mobs, []);
      assert.ok(!JSON.stringify(seenByAna).includes("Aranha"));
      assert.deepEqual(
        seenByBia.battle.mobs.map(({ id }) => id),
        [spider],
      );
      turns.push(turnOf(seenByAna));
      await done(gm, "combat:next", {});
    }
    assert.deepEqual(turns, [thorin, spider, lia]);
    assert.equal(battle().combat.round, 2);
  });

  it("aviso de efeito e duração valem no andar de cada um, com o mestre vendo outro", async () => {
    const { gm, hall, cellar, thorin, lia } = await dividedParty();
    await done(gm, "storey:view", { id: cellar });
    await done(gm, "effect:add", { name: "Brasas", preset: "fire", area: FIRE, rounds: 1, damage: { dice: "1d6", type: "" } });
    await done(gm, "storey:view", { id: hall });
    await done(gm, "init:set", { id: thorin, value: 18 });
    await done(gm, "init:set", { id: lia, value: 9 });
    await done(gm, "combat:start", {});
    assert.equal(battle().combat.hazards, undefined, "Thorin está na mesma casa, mas no andar de cima");
    await done(gm, "combat:next", {});
    assert.deepEqual(
      viewOf(seat("Bia")).battle.combat.hazards?.map(({ combatantId, reason }) => [combatantId, reason]),
      [[lia, "start"]],
    );
    assert.equal(viewOf(seat("Ana")).battle.combat.hazards, undefined);
    for (let turn = 0; turn < 4; turn++) await done(gm, "combat:next", {});
    assert.deepEqual(
      storeyAt(cellar).effects.filter(({ active }) => active),
      [],
    );
  });
});

describe("andar do telão", () => {
  it("fora de combate, o que tem mais personagens; no empate, não troca", async () => {
    const { gm, hall, cellar, thorin, lia } = await dividedParty();
    await openScreen();
    assert.equal(screenState().storeys?.seen, hall, "um em cada: fica na entrada");
    const [pip] = await done(gm, "ally:create", { name: "Pip", hpMax: 8, dexMod: 3 });
    await done(gm, "storey:view", { id: cellar });
    await done(gm, "token:move", { id: pip, pos: { col: 7, row: 7 } });
    assert.equal(screenState().storeys?.seen, cellar);
    await done(gm, "token:move", { id: pip, pos: null });
    assert.equal(screenState().storeys?.seen, cellar, "empate de novo: fica onde estava");
    await done(gm, "group:storey", { ids: [lia], storeyId: hall });
    assert.equal(screenState().storeys?.seen, hall);
    await done(gm, "token:move", { id: thorin, pos: null });
    await done(gm, "storey:view", { id: hall });
    await done(gm, "token:move", { id: lia, pos: null });
    assert.equal(screenState().storeys?.seen, hall, "ninguém no mapa: fica onde estava");
  });

  it("em combate, o de quem está na vez, se a mesa puder ver; se não, fica onde estava", async () => {
    const { gm, hall, cellar, thorin, lia } = await dividedParty();
    const [attic] = await done(gm, "storey:add", { name: "Sótão" });
    const spider = await creature(gm, "Aranha", cellar, hall);
    const ghost = await creature(gm, "Fantasma", attic, hall);
    await openScreen();
    const order = [thorin, spider, ghost, lia];
    for (const [index, id] of order.entries()) await done(gm, "init:set", { id, value: 20 - index });
    await done(gm, "combat:start", {});
    const seen = [screenState().storeys?.seen];
    for (let turn = 1; turn < order.length; turn++) {
      await done(gm, "combat:next", {});
      seen.push(screenState().storeys?.seen);
      assert.ok(!JSON.stringify(screenState()).includes("Fantasma"), "o sótão, onde ninguém está, não aparece");
    }
    assert.deepEqual(seen, [hall, cellar, cellar, cellar]);
    await done(gm, "combat:next", {});
    assert.equal(screenState().storeys?.seen, hall);
  });

  it("criatura na névoa não leva o telão até o andar dela", async () => {
    const { gm, hall, cellar, thorin } = await dividedParty();
    const spider = await creature(gm, "Aranha", cellar, hall);
    storeyAt(cellar).fog.enabled = true;
    await openScreen();
    await done(gm, "init:set", { id: thorin, value: 18 });
    await done(gm, "init:set", { id: spider, value: 9 });
    await done(gm, "combat:start", {});
    await done(gm, "combat:next", {});
    assert.equal(screenState().storeys?.seen, hall);
  });

  it("o segundo telão abre no andar do primeiro, e o jogador não recebe nada disso", async () => {
    const { gm, hall, cellar, lia } = await dividedParty();
    await openScreen();
    await done(gm, "group:storey", { ids: [store().game.allies[0].id], storeyId: cellar });
    await done(gm, "group:storey", { ids: [lia], storeyId: hall });
    assert.equal(screenState().storeys?.seen, cellar);
    await openScreen();
    assert.deepEqual(
      [...store().screens.values()].map((screen) => viewOf(screen).storeys?.seen),
      [cellar, cellar],
    );
  });
});

describe("cartão de zona de outro andar", () => {
  it("chega ao mestre com a zona e o andar; nada chega ao jogador", async () => {
    const { gm, bia, hall, cellar, lia } = await dividedParty();
    await done(gm, "storey:view", { id: cellar });
    const [pit] = await done(gm, "zone:put", { name: "Fosso", cells: [6, 5], note: "CD 13" });
    await done(gm, "token:move", { id: lia, pos: { col: 6, row: 5 } });
    const [here] = viewOf(seat("Mestre")).battle.zoneAlerts;
    assert.deepEqual([here.zoneId, here.elsewhere], [pit, undefined], "no andar da zona, ela já está na lista do mapa");
    await done(gm, "storey:view", { id: hall });
    const [alert] = viewOf(seat("Mestre")).battle.zoneAlerts;
    assert.deepEqual([alert.elsewhere?.storeyId, alert.elsewhere?.storeyName, alert.elsewhere?.zone.note], [cellar, "Porão", "CD 13"]);
    for (const name of ["Ana", "Bia"]) assert.deepEqual(viewOf(seat(name)).battle.zoneAlerts, []);
    assert.ok(bia.connected);
  });
});

/** O que cada ação do Desfazer cria, e em que lista: a nova que faltar aqui não passa no typecheck. */
type InStoreyName = {
  [Name in ActionName]: "storeyId" extends keyof ActionPayloads[Name] ? (undefined extends ActionPayloads[Name]["storeyId"] ? Name : never) : never;
}[ActionName];
const grass = { grass: encodeLayer(new Uint8Array(1024).fill(200)) };
const CREATED: { [Name in InStoreyName]: { payload: ActionPayloads[Name]; made: (storey: StoreyContent) => number } } = {
  "wall:add": { payload: { from: { col: 1, row: 1 }, to: { col: 4, row: 1 } }, made: ({ walls }) => walls.length },
  "draw:add": { payload: { kind: "free", points: [1, 1, 2, 2], color: "#ffffff", width: 3 }, made: ({ drawings }) => drawings.length },
  "maptorch:add": { payload: { col: 2, row: 2, style: "campfire" }, made: ({ torches }) => torches.length },
  "marker:put": { payload: { col: 1, row: 1, icon: "danger", name: "Fosso", text: "" }, made: ({ markers }) => markers.length },
  "zone:put": { payload: { name: "Fosso", cells: [1, 1] }, made: ({ zones }) => zones.length },
  "chest:add": { payload: { col: 3, row: 3, style: "wood" }, made: ({ chests }) => chests.length },
  "prop:add": { payload: { kind: "barrel", col: 2, row: 2 }, made: ({ props }) => props.length },
  "prop:addMany": { payload: { items: [{ kind: "barrel", col: 2, row: 2 }] }, made: ({ props }) => props.length },
  "bridge:add": {
    payload: { from: { x: 1, y: 1 }, to: { x: 5, y: 1 }, width: 2, kind: "plank" },
    made: ({ bridges }) => bridges.length,
  },
  "ship:add": { payload: { kind: "schooner", col: 10, row: 10 }, made: ({ ships }) => ships.length },
  "house:add": { payload: { model: "hut", col: 10, row: 10 }, made: ({ houses }) => houses.length },
  "stair:add": {
    payload: {
      shape: "path",
      points: [
        { x: 1.5, y: 1.5 },
        { x: 4.5, y: 1.5 },
      ],
      width: 1,
      material: "stone",
      exit: "down",
    },
    made: ({ stairs }) => stairs.length,
  },
  "current:add": { payload: { points: [1, 1, 5, 1] }, made: ({ currents }) => currents.length },
  "effect:paint": { payload: { cells: [1, 1], preset: "fire" }, made: ({ effects }) => effects.length },
  "terrain:restore": { payload: { chunks: { "0,0": grass } }, made: ({ terrain }) => Object.keys(terrain ?? {}).length },
  "relief:restore": { payload: { chunks: {} }, made: () => 1 },
  "floor:restore": { payload: { chunks: {} }, made: () => 1 },
};

describe("Desfazer de quem já trocou de andar", () => {
  it("cada coisa volta ao andar dela, e não ao que está na tela", async () => {
    const { gm, hall, cellar } = await dividedParty();
    const made = CREATED as Record<string, { payload: object; made: (storey: StoreyContent) => number }>;
    for (const [name, { payload, made: count }] of Object.entries(made)) {
      const before = structuredClone(storeyAt(hall));
      await done(gm, name as "wall:add", { ...payload, storeyId: cellar } as ActionPayloads["wall:add"]);
      assert.ok(count(storeyAt(cellar)) > 0, name);
      assert.deepEqual(storeyAt(hall), before, `${name}: nada no andar à vista`);
    }
    assert.equal(seat("Mestre").storeyId, hall, "desfazer não troca o andar de quem desfaz");
  });

  it("andar apagado recusa sem mudar nada", async () => {
    const { gm, cellar, lia } = await dividedParty();
    await done(gm, "storey:view", { id: cellar });
    await done(gm, "token:move", { id: lia, pos: null });
    await done(gm, "storey:remove", { id: cellar });
    for (const [name, { payload }] of Object.entries(CREATED))
      await refused(gm, name as "wall:add", { ...payload, storeyId: cellar } as ActionPayloads["wall:add"], NO_STOREY);
  });

  it("o jogador só devolve ao andar em que tem personagem", async () => {
    const { ana, hall, cellar } = await dividedParty();
    const arrow: ActionPayloads["draw:add"] = { kind: "arrow", points: [1, 1, 3, 3], color: "#ffffff", width: 3 };
    await refused(ana, "draw:add", { ...arrow, storeyId: cellar }, NO_STOREY);
    await done(ana, "draw:add", { ...arrow, storeyId: hall });
    assert.equal(storeyAt(hall).drawings.length, 1);
  });

  it("o chão só volta onde ainda está como a passada deixou", async () => {
    const { gm, cellar } = await dividedParty();
    const sand = { sand: encodeLayer(new Uint8Array(1024).fill(200)) };
    await done(gm, "terrain:restore", { chunks: { "0,0": grass, "1,0": sand }, storeyId: cellar });
    await done(gm, "terrain:restore", { chunks: { "0,0": null, "1,0": null }, after: { "0,0": grass, "1,0": grass }, storeyId: cellar });
    assert.deepEqual(storeyAt(cellar).terrain, { "1,0": sand }, "o pedaço pintado depois fica");
  });
});

describe("o que ainda dá para desfazer", () => {
  const table = (changes: Partial<UndoTable> = {}): UndoTable => ({
    sceneId: "cena",
    storeyId: "térreo",
    known: ["térreo", "porão"],
    terrainEpoch: 1,
    ...changes,
  });
  const steps = [
    { scope: "walls", storeyId: "térreo" },
    { scope: "terrain", storeyId: "térreo" },
    { scope: "terrain", storeyId: "porão" },
  ];

  it("trocar de andar não esquece nada, nem com o chão inteiro chegando", () => {
    assert.deepEqual(stillValid(steps, table(), table({ storeyId: "porão", terrainEpoch: 2 })), steps);
  });

  it("andar apagado leva os passos dele; outra cena, todos", () => {
    assert.deepEqual(stillValid(steps, table(), table({ known: ["térreo"] })), steps.slice(0, 2));
    assert.deepEqual(stillValid(steps, table(), table({ sceneId: "outra" })), []);
  });

  it("terreno inteiro novo no mesmo andar esquece só o terreno dele", () => {
    assert.deepEqual(stillValid(steps, table(), table({ terrainEpoch: 2 })), [steps[0], steps[2]]);
  });

  it("Limpar campo com outro andar à vista esquece todo o terreno", () => {
    assert.deepEqual(stillValid(steps, table({ storeyId: "porão" }), table({ known: ["térreo"], terrainEpoch: 2 })), [steps[0]]);
  });
});
