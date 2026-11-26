// Salvar a sessão em arquivo (E18) e o controle de "alterações não salvas", usados pelo painel Sessão
// e pelo aviso ao fechar o app do mestre (E12).
import type { ActionResult, ClientState, SessionExportResult } from "@rpg/shared";
import { localizeError, t } from "./i18n";
import { socket } from "./socket";
import { useApp } from "./store";

/** Ponte do app do mestre (Electron, `desktop/src/preload.ts`); `undefined` no navegador. */
export interface DesktopBridge {
  guardClose(onRequest: () => void): void;
  confirmClose(): void;
  saveSession(json: string, fileName: string): Promise<{ ok: boolean }>;
  openSoundsFolder(): void;
}

export const desktop = (window as unknown as { desktop?: DesktopBridge }).desktop;

/** "jamals-tabletop-2026-10-24-2130.json" */
export function sessionFileName(date = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `jamals-tabletop-${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}.json`;
}

/**
 * Há alteração não salva: quem conta é o servidor (toda ação que muda o que vai no arquivo, inclusive terreno, relevo e
 * piso, que não chegam no estado). Jogadores entrando e saindo não contam.
 */
export function isUnsaved(state: ClientState | null): boolean {
  return state?.unsaved ?? false;
}

/** A hora do último arquivo salvo ou carregado (o "Salvo às…" do painel Sessão). */
export function markSaved(at = new Date()) {
  useApp.setState({ savedAt: at });
}

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Grava um JSON: no app do mestre, pelo "Salvar como" do sistema; no navegador, como download. `false` se cancelou. */
export async function saveJson(name: string, json: string): Promise<boolean> {
  if (desktop) return (await desktop.saveSession(json, name)).ok;
  download(name, json);
  return true;
}

/**
 * Pede o arquivo ao servidor e grava: no app do mestre, pelo "Salvar como" do sistema; no navegador, como download.
 * Devolve `false` se o mestre cancelar. Lança `Error` com mensagem pronta se o servidor recusar ou não responder.
 */
export async function saveSessionFile(): Promise<boolean> {
  let res: SessionExportResult;
  try {
    res = await socket.timeout(30_000).emitWithAck("session:export");
  } catch {
    throw new Error(t("common.noServer"));
  }
  if (!res.ok) throw new Error(localizeError(res));
  const json = JSON.stringify(res.file);
  const name = sessionFileName();
  if (desktop) {
    if (!(await desktop.saveSession(json, name)).ok) return false;
  } else {
    download(name, json);
  }
  // só agora (o arquivo foi gravado) a mesa até essa alteração conta como salva; sem resposta, o aviso continua aceso
  try {
    const saved: ActionResult = await socket.timeout(10_000).emitWithAck("session:saved", res.revision);
    if (saved.ok) markSaved();
  } catch {
    // o arquivo foi gravado; só o servidor não soube
  }
  return true;
}
