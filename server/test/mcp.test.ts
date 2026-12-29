import assert from "node:assert/strict";
import { request as httpRequest } from "node:http";
import { after, before, beforeEach, describe, it } from "node:test";
import { inflateSync } from "node:zlib";
import { Client, StreamableHTTPClientTransport, type CallToolResult } from "@modelcontextprotocol/client";
import { LIMITS, PROP_KINDS, TERRAINS, WEATHERS } from "@rpg/shared";
import { createApp } from "../src/app";
import { applyAction } from "../src/actions/apply";
import { ConfigError, parseConfig } from "../src/config";
import { aiPlayer, editDraft } from "../src/mcp/draft";
import { GUIDE_TOPICS, guideText, INSTRUCTIONS } from "../src/mcp/guide";
import { startMcp } from "../src/mcp/listener";
import { exportSession, importSession } from "../src/session-file";
import { Store, type ServerPlayer } from "../src/store";

// MCP: a IA do mestre monta cenas (B-69, docs/design/mcp.md, ADR-29).
const KEY = "chave-da-ia-de-teste";
const GM_KEY = "chave-de-mestre-teste";

const app = createApp({ port: 0, maxPlayers: 6, gmKey: GM_KEY });
const { store } = app;
let mcp: Awaited<ReturnType<typeof startMcp>>;
let ai: Client;
let broadcasts = 0;

async function connect(mode: "auto" | "legacy" = "auto"): Promise<Client> {
  const client = new Client({ name: "teste", version: "1" }, { versionNegotiation: { mode } });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${mcp.port}/mcp`), { requestInit: { headers: { authorization: `Bearer ${KEY}` } } }),
  );
  return client;
}

before(async () => {
  mcp = await startMcp({ store, broadcast: () => broadcasts++ }, { port: 0, host: "127.0.0.1", key: KEY });
  ai = await connect();
});
after(async () => {
  await ai.close();
  await mcp.close();
});
beforeEach(() => {
  Object.assign(store, new Store(6));
  broadcasts = 0;
});

const call = (name: string, args: Record<string, unknown> = {}): Promise<CallToolResult> => ai.callTool({ name, arguments: args });
const textOf = (result: CallToolResult) => result.content.map((part) => (part.type === "text" ? part.text : "")).join("");
function imageOf(result: CallToolResult): Buffer {
  const image = result.content.find((part) => part.type === "image");
  assert.ok(image?.type === "image" && image.mimeType === "image/png", "falta a planta");
  return Buffer.from(image.data, "base64");
}
/** Largura, altura e pixels de um PNG do servidor (RGB sem filtro). */
function readPng(png: Buffer) {
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const raw = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
  return { width, height, pixel: (x: number, y: number) => [...raw.subarray(y * (width * 3 + 1) + 1 + x * 3, y * (width * 3 + 1) + 4 + x * 3)] };
}

/** Uma ação do mestre na cena aberta. */
const gm: ServerPlayer = aiPlayer();
function gmAct(name: Parameters<typeof applyAction>[2], payload: unknown) {
  const result = applyAction(store, gm, name, payload);
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ids ?? [];
}
const aiScenes = () => store.game.scenes.filter((scene) => scene.ai);
const forest = { kind: "forest", size: "small", seed: 7 };

describe("MCP: quem entra", () => {
  function status(headers: Record<string, string>, method = "POST", path = "/mcp") {
    return new Promise<{ code: number | undefined; cors: string | undefined }>((resolve, reject) => {
      const request = httpRequest({ host: "127.0.0.1", port: mcp.port, path, method, headers }, (response) => {
        response.resume();
        resolve({ code: response.statusCode, cors: response.headers["access-control-allow-origin"] });
      });
      request.on("error", reject);
      request.end();
    });
  }
  const authorization = `Bearer ${KEY}`;

  it("sem a chave da IA, com outra chave ou com a de mestre: 401", async () => {
    assert.equal((await status({})).code, 401);
    assert.equal((await status({ authorization: "Bearer outra-chave-qualquer" })).code, 401);
    assert.equal((await status({ authorization: `Bearer ${GM_KEY}` })).code, 401);
    assert.equal((await status({ authorization: KEY })).code, 401);
  });

  it("página web, mesmo com a chave e mesmo desta máquina: 403 e sem CORS", async () => {
    for (const origin of ["https://exemplo.test", "http://localhost:3000", `http://127.0.0.1:${mcp.port}`, "null"]) {
      assert.deepEqual(await status({ authorization, origin }), { code: 403, cors: undefined }, origin);
    }
    assert.deepEqual(await status({ origin: "https://exemplo.test", "access-control-request-method": "POST" }, "OPTIONS"), { code: 403, cors: undefined });
  });

  it("domínio apontado para esta máquina (Host de fora): 403", async () => {
    for (const host of ["exemplo.test", `exemplo.test:${mcp.port}`, "localhost.exemplo.test", "127.0.0.1.exemplo.test"]) {
      assert.equal((await status({ authorization, host })).code, 403, host);
    }
  });

  it("outro caminho: 404", async () => {
    assert.equal((await status({ authorization }, "GET", "/")).code, 404);
  });

  it("a chave da IA não faz ninguém virar mestre", () => {
    assert.notEqual(app.rules.gmKey, KEY);
  });

  it("porta ocupada: rejeita, não pula para a seguinte", async () => {
    await assert.rejects(startMcp({ store, broadcast: () => {} }, { port: mcp.port, host: "127.0.0.1", key: KEY }), { code: "EADDRINUSE" });
  });

  it("cliente da versão anterior do protocolo também usa", async () => {
    const legacy = await connect("legacy");
    const result = await legacy.callTool({ name: "create_scene", arguments: { name: "Antiga", generator: forest } });
    assert.ok(!result.isError);
    imageOf(result);
    await legacy.close();
  });
});

describe("MCP: configuração", () => {
  it("desligado sem chave; porta 3939 só nesta máquina", () => {
    const config = parseConfig([], {});
    assert.deepEqual([config.mcpKey, config.mcpPort, config.mcpHost], [null, 3939, "127.0.0.1"]);
  });

  it("argumento vence o ambiente", () => {
    const config = parseConfig(["--mcp-key", KEY, "--mcp-port=4001"], { MCP_KEY: "outra-chave-bem-longa", MCP_PORT: "5000", MCP_HOST: "0.0.0.0" });
    assert.deepEqual([config.mcpKey, config.mcpPort, config.mcpHost], [KEY, 4001, "0.0.0.0"]);
  });

  it("chave curta, com espaço ou igual à de mestre: erro", () => {
    assert.throws(() => parseConfig(["--mcp-key", "curta"], {}), ConfigError);
    assert.throws(() => parseConfig(["--mcp-key", "chave da ia com espaço"], {}), ConfigError);
    assert.throws(() => parseConfig(["--mcp-key", KEY, "--gm-key", KEY], {}), ConfigError);
  });
});

describe("MCP: criar e ver cena", () => {
  it("as ferramentas, sempre na mesma ordem", async () => {
    const { tools } = await ai.listTools();
    assert.deepEqual(
      tools.map((tool) => tool.name),
      ["guide", "list_scenes", "create_scene", "view_scene", "paint", "build", "place", "scatter", "remove", "set_weather", "undo"],
    );
  });

  it("gerador: cena guardada, da IA, com resumo e planta; a mesa não muda nem em combate", async () => {
    gmAct("terrain:paint", { terrain: "sand", radius: 2, strength: 1, points: [5, 5] });
    store.game.battle.combat.active = true;
    const table = structuredClone(store.game.battle);
    const result = await call("create_scene", { name: "Mata", generator: forest });
    assert.ok(!result.isError, textOf(result));
    assert.deepEqual(store.game.battle, table);
    const [scene] = aiScenes();
    assert.equal(scene.name, "Mata");
    assert.ok(scene.stored && scene.stored.storeys[0].props.length > 0);
    assert.notEqual(store.game.sceneId, scene.id);
    assert.match(textOf(result), new RegExp(`semente 7[^]*${scene.id}[^]*fechada[^]*30 × 20 casas[^]*Objetos: `));
    const { width, height } = readPng(imageOf(result));
    assert.ok(width > 600 && width <= 1000 && height < width);
    assert.equal(broadcasts, 1);
    assert.notEqual(store.revision, store.savedRevision, "acende o Não salvo");
  });

  it("gerador: mesma semente e mesmos níveis repetem a cena; nível de outro tipo é recusado com a lista certa", async () => {
    await call("create_scene", { name: "A", generator: { ...forest, levels: { trees: "low" } } });
    await call("create_scene", { name: "B", generator: { ...forest, levels: { trees: "low" } } });
    await call("create_scene", { name: "C", generator: { ...forest, levels: { trees: "high" } } });
    const [first, second, third] = aiScenes().map((scene) => scene.stored?.storeys[0].props.map(({ id: _id, ...prop }) => prop) ?? []);
    assert.deepEqual(first, second);
    assert.ok(third.length > first.length, "muitas árvores tem mais que poucas");
    const refused = await call("create_scene", { name: "D", generator: { ...forest, levels: { moat: "high" } } });
    assert.ok(refused.isError);
    assert.match(textOf(refused), /moat.*trees, clutter/);
    assert.equal(aiScenes().length, 3);
  });

  it("em branco: moldura e terreno cobrindo tudo, mesmo maior que um retângulo do pincel", async () => {
    const result = await call("create_scene", { name: "Praia", blank: { cols: 100, rows: 30, ground: "sand" } });
    assert.ok(!result.isError, textOf(result));
    assert.match(textOf(result), /Terreno: sand 100% \[\(0, 0\) a \(100, 30\)\]/);
    const { width, height, pixel } = readPng(imageOf(result));
    assert.deepEqual([pixel(width - 2, 40), pixel(40, height - 2)], [pixel(100, 60), pixel(100, 60)], "a areia chega nas bordas");
    assert.equal(store.game.battle.storeys[0].terrain, undefined, "a mesa não foi pintada");
  });

  it("em branco grande demais para o terreno: recusa inteira, sem cena pela metade", async () => {
    const result = await call("create_scene", { name: "Enorme", blank: { cols: 200, rows: 200, ground: "grass" } });
    assert.ok(result.isError);
    assert.match(textOf(result), /Limite de terreno/);
    assert.equal(store.game.scenes.length, 1);
  });

  it("em branco com a mesa em grid hexagonal: a cena nova é quadrada", async () => {
    gmAct("battle:grid", { grid: "hexRows" });
    await call("create_scene", { name: "Quadrada", blank: { cols: 10, rows: 10 } });
    assert.equal(aiScenes()[0].stored?.storeys[0].map.grid, undefined);
    assert.equal(store.game.battle.storeys[0].map.grid, "hexRows");
  });

  it("cópia leva só o mapa: nada de criatura, baú, anotação ou névoa; a original fica igual", async () => {
    gmAct("wall:add", { from: { col: 1, row: 1 }, to: { col: 4, row: 1 } });
    gmAct("prop:add", { kind: "coins", col: 6, row: 6 });
    gmAct("npc:add", { name: "Espião Zé", hpMax: 9, ac: 10, dexMod: 1 });
    gmAct("chest:add", { col: 2, row: 3, name: "Arca do segredo", style: "wood", loot: [] });
    const table = structuredClone(store.game.battle);
    const result = await call("create_scene", { name: "Cópia", copyOf: store.game.sceneId });
    assert.ok(!result.isError, textOf(result));
    const copy = aiScenes()[0].stored;
    assert.ok(copy);
    assert.deepEqual([copy.storeys[0].walls.length, copy.storeys[0].props.length], [1, 1]);
    assert.deepEqual([copy.npcs, copy.mobs, copy.storeys[0].chests, copy.storeys[0].drawings, copy.storeys[0].effects], [[], [], [], [], []]);
    assert.deepEqual(store.game.battle, table);
    assert.doesNotMatch(textOf(result), /Espião|segredo/);
    copy.storeys[0].props[0].col = 9;
    assert.equal(store.game.battle.storeys[0].props[0].col, 6, "a cópia não divide objetos com a original");
  });

  it("um começo só, e cena que não existe: erro que a IA entende", async () => {
    for (const args of [
      { name: "X" },
      { name: "X", generator: forest, blank: { cols: 10, rows: 10 } },
      { name: "X", copyOf: "nada" },
      { name: "   ", generator: forest },
      { name: "X", generator: { kind: "waterfall", size: "small" } },
    ]) {
      const result = await call("create_scene", args);
      assert.ok(result.isError, JSON.stringify(args));
      assert.ok(textOf(result).length > 10);
    }
    assert.equal(store.game.scenes.length, 1);
  });

  it("limite de cenas da mesa vale para a IA", async () => {
    while (store.game.scenes.length < LIMITS.scenes) gmAct("scene:add", { name: "Cheia" });
    for (const start of [{ generator: forest }, { blank: { cols: 10, rows: 10 } }, { copyOf: store.game.sceneId }]) {
      const result = await call("create_scene", { name: "Demais", ...start });
      assert.ok(result.isError);
      assert.match(textOf(result), /Limite de/);
    }
  });

  it("ver: a cena da IA, inteira ou um pedaço maior; a do mestre, não", async () => {
    await call("create_scene", { name: "Mata", generator: forest, image: false });
    const [scene] = aiScenes();
    const before = structuredClone(store.game);
    const whole = readPng(imageOf(await call("view_scene", { scene: scene.id })));
    const part = readPng(imageOf(await call("view_scene", { scene: scene.id, area: { col: 25, row: 15, cols: 40, rows: 10 } })));
    assert.ok(whole.width > part.width && part.height < part.width * 1.5, "a parte fora da cena não aparece");
    assert.ok((await call("view_scene", { scene: scene.id, area: { col: 90, row: 0, cols: 5, rows: 5 } })).isError);
    assert.equal((await call("view_scene", { scene: scene.id, image: false })).content.length, 1);
    const refused = await call("view_scene", { scene: store.game.sceneId });
    assert.ok(refused.isError);
    assert.match(textOf(refused), /copyOf/);
    assert.deepEqual(store.game, before, "ver não muda nada");
  });

  it("aberta pelo mestre, a cena continua da IA e o resumo avisa", async () => {
    await call("create_scene", { name: "Mata", generator: forest, image: false });
    const [scene] = aiScenes();
    gmAct("scene:switch", { id: scene.id });
    const result = await call("view_scene", { scene: scene.id });
    assert.match(textOf(result), /ABERTA NA MESA/);
    assert.match(textOf(await call("list_scenes")), new RegExp(`${scene.id} "Mata", 30 × 20 casas, sua.*ABERTA`));
  });

  it("listar mostra das cenas do mestre só nome e tamanho", async () => {
    gmAct("npc:add", { name: "Espião Zé", hpMax: 9, ac: 10, dexMod: 1 });
    const listed = textOf(await call("list_scenes"));
    assert.match(listed, /"Cena 1", sem moldura, do mestre: só copiar, ABERTA/);
    assert.doesNotMatch(listed, /Espião/);
  });

  it("a marca de cena da IA vai e volta no arquivo de sessão, aberta ou guardada", async () => {
    await call("create_scene", { name: "Um", generator: forest, image: false });
    await call("create_scene", { name: "Dois", blank: { cols: 10, rows: 10 }, image: false });
    gmAct("scene:switch", { id: aiScenes()[0].id });
    const loaded = new Store(6);
    importSession(loaded, loaded.createPlayer("Mestre", "gm"), JSON.parse(JSON.stringify(exportSession(store))));
    assert.deepEqual(
      loaded.game.scenes.map((scene) => [scene.name, scene.ai]),
      [
        ["Cena 1", undefined],
        ["Um", true],
        ["Dois", true],
      ],
    );
  });

  it("o resumo avisa de objeto dentro d'água, mas não do que está num píer", async () => {
    gmAct("battle:grid", { frame: { cols: 20, rows: 20, style: "wood" } });
    gmAct("terrain:paint", { terrain: "water", radius: 1, strength: 1, points: [], rect: { from: { x: 0, y: 0 }, to: { x: 20, y: 10 } } });
    gmAct("floor:paint", { material: "plank", vertical: false, shape: { kind: "rect", from: { x: 10, y: 0 }, to: { x: 14, y: 10 } } });
    gmAct("prop:add", { kind: "barrel", col: 12, row: 5 });
    gmAct("prop:add", { kind: "rowboat", col: 5, row: 7 });
    const dry = textOf(await call("create_scene", { name: "Seca", copyOf: store.game.sceneId, image: false }));
    assert.match(dry, /Piso: plank/);
    assert.doesNotMatch(dry, /dentro d'água/);
    gmAct("prop:add", { kind: "bed", col: 3, row: 3 });
    assert.match(
      textOf(await call("create_scene", { name: "Molhada", copyOf: store.game.sceneId, image: false })),
      /1 objeto\(s\) dentro d'água: bed em \(3, 3\)/,
    );
  });
});

describe("MCP: rascunho", () => {
  it("um passo recusado descarta todos, com a mensagem do app", async () => {
    await call("create_scene", { name: "Mata", generator: forest, image: false });
    const content = aiScenes()[0].stored;
    assert.ok(content);
    const before = structuredClone(content);
    assert.throws(
      () =>
        editDraft(content, (draft) => {
          draft.act("prop:add", { kind: "coins", col: 5, row: 5 });
          draft.act("prop:add", { kind: "coins", col: 500, row: 5 });
        }),
      { message: "Fora da moldura." },
    );
    assert.deepEqual(content, before);
  });
});

describe("MCP: guia", () => {
  it("cada assunto responde e o catálogo está inteiro", async () => {
    for (const topic of GUIDE_TOPICS) assert.equal(textOf(await call("guide", { topic })), guideText(topic));
    for (const kind of PROP_KINDS) assert.match(guideText("props"), new RegExp(`\\b${kind}[\\^#]* [\\d.]+`), kind);
    for (const id of [...TERRAINS, ...Object.keys(WEATHERS)]) assert.match(guideText("ground"), new RegExp(`\\b${id}\\b`), id);
  });

  it("curto: as instruções cabem no que todo programa lê, e o guia não pesa na conversa", () => {
    assert.ok(INSTRUCTIONS.length <= 512, `${INSTRUCTIONS.length} caracteres`);
    for (const topic of GUIDE_TOPICS) assert.ok(guideText(topic).length < 4000, `${topic}: ${guideText(topic).length} caracteres`);
  });
});
