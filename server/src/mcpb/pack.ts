// Monta a extensão do Claude Desktop (B-69): tsx server/src/mcpb/pack.ts <arquivo.mcpb>
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { APP_IDENTITY, APP_VERSION } from "@rpg/shared";
import { startMcp } from "../mcp/listener";
import { Store } from "../store";
import { zip } from "./zip";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const outFile = process.argv[2];
if (!outFile) throw new Error("Diga onde gravar a extensão.");

/** Revisão do protocolo com apresentação (`initialize`), a que a cópia de reserva atende. */
const LEGACY_PROTOCOL = "2025-11-25";
const PACK_KEY = "chave-usada-so-ao-empacotar";

/** As respostas que não dependem da mesa, tiradas do servidor de verdade: a ponte as usa com o app fechado. */
async function snapshot(): Promise<Record<string, unknown>> {
  const mcp = await startMcp({ store: new Store(1), broadcast: () => {} }, { port: 0, host: "127.0.0.1", key: PACK_KEY });
  const ask = async (method: string, params: Record<string, unknown> = {}): Promise<unknown> => {
    const response = await fetch(`http://127.0.0.1:${mcp.port}/mcp`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${PACK_KEY}` },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    const body = await response.text();
    const line = body.startsWith("{") ? body : (body.split(/\r?\n/).find((candidate) => candidate.startsWith("data:")) ?? "").slice(5);
    const answer: { result?: unknown; error?: unknown } = JSON.parse(line);
    if (!answer.result) throw new Error(`${method}: ${JSON.stringify(answer.error)}`);
    return answer.result;
  };
  try {
    return {
      initialize: await ask("initialize", { protocolVersion: LEGACY_PROTOCOL, capabilities: {}, clientInfo: { name: "empacotador", version: "1" } }),
      "tools/list": await ask("tools/list"),
      "resources/list": await ask("resources/list"),
    };
  } finally {
    await mcp.close();
  }
}

const bridge = await build({
  entryPoints: [path.join(here, "bridge.ts")],
  bundle: true,
  write: false,
  platform: "node",
  target: "node18",
  format: "cjs",
  define: { __SNAPSHOT__: JSON.stringify(await snapshot()) },
  legalComments: "none",
  logLevel: "warning",
  // Como o servidor (scripts/compactar.mjs), sem guardar o mapa: a ponte é pequena.
  minify: true,
});

const manifest = {
  manifest_version: "0.3",
  // Nome próprio no DEV: com o mesmo, instalar a extensão dele trocaria a de produção.
  name: APP_IDENTITY.isDev ? "jamals-tabletop-dev" : "jamals-tabletop",
  display_name: APP_IDENTITY.name,
  version: APP_VERSION,
  description: "Monte cenas de RPG de mesa conversando: o Claude desenha o mapa no Jamal's Tabletop aberto neste computador.",
  author: { name: "Jorge Mombach" },
  icon: "icon.png",
  server: { type: "node", entry_point: "bridge.js", mcp_config: { command: "node", args: ["${__dirname}/bridge.js"] } },
  tools_generated: true,
  compatibility: { platforms: ["win32", "darwin", "linux"], runtimes: { node: ">=18.0.0" } },
};

const file = zip([
  { name: "manifest.json", data: Buffer.from(JSON.stringify(manifest, null, 2)) },
  { name: "bridge.js", data: Buffer.from(bridge.outputFiles[0].contents) },
  { name: "icon.png", data: readFileSync(path.join(root, "assets/icon.png")) },
]);
writeFileSync(outFile, file);
console.log(`✓ ${path.basename(outFile)} (${Math.round(file.length / 1024)} KB)`);
