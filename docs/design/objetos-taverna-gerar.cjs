// Gera client/src/map/props/propShapesTavern.ts a partir do GLSL aprovado da página da mobília de taverna (B-49,
// objetos-taverna-glsl.js): os ajudantes (caixa e cilindro em pé de qualquer giro, tampo de tábuas, louça) e as formas
// dos dois lotes (salão; paredes e cozinha), sem reescrever. A única adaptação: no app a subida uLeanVec já vem
// declarada nos ajudantes da 2.18 (propShapesNew.ts), então a declaração da página sai. Cada troca confere que o trecho
// aparece o número de vezes esperado: se a página mudou e uma troca falhar, ajuste a troca.
// Uso, da raiz do repositório: node docs/design/objetos-taverna-gerar.cjs
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "../..") + "/";
const window = {};
new Function("window", fs.readFileSync(root + "docs/design/objetos-taverna-glsl.js", "utf8").replace("window.OBJETOS_TAVERNA = {};", "window.OBJETOS_TAVERNA = {}; var OBJETOS_TAVERNA = window.OBJETOS_TAVERNA;") + "\nreturn window;")(window);
const page = window.OBJETOS_TAVERNA;
for (const key of ["HELPERS", "SHAPES", "SHAPES_B"]) {
  page[key] = page[key].replace(/`/g, "'");
  if (page[key].includes("${")) throw new Error("${ no GLSL");
}

let helpers = page.HELPERS;
function swap(before, after, times = 1) {
  const count = helpers.split(before).length - 1;
  if (count !== times) throw new Error(`${count}x (esperado ${times}): ${before.slice(0, 70)}`);
  helpers = helpers.split(before).join(after);
}
swap(
  "// Subida na tela de um ponto em pé, por unidade de altura, no espaço do objeto: parado, (0, -LEAN); girado, gira ao\n// contrário do objeto (o objeto gira, a câmera não).\nuniform vec2 uLeanVec;\n",
  "// Subida na tela de um ponto em pé, por unidade de altura, no espaço do objeto (uLeanVec, declarada nos ajudantes da\n// 2.18): parado, (0, -LEAN); girado, gira ao contrário do objeto (o objeto gira, a câmera não).\n",
);

const text = `/**
 * Formas da mobília de taverna (B-49), vindas sem reescrever da página aprovada (docs/design/objetos-taverna-teste.html,
 * GLSL em docs/design/objetos-taverna-glsl.js; gerado por docs/design/objetos-taverna-gerar.cjs, não editar à mão). Toda
 * a mobília é desenhada um pouco de lado, com caixas e cilindros em pé que servem para qualquer giro (leanBox,
 * leanCylinder). Precisa de PROP_SHAPE_LIBRARY e PROP_SHAPE_HELPERS_2_18 antes (a subida uLeanVec vem de lá).
 */
export const PROP_SHAPE_HELPERS_TAVERN = \`${helpers.trimEnd()}
\`;

/** Salão: balcão (pedaço de uma casa: meio, ponta esquerda ou direita pela semente), banco, banqueta, mesa comprida e mesa redonda. */
export const PROP_SHAPES_TAVERN_HALL = \`${page.SHAPES.trimEnd()}
\`;

/** Paredes e cozinha: prateleira de garrafas, barris de chope no cavalete, lareira de pedra, fogão e bancada de cozinha. */
export const PROP_SHAPES_TAVERN_KITCHEN = \`${page.SHAPES_B.trimEnd()}
\`;
`;
fs.writeFileSync(root + "client/src/map/props/propShapesTavern.ts", text);
console.log(text.split("\n").length, "linhas");
