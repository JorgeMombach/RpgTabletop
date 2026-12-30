import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionName, ActionPayloads } from "@rpg/shared";
import {
  alignedTo,
  bornUnderground,
  exitToward,
  farStairAt,
  onStairsNow,
  ownRows,
  storeyAway,
  storeyBeside,
  storeyRows,
  storeysToGo,
  storeyToVisit,
  waysFrom,
  weatherInside,
} from "../../client/src/map/storeys/storeyList";
import { viewFor } from "../src/view";
import { act, join, useServer } from "./helpers";

// B-88, fase 3: o que o seletor de andares mostra ao mestre, a partir do estado que ele recebe de verdade.
const { ctx, client } = useServer();
type Socket = Awaited<ReturnType<typeof client>>;

async function done<Name extends ActionName>(socket: Socket, name: Name, payload: ActionPayloads[Name]): Promise<string[]> {
  const result = await act(socket, name, payload);
  assert.ok(result.ok, `${name}: ${result.ok ? "" : result.error}`);
  return result.ids ?? [];
}

describe("criar acima e embaixo", () => {
  it("a tela sabe antes se o andar nasce porão (é o que dá o nome), igual ao servidor", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    const { store } = ctx.server;
    const state = () => viewFor(store, [...store.players.values()].find(({ role }) => role === "gm") ?? assert.fail(), { port: 0, addresses: [], gmKey: "" });
    const hall = store.game.battle.storeys[0].id;
    assert.equal(alignedTo(state()), undefined);
    /** Cria e apaga, a partir de cada andar, para os dois lados. */
    const check = async () => {
      for (const { id } of [...store.game.battle.storeys])
        for (const below of [true, false]) {
          await done(gm, "storey:view", { id });
          const expected = bornUnderground(state(), below);
          const [made] = await done(gm, "storey:add", { name: "Novo", below });
          assert.equal(!!store.game.battle.storeys.find((storey) => storey.id === made)?.indoor, expected);
          await done(gm, "storey:remove", { id: made });
        }
      await done(gm, "storey:view", { id: hall });
    };
    await check();
    const [cellar] = await done(gm, "storey:add", { name: "Porão", below: true });
    await done(gm, "storey:add", { name: "Sótão" });
    await check();
    assert.equal(alignedTo(state()), "Porão");
    await done(gm, "storey:view", { id: cellar });
    assert.equal(alignedTo(state()), "Térreo");
  });
});

/** Térreo com Thorin e um orc oculto; porão (embaixo) com Lia e um esqueleto. O mestre vê o térreo. */
async function tavern() {
  const gm = await client();
  await join(gm, "Mestre");
  const { store } = ctx.server;
  const state = () => {
    const seat = [...store.players.values()].find(({ role }) => role === "gm") ?? assert.fail();
    return viewFor(store, seat, { port: 0, addresses: [], gmKey: "" });
  };
  const hall = store.game.battle.storeys[0].id;
  const [cellar] = await done(gm, "storey:add", { name: "Porão" });
  await done(gm, "storey:move", { id: cellar, to: 0 });
  const put = async (name: "ally:create" | "mob:add", who: string, col: number) => {
    const [id] = await done(gm, name, { name: who, hpMax: 10, dexMod: 1 });
    await done(gm, "token:move", { id, pos: { col, row: 3 } });
    return id;
  };
  const thorin = await put("ally:create", "Thorin", 2);
  const orc = await put("mob:add", "Orc", 4);
  await done(gm, "combatant:setHidden", { id: orc, hidden: true });
  await done(gm, "storey:view", { id: cellar });
  const lia = await put("ally:create", "Lia", 2);
  await put("mob:add", "Esqueleto", 4);
  await done(gm, "storey:view", { id: hall });
  return { gm, state, hall, cellar, thorin, lia };
}

describe("seletor de andares", () => {
  it("lista do mais alto ao mais baixo, com quem está em cada um, também no que não está à vista", async () => {
    const { gm, state, hall, cellar } = await tavern();
    const summary = () => storeyRows(state()).map(({ id, seen, characters, inside }) => [id, seen, characters.map(({ name }) => name), inside]);
    assert.deepEqual(summary(), [
      [hall, true, ["Thorin"], 2],
      [cellar, false, ["Lia"], 2],
    ]);
    await done(gm, "storey:view", { id: cellar });
    assert.deepEqual(summary(), [
      [hall, false, ["Thorin"], 2],
      [cellar, true, ["Lia"], 2],
    ]);
  });

  it("o invocado só aparece no andar em que está sem quem o invocou", async () => {
    const { gm, state, cellar, thorin } = await tavern();
    const names = () => storeyRows(state()).map(({ characters }) => characters.map(({ name }) => name));
    const [hawk] = await done(gm, "summon:add", { summonerId: thorin, name: "Falcão", hpMax: 4, dexMod: 3, qty: 1 });
    assert.deepEqual(names(), [["Thorin"], ["Lia"]]);
    await done(gm, "group:storey", { ids: [hawk], storeyId: cellar });
    assert.deepEqual(names(), [["Thorin"], ["Lia", "Falcão"]]);
  });

  it("marca o andar da vez, só em combate", async () => {
    const { gm, state, cellar, thorin, lia } = await tavern();
    await done(gm, "init:set", { id: lia, value: 20 });
    await done(gm, "init:set", { id: thorin, value: 10 });
    const acting = () => storeyRows(state()).flatMap((row) => (row.acting ? [row.name] : []));
    assert.deepEqual(acting(), []);
    await done(gm, "combat:start", {});
    assert.deepEqual(acting(), ["Porão"]);
    await done(gm, "combat:next", {});
    assert.deepEqual(acting(), ["Térreo"]);
    assert.deepEqual([storeyBeside(state(), -1), storeyBeside(state(), 1)], [cellar, undefined]);
  });

  it("levar oferece os outros andares, do mais alto ao mais baixo, também a quem está fora da vista", async () => {
    const { gm, state, hall, cellar, thorin, lia } = await tavern();
    const [attic] = await done(gm, "storey:add", { name: "Sótão" });
    await done(gm, "storey:view", { id: hall });
    const targets = (...ids: string[]) => storeysToGo(state(), ids).map(({ id }) => id);
    assert.deepEqual(targets(thorin), [attic, cellar]);
    assert.deepEqual(targets(lia), [attic, hall], "está no porão, que o mestre não vê agora");
    assert.deepEqual(targets(thorin, lia), [attic, hall, cellar], "em dois andares, juntam-se em qualquer um");
    await done(gm, "group:storey", { ids: [thorin, lia], storeyId: cellar });
    assert.deepEqual(targets(thorin, lia), [attic, hall]);
    const [outside] = await done(gm, "mob:add", { name: "Rato", hpMax: 1, dexMod: 0 });
    assert.deepEqual([targets(outside), targets(thorin, outside), targets()], [[], [], []], "fora do mapa não se leva");
  });

  it("clicar em alguém de outro andar: o mestre vai a qualquer um; o jogador, só aonde tem aliado dele", async () => {
    const { gm, state, hall, cellar } = await tavern();
    const ana = await client("10.88.7.2");
    await join(ana, "Ana");
    const { store } = ctx.server;
    const seat = [...store.players.values()].find(({ name }) => name === "Ana") ?? assert.fail();
    const seen = () => viewFor(store, seat, { port: 0, addresses: [], gmKey: "" });
    const target = (view: ReturnType<typeof state>, name: string) =>
      storeyToVisit(view, [...view.allies, ...view.battle.mobs].find((member) => member.name === name) ?? assert.fail(name));
    const down = { id: cellar, name: "Porão" };
    assert.deepEqual([target(state(), "Lia"), target(state(), "Esqueleto")], [down, down]);
    assert.equal(target(state(), "Thorin"), undefined, "está no andar à vista");
    const [mia] = await done(ana, "ally:create", { name: "Mia", hpMax: 9, dexMod: 0 });
    assert.equal(target(state(), "Mia"), undefined, "fora do mapa");
    await done(gm, "token:move", { id: mia, pos: { col: 6, row: 3 } });
    assert.equal(storeyAway(seen(), seen().allies.find(({ name }) => name === "Lia") ?? assert.fail()), "Porão");
    assert.equal(target(seen(), "Lia"), undefined, "lê onde o colega está, mas não vai até lá");
    assert.equal((await act(ana, "storey:view", { id: cellar })).ok, false, "o servidor recusa igual");
    const [hawk] = await done(ana, "summon:add", { summonerId: mia, name: "Falcão", hpMax: 4, dexMod: 3, qty: 1 });
    await done(gm, "group:storey", { ids: [hawk], storeyId: cellar });
    assert.deepEqual([target(seen(), "Falcão"), target(seen(), "Lia")], [down, down], "com um invocado lá, pode ver o andar");
    await done(ana, "storey:view", { id: cellar });
    assert.deepEqual([target(seen(), "Mia"), target(seen(), "Thorin")?.id], [{ id: hall, name: "Térreo" }, hall]);
  });

  it("o desenho da escada segue o destino", () => {
    assert.deepEqual(
      [exitToward("up", false), exitToward("down", true), exitToward("landing", true), exitToward("landing", false)],
      ["down", "up", "landing", "down"],
    );
  });

  it("o jogador lê o andar do colega e ganha o botão na escada liberada", async () => {
    const { gm, hall, cellar, thorin } = await tavern();
    const ana = await client("10.88.7.1");
    await join(ana, "Ana");
    const { store } = ctx.server;
    const seat = [...store.players.values()].find(({ name }) => name === "Ana") ?? assert.fail();
    const seen = () => viewFor(store, seat, { port: 0, addresses: [], gmKey: "" });
    const who = (name: string) => seen().allies.find((ally) => ally.name === name) ?? assert.fail(name);
    const [mia] = await done(ana, "ally:create", { name: "Mia", hpMax: 9, dexMod: 0 });
    assert.deepEqual([storeyAway(seen(), who("Lia")), storeyAway(seen(), who("Thorin")), storeyAway(seen(), who("Mia"))], ["Porão", undefined, undefined]);
    const points = [
      { x: 10.5, y: 10.5 },
      { x: 13.5, y: 10.5 },
    ];
    const [stairs] = await done(gm, "stair:add", { shape: "path", points, width: 1, material: "stone", exit: "down" });
    await done(gm, "stair:link", { id: stairs, to: { storeyId: cellar, pos: { col: 13, row: 10 } } });
    await done(gm, "token:move", { id: mia, pos: { col: 11, row: 10 } });
    const button = () => {
      const standing = onStairsNow(seen(), null);
      return standing && [standing.id, waysFrom(seen(), standing)];
    };
    assert.equal(button(), undefined, "não liberada");
    await done(gm, "stair:link", { id: stairs, open: true });
    assert.deepEqual(button(), [mia, [{ id: stairs, name: "Porão", up: false }]]);
    await done(gm, "token:move", { id: thorin, pos: { col: 12, row: 10 } });
    assert.deepEqual(onStairsNow(seen(), thorin)?.id, mia, "o token do colega não dá botão");
    await done(ana, "stair:use", { id: stairs, combatantId: mia });
    assert.deepEqual([button(), storeyAway(seen(), who("Thorin")), storeyAway(seen(), who("Lia"))], [undefined, "Térreo", undefined]);
    assert.notEqual(seen().battle.storeyId, hall);
  });

  it("clicar de longe só responde na escada liberada, à vista, e a quem tem personagem ali fora dela", async () => {
    const { gm, state, hall, cellar } = await tavern();
    const ana = await client("10.88.7.2");
    await join(ana, "Ana");
    const { store } = ctx.server;
    const seat = [...store.players.values()].find(({ name }) => name === "Ana") ?? assert.fail();
    const middle = { x: 12, y: 10.5 };
    const answer = (point = middle) => farStairAt(viewFor(store, seat, { port: 0, addresses: [], gmKey: "" }), point);
    const [mia] = await done(ana, "ally:create", { name: "Mia", hpMax: 9, dexMod: 0 });
    const points = [
      { x: 10.5, y: 10.5 },
      { x: 13.5, y: 10.5 },
    ];
    const [stairs] = await done(gm, "stair:add", { shape: "path", points, width: 1, material: "stone", exit: "down" });
    await done(gm, "token:move", { id: mia, pos: { col: 11, row: 14 } });
    assert.equal(answer(), undefined, "só desenho");
    await done(gm, "stair:link", { id: stairs, to: { storeyId: cellar, pos: { col: 13, row: 10 } } });
    assert.equal(answer(), undefined, "não liberada: igual ao desenho");
    await done(gm, "stair:link", { id: stairs, open: true });
    const way = { name: "Porão", up: false };
    assert.deepEqual([answer(), answer({ x: 12, y: 13 }), farStairAt(state(), middle)], [way, undefined, undefined]);
    // coberta pela névoa, calada; revelada, já vista ou à vista, responde
    await done(gm, "fog:set", { enabled: true });
    assert.equal(answer(), undefined, "embaixo da névoa");
    await done(gm, "fog:vision", { enabled: true });
    assert.deepEqual(answer(), way, "à vista da Mia");
    await done(gm, "fog:vision", { enabled: false });
    assert.equal(answer(), undefined, "visão desligada, de novo coberta");
    await done(gm, "fog:set", { enabled: false });
    await done(gm, "token:move", { id: mia, pos: { col: 11, row: 10 } });
    assert.equal(answer(), undefined, "em cima dela, já há o botão");
    await done(gm, "token:move", { id: mia, pos: null });
    assert.deepEqual([answer(), store.game.battle.storeys.at(-1)?.id], [undefined, hall], "sem personagem no mapa");
  });

  it("com aliados em dois andares, o jogador alterna só entre esses; com um só, nada aparece", async () => {
    const { gm, state, hall, cellar } = await tavern();
    await done(gm, "storey:add", { name: "Sótão" });
    const ana = await client("10.88.7.2");
    await join(ana, "Ana");
    const { store } = ctx.server;
    const seat = [...store.players.values()].find(({ name }) => name === "Ana") ?? assert.fail();
    const seen = () => viewFor(store, seat, { port: 0, addresses: [], gmKey: "" });
    const [mia] = await done(ana, "ally:create", { name: "Mia", hpMax: 9, dexMod: 0 });
    await done(gm, "token:move", { id: mia, pos: { col: 6, row: 6 } });
    const [hawk] = await done(ana, "summon:add", { summonerId: mia, name: "Falcão", hpMax: 4, dexMod: 3, qty: 1 });
    assert.deepEqual([ownRows(seen()), storeyBeside(seen(), -1)], [[], undefined], "Lia no porão não abre o porão para Ana");
    await done(gm, "group:storey", { ids: [hawk], storeyId: cellar });
    const summary = () => ownRows(seen()).map(({ id, seen: shown, characters }) => [id, shown, characters.map(({ name }) => name)]);
    assert.deepEqual(summary(), [
      [hall, true, ["Mia"]],
      [cellar, false, ["Falcão"]],
    ]);
    assert.deepEqual([storeyBeside(seen(), -1), storeyBeside(seen(), 1)], [cellar, undefined], "o sótão, sem aliado dela, fica de fora");
    await done(ana, "storey:view", { id: cellar });
    assert.deepEqual([storeyBeside(seen(), -1), storeyBeside(seen(), 1)], [undefined, hall]);
    assert.deepEqual(ownRows(state()), [], "o mestre tem a lista dele");
  });

  it("no andar fechado a chuva fica fora do mapa, e volta no aberto; com um andar só, nada muda", async () => {
    const { gm, state, cellar } = await tavern();
    await done(gm, "weather:set", { kind: "rain" });
    await done(gm, "storey:indoor", { id: cellar, indoor: true });
    assert.equal(weatherInside(state()).kind, "rain");
    await done(gm, "storey:view", { id: cellar });
    assert.deepEqual([weatherInside(state()).kind, state().battle.weather.kind], [null, "rain"], "o clima da cena continua escolhido");
    await done(gm, "battle:clear", { keepTemplates: true });
    await done(gm, "weather:set", { kind: "rain", indoor: true });
    assert.deepEqual([storeyRows(state()), weatherInside(state()).kind], [[], "rain"]);
  });
});
