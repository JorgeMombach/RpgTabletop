// Gera client/src/map/ship/shipShapes.ts (escuna, de navio-glsl.js) e galleonShapes.ts (galeão, de galeao-glsl.js) a partir
// do GLSL aprovado das páginas, sem reescrever.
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
new Function(
  "window",
  fs.readFileSync(path.join(root, "docs/design/galeao-glsl.js"), "utf8").replace("window.GALEAO = {};", "window.GALEAO = {}; var GALEAO = window.GALEAO;"),
)(window);
const galleon = window.GALEAO;
const texts = { ...page, GTRIM: galleon.TRIM, GHULL: galleon.HULL, GRIG: galleon.RIG };
for (const key of ["TRIM", "COMMON", "HULL", "RIG", "GTRIM", "GHULL", "GRIG"]) {
  if (texts[key].includes("`") || texts[key].includes("${")) throw new Error(`${key}: crase ou \${ no GLSL`);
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

const galleonOut = `/**
 * Formas do galeão (B-37), vindas sem reescrever da página aprovada (docs/design/galeao-teste.html, GLSL em
 * docs/design/galeao-glsl.js). Gerado por \`node docs/design/navio-gerar.cjs\`: não editar à mão. Precisa de SHIP_TRIM e
 * SHIP_COMMON (shipShapes.ts) antes.
 */

/** Alturas dos conveses, contorno, mastros e canhões: no preparo e no desenho. */
export const GALLEON_TRIM = \`${galleon.TRIM.trimEnd()}
\`;

/** O casco com os conveses (\`galleonHull\`). Pede \`#define PART\` antes: 1 = popa, 2 = do convés do meio à proa. */
export const GALLEON_HULL_SHAPE = \`${galleon.HULL.trimEnd()}
\`;

/** Mastros, vergas, velas recolhidas, cabos e bandeiras (\`galleonRig\`). */
export const GALLEON_RIG_SHAPE = \`${galleon.RIG.trimEnd()}
\`;
`;
fs.writeFileSync(path.join(root, "client/src/map/ship/galleonShapes.ts"), galleonOut);
