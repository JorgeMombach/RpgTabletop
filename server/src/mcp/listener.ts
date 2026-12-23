import { createServer, type IncomingMessage } from "node:http";
import { APP_VERSION } from "@rpg/shared";
import { toNodeHandler } from "@modelcontextprotocol/node";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { listenOnce, portOf } from "../listen";
import { sameKey } from "../net";
import { createMcpServer, type McpTable } from "./tools";

export const MCP_PATH = "/mcp";
/** Nomes desta máquina: qualquer outro no cabeçalho `Host` é um site apontando o próprio domínio para cá (DNS rebinding). */
const LOCAL_NAMES: readonly string[] = ["127.0.0.1", "localhost"];

export interface McpOptions {
  port: number;
  host: string;
  /** Chave da IA: só abre o MCP; não é a chave de mestre. */
  key: string;
}

function hostName(header: string | undefined): string | null {
  try {
    return new URL(`http://${header}`).hostname;
  } catch {
    return null;
  }
}

/** O motivo da recusa, ou `null` se o pedido pode passar. O SDK não confere nada disto: tem que ser antes dele. */
function refusal(request: IncomingMessage, key: string): { status: number; error: string } | null {
  // só navegador manda Origin, e nenhum programa de IA é uma página: nem as desta máquina entram
  if (request.headers.origin !== undefined) return { status: 403, error: "Páginas web não acessam o MCP." };
  if (!LOCAL_NAMES.includes(hostName(request.headers.host) ?? "")) return { status: 403, error: "Use o endereço 127.0.0.1." };
  const [scheme, token] = (request.headers.authorization ?? "").split(" ");
  if (scheme.toLowerCase() !== "bearer" || !sameKey(token, key)) return { status: 401, error: "Chave da IA ausente ou errada." };
  if (new URL(request.url ?? "/", "http://localhost").pathname !== MCP_PATH) return { status: 404, error: `O MCP fica em ${MCP_PATH}.` };
  return null;
}

/**
 * Porta do MCP (ADR-29): separada da do jogo e só desta máquina, com porta fixa, porque a configuração do programa de
 * IA aponta para ela. Ocupada, rejeita; não pula para a seguinte.
 */
export async function startMcp(table: McpTable, options: McpOptions): Promise<{ port: number; close: () => Promise<void> }> {
  const handler = createMcpHandler(() => createMcpServer(table, APP_VERSION));
  const respond = toNodeHandler(handler);
  const httpServer = createServer((request, response) => {
    const refused = refusal(request, options.key);
    if (refused) {
      response.writeHead(refused.status, { "content-type": "application/json; charset=utf-8" });
      response.end(JSON.stringify({ error: refused.error }));
      return;
    }
    respond(request, response).catch((err: unknown) => {
      console.error("[mcp]", err);
      if (!response.headersSent) response.writeHead(500);
      response.end();
    });
  });
  await listenOnce(httpServer, options.port, options.host);
  return {
    port: portOf(httpServer),
    close: async () => {
      await handler.close();
      httpServer.closeAllConnections();
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    },
  };
}
