import assert from "node:assert/strict";
import { request } from "node:http";
import { Readable } from "node:stream";
import { describe, it } from "node:test";
import { LIMITS, SESSION_ROUTE, type ActionResult, type SessionFile } from "@rpg/shared";
import { act, join, nextState, useServer, type Client } from "./helpers";

// Sessão grande (B-109): o arquivo carrega por HTTP, só para o mestre, e o limite é o mesmo ao salvar e ao carregar.
const KEY = "chave-de-teste";
const { ctx, client, url } = useServer({ gmKey: KEY });
const REMOTE = { "x-forwarded-for": "10.9.2.1" };
const IMAGE_CHARS = 7_000_000;
const HEAVY_SCENES = 9;
/** Mensagens de vários MB numa máquina ocupada passam dos 2 s dos ajudantes. */
const SLOW_MS = 20_000;

const heavyImage = (chars: number) => `data:image/jpeg;base64,${"A".repeat(chars)}`;

async function gm(): Promise<Client> {
  const socket = await client();
  await join(socket, "Mestre");
  return socket;
}

/** Cada cena com uma imagem de mapa pesada, postas pelas ações que o mestre usa. */
async function fillScenes(socket: Client) {
  for (let count = 1; count <= HEAVY_SCENES; count++) {
    if (count > 1) assert.ok((await act(socket, "scene:add", { name: `Pesada ${count}` })).ok);
    const added = ctx.server.store.game.scenes.at(-1);
    assert.ok(added);
    if (ctx.server.store.game.sceneId !== added.id) assert.ok((await act(socket, "scene:switch", { id: added.id })).ok);
    assert.ok((await socket.timeout(SLOW_MS).emitWithAck("battle:setMap", { image: heavyImage(IMAGE_CHARS) })).ok);
  }
}

async function exportFile(socket: Client): Promise<SessionFile> {
  const exported = await socket.timeout(SLOW_MS).emitWithAck("session:export");
  assert.ok(exported.ok, exported.ok ? "" : exported.error);
  return exported.file;
}

async function load(body: string, headers: Record<string, string> = {}): Promise<{ status: number; result: ActionResult }> {
  const response = await fetch(`${url()}${SESSION_ROUTE}`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body });
  return { status: response.status, result: (await response.json()) as ActionResult };
}

/** Manda `bytes` em pedaços, sem montar o corpo inteiro na memória do teste. */
function sendBytes(bytes: number): Promise<{ status?: number; result: ActionResult }> {
  const piece = Buffer.alloc(5_000_000, "x");
  function* body() {
    for (let sent = 0; sent < bytes; sent += piece.length) yield piece.subarray(0, Math.min(piece.length, bytes - sent));
  }
  return new Promise((resolve, reject) => {
    const headers = { "content-type": "application/json", "content-length": bytes };
    const outgoing = request(`${url()}${SESSION_ROUTE}`, { method: "POST", headers }, (response) => {
      let text = "";
      response.on("data", (chunk) => (text += chunk));
      response.on("end", () => resolve({ status: response.statusCode, result: JSON.parse(text) as ActionResult }));
    });
    outgoing.on("error", reject);
    Readable.from(body()).pipe(outgoing);
  });
}

const errorOf = (result: ActionResult) => (result.ok ? "" : result.error);

describe("sessão grande", () => {
  it("acima de 50 MB, a sessão salva carrega de novo e o mestre continua conectado", async () => {
    const master = await gm();
    await fillScenes(master);
    const json = JSON.stringify(await exportFile(master));
    assert.ok(json.length > 60_000_000, `${json.length}`);
    await act(master, "scene:add", { name: "Depois de salvar" });

    const arrived = nextState(master);
    const { status, result } = await load(json);
    assert.equal(status, 200);
    assert.ok(result.ok, errorOf(result));
    assert.deepEqual(
      result.ids,
      ctx.server.store.game.scenes.map((scene) => scene.id),
    );
    const state = await arrived;
    assert.equal(state.scenes?.length, HEAVY_SCENES);
    assert.equal(state.unsaved, false);
    assert.ok(master.connected);
    assert.equal(JSON.stringify(ctx.server.store.game.scenes).includes("Depois de salvar"), false);
  });

  it("passou do limite: não salva nem carrega, e a mensagem diz o limite", async () => {
    const master = await gm();
    const { store } = ctx.server;
    // muitas notas de mesmo texto: o arquivo passa do limite sem ocupar a memória do teste
    const note = "x".repeat(10_000_000);
    const pieces = Math.ceil(LIMITS.sessionFileBytes / note.length) + 1;
    const scene = store.game.scenes[0];
    Object.assign(scene, { padding: Array.from({ length: pieces }, () => note) });
    const exported = await master.timeout(SLOW_MS).emitWithAck("session:export");
    assert.equal(exported.ok, false);
    if (!exported.ok) {
      assert.match(exported.error, /limite/);
      assert.equal(exported.errorParams?.max, LIMITS.sessionFileBytes / 1e6);
    }
    // acima do maior texto que o Node monta: recusa também, sem derrubar o servidor
    Object.assign(scene, { padding: Array.from({ length: 60 }, () => note) });
    assert.equal((await master.timeout(SLOW_MS).emitWithAck("session:export")).ok, false);

    const { status, result } = await sendBytes(LIMITS.sessionFileBytes + 1);
    assert.equal(status, 413);
    assert.match(errorOf(result), /limite/);
    assert.ok(master.connected);
  });
});

describe("quem pode carregar por HTTP", () => {
  it("jogador é recusado, mesmo com o token dele ou uma chave errada, e a mesa não muda", async () => {
    const master = await gm();
    const file = JSON.stringify(await exportFile(master));
    const before = ctx.server.store.game;
    const ana = await client("10.9.2.1");
    const joined = await join(ana, "Ana");
    assert.ok(joined.ok);
    for (const headers of [REMOTE, { ...REMOTE, "x-gm-key": "errada" }, { ...REMOTE, "x-gm-key": joined.sessionToken }]) {
      const { status, result } = await load(file, headers);
      assert.equal(status, 403);
      assert.equal(errorOf(result), "Só o mestre carrega uma sessão.");
    }
    assert.equal(ctx.server.store.game, before);
  });

  it("mestre remoto carrega com a chave", async () => {
    const remote = await client("10.9.2.1");
    await join(remote, "Mestre", undefined, KEY);
    const file = JSON.stringify(await exportFile(remote));
    assert.ok((await load(file, { ...REMOTE, "x-gm-key": KEY })).result.ok);
  });

  it("página de outro site é recusada, mesmo no computador do mestre", async () => {
    const master = await gm();
    const file = JSON.stringify(await exportFile(master));
    const before = ctx.server.store.game;
    assert.equal((await load(file, { origin: "https://outro.example" })).status, 403);
    assert.equal((await load(file, { origin: "https://outro.example", "x-gm-key": KEY })).status, 403);
    assert.equal(ctx.server.store.game, before);
    assert.ok((await load(file, { origin: url() })).result.ok);
  });

  it("sem mestre na mesa, pede para entrar primeiro", async () => {
    assert.equal(errorOf((await load("{}")).result), "Entre na sessão primeiro.");
  });

  it("arquivo estragado responde com o motivo e não muda a mesa", async () => {
    await gm();
    const before = ctx.server.store.game;
    assert.equal(errorOf((await load("{ nada")).result), "Arquivo inválido.");
    assert.match(errorOf((await load("{}")).result), /inválido|Jamal/);
    assert.equal(ctx.server.store.game, before);
  });
});
