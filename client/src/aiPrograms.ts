// Como conectar cada programa de IA ao MCP do app (tela Conectar uma IA, B-69). Só texto: nada aqui mexe no programa.

import { CLAUDE_CODE_PLUGIN, type McpStatus } from "@rpg/shared";

export const AI_PROGRAMS = ["claudeDesktop", "claudeCode", "codex", "vscode", "cursor", "gemini", "other"] as const;
export type AiProgram = (typeof AI_PROGRAMS)[number];

/** Nome do produto; `null` = "Outro", que se traduz. */
export const AI_PROGRAM_NAME: Record<AiProgram, string | null> = {
  claudeDesktop: "Claude Desktop",
  claudeCode: "Claude Code",
  codex: "Codex / ChatGPT",
  vscode: "VS Code (Copilot)",
  cursor: "Cursor",
  gemini: "Gemini CLI",
  other: null,
};

/** Onde fica a extensão do Claude Desktop, gerada no build (`server/src/mcpb/pack.ts`). */
export const EXTENSION_FILE = "jamals-tabletop.mcpb";

/** Nome do servidor na configuração do programa. */
const SERVER_NAME = "jamals-tabletop";

export type AiSetup =
  | { how: "extension" }
  | { how: "terminal"; text: string }
  /** `shortcut`: o que se digita no Claude Code depois de instalar. */
  | { how: "plugin"; text: string; shortcut: string }
  /** `file`: o arquivo de configuração do programa, como o manual dele chama. */
  | { how: "file"; file: string; text: string }
  | { how: "other"; text: string };

/** O texto como aparece na tela: *Copiar* leva a chave de verdade. */
export const hideKey = (text: string, key: string) => text.replaceAll(key, "•".repeat(12));

const json = (value: unknown) => JSON.stringify(value, null, 2);

export function aiSetup(program: AiProgram, { address, pluginFolder }: Pick<McpStatus, "address" | "pluginFolder">, key: string): AiSetup {
  const headers = { Authorization: `Bearer ${key}` };
  switch (program) {
    case "claudeDesktop":
      return { how: "extension" };
    case "claudeCode":
      // no app do mestre a chave já está na pasta do plugin: nada a copiar nem a refazer quando ela troca
      if (pluginFolder) {
        return {
          how: "plugin",
          text: `claude plugin marketplace add "${pluginFolder}"\nclaude plugin install ${CLAUDE_CODE_PLUGIN}@${CLAUDE_CODE_PLUGIN}`,
          shortcut: `/${CLAUDE_CODE_PLUGIN}:montar-cena`,
        };
      }
      return {
        how: "terminal",
        text: `claude mcp add --scope user --transport http ${SERVER_NAME} ${address} --header "Authorization: ${headers.Authorization}"`,
      };
    case "codex":
      return {
        how: "file",
        file: "~/.codex/config.toml",
        text: `[mcp_servers.${SERVER_NAME}]\nurl = "${address}"\nhttp_headers = { Authorization = "${headers.Authorization}" }`,
      };
    case "vscode":
      return { how: "file", file: "mcp.json", text: json({ servers: { [SERVER_NAME]: { type: "http", url: address, headers } } }) };
    case "cursor":
      return { how: "file", file: "~/.cursor/mcp.json", text: json({ mcpServers: { [SERVER_NAME]: { url: address, headers } } }) };
    case "gemini":
      return { how: "file", file: "~/.gemini/settings.json", text: json({ mcpServers: { [SERVER_NAME]: { httpUrl: address, headers } } }) };
    case "other":
      return { how: "other", text: `${address}\nAuthorization: ${headers.Authorization}` };
  }
}
