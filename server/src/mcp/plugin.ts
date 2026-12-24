import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { APP_VERSION, CLAUDE_CODE_PLUGIN } from "@rpg/shared";
import type { McpSaved } from "./memory";

/**
 * Plugin do Claude Code (B-69): a conexão e o atalho de montar cena. O app do mestre grava a pasta ao lado do `ia.json`
 * e o Claude Code a usa no próprio lugar, sem cópia: chave trocada e versão nova do app valem sem reinstalar. O roteiro
 * de verdade continua em `guide.ts`, que serve a qualquer programa.
 */

const DESCRIPTION = "Monte cenas de RPG de mesa conversando: o Claude desenha o mapa no Jamal's Tabletop aberto neste computador.";
const AUTHOR = { name: "Jorge Mombach" };

const SKILL = `---
description: Monta uma cena de batalha no Jamal's Tabletop a partir de uma descrição ou de uma imagem.
argument-hint: "[como é a cena]"
disable-model-invocation: true
---

Monte uma cena no Jamal's Tabletop com as ferramentas do servidor MCP \`mesa\`, deste plugin.

Pedido do mestre: $ARGUMENTS

1. Se as ferramentas não estiverem disponíveis ou a conexão falhar, não monte nada de outro jeito. Peça ao mestre para abrir o app, ligar a conexão em Configurações > Conectar uma IA e reconectar o servidor em \`/mcp\`. Se ele trocou a chave, é \`/reload-plugins\`.
2. Leia \`guide\` com topic \`interview\` e siga o roteiro.
3. Se o pedido estiver vazio e não houver imagem anexada, comece perguntando como é a cena.
`;

/** Os arquivos do plugin e do catálogo de um item só que o Claude Code exige para instalar. */
export function pluginFiles({ key, port }: Pick<McpSaved, "key" | "port">): Record<string, string> {
  const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
  return {
    ".claude-plugin/marketplace.json": json({
      name: CLAUDE_CODE_PLUGIN,
      description: DESCRIPTION,
      owner: AUTHOR,
      plugins: [{ name: CLAUDE_CODE_PLUGIN, source: "./plugin", description: DESCRIPTION }],
    }),
    "plugin/.claude-plugin/plugin.json": json({
      name: CLAUDE_CODE_PLUGIN,
      displayName: "Jamal's Tabletop",
      version: APP_VERSION,
      description: DESCRIPTION,
      author: AUTHOR,
    }),
    "plugin/.mcp.json": json({
      mcpServers: { mesa: { type: "http", url: `http://127.0.0.1:${port}/mcp`, headers: { Authorization: `Bearer ${key}` } } },
    }),
    "plugin/skills/montar-cena/SKILL.md": SKILL,
  };
}

/** Leva a chave: arquivos só do usuário, como o `ia.json`. */
export function writePlugin(folder: string, saved: McpSaved) {
  for (const [name, content] of Object.entries(pluginFiles(saved))) {
    const file = join(folder, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content, { encoding: "utf8", mode: 0o600 });
  }
}
