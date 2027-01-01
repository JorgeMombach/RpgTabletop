// Build de produção: client (Vite) + servidor num único arquivo (esbuild).
// Saída em dist/: server.cjs e public/ (o client). Roda com `node dist/server.cjs`.
import { execSync } from "node:child_process";
import { cpSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";
import { compactOptions, moveMap } from "./compactar.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");

function step(label) {
  console.log(`\n▸ ${label}`);
}

rmSync(dist, { recursive: true, force: true });

step("client (Vite)");
execSync("npm run build -w client", { cwd: root, stdio: "inherit" });

step("servidor (esbuild → dist/server.cjs)");
await build({
  entryPoints: [path.join(root, "server/src/index.ts")],
  outfile: path.join(dist, "server.cjs"),
  bundle: true,
  platform: "node",
  target: "node20",
  format: "cjs",
  // Dependências opcionais do `ws` (aceleradores nativos): ficam de fora.
  external: ["bufferutil", "utf-8-validate"],
  define: {
    __BUNDLED__: "true",
    // CJS não tem import.meta; o código só usa isso fora do bundle, mas o esbuild exige um valor.
    "import.meta.url": "__import_meta_url",
  },
  banner: { js: 'const __import_meta_url = require("node:url").pathToFileURL(__filename).href;' },
  legalComments: "none",
  logLevel: "warning",
  ...compactOptions,
});
moveMap(path.join(dist, "server.cjs"));

step("copiando client para dist/public");
cpSync(path.join(root, "client/dist"), path.join(dist, "public"), { recursive: true });

step("extensão do Claude Desktop (.mcpb → dist/public)");
execSync(`npx tsx server/src/mcpb/pack.ts "${path.join(dist, "public/jamals-tabletop.mcpb")}"`, { cwd: root, stdio: "inherit" });

// Comprimidos uma vez aqui; o servidor manda o `.gz` pronto a quem aceita (server/src/static.ts). Imagem, áudio e fonte
// já são comprimidos.
step("gzip dos textos do client (.gz ao lado)");
for (const name of readdirSync(path.join(dist, "public"), { recursive: true })) {
  if (!/\.(js|css|html|svg)$/.test(name)) continue;
  const file = path.join(dist, "public", name);
  writeFileSync(`${file}.gz`, gzipSync(readFileSync(file), { level: 9 }));
}

const kb = (f) => `${Math.round(statSync(path.join(dist, f)).size / 1024)} KB`;
console.log(`\n✓ dist/server.cjs (${kb("server.cjs")}) + dist/public/`);
console.log("  Rodar: node dist/server.cjs\n");
