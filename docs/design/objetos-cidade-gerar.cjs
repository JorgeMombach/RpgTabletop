// Gera client/src/map/props/propShapesCity.ts a partir do GLSL da página dos objetos da cidade (B-68,
// objetos-cidade-glsl.js), sem reescrever: as formas já usam a subida uLeanVec, que no app vem declarada nos ajudantes
// da 2.18 (propShapesNew.ts). Uso, da raiz do repositório: node docs/design/objetos-cidade-gerar.cjs
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "../..") + "/";
const window = {};
const source = fs.readFileSync(root + "docs/design/objetos-cidade-glsl.js", "utf8").replace(/\r\n/g, "\n");
new Function("window", source.replace("window.OBJETOS_CIDADE = {};", "window.OBJETOS_CIDADE = {}; var OBJETOS_CIDADE = window.OBJETOS_CIDADE;"))(window);
const shapes = window.OBJETOS_CIDADE.SHAPES.replace(/`/g, "'");
if (shapes.includes("${")) throw new Error("${ no GLSL");

const text = `/**
 * Formas dos objetos da cidade (B-68), vindas sem reescrever da página de teste (docs/design/objetos-cidade-teste.html,
 * GLSL em docs/design/objetos-cidade-glsl.js; gerado por docs/design/objetos-cidade-gerar.cjs, não editar à mão): chafariz
 * e varal. Precisa de PROP_SHAPE_LIBRARY, PROP_SHAPE_HELPERS_2_18 (a subida uLeanVec vem de lá) e PROP_SHAPE_HELPERS_TAVERN
 * antes. A água clara e a espuma são tons altos de M_WATER (propShader.ts).
 */
export const PROP_SHAPES_CITY = \`${shapes.trimEnd()}
\`;
`;
fs.writeFileSync(root + "client/src/map/props/propShapesCity.ts", text);
console.log(text.split("\n").length, "linhas");
