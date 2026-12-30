import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
// Direto do arquivo: pelo `@rpg/shared` o catálogo inteiro viria junto na extensão.
import { APP_IDENTITY } from "../../../shared/src/version";
import { parseMcpSaved } from "../mcp/memory";

/**
 * Extensão do Claude Desktop (.mcpb, B-69): ele só conversa com um programa por entrada e saída de texto, e o app escuta
 * numa porta local. Esta ponte repassa uma coisa para a outra. Roda no Node que vem com o Claude Desktop, então usa só
 * o que o Node tem.
 *
 * O Claude Desktop costuma abrir antes do app. Para a extensão não ficar como quebrada até ele reiniciar, a apresentação
 * e as listas têm uma cópia de reserva, gravada ao empacotar; só montar cena é que precisa do app aberto.
 */

/** Respostas de reserva, por método (`pack.ts`). Fora do pacote, nenhuma. */
declare const __SNAPSHOT__: Record<string, unknown> | undefined;
const SNAPSHOT: Record<string, unknown> = typeof __SNAPSHOT__ === "undefined" ? {} : __SNAPSHOT__;

const PROTOCOL_VERSION_META = "io.modelcontextprotocol/protocolVersion";
const CLOSED = "O Jamal's Tabletop não respondeu. Peça ao mestre para abrir o app e ligar a conexão em Configurações > Sua IA; depois tente de novo.";
const METHOD_NOT_FOUND = -32601;
const NOT_CONNECTED = -32000;

interface RpcMessage {
  id?: string | number;
  method?: string;
  params?: Record<string, unknown>;
}

/** Onde o app do mestre guarda a chave: a pasta do Electron (`userData`) em cada sistema. */
function savedFile(): string {
  if (process.env.JAMALS_TABLETOP_AI_FILE) return process.env.JAMALS_TABLETOP_AI_FILE;
  const base =
    process.platform === "win32"
      ? (process.env.APPDATA ?? join(homedir(), "AppData", "Roaming"))
      : process.platform === "darwin"
        ? join(homedir(), "Library", "Application Support")
        : (process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config"));
  return join(base, APP_IDENTITY.name, "ia.json");
}

/** A cada pedido: o mestre pode ter ligado, desligado ou trocado a chave agora mesmo. */
function readSaved() {
  try {
    return parseMcpSaved(readFileSync(savedFile(), "utf8"));
  } catch {
    return null;
  }
}

const write = (line: string) => process.stdout.write(`${line}\n`);

/** Cabeçalhos que o protocolo tira da própria mensagem (revisão 2026-07-28); as anteriores só usam a versão combinada. */
let agreedVersion: string | null = null;
function protocolHeaders({ method, params }: RpcMessage): Record<string, string> {
  const meta = params?._meta;
  const claimed = typeof meta === "object" && meta !== null && PROTOCOL_VERSION_META in meta ? meta[PROTOCOL_VERSION_META] : undefined;
  if (typeof claimed !== "string" || !method) return agreedVersion ? { "mcp-protocol-version": agreedVersion } : {};
  const name = params?.name ?? params?.uri;
  return { "mcp-protocol-version": claimed, "mcp-method": method, ...(typeof name === "string" && { "mcp-name": name }) };
}

/** Uma linha por mensagem, na ordem em que chegam: a resposta pode vir inteira (JSON) ou em eventos (SSE). */
async function relayBody(response: Response) {
  if (!response.headers.get("content-type")?.includes("text/event-stream")) {
    const body = (await response.text()).trim();
    if (body) write(JSON.stringify(JSON.parse(body)));
    return;
  }
  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let pending = "";
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    pending += decoder.decode(part.value, { stream: true });
    const events = pending.split(/\r?\n\r?\n/);
    pending = events.pop() ?? "";
    for (const event of events) {
      const data = event
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim())
        .join("");
      if (data) write(JSON.stringify(JSON.parse(data)));
    }
  }
}

/** Repassa ao app. `false` = app fechado, conexão desligada ou chave recusada. */
async function forward(message: RpcMessage): Promise<boolean> {
  const saved = readSaved();
  if (!saved?.on) return false;
  let response: Response;
  try {
    response = await fetch(`http://127.0.0.1:${saved.port}/mcp`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        authorization: `Bearer ${saved.key}`,
        ...protocolHeaders(message),
      },
      body: JSON.stringify(message),
    });
  } catch {
    return false;
  }
  if (response.status === 401 || response.status === 403) return false;
  await relayBody(response);
  return true;
}

/** Sem o app: a cópia de reserva, ou o aviso para o mestre abrir o app. */
function answerAlone({ id, method, params }: RpcMessage) {
  if (id === undefined || !method) return;
  const reply = (outcome: Record<string, unknown>) => write(JSON.stringify({ jsonrpc: "2.0", id, ...outcome }));
  const kept = SNAPSHOT[method];
  if (method === "initialize" && typeof kept === "object") return reply({ result: { ...kept, protocolVersion: params?.protocolVersion } });
  if (kept !== undefined) return reply({ result: kept });
  if (method === "ping") return reply({ result: {} });
  if (method === "tools/call") return reply({ result: { content: [{ type: "text", text: CLOSED }], isError: true } });
  // `server/discover` cai aqui: o programa então usa a apresentação antiga, que tem cópia
  if (method === "server/discover") return reply({ error: { code: METHOD_NOT_FOUND, message: "Method not found" } });
  reply({ error: { code: NOT_CONNECTED, message: CLOSED } });
}

createInterface({ input: process.stdin }).on("line", (line) => {
  if (!line.trim()) return;
  let message: RpcMessage;
  try {
    message = JSON.parse(line);
  } catch {
    return;
  }
  if (message.method === "initialize" && typeof message.params?.protocolVersion === "string") agreedVersion = message.params.protocolVersion;
  forward(message)
    .then((sent) => {
      if (!sent) answerAlone(message);
    })
    .catch((err: unknown) => {
      // a saída de texto é do protocolo: diagnóstico só no canal de erro
      console.error(err);
      answerAlone(message);
    });
});
