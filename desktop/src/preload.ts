// Ponte entre a mesa (página) e o app do mestre (ADR-18). Só o que a página precisa, nada mais.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import type { ActionResult } from "@rpg/shared";
import type { NewVersion } from "./newVersion";
import type { TableCopy } from "./tableCopies";
import { collectPreferences, parsePreferences, restorePreferences } from "./preferences";

/** De quanto em quanto tempo ver se alguma configuração mudou: se o app cair, perde-se no máximo isto. */
const PREFERENCES_CHECK_MS = 2000;

/**
 * Configurações do mestre num arquivo do app (B-03): repostas antes de a mesa abrir (o preload roda antes da página, e o
 * tema não pisca) e gravadas quando mudam. A página não participa. O log e o telão dividem o localStorage com a mesa.
 */
function keepPreferences() {
  let saved = parsePreferences(ipcRenderer.sendSync("read-preferences"));
  restorePreferences(saved, localStorage);
  const save = () => {
    const current = collectPreferences(saved, localStorage);
    if (JSON.stringify(current) === JSON.stringify(saved)) return;
    saved = current;
    // Espera a gravação: ao fechar a janela, uma mensagem solta poderia se perder.
    ipcRenderer.sendSync("write-preferences", current);
  };
  setInterval(save, PREFERENCES_CHECK_MS);
  // Ao fechar a janela, o `pagehide` não chega a falar com o app; o `beforeunload` chega.
  window.addEventListener("beforeunload", save);
}

if (location.protocol.startsWith("http") && !new URLSearchParams(location.search).has("janela")) keepPreferences();

contextBridge.exposeInMainWorld("desktop", {
  /** A mesa decide o fechamento: `onRequest` roda quando o mestre fecha a janela. */
  guardClose(onRequest: () => void) {
    ipcRenderer.removeAllListeners("close-requested");
    ipcRenderer.on("close-requested", () => onRequest());
    ipcRenderer.send("close-guard");
  },
  confirmClose() {
    ipcRenderer.send("close-confirmed");
  },
  /** "Salvar como" do sistema, na pasta de sessões; `ok: false` se o mestre cancelar. */
  saveSession(json: string, fileName: string): Promise<{ ok: boolean }> {
    return ipcRenderer.invoke("save-session", json, fileName);
  },
  /** Salvamento automático (B-73): a hora do último, ou `null` se falhou. */
  onAutosave(onSaved: (savedAt: string | null) => void) {
    ipcRenderer.removeAllListeners("autosaved");
    ipcRenderer.on("autosaved", (_event, savedAt: string | null) => onSaved(savedAt));
  },
  /** `untouched`: ninguém mexeu na mesa desde que o app abriu. */
  listCopies(): Promise<{ untouched: boolean; copies: TableCopy[] }> {
    return ipcRenderer.invoke("list-copies");
  },
  restoreCopy(name: string): Promise<ActionResult> {
    return ipcRenderer.invoke("restore-copy", name);
  },
  /** Salva agora, para fechar; `false` = não conseguiu. */
  saveCopy(): Promise<boolean> {
    return ipcRenderer.invoke("save-copy");
  },
  /** Versão mais nova que a deste app, no repositório dos downloads; `null` = nenhuma, ou sem internet. */
  findNewVersion(): Promise<NewVersion | null> {
    return ipcRenderer.invoke("find-new-version");
  },
  /** Baixa a atualização do app instalado, que entra ao fechar; `false` = não conseguiu. */
  async downloadUpdate(onProgress: (percent: number) => void): Promise<boolean> {
    const report = (_event: IpcRendererEvent, percent: number) => onProgress(percent);
    ipcRenderer.on("update-progress", report);
    try {
      return await ipcRenderer.invoke("download-update");
    } finally {
      ipcRenderer.off("update-progress", report);
    }
  },
  retry() {
    ipcRenderer.send("retry");
  },
  /** Abre a pasta de sons do mestre no explorador de arquivos (E25). */
  openSoundsFolder() {
    ipcRenderer.send("open-sounds-folder");
  },
  /** Traz o telão já aberto para a frente (B-94): no Electron, o `focus()` da página não ativa a outra janela. */
  focusBigScreen() {
    ipcRenderer.send("focus-big-screen");
  },
});
