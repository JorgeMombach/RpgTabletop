// Atualização do app instalado no Windows (B-03, fase 5; ADR-36): baixa só com o sim do mestre e instala ao fechar, para
// não derrubar a mesa. O portátil não passa por aqui: ele só avisa (newVersion.ts).
import { app } from "electron";
import { autoUpdater } from "electron-updater";
import fs from "node:fs";
import path from "node:path";
import { APP_IDENTITY } from "@rpg/shared";
import { RELEASE_PAGES, type NewVersion } from "./newVersion";

/** Só o pacote do instalador leva este arquivo, com o endereço das atualizações (scripts/package.mjs). */
export function isInstalled(): boolean {
  return process.platform === "win32" && app.isPackaged && fs.existsSync(path.join(process.resourcesPath, "app-update.yml"));
}

autoUpdater.logger = null;
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;
// O instalador vai inteiro, sem o mapa de blocos que permitiria baixar só a diferença.
autoUpdater.disableDifferentialDownload = true;

/** Sem internet ou sem nada novo: `null`, e o app segue calado. */
export async function findUpdate(): Promise<NewVersion | null> {
  try {
    const check = await autoUpdater.checkForUpdates();
    if (!check?.isUpdateAvailable) return null;
    const { version } = check.updateInfo;
    const notesUrl = `${RELEASE_PAGES}tag/${APP_IDENTITY.isDev ? "instalador-dev" : `v${version}`}`;
    return { version, notesUrl, downloadUrl: notesUrl, installsOnClose: true };
  } catch {
    return null;
  }
}

let download: Promise<unknown> | null = null;

/** Baixa e confere (o SHA-512 vem junto da versão); pedir de novo no meio espera a mesma. Falhou: dá para repetir. */
export async function downloadUpdate(onProgress: (percent: number) => void): Promise<void> {
  const report = ({ percent }: { percent: number }) => onProgress(Math.floor(percent));
  autoUpdater.on("download-progress", report);
  try {
    download ??= autoUpdater.downloadUpdate();
    await download;
  } catch (error) {
    download = null;
    throw error;
  } finally {
    autoUpdater.off("download-progress", report);
  }
}
