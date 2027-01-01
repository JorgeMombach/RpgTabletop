// Traduz um erro do app publicado, que vem compactado, para o arquivo e a linha do código.
//   npm run traduzir-erro -- erro.txt     (o texto do erro, ou o falhas.log da pasta do app)
// O mapa tem que ser da mesma versão do erro: vá ao commit dela (`git switch --detach vX.Y.Z`), rode `npm ci` e
// `npm run package` (erro do app, main.cjs) ou `npm run build` (Docker, server.cjs). Erro do app DEV: antes do pacote,
// rode também `node scripts/versao.ts dev <branch> <execução> <commit>`, porque a versão escrita muda as posições.
import { existsSync, readFileSync } from "node:fs";
import { SourceMap } from "node:module";
import path from "node:path";
import { mapsFolder } from "./compactar.mjs";

/** O caminho do arquivo compactado, com a linha e a coluna; o começo do caminho sai na tradução. */
const POSITION = /(?:(?:[A-Za-z]:|\/)[^():\n]*[\\/])?((?:main|preload|server)\.cjs):(\d+):(\d+)/g;

const [errorFile] = process.argv.slice(2);
if (!errorFile) {
  console.error("Uso: npm run traduzir-erro -- <arquivo com o erro>");
  process.exit(1);
}

const maps = new Map();
function mapOf(bundleName) {
  if (!maps.has(bundleName)) {
    const mapPath = path.join(mapsFolder, `${bundleName}.map`);
    if (!existsSync(mapPath)) console.error(`Sem o mapa de ${bundleName} em mapas/: gere o build da mesma versão do erro.`);
    maps.set(bundleName, existsSync(mapPath) ? new SourceMap(JSON.parse(readFileSync(mapPath, "utf8"))) : null);
  }
  return maps.get(bundleName);
}

const translated = readFileSync(errorFile, "utf8").replace(POSITION, (position, bundleName, line, column) => {
  // O erro conta a partir de 1; o mapa, a partir de 0.
  const origin = mapOf(bundleName)?.findEntry(Number(line) - 1, Number(column) - 1);
  if (!origin?.originalSource) return position;
  const source = origin.originalSource.replace(/^(\.\.\/)+/, "");
  return `${source}:${origin.originalLine + 1}:${origin.originalColumn + 1}${origin.name ? ` [${origin.name}]` : ""}`;
});
console.log(translated);
