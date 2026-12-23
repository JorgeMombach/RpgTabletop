// Gera client/src/map/props/propShapesFarm.ts a partir do GLSL da página dos objetos da fazenda (B-68,
// objetos-fazenda-glsl.js), sem reescrever: as formas já usam a subida uLeanVec, que no app vem declarada nos ajudantes
// da 2.18 (propShapesNew.ts). Uso, da raiz do repositório: node docs/design/objetos-fazenda-gerar.cjs
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "../..") + "/";
const window = {};
const source = fs.readFileSync(root + "docs/design/objetos-fazenda-glsl.js", "utf8").replace(/\r\n/g, "\n");
new Function("window", source.replace("window.OBJETOS_FAZENDA = {};", "window.OBJETOS_FAZENDA = {}; var OBJETOS_FAZENDA = window.OBJETOS_FAZENDA;"))(window);
const shapes = window.OBJETOS_FAZENDA.SHAPES.replace(/`/g, "'");
if (shapes.includes("${")) throw new Error("${ no GLSL");

const text = `/**
 * Formas dos objetos da fazenda (B-68), vindas sem reescrever da página de teste (docs/design/objetos-fazenda-teste.html,
 * GLSL em docs/design/objetos-fazenda-glsl.js; gerado por docs/design/objetos-fazenda-gerar.cjs, não editar à mão): trigo,
 * milho, horta, monte de feno, fardos de feno, cocho e espantalho. Precisa de PROP_SHAPE_LIBRARY, PROP_SHAPE_HELPERS_2_18
 * (a subida uLeanVec vem de lá) e PROP_SHAPE_HELPERS_TAVERN antes.
 */
export const PROP_SHAPES_FARM = \`${shapes.trimEnd()}
\`;
`;
fs.writeFileSync(root + "client/src/map/props/propShapesFarm.ts", text);
console.log(text.split("\n").length, "linhas");
