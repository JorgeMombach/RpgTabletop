import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import type { ActionResult, ClientState, ScreenJoinResult } from "@rpg/shared";
import { handlers } from "../src/actions";
import { exportSession } from "../src/session-file";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// B-94: o telão só olha. Entra sem ser ninguém da mesa, até no computador do mestre, e recebe só o que é de todos.
const { ctx, client, url } = useServer();
const store = () => ctx.server.store;

const enter = (socket: Client, screenToken?: string): Promise<ScreenJoinResult> => socket.timeout(2000).emitWithAck("screen:join", { screenToken });

async function openScreen(ip?: string) {
  const socket = await client(ip);
  const first = stateWhere(socket, () => true);
  const entered = await enter(socket);
  assert.ok(entered.ok);
  return { socket, token: entered.screenToken, state: await first };
}

function idOf(result: ActionResult): string {
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ids?.[0] ?? "";
}

/** Mestre, Ana com personagem, e uma cena com um segredo de cada tipo. */
async function secretTable() {
  const gm = await client();
  await join(gm, "Mestre");
  const ana = await client("10.94.0.1");
  const joined = await join(ana, "Ana");
  assert.ok(joined.ok);
  const thorin = idOf(await act(ana, "ally:create", { name: "Thorin", hpMax: 30, dexMod: 1, ac: 18 }));
  idOf(await act(gm, "mob:add", { name: "Orc", hpMax: 15, dexMod: 1 }));
  const spy = idOf(await act(gm, "mob:add", { name: "Espreitador", hpMax: 40, dexMod: 1 }));
  idOf(await act(gm, "combatant:setHidden", { id: spy, hidden: true }));
  await act(gm, "marker:put", { col: 1, row: 1, icon: "danger", name: "Armadilha secreta", text: "" });
  await act(gm, "chat:send", { text: "sussurro-da-ana", to: joined.self.id });
  await act(gm, "dice:roll", { expr: "1d20", name: "rolagem-oculta", hidden: true });
  await act(gm, "handout:show", { title: "carta-da-ana", playerIds: [joined.self.id] });
  return { gm, ana, anaId: joined.self.id, thorin };
}

describe("telão: entrar", () => {
  it("no computador do mestre não vira mestre, e não entra na lista nem na contagem de jogadores", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    const seenByGm = stateWhere(gm, (state) => state.screens === 1);
    const { state } = await openScreen();
    assert.equal(state.self.role, "player");
    assert.equal(state.host, undefined, "sem a chave de mestre");
    assert.deepEqual(
      state.players.map(({ name }) => name),
      ["Mestre"],
    );
    assert.equal(state.screens, 0, "só o mestre sabe quantos há");
    assert.deepEqual(
      (await seenByGm).players.map(({ name }) => name),
      ["Mestre"],
    );
    assert.equal(store().connectedPlayerCount(), 0);
    assert.equal(exportSession(store()).players.length, 1, "não vai no arquivo de sessão");
  });

  it("cabem dois; fechar um abre lugar, e quem caiu toma o próprio lugar", async () => {
    const first = await openScreen("10.94.1.1");
    await openScreen("10.94.1.2");
    const third = await client("10.94.1.3");
    assert.deepEqual(await enter(third), { ok: false, error: "Todos os telões já estão abertos: feche um deles." });

    // A conexão antiga ainda não caiu, mas a página voltou com o token dela.
    const told = new Promise<void>((resolve) => first.socket.once("screen:moved", resolve));
    const again = await enter(third, first.token);
    assert.ok(again.ok);
    await told;
    assert.equal(store().screens.size, 2);
    first.socket.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.equal(store().screens.size, 2, "a queda atrasada da antiga não derruba a nova");

    third.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.equal(store().screens.size, 1);
    await openScreen("10.94.1.4");
  });

  it("com a mesa cheia de jogadores, o telão ainda entra", async () => {
    for (let index = 0; index < store().maxPlayers; index++) assert.ok((await join(await client(`10.94.2.${index + 1}`), `Jogador ${index}`)).ok);
    await openScreen("10.94.2.99");
  });

  it("quem era mestre ou jogador nessa conexão deixa de ser", async () => {
    const socket = await client();
    await join(socket, "Mestre");
    assert.ok((await enter(socket)).ok);
    assert.equal((await act(socket, "mob:add", { name: "Orc", hpMax: 15, dexMod: 1 })).ok, false);
    assert.equal([...store().players.values()].filter(({ sockets }) => sockets.size > 0).length, 0);
  });
});

describe("telão: o que recebe", () => {
  it("nada secreto: nem do mestre, nem de um jogador, nem carta para alguns", async () => {
    await secretTable();
    const socket = await client();
    const cards: unknown[] = [];
    let journals = 0;
    socket.on("handout", (card) => cards.push(card));
    socket.on("journal", () => journals++);
    const first = stateWhere(socket, () => true);
    await enter(socket);
    const state = await first;

    const sent = JSON.stringify(state);
    for (const secret of ["Espreitador", "Armadilha secreta", "sussurro-da-ana", "rolagem-oculta", "carta-da-ana", store().findGm()?.token ?? "?"])
      assert.ok(!sent.includes(secret), `vazou: ${secret}`);
    assert.deepEqual(
      state.battle.mobs.map((mob) => [mob.name, "hp" in mob, "hpMax" in mob]),
      [["Orc", false, false]],
    );
    assert.equal(state.allies[0].name, "Thorin");
    assert.equal(state.allies[0].spells?.length ?? 0, 0);
    assert.deepEqual(cards, []);
    assert.equal(journals, 0);
  });

  it("igual a um jogador sem personagem, menos o mapa do mundo", async () => {
    await secretTable();
    const { socket } = await openScreen();
    const newcomer = await client("10.94.3.1");
    const [onScreen, onNewcomer] = [stateWhere(socket, (state) => state.players.length === 3), stateWhere(newcomer, () => true)];
    await join(newcomer, "Bia");
    const common = ({ self: _self, worlds: _worlds, ...rest }: ClientState) => rest;
    const [screen, player] = await Promise.all([onScreen, onNewcomer]);
    assert.deepEqual(common(screen), common(player));
    assert.deepEqual(screen.worlds, []);
  });

  it("a carta para a mesa toda abre e fecha nele, também para quem entra depois", async () => {
    const { gm, anaId } = await secretTable();
    const { socket } = await openScreen();
    const shown = new Promise((resolve) => socket.once("handout", resolve));
    await act(gm, "handout:show", { title: "Mapa do tesouro" });
    assert.equal(((await shown) as { title?: string }).title, "Mapa do tesouro");

    const late = await client();
    const lateCard = new Promise((resolve) => late.once("handout", resolve));
    await enter(late);
    assert.equal(((await lateCard) as { title?: string }).title, "Mapa do tesouro");

    const closed = new Promise((resolve) => socket.once("handout", resolve));
    await act(gm, "handout:show", { title: "carta-da-ana", playerIds: [anaId] });
    assert.equal(await closed, null, "a carta particular fecha a da mesa, sem chegar");
  });

  it("acompanha o jogo, o ping e a régua dos outros", async () => {
    const { gm, thorin } = await secretTable();
    const { socket } = await openScreen();
    const moved = stateWhere(socket, (state) => state.allies[0].pos?.col === 4);
    await act(gm, "token:move", { id: thorin, pos: { col: 4, row: 4 } });
    await moved;
    const pinged = new Promise((resolve) => socket.once("ping", resolve));
    gm.emit("map:ping", { col: 2, row: 2, look: true });
    assert.equal(((await pinged) as { look?: boolean }).look, true);
  });

  it("o som toca nele: o token abre os arquivos da pasta, e para de valer ao fechar", async () => {
    const { socket, token } = await openScreen();
    store().soundsDir = mkdtempSync(path.join(tmpdir(), "telao-"));
    writeFileSync(path.join(store().soundsDir ?? "", "x.mp3"), "som");
    store().soundLibrary = ["x.mp3"];
    const file = () => fetch(`${url()}/sons/x.mp3?t=${token}`).then(({ status }) => status);
    assert.equal(await file(), 200);
    assert.equal(store().findScreen(token)?.token, token);
    assert.equal(store().findByToken(token), undefined, "não serve para entrar como jogador");
    socket.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.equal(store().findScreen(token), undefined);
    assert.equal(await file(), 403);
  });
});

describe("telão: não faz nada", () => {
  it("toda ação do jogo é recusada, no computador do mestre também", async () => {
    await secretTable();
    const { socket } = await openScreen();
    const before = JSON.stringify(store().game);
    const names = Object.keys(handlers);
    assert.ok(names.length > 100);
    const emitter = socket.timeout(5000) as unknown as { emitWithAck(name: string, payload: unknown): Promise<ActionResult> };
    const results = await Promise.all(names.map((name) => emitter.emitWithAck(name, {})));
    for (const [index, result] of results.entries()) {
      assert.ok(!result.ok, names[index]);
      assert.equal(result.error, "O telão só mostra a mesa.", names[index]);
    }
    assert.equal(JSON.stringify(store().game), before);
  });

  it("também os pedidos fora das ações: salvar, cena, conjunto, resumo, IA, som, ping, régua e ver como jogador", async () => {
    const { gm, anaId } = await secretTable();
    const { socket } = await openScreen();
    const asked = socket.timeout(2000);
    const refused = await Promise.all([
      asked.emitWithAck("session:export"),
      asked.emitWithAck("session:import", {}),
      asked.emitWithAck("session:saved", 0),
      asked.emitWithAck("scene:export", store().game.sceneId),
      asked.emitWithAck("kit:export", "x"),
      asked.emitWithAck("journal:recap"),
      asked.emitWithAck("catalog:list"),
      asked.emitWithAck("catalog:details", "x"),
      asked.emitWithAck("world:ground", "x"),
      asked.emitWithAck("table:rollLoot", { tableId: "x", times: 1 }),
      asked.emitWithAck("mcp:status"),
      asked.emitWithAck("mcp:set", { on: true }),
      asked.emitWithAck("sheets:check", {}),
      asked.emitWithAck("sound:sfx", { kind: "gen", id: "thunder" }),
      asked.emitWithAck("sound:upload", { name: "x.mp3", data: new ArrayBuffer(1) }),
    ]);
    assert.ok(refused.every((answer) => !answer.ok));

    const heard: string[] = [];
    gm.on("ping", () => heard.push("ping"));
    gm.on("ruler", () => heard.push("ruler"));
    gm.on("area", () => heard.push("area"));
    socket.on("view:preview", () => heard.push("preview"));
    socket.emit("map:ping", { col: 1, row: 1 });
    socket.emit("ruler:update", { from: { col: 0, row: 0 }, to: { col: 1, row: 1 } });
    socket.emit("area:update", { kind: "sphere", origin: { col: 1, row: 1 }, angle: 0, feet: 10 });
    socket.emit("view:as", anaId);
    await new Promise((resolve) => setTimeout(resolve, 150));
    assert.deepEqual(heard, []);
  });
});
