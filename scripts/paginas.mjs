// Servidor das páginas de teste visual (`docs/design/*-teste.html`, skill teste-visual): `npm run paginas`.
// Serve `docs/design/` e, para as texturas que as páginas pedem pelo nome, `client/public/terreno/` (chão: grass_01.webp…)
// e `client/public/objetos/` (detalhe dos objetos: madeira_escura_cor.jpg…);
// os ponteiros do mapa (rect.svg…) vêm de `client/public/cursors/`.
// as letras do app e dos temas, de `node_modules/@fontsource/`, e as cores dos temas (`themes.css`), de `client/src/themes/`.
// `<página>.js` que não existe, mas tem um `<página>.ts` ao lado, é compilado na hora (nada é gravado).
// Só no computador (127.0.0.1); a página nova aprovada fica em `docs/design/` junto do documento do assunto.
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const FOLDERS = [
  join(root, "docs", "design"),
  join(root, "client", "public", "terreno"),
  join(root, "client", "public", "objetos"),
  join(root, "client", "public", "cursors"),
  join(root, "node_modules", "@fontsource", "alegreya-sans", "files"),
  join(root, "node_modules", "@fontsource", "cinzel", "files"),
  join(root, "node_modules", "@fontsource", "grenze-gotisch", "files"),
  join(root, "node_modules", "@fontsource", "marcellus-sc", "files"),
  join(root, "node_modules", "@fontsource", "almendra", "files"),
  join(root, "client", "src", "themes"),
];
const PORT = Number(process.env.PORT ?? 5197);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".md": "text/markdown; charset=utf-8",
};

/** O primeiro arquivo com esse nome nas pastas servidas (nunca fora delas). */
async function find(name) {
  for (const folder of FOLDERS) {
    const file = join(folder, normalize(name));
    if (!file.startsWith(folder)) continue;
    try {
      return await readFile(file);
    } catch {
      // não está nesta pasta: tenta a próxima
    }
  }
  return null;
}

/** O `.ts` da página, com o que ela importa do app, num arquivo só; `null` se não há esse `.ts` em `docs/design/`. */
async function compile(name) {
  if (!name.endsWith(".js")) return null;
  const source = join(FOLDERS[0], normalize(name.replace(/\.js$/, ".ts")));
  if (!source.startsWith(FOLDERS[0]) || !existsSync(source)) return null;
  const { outputFiles } = await build({ entryPoints: [source], bundle: true, write: false, format: "iife", target: "es2022", logLevel: "error" });
  return outputFiles[0].contents;
}

/** A lista das páginas de teste (a raiz do servidor). */
async function index() {
  const pages = (await readdir(FOLDERS[0])).filter((name) => name.endsWith(".html")).sort();
  const links = pages.map((name) => `<li><a href="${name}">${name}</a></li>`).join("");
  return `<!doctype html><meta charset="utf-8"><title>Páginas de teste</title><body style="font:14px sans-serif;background:#16130f;color:#e8dcc4"><h1>Páginas de teste</h1><ul>${links}</ul>`;
}

createServer(async (request, response) => {
  const name = decodeURIComponent((request.url ?? "/").split("?")[0]).replace(/^\/+/, "");
  if (!name) return response.writeHead(200, { "Content-Type": TYPES[".html"] }).end(await index());
  const data = (await find(name)) ?? (await compile(name).catch(() => null));
  if (!data) return response.writeHead(404).end();
  response.writeHead(200, { "Content-Type": TYPES[extname(name)] ?? "application/octet-stream" }).end(data);
}).listen(PORT, "127.0.0.1", () => console.log(`Páginas de teste: http://127.0.0.1:${PORT}/`));
