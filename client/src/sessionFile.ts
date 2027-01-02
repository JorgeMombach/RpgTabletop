// Salvar a sessão em arquivo (E18) e o controle de "alterações não salvas", usados pelo painel Sessão
// e pelo aviso ao fechar o app do mestre (E12).
import { LIMITS, SESSION_ROUTE, type ActionResult, type ClientState, type SessionExportResult } from "@rpg/shared";
import { localizeError, t } from "./i18n";
import { socket } from "./socket";
import { useApp } from "./store";

/** Versão mais nova que a do app (`desktop/src/newVersion.ts`). */
export interface NewVersion {
  version: string;
  /** A página da versão, com o que mudou. */
  notesUrl: string;
  /** O arquivo do sistema do mestre. */
  downloadUrl: string;
  /** App instalado: ele mesmo baixa e instala ao fechar (`desktop/src/updater.ts`). */
  installsOnClose?: boolean;
}

/** Um salvamento automático do app do mestre (`desktop/src/tableCopies.ts`). */
export interface TableCopy {
  name: string;
  savedAt: string;
  /** Cena em que a mesa estava; vazio = não se sabe. */
  scene: string;
  characters: string[];
}

/** Ponte do app do mestre (Electron, `desktop/src/preload.ts`); `undefined` no navegador. */
export interface DesktopBridge {
  guardClose(onRequest: () => void): void;
  confirmClose(): void;
  saveSession(json: string, fileName: string): Promise<{ ok: boolean }>;
  /** `null` = o salvamento automático falhou. */
  onAutosave(onSaved: (savedAt: string | null) => void): void;
  listCopies(): Promise<{ untouched: boolean; copies: TableCopy[] }>;
  restoreCopy(name: string): Promise<ActionResult>;
  saveCopy(): Promise<boolean>;
  openSoundsFolder(): void;
  focusBigScreen(): void;
  findNewVersion(): Promise<NewVersion | null>;
  /** Só no instalado; `false` = não conseguiu baixar. */
  downloadUpdate(onProgress: (percent: number) => void): Promise<boolean>;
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

/** A hora do último arquivo salvo ou carregado (o "Salvo às…" do painel Sessão) e as cenas dele. */
export function markSaved(at = new Date(), scenes = (useApp.getState().state?.scenes ?? []).map((scene) => scene.id)) {
  useApp.setState({ savedAt: at });
  try {
    sessionStorage.setItem(SAVED_KEY, JSON.stringify({ at: at.toISOString(), scenes }));
  } catch {
    // sem armazenamento: a hora some ao recarregar
  }
}

const SAVED_KEY = "rpg.savedAt";

/** Ao recarregar, a hora do último arquivo volta (B-84), se a mesa ainda é a mesma: tem uma das cenas de então. */
export function restoreSavedAt(state: ClientState) {
  try {
    const { at, scenes } = JSON.parse(sessionStorage.getItem(SAVED_KEY) ?? "{}") as { at?: unknown; scenes?: unknown };
    const savedAt = typeof at === "string" ? new Date(at) : null;
    if (!savedAt || Number.isNaN(savedAt.getTime()) || !Array.isArray(scenes)) return;
    if (state.scenes?.some((scene) => scenes.includes(scene.id))) useApp.setState({ savedAt });
  } catch {
    // guardado estragado: fica sem a hora
  }
}

/** O "Salvar como" do navegador (Chrome e Edge); não está nos tipos do TypeScript. */
interface SaveFilePicker {
  showSaveFilePicker?: (options: {
    suggestedName: string;
    types: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<{ name: string; createWritable: () => Promise<{ write: (content: string) => Promise<void>; close: () => Promise<void> }> }>;
}

/**
 * Grava pelo navegador. Com o "Salvar como" dele dá para saber que a pessoa cancelou (`false`); nos que não têm, ou se
 * ele não puder abrir, é um download comum, que não avisa se foi cancelado.
 */
async function saveInBrowser(name: string, content: string): Promise<string | false> {
  const { showSaveFilePicker } = window as Window & SaveFilePicker;
  if (showSaveFilePicker) {
    try {
      const file = await showSaveFilePicker({ suggestedName: name, types: [{ description: "JSON", accept: { "application/json": [".json"] } }] });
      const writable = await file.createWritable();
      await writable.write(content);
      await writable.close();
      return file.name;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return false;
    }
  }
  download(name, content);
  return name;
}

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Grava um JSON: no app do mestre, pelo "Salvar como" do sistema; no navegador, pelo dele ou como download. `false` se cancelou. */
export async function saveJson(name: string, json: string): Promise<boolean> {
  if (desktop) return (await desktop.saveSession(json, name)).ok;
  return (await saveInBrowser(name, json)) !== false;
}

/**
 * Pede o arquivo ao servidor e grava: no app do mestre, pelo "Salvar como" do sistema; no navegador, pelo dele ou como download.
 * Devolve o nome do arquivo (vazio no app: o "Salvar como" do sistema não conta qual foi) ou `false` se o mestre cancelar. Lança `Error` com mensagem pronta se o servidor recusar ou não responder.
 */
export async function saveSessionFile(): Promise<string | false> {
  let res: SessionExportResult;
  try {
    // perto do limite, a sessão leva dezenas de segundos para chegar
    res = await socket.timeout(120_000).emitWithAck("session:export");
  } catch {
    throw new Error(t("common.noServer"));
  }
  if (!res.ok) throw new Error(localizeError(res));
  const json = JSON.stringify(res.file);
  const name = sessionFileName();
  const saving = desktop ? (await desktop.saveSession(json, name)).ok && "" : await saveInBrowser(name, json);
  if (saving === false) return false;
  // só agora (o arquivo foi gravado) a mesa até essa alteração conta como salva; sem resposta, o aviso continua aceso
  try {
    const saved: ActionResult = await socket.timeout(10_000).emitWithAck("session:saved", res.revision);
    if (saved.ok) markSaved();
  } catch {
    // o arquivo foi gravado; só o servidor não soube
  }
  return saving;
}

/** Com folga para o mestre longe da mesa; o servidor também desiste de um envio nesse tempo. */
const LOAD_TIMEOUT_MS = 300_000;

/** O arquivo cabe no limite de sessão? Conferido antes de ler, para não travar a página com um arquivo enorme. */
export function fitsSession(file: File): boolean {
  return file.size <= LIMITS.sessionFileBytes;
}

/**
 * Troca a mesa pela do arquivo. Por HTTP porque a sessão passa do limite de mensagem do socket. `savedAt`: a hora que o
 * arquivo diz ter. Lança `Error` com mensagem pronta se o servidor recusar ou não responder.
 */
export async function loadSessionFile(file: File, savedAt: Date, gmKey?: string) {
  let result: ActionResult;
  try {
    const response = await fetch(SESSION_ROUTE, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(gmKey && { "x-gm-key": gmKey }) },
      body: file,
      signal: AbortSignal.timeout(LOAD_TIMEOUT_MS),
    });
    result = await response.json();
  } catch {
    throw new Error(t("common.noServer"));
  }
  if (!result.ok) throw new Error(localizeError(result));
  // O servidor já conta a mesa carregada como salva; aqui só a hora. As cenas vêm na resposta, que pode chegar antes do estado.
  markSaved(savedAt, result.ids);
}
