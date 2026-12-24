import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { isMcpKey } from "../config";
import { writePlugin } from "./plugin";

/** O que o app do mestre lembra da IA entre aberturas (exceção ao ADR-04, anotada na ADR-29): nada da partida. */
export interface McpSaved {
  key: string;
  on: boolean;
  /** Para a extensão do Claude Desktop, que lê este arquivo (`mcpb/bridge.ts`), saber onde bater. */
  port: number;
}

export interface McpMemory {
  load: () => McpSaved | null;
  save: (saved: McpSaved) => void;
  /** Onde fica o plugin do Claude Code, regravado a cada `save`. */
  pluginFolder: string;
}

export function parseMcpSaved(raw: string): McpSaved | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null || !("key" in data) || !("on" in data) || !("port" in data)) return null;
  const { key, on, port } = data;
  if (typeof key !== "string" || !isMcpKey(key) || typeof on !== "boolean" || typeof port !== "number" || !Number.isInteger(port)) return null;
  return { key, on, port };
}

/** Guarda num arquivo só do usuário. Arquivo ausente ou estragado = nunca ligou. */
export function fileMemory(file: string): McpMemory {
  const pluginFolder = join(dirname(file), "claude-code");
  return {
    pluginFolder,
    load: () => {
      try {
        return parseMcpSaved(readFileSync(file, "utf8"));
      } catch {
        return null;
      }
    },
    save: (saved) => {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, JSON.stringify(saved), { encoding: "utf8", mode: 0o600 });
      writePlugin(pluginFolder, saved);
    },
  };
}
