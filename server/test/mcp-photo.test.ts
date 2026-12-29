import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { Client as AiClient, StreamableHTTPClientTransport, type CallToolResult } from "@modelcontextprotocol/client";
import { emptyFog, type PhotoAnswer, type PhotoRequest } from "@rpg/shared";
import { photoRequest, PhotoStudio, readPhoto } from "../src/mcp/photo";
import { blankAiScene } from "../src/mcp/scenes";
import { Store } from "../src/store";
import { join, useServer, type Client } from "./helpers";

// Foto do mapa na prévia (B-69, fase 5): a página do mestre desenha, o servidor confere e a planta cobre a falta.
const KEY = "chave-de-teste-da-foto-0001";
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const photo = (): PhotoAnswer => ({ ok: true, jpeg: JPEG.toString("base64") });
const kinds = (result: CallToolResult) => result.content.map((part) => (part.type === "image" ? part.mimeType : part.type));
const textOf = (result: CallToolResult) => result.content.map((part) => (part.type === "text" ? part.text : "")).join("\n");

describe("O pedido da foto", () => {
  it("leva só o mapa: nada de criatura, jogador, anotação, névoa, tesouro, endereço ou chave de mestre", () => {
    const store = new Store(6);
    store.createPlayer("Fulana", "player");
    const scene = blankAiScene(store, "Vau", { cols: 20, rows: 12, ground: "grass" });
    assert.ok(scene.stored);
    scene.stored.storeys[0].chests.push({
      id: "bau",
      col: 3,
      row: 3,
      style: "wood",
      name: "Tesouro do rei",
      loot: [{ id: "espada", kind: "item", name: "Espada", qty: 1 }],
    });
    scene.stored.storeys[0].fog = { ...emptyFog(), enabled: true };
    const request = photoRequest(store, scene);
    assert.doesNotMatch(JSON.stringify(request), /Fulana|Tesouro|Espada|gmKey/);
    assert.equal(request.state.battle.chests.length, 1, "o baú aparece, sem o conteúdo");
    assert.equal(request.state.battle.fog.enabled, false);
    assert.deepEqual(request.area, { col: -1, row: -1, cols: 22, rows: 14 }, "uma casa em volta para a moldura");
    assert.ok(Object.keys(request.terrain).length > 0);
    assert.equal(scene.stored.storeys[0].chests[0].name, "Tesouro do rei", "a cena não muda");
    assert.deepEqual(photoRequest(store, scene, { area: { col: 2, row: 2, cols: 4, rows: 4 } }).area, { col: 2, row: 2, cols: 4, rows: 4 });
  });

  it("luz: dia ao ar livre a qualquer hora da mesa, escuro na cena fechada, e o que a IA pedir", () => {
    const store = new Store(6);
    const { stored, ...scene } = blankAiScene(store, "Vau", { cols: 20, rows: 12 });
    assert.ok(stored);
    const weather = (indoor: boolean, light?: "day" | "night") => {
      const content = { ...stored, weather: { ...stored.weather, minutes: 23 * 60, ...(indoor && { indoor: true as const }) } };
      return photoRequest(store, { ...scene, stored: content }, { light }).state.battle.weather;
    };
    assert.equal(weather(false).light, "day");
    assert.equal(weather(false, "night").light, "night");
    assert.equal(weather(true).indoor, true);
    assert.deepEqual([weather(true, "day").light, weather(true, "day").indoor], ["day", undefined]);
  });

  it("só aceita JPEG de tamanho razoável", () => {
    assert.deepEqual(readPhoto(photo()), JPEG);
    for (const wrong of [null, "x", {}, { ok: false }, { jpeg: 3 }, { jpeg: Buffer.from("<svg>").toString("base64") }, { jpeg: "A".repeat(6_000_001) }]) {
      assert.equal(readPhoto(wrong), null);
    }
  });

  it("uma por vez, na ordem, e uma falha não trava a seguinte", async () => {
    const store = new Store(6);
    const scene = blankAiScene(store, "Vau", { cols: 20, rows: 12 });
    let running = 0;
    let most = 0;
    let calls = 0;
    const studio = new PhotoStudio(store, () => async () => {
      most = Math.max(most, ++running);
      await new Promise((resolve) => setTimeout(resolve, 5));
      running--;
      if (++calls === 1) throw new Error("demorou");
      return photo();
    });
    const [first, second] = await Promise.all([studio.take(scene), studio.take(scene)]);
    assert.ok("reason" in first && /demorou/.test(first.reason));
    assert.ok("jpeg" in second);
    assert.equal(most, 1);
  });
});

describe("view_scene com foto", () => {
  const { ctx, client } = useServer({ mcp: { port: 0, host: "127.0.0.1", key: KEY } });
  let ai: AiClient;
  let camera: { requests: PhotoRequest[]; reply: () => PhotoAnswer };

  before(async () => {
    // ligada como o mestre liga, pela tela
    const gm = await client();
    await join(gm, "Mestre");
    const turned = await gm.emitWithAck("mcp:set", { on: true });
    assert.ok(turned.ok);
    ai = new AiClient({ name: "teste", version: "1" }, { versionNegotiation: { mode: "auto" } });
    await ai.connect(new StreamableHTTPClientTransport(new URL(turned.mcp.address), { requestInit: { headers: { authorization: `Bearer ${KEY}` } } }));
  });
  after(async () => {
    await ai.close();
  });

  async function pageOf(remoteIp?: string): Promise<Client> {
    const page = await client(remoteIp);
    await join(page, "Pessoa");
    camera = { requests: [], reply: photo };
    page.on("photo:take", (request, ack) => {
      camera.requests.push(request);
      ack(camera.reply());
    });
    page.emit("photo:offer");
    await new Promise((resolve) => setTimeout(resolve, 30));
    return page;
  }

  async function newScene() {
    const created = await ai.callTool({ name: "create_scene", arguments: { name: "Vau", blank: { cols: 20, rows: 12, ground: "grass" }, image: false } });
    const scene = ctx.server.store.game.scenes.find((candidate) => candidate.ai);
    assert.ok(scene);
    return { scene, link: /http:\S+\/previa\/\S+/.exec(textOf(created))?.[0] ?? "" };
  }
  const view = (scene: string, more = {}) => ai.callTool({ name: "view_scene", arguments: { scene, ...more } });

  it("com a mesa aberta: a foto primeiro, depois a planta; o link passa a mostrar a foto até a cena mudar", async () => {
    await pageOf();
    const { scene, link } = await newScene();
    const version = async () => (await fetch(`${link}/versao`)).text();
    const imageType = async () => (await fetch(`${link}/imagem`)).headers.get("content-type");
    const before = await version();
    assert.deepEqual(kinds(await view(scene.id)), ["text", "text", "image/jpeg", "image/png"]);
    assert.notEqual(await version(), before, "a página do link se atualiza");
    assert.equal(await imageType(), "image/jpeg");
    await ai.callTool({ name: "set_weather", arguments: { scene: scene.id, weather: "rain", image: false } });
    assert.equal(await imageType(), "image/png", "foto velha não fica no link");
  });

  it("a foto de um pedaço não vai para o link, e as ferramentas de mudança não fotografam", async () => {
    await pageOf();
    const { scene, link } = await newScene();
    await view(scene.id, { area: { col: 0, row: 0, cols: 5, rows: 5 } });
    assert.deepEqual(camera.requests[0].area, { col: 0, row: 0, cols: 5, rows: 5 });
    assert.equal((await fetch(`${link}/imagem`)).headers.get("content-type"), "image/png");
    await ai.callTool({ name: "set_weather", arguments: { scene: scene.id, weather: "rain" } });
    assert.deepEqual(kinds(await view(scene.id, { photo: false })), ["text", "image/png"]);
    assert.deepEqual(kinds(await view(scene.id, { image: false })), ["text"]);
    assert.equal(camera.requests.length, 1);
  });

  it("sem página do mestre, com a página falhando ou em combate: a planta, com o motivo", async () => {
    const { scene } = await newScene();
    const alone = await view(scene.id);
    assert.deepEqual(kinds(alone), ["text", "image/png", "text"]);
    assert.match(textOf(alone), /mesa do mestre não está aberta/);
    await pageOf();
    camera.reply = () => ({ ok: false });
    assert.match(textOf(await view(scene.id)), /não conseguiu desenhar/);
    ctx.server.store.game.battle.combat.active = true;
    assert.match(textOf(await view(scene.id)), /combate/);
    assert.equal(camera.requests.length, 1, "em combate nem pede");
  });

  it("jogador que se oferece não recebe a cena", async () => {
    await pageOf("10.0.0.9");
    const { scene } = await newScene();
    assert.match(textOf(await view(scene.id)), /mesa do mestre não está aberta/);
    assert.equal(camera.requests.length, 0);
  });
});
