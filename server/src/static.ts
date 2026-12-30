import express, { type Express, type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";

/** Textos que o build deixa também comprimidos, com `.gz` ao lado (scripts/build.mjs). */
const COMPRESSED = /\.(js|css|html|svg)$/;

/**
 * Serve o front compilado (`dist/public`, `client/dist` ou, no app do mestre, a pasta de recursos do Electron).
 * Rotas desconhecidas devolvem o index.html (SPA). Os textos vão em gzip, já pronto do build: comprimir a cada pedido
 * gastaria a CPU do mestre durante o jogo. Só gzip porque os jogadores entram por `http://`, onde o navegador não
 * aceita brotli.
 */
export function serveClient(app: Express, clientDist?: string) {
  if (!clientDist || !fs.existsSync(path.join(clientDist, "index.html"))) return;
  // Arquivos em assets/ têm hash no nome: podem ficar em cache para sempre.
  const setCache = (res: Response, file: string) => {
    const inAssets = path.relative(clientDist, file).startsWith("assets");
    res.setHeader("Cache-Control", inAssets ? "public, max-age=31536000, immutable" : "no-cache");
  };
  const setGzip = (res: Response, file: string) => {
    res.setHeader("Content-Encoding", "gzip");
    // O tipo é o do arquivo original, não o do `.gz`.
    res.type(path.extname(file.slice(0, -".gz".length)));
  };
  const acceptsGzip = (req: Request) => req.acceptsEncodings("gzip") === "gzip";

  const gzipped = express.static(clientDist, {
    setHeaders: (res: Response, file) => {
      setCache(res, file);
      setGzip(res, file);
    },
  });
  app.use((req, res, next) => {
    const name = req.path === "/" ? "/index.html" : req.path;
    if (!COMPRESSED.test(name)) return next();
    res.vary("Accept-Encoding");
    if (!acceptsGzip(req)) return next();
    // Sem o `.gz` (ex.: `client/dist`, fora do build completo), segue para o original.
    const { url } = req;
    req.url = `${name}.gz`;
    gzipped(req, res, (err?: unknown) => {
      req.url = url;
      next(err);
    });
  });
  app.use(express.static(clientDist, { setHeaders: setCache }));

  const index = path.join(clientDist, "index.html");
  const hasIndexGz = fs.existsSync(`${index}.gz`);
  app.use((req, res) => {
    res.vary("Accept-Encoding");
    if (!hasIndexGz || !acceptsGzip(req)) return res.sendFile(index);
    setGzip(res, `${index}.gz`);
    res.sendFile(`${index}.gz`);
  });
}
