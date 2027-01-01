// Compactação do código que vai no app e na imagem Docker (B-03): tira espaços e troca os nomes por letras.
// O mapa, que desfaz a troca num erro, fica em mapas/ (fora do Git, do app e da imagem). O mesmo commit gera sempre o
// mesmo mapa, então não é preciso guardar os das versões publicadas: scripts/traduzir-erro.mjs.
import { mkdirSync, renameSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const mapsFolder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../mapas");

/** Opções do esbuild. `external`: o arquivo compactado não cita o mapa. */
export const compactOptions = { minify: true, sourcemap: "external", sourcesContent: false };

/** Tira o mapa de perto do arquivo compactado, para não ir junto no pacote. */
export function moveMap(bundlePath) {
  mkdirSync(mapsFolder, { recursive: true });
  renameSync(`${bundlePath}.map`, path.join(mapsFolder, `${path.basename(bundlePath)}.map`));
}
