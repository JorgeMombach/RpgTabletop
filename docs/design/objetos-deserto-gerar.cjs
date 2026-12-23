// Gera client/src/map/props/propShapesDesert.ts a partir do GLSL da página dos objetos do deserto (B-68,
// objetos-deserto-glsl.js), sem reescrever: as formas já usam a subida uLeanVec, que no app vem declarada nos ajudantes
// da 2.18 (propShapesNew.ts). Uso, da raiz do repositório: node docs/design/objetos-deserto-gerar.cjs
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "../..") + "/";
const window = {};
const source = fs.readFileSync(root + "docs/design/objetos-deserto-glsl.js", "utf8").replace(/\r\n/g, "\n");
new Function("window", source.replace("window.OBJETOS_DESERTO = {};", "window.OBJETOS_DESERTO = {}; var OBJETOS_DESERTO = window.OBJETOS_DESERTO;"))(window);
const shapes = window.OBJETOS_DESERTO.SHAPES.replace(/`/g, "'");
if (shapes.includes("${")) throw new Error("${ no GLSL");

const text = `/**
 * Formas dos objetos do deserto (B-68), vindas sem reescrever da página de teste (docs/design/objetos-deserto-teste.html,
 * GLSL em docs/design/objetos-deserto-glsl.js; gerado por docs/design/objetos-deserto-gerar.cjs, não editar à mão): cacto,
 * arbusto seco e ossada grande. Precisa de PROP_SHAPE_LIBRARY e PROP_SHAPE_HELPERS_2_18 antes (a subida uLeanVec vem de lá).
 */
export const PROP_SHAPES_DESERT = \`${shapes.trimEnd()}
\`;
`;
fs.writeFileSync(root + "client/src/map/props/propShapesDesert.ts", text);
console.log(text.split("\n").length, "linhas");
