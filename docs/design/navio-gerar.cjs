// Gera client/src/map/ship/shipShapes.ts a partir do GLSL aprovado da página do navio (navio-glsl.js), sem reescrever.
// Uso, da raiz do repositório: node docs/design/navio-gerar.cjs
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "../..");
const window = {};
new Function(
  "window",
  fs.readFileSync(path.join(root, "docs/design/navio-glsl.js"), "utf8").replace("window.NAVIO = {};", "window.NAVIO = {}; var NAVIO = window.NAVIO;"),
)(window);
const page = window.NAVIO;
for (const key of ["TRIM", "COMMON", "HULL", "RIG"]) {
  if (page[key].includes("`") || page[key].includes("${")) throw new Error(`${key}: crase ou \${ no GLSL`);
}
const common = page.COMMON.replace(page.TRIM, "");
const out = `/**
 * Formas da escuna (B-37), vindas sem reescrever da página aprovada (docs/design/navio-teste.html, GLSL em
 * docs/design/navio-glsl.js). Gerado por \`node docs/design/navio-gerar.cjs\`: não editar à mão. Precisa de NOISE,
 * PROP_MATERIAL_GLSL, PROP_SHAPE_LIBRARY e PROP_SHAPE_HELPERS_2_18 antes.
 */

/** Costado e cinta, no preparo e no desenho (o desenho traça a cinta pela distância suave até a borda). */
export const SHIP_TRIM = \`${page.TRIM.trimEnd()}
\`;

/** O contorno do casco e as peças comuns. Precisa de SHIP_TRIM antes. */
export const SHIP_COMMON = \`${common.trimEnd()}
\`;

/** O casco com o convés (\`schoonerHull\`). */
export const SHIP_HULL_SHAPE = \`${page.HULL.trimEnd()}
\`;

/** Mastros, retrancas, velas recolhidas e cabos (\`schoonerRig\`). */
export const SHIP_RIG_SHAPE = \`${page.RIG.trimEnd()}
\`;
`;
fs.mkdirSync(path.join(root, "client/src/map/ship"), { recursive: true });
fs.writeFileSync(path.join(root, "client/src/map/ship/shipShapes.ts"), out);
