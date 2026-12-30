import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import type { ActionName, ActionPayloads, Area, ClientState, HpHit, MapImagePayload, PingBroadcast, Ruler, StoreyContent, TerrainBroadcast } from "@rpg/shared";
import { parseSession } from "../src/session-file";
import { entryStorey } from "../src/storey";
import { act, join, useServer, type Client } from "./helpers";

// B-88, fase 2, tarefa 2: nada do andar de baixo chega a quem está no de cima, nem dentro do estado nem por fora dele.
const { ctx, client } = useServer();
const store = () => ctx.server.store;
const battle = () => store().game.battle;
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const RULER: Ruler = { from: { col: 1, row: 1 }, to: { col: 4, row: 4 } };
const SPHERE: Area = { kind: "sphere", origin: { col: 5.5, row: 5.5 }, angle: 0, feet: 20 };
/** As listas de peças de um andar: a nova que faltar aqui não passa no typecheck. */
const PIECES = {
  effects: 0,
  drawings: 0,
  walls: 0,
  torches: 0,
  markers: 0,
  zones: 0,
  chests: 0,
  props: 0,
  bridges: 0,
  ships: 0,
  houses: 0,
  stairs: 0,
  currents: 0,
} satisfies Record<{ [Key in keyof StoreyContent]-?: StoreyContent[Key] extends { id: string }[] ? Key : never }[keyof StoreyContent], 0>;
const PIECE_LISTS = Object.keys(PIECES) as (keyof typeof PIECES)[];

async function done<Name extends ActionName>(socket: Client, name: Name, payload: ActionPayloads[Name]): Promise<string[]> {
  const result = await act(socket, name, payload);
  assert.ok(result.ok, `${name}: ${result.ok ? "" : result.error}`);
  return result.ids ?? [];
}

/** Tudo o que a conexão recebe, por evento, na ordem. */
function record(socket: Client) {
  const heard: { event: string; data: unknown }[] = [];
  socket.onAny((event: string, data: unknown) => heard.push({ event, data }));
  return {
    all: <Data>(event: string) => heard.filter((one) => one.event === event).map(({ data }) => data as Data),
    last: () => (heard.filter(({ event }) => event === "state:full").at(-1)?.data as ClientState | undefined) ?? assert.fail("nenhum estado"),
    clear: () => heard.splice(0),
    text: () => JSON.stringify(heard),
  };
}

/** Tudo o que já saiu do servidor chegou: a resposta vem depois, na mesma conexão. */
const settled = (...sockets: Client[]) => Promise.all(sockets.map((socket) => socket.timeout(2000).emitWithAck("session:probe", {})));

/** Ana e o telão no térreo; Bia no porão. O mestre começa vendo o porão. */
async function dividedTable() {
  const gm = await client();
  await join(gm, "Mestre");
  const ana = await client("10.89.0.1");
  await join(ana, "Ana");
  const bia = await client("10.89.0.2");
  await join(bia, "Bia");
  const screen = await client("10.89.0.3");
  const opened = await screen.timeout(2000).emitWithAck("screen:join", {});
  assert.ok(opened.ok);
  const hall = battle().storeys[0].id;
  const [thorin] = await done(ana, "ally:create", { name: "Thorin", hpMax: 20, dexMod: 1 });
  const [lia] = await done(bia, "ally:create", { name: "Lia", hpMax: 15, dexMod: 2 });
  await done(gm, "token:move", { id: thorin, pos: { col: 5, row: 5 } });
  const [cellar] = await done(gm, "storey:add", { name: "Porão" });
  await done(gm, "storey:view", { id: cellar });
  await done(gm, "token:move", { id: lia, pos: { col: 5, row: 5 } });
  await settled(gm, ana, bia, screen);
  return { gm, ana, bia, screen, hall, cellar, thorin, lia, heard: { gm: record(gm), ana: record(ana), bia: record(bia), screen: record(screen) } };
}

describe("segredo do outro andar", () => {
  it("nenhuma peça de outro andar chega, nem a névoa dele: uma de cada tipo", async () => {
    const { gm, ana, bia, screen, cellar, heard } = await dividedTable();
    const sample = parseSession(JSON.parse(readFileSync(path.join(import.meta.dirname, "fixtures", "2.25-session.json"), "utf8")));
    const source = entryStorey(sample.game.battle);
    const target = battle().storeys.find(({ id }) => id === cellar) ?? assert.fail();
    for (const list of PIECE_LISTS) {
      const pieces = source[list].map((piece) => ({ ...piece, id: `segredo-${list}`, hidden: false, shared: true, active: true, followId: undefined }));
      assert.ok(pieces.length > 0, `o exemplo precisa ter ${list}`);
      Object.assign(target, { [list]: pieces });
    }
    target.fog = { ...target.fog, lastSeen: [{ id: "segredo-visto", name: "Vulto", pos: { col: 1, row: 1 }, span: 1 }] };
    ctx.server.broadcast();
    await settled(gm, ana, bia, screen);
    for (const one of [heard.ana, heard.screen]) {
      assert.doesNotMatch(one.text(), /segredo-/);
      for (const list of PIECE_LISTS) assert.deepEqual(one.last().battle[list], [], list);
    }
    // quem está lá recebe: o teste vale
    for (const list of PIECE_LISTS.filter((name) => name !== "zones"))
      assert.ok(JSON.stringify(heard.bia.last().battle[list]).includes(`segredo-${list}`), list);
    assert.ok(heard.gm.text().includes("segredo-zones"));
  });

  it("a imagem do mapa e o chão vão só para quem está no andar", async () => {
    const { gm, ana, bia, screen, heard } = await dividedTable();
    await done(gm, "battle:setMap", { image: PNG });
    await done(gm, "terrain:paint", { terrain: "water", radius: 1, strength: 1, points: [], rect: { from: { x: 1, y: 1 }, to: { x: 4, y: 4 } } });
    await done(gm, "floor:paint", { material: "plank", vertical: false, shape: { kind: "rect", from: { x: 1, y: 1 }, to: { x: 3, y: 3 } } });
    await done(gm, "relief:paint", { level: 2, soft: true, radius: 3, points: [4, 4] });
    await settled(gm, ana, bia, screen);
    for (const event of ["map:image", "terrain", "relief", "floors"]) {
      assert.deepEqual([heard.ana.all(event), heard.screen.all(event)], [[], []], event);
      assert.ok(heard.bia.all(event).length > 0 && heard.gm.all(event).length > 0, event);
    }
    // pedir de novo a imagem dá a do próprio andar
    ana.emit("map:imageRequest");
    await settled(ana);
    assert.deepEqual(
      heard.ana.all<MapImagePayload>("map:image").map(({ image }) => image),
      [null],
    );
    // quem entra agora recebe só o do andar de entrada
    const carl = await client("10.89.0.4");
    const heardByCarl = record(carl);
    await join(carl, "Carl");
    await settled(carl);
    assert.ok(!heardByCarl.text().includes(PNG));
    for (const { chunks } of heardByCarl.all<TerrainBroadcast>("terrain")) assert.deepEqual(chunks, {});
  });

  it("quem troca de andar recebe a imagem e o chão inteiros dele, e só ele", async () => {
    const { gm, ana, bia, hall, cellar, heard, screen } = await dividedTable();
    await done(gm, "battle:setMap", { image: PNG });
    await done(gm, "terrain:paint", { terrain: "water", radius: 1, strength: 1, points: [], rect: { from: { x: 1, y: 1 }, to: { x: 4, y: 4 } } });
    await done(gm, "storey:view", { id: hall });
    await settled(gm, ana, bia, screen);
    for (const one of Object.values(heard)) one.clear();
    await done(gm, "storey:view", { id: cellar });
    await settled(gm, ana, bia, screen);
    assert.deepEqual(
      heard.gm.all<MapImagePayload>("map:image").map(({ image }) => image),
      [PNG],
    );
    const [ground] = heard.gm.all<TerrainBroadcast>("terrain");
    assert.equal(ground.reset, true);
    assert.deepEqual(ground.chunks, battle().storeys[1].terrain);
    for (const one of [heard.ana, heard.bia]) for (const event of ["map:image", "terrain", "relief", "floors"]) assert.deepEqual(one.all(event), [], event);
    // a mesma versão em dois andares faria a tela ficar com a imagem errada
    await done(gm, "storey:view", { id: hall });
    await done(gm, "battle:setMap", { image: PNG });
    const [one, other] = battle().storeys.map(({ map }) => map.imageVersion);
    assert.notEqual(one, other);
  });

  it("trocar a entrada leva junto quem está sem personagem no mapa, com o chão certo", async () => {
    const { gm, bia, lia, hall, cellar, screen, heard } = await dividedTable();
    await done(gm, "battle:setMap", { image: PNG });
    await done(gm, "token:move", { id: lia, pos: null });
    await settled(gm, bia, screen);
    assert.equal(heard.bia.last().storeys?.seen, hall);
    heard.bia.clear();
    await done(gm, "storey:entry", { id: cellar });
    await settled(gm, bia, screen);
    assert.deepEqual(
      heard.bia.all<MapImagePayload>("map:image").map(({ image }) => image),
      [PNG],
    );
    assert.equal(heard.bia.last().storeys?.seen, cellar);
    assert.equal(heard.screen.last().storeys?.seen, hall, "o telão fica com os personagens, não com a entrada");
  });

  it("régua, área e ping só chegam a quem vê o mesmo andar", async () => {
    const { gm, ana, bia, screen, heard } = await dividedTable();
    gm.emit("ruler:update", RULER);
    bia.emit("area:update", SPHERE, "Névoa Assassina");
    bia.emit("map:ping", { col: 3, row: 3 });
    gm.emit("map:ping", { col: 4, row: 4, look: true });
    await settled(gm, bia);
    await settled(ana, screen);
    for (const event of ["ruler", "area", "ping"]) assert.deepEqual([heard.ana.all(event), heard.screen.all(event)], [[], []], event);
    assert.equal(heard.bia.all("ruler").length, 1);
    assert.equal(heard.gm.all("area").length, 1);
    assert.deepEqual([heard.gm.all("ping").length, heard.bia.all("ping").length], [2, 2]);
    // o Olhem aqui diz ao mestre, e só a ele, quantos jogadores não viram (o telão não conta)
    const awayOf = (who: "gm" | "bia") => heard[who].all<PingBroadcast>("ping").flatMap(({ look, away }) => (look ? [away] : []));
    assert.deepEqual([awayOf("gm"), awayOf("bia")], [[["Thorin (Ana)"]], [undefined]]);
  });

  it("quem muda de andar deixa a régua para trás, dos dois lados", async () => {
    const { gm, ana, bia, hall, heard } = await dividedTable();
    gm.emit("ruler:update", RULER);
    bia.emit("area:update", SPHERE);
    await settled(gm, bia);
    await done(gm, "storey:view", { id: hall });
    await settled(gm, ana, bia);
    // a régua do mestre some para a Bia, e a área da Bia some para o mestre
    assert.equal(heard.bia.all<{ ruler: unknown }>("ruler").at(-1)?.ruler, null);
    assert.equal(heard.gm.all<{ area: unknown }>("area").at(-1)?.area, null);
    gm.emit("ruler:update", RULER);
    await settled(gm);
    await settled(ana);
    assert.equal(heard.ana.all("ruler").length, 1);
    // e, ao soltar, some para quem a via
    gm.emit("ruler:update", null);
    await settled(gm);
    await settled(ana);
    assert.equal(heard.ana.all<{ ruler: unknown }>("ruler").at(-1)?.ruler, null);
  });

  it("números de vida e animação de ataque ficam no andar; a linha do log é da mesa", async () => {
    const { gm, ana, bia, thorin, lia, heard } = await dividedTable();
    const [spider] = await done(gm, "mob:add", { name: "Aranha", hpMax: 30, dexMod: 1 });
    await done(gm, "token:move", { id: spider, pos: { col: 7, row: 7 } });
    const [logId] = await done(gm, "dice:roll", { expr: "1d20", kind: "attack", asId: spider, targetIds: [lia], fx: { element: "corte", form: "golpe" } });
    await done(gm, "hp:change", { id: lia, delta: -3 });
    await done(gm, "hp:change", { id: spider, delta: -4 });
    await done(gm, "hp:change", { id: thorin, delta: -5 });
    await settled(gm, ana, bia);
    const line = (view: ClientState) => view.log.find(({ id }) => id === logId) ?? assert.fail();
    const forAna = line(heard.ana.last());
    assert.equal(forAna.as, "Aranha", "a Bia vê a aranha: o nome é da mesa");
    assert.deepEqual([forAna.byId, forAna.fx], [undefined, undefined]);
    const forBia = line(heard.bia.last());
    assert.deepEqual([forBia.byId, forBia.targetIds], [spider, [lia]]);
    assert.ok(forBia.fx);
    const hits = (one: typeof heard.ana) =>
      one
        .all<HpHit[]>("fx:hp")
        .flat()
        .map(({ id }) => id);
    assert.deepEqual(hits(heard.ana), [thorin]);
    assert.deepEqual(hits(heard.bia), [lia, spider]);
  });

  it("mob num andar que ninguém vê não tem o nome no log", async () => {
    const { gm, ana, heard } = await dividedTable();
    const [attic] = await done(gm, "storey:add", { name: "Sótão" });
    await done(gm, "storey:view", { id: attic });
    const [ghost] = await done(gm, "mob:add", { name: "Fantasma", hpMax: 30, dexMod: 1 });
    await done(gm, "token:move", { id: ghost, pos: { col: 7, row: 7 } });
    heard.ana.clear();
    await done(gm, "dice:roll", { expr: "1d20", kind: "attack", asId: ghost });
    await settled(ana);
    assert.doesNotMatch(heard.ana.text(), /Fantasma|Sótão/);
  });

  it("vendo como um jogador, o mestre recebe o chão do andar dele, e volta ao próprio", async () => {
    const { gm, ana, heard } = await dividedTable();
    await done(gm, "battle:setMap", { image: PNG });
    await settled(gm);
    const anaId = [...store().players.values()].find(({ name }) => name === "Ana")?.id ?? assert.fail();
    heard.gm.clear();
    gm.emit("view:as", anaId);
    await settled(gm);
    assert.deepEqual(
      heard.gm.all<MapImagePayload>("map:image").map(({ image }) => image),
      [null],
    );
    // e o ping dele sai no andar que ele está olhando
    gm.emit("map:ping", { col: 2, row: 2 });
    await settled(gm);
    await settled(ana);
    assert.equal(heard.ana.all("ping").length, 1);
    gm.emit("view:as", null);
    await settled(gm);
    assert.equal(heard.gm.all<MapImagePayload>("map:image").at(-1)?.image, PNG);
  });
});
