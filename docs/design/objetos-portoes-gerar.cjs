// Gera client/src/map/props/propShapesGates.ts a partir do GLSL da página dos objetos dos portões da cidade (B-68,
// objetos-portoes-glsl.js), sem reescrever: as formas já usam a subida uLeanVec, que no app vem declarada nos ajudantes
// da 2.18 (propShapesNew.ts). Uso, da raiz do repositório: node docs/design/objetos-portoes-gerar.cjs
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "../..") + "/";
const window = {};
const source = fs.readFileSync(root + "docs/design/objetos-portoes-glsl.js", "utf8").replace(/\r\n/g, "\n");
new Function("window", source.replace("window.OBJETOS_PORTOES = {};", "window.OBJETOS_PORTOES = {}; var OBJETOS_PORTOES = window.OBJETOS_PORTOES;"))(window);
const shapes = window.OBJETOS_PORTOES.SHAPES.replace(/`/g, "'");
if (shapes.includes("${")) throw new Error("${ no GLSL");

const text = `/**
 * Formas dos objetos dos portões da cidade (B-68), vindas sem reescrever da página de teste (docs/design/objetos-portoes-teste.html,
 * GLSL em docs/design/objetos-portoes-glsl.js; gerado por docs/design/objetos-portoes-gerar.cjs, não editar à mão): barraca
 * de feira, estandarte, cavalete de armas, balista e tronco da praça. Precisa de PROP_SHAPE_LIBRARY, PROP_SHAPE_HELPERS_2_18
 * (a subida uLeanVec vem de lá) e PROP_SHAPE_HELPERS_TAVERN antes.
 */
export const PROP_SHAPES_GATES = \`${shapes.trimEnd()}
\`;
`;
fs.writeFileSync(root + "client/src/map/props/propShapesGates.ts", text);
console.log(text.split("\n").length, "linhas");
