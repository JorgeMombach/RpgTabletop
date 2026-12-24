import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { inflateRawSync } from "node:zlib";
import { Client, StreamableHTTPClientTransport, type CallToolResult } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { CLAUDE_CODE_PLUGIN, type McpStatus, type McpStatusResult } from "@rpg/shared";
import { AI_PROGRAMS, aiSetup, hideKey } from "../../client/src/aiPrograms";
import { listenOnce, portOf } from "../src/listen";
import { createMcpControl, type McpControl } from "../src/mcp/control";
import { fileMemory, parseMcpSaved } from "../src/mcp/memory";
import { PREVIEW_APP } from "../src/mcp/preview";
import { zip } from "../src/mcpb/zip";
import { Store } from "../src/store";
import { join, useServer } from "./helpers";

// Usar a IA sem terminal (B-69, fase 3): ligar e trocar a chave pela tela, prévia na conversa e extensão do Claude Desktop.
const folder = mkdtempSync(path.join(tmpdir(), "mesa-ia-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const textOf = (result: CallToolResult) => result.content.map((part) => (part.type === "text" ? part.text : "")).join("");

async function connect({ address, key }: McpStatus): Promise<Client> {
  const client = new Client({ name: "teste", version: "1" }, { versionNegotiation: { mode: "auto" } });
  await client.connect(new StreamableHTTPClientTransport(new URL(address), { requestInit: { headers: { authorization: `Bearer ${key}` } } }));
  return client;
}

/** Uma porta livre agora: o controle usa porta fixa, como no app. */
async function freePort(): Promise<number> {
  const probe = createServer();
  await listenOnce(probe, 0, "127.0.0.1");
  const port = portOf(probe);
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

const newTable = () => ({ store: new Store(6), broadcast: () => {} });

describe("Conectar uma IA: ligar, desligar e trocar a chave", () => {
  it("começa desligada e sem mostrar chave; ligada, a chave conecta; desligada, a porta fecha", async () => {
    const control = createMcpControl(newTable(), { port: await freePort(), host: "127.0.0.1", key: null });
    await control.start();
    assert.deepEqual([control.status().on, control.status().key], [false, null]);
    const on = await control.setOn(true);
    assert.ok(on.on && on.key && on.key.length >= 32);
    await (await connect(on)).close();
    assert.equal((await control.setOn(false)).key, null);
    await assert.rejects(fetch(on.address));
    assert.equal((await control.setOn(true)).key, on.key, "ligar de novo mantém a chave já configurada nos programas");
    await control.close();
  });

  it("trocar a chave corta a antiga na hora", async () => {
    const control = createMcpControl(newTable(), { port: await freePort(), host: "127.0.0.1", key: null });
    const old = await control.setOn(true);
    const fresh = await control.newKey();
    assert.notEqual(fresh.key, old.key);
    await assert.rejects(connect(old));
    await (await connect(fresh)).close();
    await control.close();
  });

  it("o app lembra a chave e se estava ligada; arquivo estragado = nunca ligou", async () => {
    const memory = fileMemory(path.join(folder, "nova", "ia.json"));
    const settings = { port: await freePort(), host: "127.0.0.1", key: null, memory };
    const first = createMcpControl(newTable(), settings);
    const { key } = await first.setOn(true);
    await first.close();
    const second = createMcpControl(newTable(), settings);
    await second.start();
    assert.deepEqual([second.status().on, second.status().key, second.status().kept], [true, key, true], "fechar o app não conta como desligar");
    await second.setOn(false);
    await second.close();
    const third = createMcpControl(newTable(), settings);
    await third.start();
    assert.equal(third.status().on, false);
    await third.close();
    for (const raw of ["", "{", "null", "[]", '{"key":"curta","on":true,"port":3939}', '{"key":"chave-boa-de-teste","on":"sim","port":3939}']) {
      assert.equal(parseMcpSaved(raw), null, raw);
    }
  });

  it("porta ocupada: ao abrir, avisa e a mesa segue; ao ligar pela tela, recusa com o motivo", async () => {
    const other = createServer();
    await listenOnce(other, 0, "127.0.0.1");
    const memory = fileMemory(path.join(folder, "ocupada.json"));
    const port = portOf(other);
    memory.save({ key: "chave-guardada-de-teste", on: true, port });
    const control = createMcpControl(newTable(), { port, host: "127.0.0.1", key: null, memory });
    await control.start();
    assert.equal(control.status().on, false);
    assert.match(control.status().problem?.error ?? "", new RegExp(String(port)));
    await assert.rejects(control.setOn(true), /não abriu/);
    await new Promise((resolve) => other.close(resolve));
    const on = await control.setOn(true);
    assert.deepEqual([on.on, on.problem], [true, undefined]);
    await control.close();
  });

  it("chave de MCP_KEY: liga sozinha, não troca e não vai para o arquivo", async () => {
    const file = path.join(folder, "fixa.json");
    const control = createMcpControl(newTable(), { port: await freePort(), host: "127.0.0.1", key: "chave-fixa-de-teste", memory: fileMemory(file) });
    await control.start();
    assert.deepEqual([control.status().key, control.status().fixedKey], ["chave-fixa-de-teste", true]);
    await assert.rejects(control.newKey(), /MCP_KEY/);
    await control.setOn(false);
    assert.throws(() => readFileSync(file));
    await control.close();
  });
});

describe("Conectar uma IA: só o mestre", () => {
  const server = useServer();

  it("jogador não vê o estado nem a chave, e não liga nem troca", async () => {
    const socket = await server.client("10.0.0.5");
    await join(socket, "Ana");
    const answers: McpStatusResult[] = [
      await socket.emitWithAck("mcp:status"),
      await socket.emitWithAck("mcp:set", { on: true }),
      await socket.emitWithAck("mcp:set", { newKey: true }),
    ];
    for (const answer of answers) assert.deepEqual(answer, { ok: false, error: "Sem permissão para essa ação." });
  });

  it("mestre vê; pedido sem sentido é recusado", async () => {
    const socket = await server.client();
    await join(socket, "Mestre");
    const answer: McpStatusResult = await socket.emitWithAck("mcp:status");
    assert.ok(answer.ok && !answer.mcp.on);
    const empty: McpStatusResult = await (socket.emitWithAck as (event: string, change: unknown) => Promise<McpStatusResult>)("mcp:set", null);
    assert.ok(!empty.ok);
  });
});

describe("Prévia na conversa", () => {
  const table = newTable();
  let control: McpControl;
  let ai: Client;
  let sceneId = "";
  let link = "";

  before(async () => {
    control = createMcpControl(table, { port: await freePort(), host: "127.0.0.1", key: null });
    ai = await connect(await control.setOn(true));
    const created = await ai.callTool({ name: "create_scene", arguments: { name: "<b>Vau</b>", blank: { cols: 20, rows: 12, ground: "grass" } } });
    link = /http:\S+\/previa\/\S+/.exec(textOf(created))?.[0] ?? "";
    sceneId = table.store.game.scenes.find((scene) => scene.ai)?.id ?? "";
  });
  after(async () => {
    await ai.close();
    await control.close();
  });

  it("o link abre sem a chave, mostra só o desenho e não deixa o nome da cena virar código", async () => {
    const page = await fetch(link);
    assert.equal(page.status, 200);
    assert.match(page.headers.get("content-security-policy") ?? "", /default-src 'none'/);
    const html = await page.text();
    assert.ok(!html.includes("<b>Vau"), "nome escapado");
    assert.ok(!html.includes(control.status().key ?? "?"), "a chave não aparece");
    const drawing = await fetch(`${link}/imagem`);
    assert.equal(drawing.headers.get("content-type"), "image/png");
    assert.equal(Buffer.from(await drawing.arrayBuffer()).toString("latin1", 1, 4), "PNG");
  });

  it("código errado, cena do mestre ou página de outro site: nada", async () => {
    assert.equal((await fetch(`${link}x`)).status, 404);
    assert.equal((await fetch(link.replace(/[^/]+$/, ""))).status, 404);
    assert.equal((await fetch(`${link}/imagem`, { headers: { origin: "https://exemplo.test" } })).status, 403);
    assert.equal((await fetch(link, { method: "POST" })).status, 401, "o código só abre o desenho");
  });

  it("a versão muda quando a IA muda a cena, e não quando só olha", async () => {
    const version = async () => (await fetch(`${link}/versao`)).text();
    const first = await version();
    await ai.callTool({ name: "view_scene", arguments: { scene: sceneId, image: false } });
    assert.equal(await version(), first);
    const weather = await ai.callTool({ name: "set_weather", arguments: { scene: sceneId, weather: "rain", image: false } });
    assert.ok(!weather.isError, textOf(weather));
    assert.notEqual(await version(), first);
  });

  it("só view_scene desenha na conversa, com uma página que o programa consegue ler", async () => {
    const { tools } = await ai.listTools();
    const drawing = tools.filter((tool) => tool._meta?.ui !== undefined);
    assert.deepEqual(
      drawing.map((tool) => [tool.name, tool._meta?.ui]),
      [["view_scene", { resourceUri: PREVIEW_APP.uri }]],
    );
    const { contents } = await ai.readResource({ uri: PREVIEW_APP.uri });
    assert.equal(contents[0].mimeType, "text/html;profile=mcp-app");
    const html = "text" in contents[0] ? contents[0].text : "";
    assert.ok(!/https?:\/\//.test(html), "nada de fora: a página roda sem rede");
  });

  it("trocar a chave corta também os links", async () => {
    await control.newKey();
    // a conexão guardada pelo fetch acabou de ser cortada: a primeira tentativa pode cair nela
    assert.equal((await fetch(link).catch(() => fetch(link))).status, 404);
  });
});

describe("Plugin do Claude Code", () => {
  const memory = fileMemory(path.join(folder, "plugin", "ia.json"));
  const read = (name: string) => readFileSync(path.join(memory.pluginFolder, name), "utf8");
  const connection = () => {
    const { mcpServers }: { mcpServers: { mesa: { type: string; url: string; headers: { Authorization: string } } } } = JSON.parse(read("plugin/.mcp.json"));
    return mcpServers.mesa;
  };

  it("nasce ao ligar, com o endereço e a chave; trocar a chave regrava", async () => {
    const control = createMcpControl(newTable(), { port: await freePort(), host: "127.0.0.1", key: null, memory });
    const on = await control.setOn(true);
    assert.equal(on.pluginFolder, memory.pluginFolder);
    assert.deepEqual(connection(), { type: "http", url: on.address, headers: { Authorization: `Bearer ${on.key}` } });
    const fresh = await control.newKey();
    assert.equal(connection().headers.Authorization, `Bearer ${fresh.key}`);
    await control.close();
  });

  it("o catálogo aponta para o plugin, e o atalho manda ler o roteiro do app", () => {
    const catalog: { name: string; plugins: { name: string; source: string }[] } = JSON.parse(read(".claude-plugin/marketplace.json"));
    const [entry] = catalog.plugins;
    const plugin: { name: string } = JSON.parse(read(path.join(entry.source, ".claude-plugin/plugin.json")));
    assert.deepEqual([catalog.name, entry.name, plugin.name], [CLAUDE_CODE_PLUGIN, CLAUDE_CODE_PLUGIN, CLAUDE_CODE_PLUGIN]);
    const shortcut = read("plugin/skills/montar-cena/SKILL.md");
    assert.match(shortcut, /^---\n[^]*disable-model-invocation: true\n---\n/);
    assert.match(shortcut, /`guide` com topic `interview`[^]*/);
    assert.ok(shortcut.includes("$ARGUMENTS"));
  });

  it("abrir o app regrava o plugin (versão ou porta nova), mesmo com a conexão desligada", async () => {
    const saved = memory.load();
    assert.ok(saved);
    memory.save({ ...saved, on: false });
    const port = await freePort();
    const control = createMcpControl(newTable(), { port, host: "127.0.0.1", key: null, memory });
    await control.start();
    assert.equal(control.status().on, false);
    assert.equal(connection().url, `http://127.0.0.1:${port}/mcp`);
    await control.close();
  });

  it("sem o app do mestre ou com MCP_KEY, não há plugin: a tela dá o comando com a chave", () => {
    const settings = { port: 3939, host: "127.0.0.1" };
    const withoutApp = createMcpControl(newTable(), { ...settings, key: null }).status();
    const fixed = createMcpControl(newTable(), { ...settings, key: "chave-fixa-de-teste", memory }).status();
    assert.deepEqual([withoutApp.pluginFolder, fixed.pluginFolder], [undefined, undefined]);
    assert.equal(aiSetup("claudeCode", withoutApp, "chave-de-teste-123").how, "terminal");
  });

  it("na tela, os comandos de instalar não levam a chave", () => {
    const setup = aiSetup("claudeCode", { address: "http://127.0.0.1:3939/mcp", pluginFolder: "C:\\Jamal's Tabletop\\claude-code" }, "chave-de-teste-123");
    assert.ok(setup.how === "plugin");
    assert.ok(setup.text.includes('"C:\\Jamal\'s Tabletop\\claude-code"') && !setup.text.includes("chave-de-teste-123"));
    assert.equal(setup.shortcut, "/jamals-tabletop:montar-cena");
  });
});

describe("Extensão do Claude Desktop", () => {
  const packed = path.join(folder, "extensao.mcpb");
  const bridge = path.join(folder, "bridge.cjs");
  const saved = path.join(folder, "ponte.json");
  let files: Record<string, Buffer> = {};

  /** Lê o zip pelo começo de cada arquivo (tamanhos no cabeçalho). */
  function unzip(archive: Buffer): Record<string, Buffer> {
    const found: Record<string, Buffer> = {};
    for (let at = 0; archive.readUInt32LE(at) === 0x04034b50;) {
      const size = archive.readUInt32LE(at + 18);
      const nameEnd = at + 30 + archive.readUInt16LE(at + 26);
      found[archive.toString("ascii", at + 30, nameEnd)] = inflateRawSync(archive.subarray(nameEnd, nameEnd + size));
      at = nameEnd + size;
    }
    return found;
  }

  async function open(): Promise<Client> {
    const client = new Client({ name: "claude-desktop-de-teste", version: "1" }, { versionNegotiation: { mode: "auto" } });
    const environment = { ...process.env, JAMALS_TABLETOP_AI_FILE: saved };
    const env = Object.fromEntries(Object.entries(environment).flatMap(([name, value]) => (value === undefined ? [] : [[name, value]])));
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [bridge], env }));
    return client;
  }

  before(async () => {
    const argv = [...process.argv];
    process.argv[2] = packed;
    await import("../src/mcpb/pack");
    process.argv = argv;
    files = unzip(readFileSync(packed));
    writeFileSync(bridge, files["bridge.js"]);
  });

  it("o zip guarda e devolve o conteúdo", () => {
    const data = Buffer.from("abc".repeat(500));
    assert.deepEqual(unzip(zip([{ name: "a.txt", data }]))["a.txt"], data);
  });

  it("traz manifesto, ponte e ícone, e nenhuma chave", () => {
    assert.deepEqual(Object.keys(files), ["manifest.json", "bridge.js", "icon.png"]);
    const manifest: { server: { entry_point: string } } = JSON.parse(files["manifest.json"].toString());
    assert.equal(manifest.server.entry_point, "bridge.js");
    assert.ok(!files["bridge.js"].includes("chave-usada-so-ao-empacotar"));
  });

  it("abre antes do app, avisa o que falta e passa a funcionar quando o mestre liga", async () => {
    rmSync(saved, { force: true });
    const client = await open();
    const { tools } = await client.listTools();
    assert.ok(tools.some((tool) => tool.name === "create_scene"));
    const closed = await client.callTool({ name: "list_scenes", arguments: {} });
    assert.ok(closed.isError);
    assert.match(textOf(closed), /Configurações > Sua IA/);

    const table = newTable();
    const control = createMcpControl(table, { port: await freePort(), host: "127.0.0.1", key: null, memory: fileMemory(saved) });
    await control.setOn(true);
    const created = await client.callTool({ name: "create_scene", arguments: { name: "Pela ponte", blank: { cols: 20, rows: 12 } } });
    assert.ok(!created.isError, textOf(created));
    assert.ok(created.content.some((part) => part.type === "image"));
    await control.newKey();
    assert.match(textOf(await client.callTool({ name: "list_scenes", arguments: {} })), /Pela ponte/, "a chave nova vale sem reinstalar");
    await control.setOn(false);
    assert.ok((await client.callTool({ name: "list_scenes", arguments: {} })).isError);
    await control.close();
    await client.close();
  });

  it("com o app já aberto, fala o protocolo atual", async () => {
    const control = createMcpControl(newTable(), { port: await freePort(), host: "127.0.0.1", key: null, memory: fileMemory(saved) });
    await control.setOn(true);
    const client = await open();
    assert.ok(!(await client.callTool({ name: "guide", arguments: { topic: "interview" } })).isError);
    await client.close();
    await control.close();
  });
});

describe("Configuração pronta de cada programa", () => {
  it("leva o endereço e a chave; a do Claude Desktop não precisa deles", () => {
    for (const program of AI_PROGRAMS) {
      const setup = aiSetup(program, { address: "http://127.0.0.1:3939/mcp" }, "chave-de-teste-123");
      if (setup.how === "extension") continue;
      assert.ok(setup.text.includes("http://127.0.0.1:3939/mcp") && setup.text.includes("Bearer chave-de-teste-123"), program);
      assert.ok(!hideKey(setup.text, "chave-de-teste-123").includes("chave-de-teste-123"), `${program}: a chave fica escondida na tela`);
      if (setup.how === "file" && setup.file.endsWith(".json")) JSON.parse(setup.text);
    }
  });
});
