// O arquivo das configurações do mestre (`configuracoes.json`, na pasta do app).
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parsePreferences, type Preferences } from "./preferences";

/** Arquivo ausente ou estragado = nada guardado: a mesa abre com o que o navegador tem, e a próxima mudança o refaz. */
export function readPreferences(file: string): Preferences {
  try {
    return parsePreferences(JSON.parse(readFileSync(file, "utf8")));
  } catch {
    return {};
  }
}

/** Grava ao lado e troca: se o computador desligar no meio, sobra o arquivo anterior inteiro. */
export function writePreferences(file: string, preferences: Preferences): void {
  mkdirSync(path.dirname(file), { recursive: true });
  const temporaryFile = `${file}.novo`;
  writeFileSync(temporaryFile, JSON.stringify(preferences, null, 2), "utf8");
  renameSync(temporaryFile, file);
}
