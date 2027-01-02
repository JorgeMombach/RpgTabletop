// App do mestre (ADR-18): o servidor da sessão roda aqui dentro e a janela mostra a mesa em localhost.
// Jogadores continuam entrando pelo navegador. `--server-only` sobe sem janela (teste de fumaça da CI).
import { app, BrowserWindow, crashReporter, dialog, ipcMain, Menu, shell } from "electron";
import fs from "node:fs";
import path from "node:path";
import { APP_IDENTITY, APP_VERSION, type ActionResult } from "@rpg/shared";
import { ConfigError, HELP, parseConfig, type Config } from "../../server/src/config";
import { fileMemory } from "../../server/src/mcp/memory";
import { startServer, type RunningServer } from "../../server/src/start";
import { findNewVersion } from "./newVersion";
import { parsePreferences } from "./preferences";
import { readPreferences, writePreferences } from "./preferencesFile";
import { copyRegularly, TableCopies } from "./tableCopies";
import { downloadUpdate, findUpdate, isInstalled } from "./updater";

const args = process.argv.slice(app.isPackaged ? 1 : 2);
const serverOnly = args.includes("--server-only");

let server: RunningServer | null = null;
let win: BrowserWindow | null = null;
/** Salvamento automático (B-73): nasce com a mesa. */
let copies: TableCopies | null = null;
let copying: { stop: () => void } | null = null;
/** A mesa (não a tela de abertura) registrou quem decide o fechamento: ver `close` abaixo. */
let rendererGuardsClose = false;
let allowClose = false;
/** Quando a janela caiu e foi recarregada (para não recarregar em ciclo se ela cair de novo logo ao abrir). */
const recentReloads: number[] = [];
/** Até 3 recargas por minuto; passou disso, a tela de abertura mostra o erro. */
const RELOAD_LIMIT = 3;
const RELOAD_WINDOW_MS = 60_000;

/**
 * Registro local de falhas (docs/design/desempenho.md; exceção anotada na ADR-04): uma linha por falha, com data,
 * versão, motivo e a memória do app, na pasta do app. Nada da partida vai para o disco nem sai do computador.
 */
function logCrash(what: string) {
  try {
    // tudo aqui dentro: o registro é chamado também pelo vigia de erros do processo principal, e um erro dele mesmo
    // (app ainda abrindo, sem disco) não pode voltar para lá
    const memoryMb = Math.round(app.getAppMetrics().reduce((sum, metric) => sum + metric.memory.workingSetSize, 0) / 1024);
    const line = `${new Date().toISOString()} v${APP_VERSION} ${what} (memória do app: ${memoryMb} MB)\n`;
    fs.mkdirSync(app.getPath("userData"), { recursive: true });
    fs.appendFileSync(path.join(app.getPath("userData"), "falhas.log"), line, "utf8");
  } catch {
    // sem disco ou sem permissão: o registro não derruba nada
  }
}

/** O erro e por onde ele passou, numa linha só; `npm run traduzir-erro` mostra o arquivo e a linha do código. */
function errorTrail(error: Error): string {
  return (error.stack ?? error.message).replace(/\s*\n\s*/g, " | ");
}

/** O front compilado: dentro do pacote fica em `app.asar/public` (ver scripts/package.mjs); em dev, em `dist/public` da raiz. */
function clientDir(): string {
  return app.isPackaged ? path.join(app.getAppPath(), "public") : path.resolve(__dirname, "../../dist/public");
}

function readConfig(): Config {
  const config = parseConfig(args, process.env);
  // Só o servidor desta máquina: o mestre já está na janela, não abre navegador.
  // Sons do mestre (E25): por padrão, uma pasta ao lado das sessões salvas.
  return { ...config, openBrowser: false, dev: false, soundsDir: config.soundsDir ?? soundsDir() };
}

function soundsDir(): string {
  return path.join(sessionsDir(), "Sons");
}

async function bootServer(): Promise<RunningServer> {
  server ??= await startServer(readConfig(), clientDir(), fileMemory(path.join(app.getPath("userData"), "ia.json")));
  return server;
}

/**
 * Endereço da própria mesa (o servidor desta máquina). Compara a origem, não o começo do texto: com a mesa na
 * `:3000`, `http://localhost:30001` também começa com `http://localhost:3000`.
 */
function isTableUrl(url: string): boolean {
  if (!server) return false;
  try {
    return new URL(url).origin === new URL(server.local).origin;
  } catch {
    return false;
  }
}

/** O `?janela=` de uma janela da mesa (`log`, `telao`); `null` = a principal ou outro endereço. */
function tableWindow(url: string): string | null {
  return isTableUrl(url) ? new URL(url).searchParams.get("janela") : null;
}

function splash(error?: string) {
  const query = { name: APP_IDENTITY.name, ...(APP_IDENTITY.isDev && { version: APP_IDENTITY.versionLabel }), ...(error && { error }) };
  void win?.loadFile(path.join(__dirname, "splash.html"), { query });
}

async function openTable() {
  rendererGuardsClose = false;
  splash();
  try {
    const running = await bootServer();
    copies ??= new TableCopies(copiesDir(), running.table);
    copying ??= copyRegularly(copies, { saved: (at) => win?.webContents.send("autosaved", at.toISOString()), failed: autosaveFailed });
    await win?.loadURL(running.local);
  } catch (err) {
    splash(err instanceof ConfigError ? `${err.message}\n${HELP}` : (err as Error).message);
  }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    // Mesmo tamanho mínimo da tela do app (LAYOUT em client/src/components/ColumnResizer.tsx).
    minWidth: 1024,
    minHeight: 640,
    backgroundColor: "#141218",
    title: APP_IDENTITY.name,
    show: false,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true },
  });
  win.once("ready-to-show", () => win?.show());

  // Links externos (ex.: ajuda) abrem no navegador; a janela só navega dentro da mesa.
  // Exceção: o log de rolagens e o telão (B-94) em janela própria (para arrastar a outro monitor), que são a própria mesa.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (["log", "telao"].includes(tableWindow(url) ?? "")) {
      return {
        action: "allow",
        overrideBrowserWindowOptions: { minWidth: 280, minHeight: 240, backgroundColor: "#141218", autoHideMenuBar: true },
      };
    }
    if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("did-create-window", (child) => {
    // Essa janela não abre outras nem navega para fora da mesa. Dentro da mesa, sim (B-55): o Electron avisa
    // `will-navigate` também do primeiro carregamento dela (`/?janela=log`), e barrar tudo deixava a janela vazia.
    child.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    child.webContents.on("will-navigate", (event, url) => {
      if (!isTableUrl(url)) event.preventDefault();
    });
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (server && !isTableUrl(url)) event.preventDefault();
  });
  // A janela caiu (memória, placa de vídeo…): o jogo continua no servidor, aqui no processo principal, então
  // recarregar a mesa devolve tudo (o mestre segue mestre pelo localhost).
  win.webContents.on("render-process-gone", (_event, details) => {
    logCrash(`a janela caiu: ${details.reason} (código ${details.exitCode})`);
    if (details.reason === "clean-exit") return;
    const now = Date.now();
    while (recentReloads.length > 0 && now - recentReloads[0] > RELOAD_WINDOW_MS) recentReloads.shift();
    if (recentReloads.length >= RELOAD_LIMIT) {
      splash("A mesa caiu várias vezes seguidas. O jogo continua aberto: clique em Tentar de novo. O registro está em falhas.log, na pasta do app.");
      return;
    }
    recentReloads.push(now);
    void openTable();
  });
  win.webContents.on("did-start-navigation", (_e, _url, isInPlace, isMainFrame) => {
    if (isMainFrame && !isInPlace) rendererGuardsClose = false;
  });

  // Botão *Salvar* (topo e menu do jogo): sugere a pasta de sessões salvas.
  win.webContents.session.on("will-download", (_e, item) => {
    item.setSaveDialogOptions({ defaultPath: path.join(sessionsDir(), item.getFilename()) });
  });

  // Fechar: quem decide é a mesa (alterações não salvas → modal "Salvar e sair"). Na tela de abertura, fecha direto.
  win.on("close", (event) => {
    if (allowClose || !rendererGuardsClose) return;
    event.preventDefault();
    win?.webContents.send("close-requested");
  });
  win.on("closed", () => {
    win = null;
    // Fechou a mesa: a janela do log e o telão vão junto (senão o app ficaria aberto só com eles).
    for (const other of BrowserWindow.getAllWindows()) other.close();
  });

  void openTable();
}

function sessionsDir(): string {
  return path.join(app.getPath("documents"), APP_IDENTITY.name);
}

/** Salvamento automático: longe dos arquivos do mestre, para ninguém confundir um com o outro. */
function copiesDir(): string {
  return path.join(app.getPath("userData"), "copias");
}

/** Configurações do mestre (preload.ts). O Electron exige uma resposta às mensagens que esperam por ela. */
function preferencesFile(): string {
  return path.join(app.getPath("userData"), "configuracoes.json");
}
ipcMain.on("read-preferences", (event) => (event.returnValue = readPreferences(preferencesFile())));
ipcMain.on("write-preferences", (event, preferences: unknown) => {
  try {
    writePreferences(preferencesFile(), parsePreferences(preferences));
  } catch (error) {
    logCrash(`não gravou as configurações: ${(error as Error).message}`);
  }
  event.returnValue = true;
});

ipcMain.handle("find-new-version", () => (isInstalled() ? findUpdate() : findNewVersion(APP_VERSION, process.platform)));
ipcMain.handle("download-update", async (event) => {
  try {
    await downloadUpdate((percent) => {
      if (!event.sender.isDestroyed()) event.sender.send("update-progress", percent);
    });
    return true;
  } catch (error) {
    logCrash(`não baixou a atualização: ${(error as Error).message.split("\n")[0]}`);
    return false;
  }
});
function autosaveFailed(error: Error) {
  logCrash(`não salvou a mesa sozinho: ${error.message}`);
  win?.webContents.send("autosaved", null);
}
ipcMain.handle("list-copies", async () => ({ untouched: server?.table.revision() === 0, copies: (await copies?.list()) ?? [] }));
ipcMain.handle("restore-copy", async (_event, name: unknown): Promise<ActionResult> => {
  try {
    return (await copies?.restore(String(name))) ?? { ok: false, error: "Arquivo inválido." };
  } catch (error) {
    logCrash(`não abriu o salvamento automático: ${(error as Error).message}`);
    return { ok: false, error: "Arquivo inválido." };
  }
});
// Ao fechar: `false` = não conseguiu, e a mesa pergunta se o mestre quer salvar num arquivo.
ipcMain.handle("save-copy", async () => {
  try {
    await copies?.save();
    return true;
  } catch (error) {
    autosaveFailed(error as Error);
    return false;
  }
});
ipcMain.on("close-guard", () => (rendererGuardsClose = true));
ipcMain.on("close-confirmed", () => {
  allowClose = true;
  win?.close();
});
ipcMain.on("focus-big-screen", () => {
  for (const other of BrowserWindow.getAllWindows()) {
    if (tableWindow(other.webContents.getURL()) !== "telao") continue;
    if (other.isMinimized()) other.restore();
    other.focus();
  }
});
ipcMain.on("retry", () => void openTable());
// Abre a pasta de sons no explorador de arquivos (criando, se ainda não existir).
ipcMain.on("open-sounds-folder", () => {
  const dir = readConfig().soundsDir ?? soundsDir();
  fs.mkdirSync(dir, { recursive: true });
  void shell.openPath(dir);
});
ipcMain.handle("save-session", async (_e, json: unknown, fileName: unknown) => {
  if (typeof json !== "string" || typeof fileName !== "string" || !win) return { ok: false };
  const dir = sessionsDir();
  fs.mkdirSync(dir, { recursive: true });
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: "Salvar sessão",
    defaultPath: path.join(dir, path.basename(fileName)),
    filters: [{ name: "Sessão do Jamal's Tabletop", extensions: ["json"] }],
  });
  if (canceled || !filePath) return { ok: false };
  fs.writeFileSync(filePath, json, "utf8");
  return { ok: true };
});

async function runServerOnly() {
  try {
    const running = await bootServer();
    console.log(running.banner);
  } catch (err) {
    console.error(`\n  ${(err as Error).message}\n`);
    app.exit(1);
  }
}

// Uma janela só: abrir o app de novo traz a que já está aberta para a frente.
if (!serverOnly && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.setName(APP_IDENTITY.name);
  // Placa de vídeo dedicada, quando houver (B-06): sem isso, num PC com a integrada do processador junto, o Chromium
  // pode desenhar o mapa nela. Precisa ser antes do `ready`. O Windows ainda pode ignorar (README, "Placa de vídeo").
  app.commandLine.appendSwitch("force_high_performance_gpu");
  // Relatórios de falha do Electron só neste computador (nada é enviado), na pasta do app.
  crashReporter.start({ uploadToServer: false });
  // Outros processos do app (placa de vídeo, rede…) e erros no processo principal: só o registro.
  app.on("child-process-gone", (_event, details) => logCrash(`o processo ${details.type} caiu: ${details.reason} (código ${details.exitCode})`));
  process.on("uncaughtExceptionMonitor", (error) => logCrash(`erro no processo principal: ${errorTrail(error)}`));
  void app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    if (serverOnly) return void runServerOnly();
    console.log(`${APP_IDENTITY.name} v${APP_VERSION}`);
    createWindow();
  });

  // Sem janela não há mesa: encerra a sessão junto.
  app.on("window-all-closed", () => {
    if (!serverOnly) app.quit();
  });
  app.on("before-quit", () => {
    copying?.stop();
    void server?.close();
  });
}
