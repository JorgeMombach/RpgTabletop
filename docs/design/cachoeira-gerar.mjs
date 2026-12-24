// Monta a página de teste da cachoeira (B-79): `node docs/design/cachoeira-gerar.mjs` e depois `npm run paginas`.
// A página usa o renderizador do chão do app, com um gancho posto só na cópia da página, logo depois do relevo: é o
// lugar onde o passo novo entraria. O arquivo gerado (`cachoeira-teste.js`) não vai para o git.
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const folder = dirname(fileURLToPath(import.meta.url));
const MARK = "    // Navios: a água escura e a espuma em volta do casco andam com a água";
const HOOK = `    const fallHook = (globalThis as { fallHook?: (input: unknown) => void }).fallHook;
    fallHook?.({ gl, view, width, height, time, data: this.water.bakedImages?.data ?? null, light: reliefLight });
`;

await build({
  entryPoints: [join(folder, "cachoeira-teste.ts")],
  outfile: join(folder, "cachoeira-teste.js"),
  bundle: true,
  format: "iife",
  target: "es2022",
  logLevel: "info",
  define: { "import.meta.url": "location.href", "import.meta.env.DEV": "false", "import.meta.env": "{}" },
  plugins: [
    {
      name: "gancho-da-queda",
      setup(builder) {
        builder.onLoad({ filter: /GroundRenderer\.ts$/ }, async ({ path }) => {
          const source = await readFile(path, "utf8");
          if (source.split(MARK).length !== 2) throw new Error("O ponto do gancho mudou em GroundRenderer.ts");
          return { contents: source.replace(MARK, HOOK + MARK), loader: "ts" };
        });
      },
    },
  ],
});
