import { randomBytes } from "node:crypto";
import type { McpStatus } from "@rpg/shared";
import { failure } from "../actions/apply";
import { ActionError, fail } from "../validate";
import { MCP_PATH, startMcp, type RunningMcp } from "./listener";
import type { McpMemory } from "./memory";
import type { McpTable } from "./tools";

export interface McpSettings {
  port: number;
  host: string;
  /** Chave fixa, de `MCP_KEY`: já liga ao abrir e não troca pela tela. */
  key: string | null;
  /** Onde lembrar a chave (app do mestre); sem ela, vale até fechar o servidor. */
  memory?: McpMemory;
}

export interface McpControl {
  /** Ao abrir o servidor: liga se já estava ligado. Não rejeita: o motivo fica em `status().problem`. */
  start: () => Promise<void>;
  status: () => McpStatus;
  setOn: (on: boolean) => Promise<McpStatus>;
  newKey: () => Promise<McpStatus>;
  close: () => Promise<void>;
}

const createKey = () => randomBytes(24).toString("base64url");

/** Liga, desliga e troca a chave do MCP (tela *Conectar uma IA*, ADR-29). Um pedido por vez, na ordem em que chegam. */
export function createMcpControl(table: McpTable, settings: McpSettings): McpControl {
  const saved = settings.memory?.load() ?? null;
  let key = settings.key ?? saved?.key ?? null;
  let running: RunningMcp | null = null;
  let problem: ActionError | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  const inTurn = <Result>(run: () => Promise<Result>): Promise<Result> => {
    const turn = queue.then(run);
    queue = turn.catch(() => {});
    return turn;
  };

  function status(): McpStatus {
    return {
      on: running !== null,
      address: `http://127.0.0.1:${running?.port ?? settings.port}${MCP_PATH}`,
      key: running && key,
      fixedKey: settings.key !== null,
      kept: settings.memory !== undefined,
      ...(settings.memory && settings.key === null && { pluginFolder: settings.memory.pluginFolder }),
      ...(problem && { problem: failure(problem) }),
    };
  }

  function remember(on: boolean) {
    if (settings.key !== null || !key) return;
    try {
      settings.memory?.save({ key, on, port: settings.port });
    } catch (err) {
      console.error("[mcp] não deu para guardar a chave da IA:", err);
    }
  }

  async function open() {
    if (running) return;
    key ??= createKey();
    try {
      running = await startMcp(table, { port: settings.port, host: settings.host, key });
    } catch (err) {
      console.error("[mcp]", err);
      fail("A porta {port}, usada para falar com a IA, não abriu. Feche o outro programa que a usa e ligue de novo.", { port: settings.port });
    }
    problem = null;
  }

  async function shut() {
    await running?.close();
    running = null;
    problem = null;
  }

  return {
    start: () =>
      inTurn(async () => {
        // o plugin acompanha a versão do app e a porta de agora
        if (saved) remember(saved.on);
        if (settings.key === null && !saved?.on) return;
        await open().catch((err: unknown) => {
          if (!(err instanceof ActionError)) throw err;
          problem = err;
        });
      }),
    status,
    setOn: (on) =>
      inTurn(async () => {
        await (on ? open() : shut());
        remember(on);
        return status();
      }),
    newKey: () =>
      inTurn(async () => {
        if (settings.key !== null) fail("Esta chave vem da configuração do servidor (MCP_KEY): troque lá.");
        const wasOn = running !== null;
        await shut();
        key = createKey();
        // antes de abrir: se a porta falhar, a chave antiga não pode voltar na próxima vez
        remember(wasOn);
        if (wasOn) await open();
        return status();
      }),
    close: () => inTurn(shut),
  };
}
