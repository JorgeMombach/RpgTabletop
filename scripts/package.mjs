// App do mestre (Electron, ADR-18) do sistema atual em release/.
//   node scripts/package.mjs          → empacota (Windows: .exe portátil; macOS: .dmg; Linux: .AppImage)
//   node scripts/package.mjs --run    → só compila e abre o app (teste local, sem empacotar)
// Cada sistema gera o próprio pacote (a CI roda nos três).
import { execSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build as esbuild } from "esbuild";
import { compactOptions, moveMap } from "./compactar.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const desktop = path.join(root, "desktop");
const out = path.join(desktop, "dist");
const { version } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const run = process.argv.includes("--run");
// Versão do CD de dev (scripts/versao.ts): app com nome e identidade próprios, para conviver com o de produção.
// O nome é o mesmo de `identityOf` (shared/src/version.ts).
const isDev = version.includes("-dev.");
const productName = isDev ? "Jamal's Tabletop DEV" : "Jamal's Tabletop";

function step(label) {
  console.log(`\n▸ ${label}`);
}

/**
 * Põe no lançador do .exe portátil as macros de desktop/portatil.nsh. O electron-builder não tem opção para isso; a
 * versão dele é fixa, e o build para se o roteiro mudar.
 */
function patchPortableLauncher() {
  const { NsisTarget } = createRequire(import.meta.url)("app-builder-lib/out/targets/nsis/NsisTarget.js");
  const computeFinalScript = NsisTarget.prototype.computeFinalScript;
  NsisTarget.prototype.computeFinalScript = async function (originalScript, ...rest) {
    if (!this.isPortable) return computeFinalScript.call(this, originalScript, ...rest);
    let script = originalScript.replaceAll("\r\n", "\n");
    for (const [line, replacement] of [
      ["  RMDir /r $INSTDIR\n  SetOutPath $INSTDIR\n", (found) => `  !insertmacro usarAppAberto\n${found}`],
      ['\tExecWait "$INSTDIR\\${APP_EXECUTABLE_FILENAME} $R0" $0\n', (found) => `  !insertmacro appAbriu\n${found}  !insertmacro appFechou\n`],
    ]) {
      if (script.split(line).length !== 2)
        throw new Error(`O roteiro do portátil mudou no electron-builder; confira patchPortableLauncher. Não achei: ${line}`);
      script = script.replace(line, replacement);
    }
    const include = `!include /CHARSET=UTF8 "${path.join(desktop, "portatil.nsh")}"\n`;
    return computeFinalScript.call(this, include + script, ...rest);
  };
}

step("client + servidor (scripts/build.mjs)");
execSync("node scripts/build.mjs", { cwd: root, stdio: "inherit" });

step("app do mestre (esbuild → desktop/dist)");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const common = {
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
  // O próprio Electron e as dependências opcionais do `ws` ficam de fora.
  external: ["electron", "bufferutil", "utf-8-validate"],
  define: { "import.meta.url": "__import_meta_url" },
  banner: { js: 'const __import_meta_url = require("node:url").pathToFileURL(__filename).href;' },
  legalComments: "none",
  logLevel: "warning",
  ...compactOptions,
};
await esbuild({ ...common, entryPoints: [path.join(desktop, "src/main.ts")], outfile: path.join(out, "main.cjs") });
// O preload roda isolado (sandbox): só pode usar `require("electron")`, então vai sem o banner de `import.meta`.
await esbuild({
  ...common,
  define: {},
  banner: {},
  entryPoints: [path.join(desktop, "src/preload.ts")],
  outfile: path.join(out, "preload.cjs"),
});
for (const name of ["main.cjs", "preload.cjs"]) moveMap(path.join(out, name));
copyFileSync(path.join(desktop, "src/splash.html"), path.join(out, "splash.html"));

if (run) {
  step("abrindo o app (Ctrl+C encerra)");
  execSync("npx electron .", { cwd: desktop, stdio: "inherit" });
  process.exit(0);
}

step(`empacotando v${version} (electron-builder → release/)`);
const { build } = await import("electron-builder");
patchPortableLauncher();
const assets = path.join(root, "assets");
await build({
  projectDir: desktop,
  publish: "never",
  config: {
    appId: `io.github.jorgemombach.jamalstabletop${isDev ? ".dev" : ""}`,
    productName,
    copyright: "Jorge Mombach",
    directories: { output: path.join(root, "release"), buildResources: assets },
    // Tudo já vem empacotado pelo esbuild: nada de node_modules no app. O front vai dentro do app.asar (e não
    // solto em resources/): o .exe portátil extrai o app numa pasta fixa de %TEMP% e, se aberto de novo com o app
    // já aberto, apaga dela tudo que não está em uso. O app.asar fica travado enquanto o app roda; arquivos soltos
    // sumiam e a mesa quebrava (ex.: a imagem do mapa não carregava mais).
    files: ["dist/**/*", "package.json", { from: path.join(root, "dist/public"), to: "public" }],
    extraMetadata: { version, author: "Jorge Mombach", productName },
    npmRebuild: false,
    // Windows e Linux: binário sem apóstrofo (jamals-tabletop). No Mac fica o nome do app: lá `executableName`
    // também renomeia o pacote (.app), e o README manda o usuário procurar "Jamal's Tabletop.app".
    win: { target: [{ target: "portable", arch: ["x64"] }], icon: path.join(assets, "icon.ico"), executableName: "jamals-tabletop" },
    // Nomes sem o sistema: a extensão já diz qual é. O portátil leva a versão porque não se atualiza sozinho.
    portable: {
      artifactName: "jamals-tabletop-${version}.${ext}",
      // Aparece enquanto extrai (alguns segundos): sem ela parecia que o clique não tinha funcionado e a pessoa
      // abria de novo. Abrir com o app já aberto: desktop/portatil.nsh.
      splashImage: path.join(assets, "splash.bmp"),
      // O lançador extrai o app inteiro a cada abertura. Em 7z ele abria em ~19 s; em zip, ~10 s, com 50 MB a mais (B-107).
      useZip: true,
    },
    // Sem assinatura (identity null): o Gatekeeper pede "botão direito → Abrir" na primeira vez (ver README).
    mac: { target: [{ target: "dmg", arch: ["arm64"] }], icon: path.join(assets, "icon.png"), category: "public.app-category.games", identity: null },
    dmg: { artifactName: "jamals-tabletop-${version}.${ext}", title: "${productName} ${version}" },
    linux: { target: [{ target: "AppImage", arch: ["x64"] }], icon: path.join(assets, "icon.png"), category: "Game", executableName: "jamals-tabletop" },
    appImage: { artifactName: "jamals-tabletop-${version}.${ext}" },
  },
});
console.log("\n✓ pacote em release/\n");
