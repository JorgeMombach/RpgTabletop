// Gera client/src/map/props/propShapesNew.ts a partir do GLSL aprovado da página (objetos-2-18-glsl.js): os ajudantes
// comuns e as formas dos lotes A e B, sem reescrever, e depois a única adaptação para o app: os objetos em pé giram (a
// subida fixa em -y, LEAN, vira o vetor uLeanVec; ver docs/design/objetos.md, "Objetos em pé"). Cada troca confere que
// o trecho aparece o número de vezes esperado: se a página mudou e uma troca falhar, ajuste a troca.
// Uso, da raiz do repositório: node docs/design/objetos-2-18-gerar.cjs
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "../..") + "/";
const window = {};
new Function("window", fs.readFileSync(root + "docs/design/objetos-2-18-glsl.js", "utf8").replace("window.OBJETOS_2_18 = {};", "window.OBJETOS_2_18 = {}; var OBJETOS_2_18 = window.OBJETOS_2_18;") + "\nreturn window;")(window);
const page = window.OBJETOS_2_18;
for (const key of ["HELPERS", "SHAPES", "SHAPES_B"]) { page[key] = page[key].replace(/`/g, "'"); if (page[key].includes("${")) throw new Error("${ no GLSL"); }
const out = `/**
 * Formas dos objetos da 2.18 (B-28), vindas sem reescrever da página aprovada (docs/design/objetos-2-18-teste.html,
 * GLSL em docs/design/objetos-2-18-glsl.js): os ajudantes comuns dos dois lotes (peça arredondada, mancha, objetos em
 * pé desenhados um pouco de lado) e o lote A (na água e restos de batalha). Precisa de PROP_SHAPE_LIBRARY antes.
 */
export const PROP_SHAPE_HELPERS_2_18 = \`${page.HELPERS.trimEnd()}
\`;

/** Lote A: barco a remo, barco com vela, destroços, esqueleto, espada, machado, lança, escudo, flechas e sangue. */
export const PROP_SHAPES_LOT_A = \`${page.SHAPES.trimEnd()}
\`;

/** Lote B: fogueira apagada, carroça tombada, barril e caixote quebrados, cerca, placa, saco de dormir, correntes, gaiola,
 * moedas, jarros e tapeçaria. */
export const PROP_SHAPES_LOT_B = \`${page.SHAPES_B.trimEnd()}
\`;
`;

let text = out;
function swap(before, after, times = 1) {
  const count = text.split(before).length - 1;
  if (count !== times) throw new Error(`${count}x (esperado ${times}): ${before.slice(0, 70)}`);
  text = text.split(before).join(after);
}

swap(
  " * pé desenhados um pouco de lado) e o lote A (na água e restos de batalha). Precisa de PROP_SHAPE_LIBRARY antes.\n */",
  ` * pé desenhados um pouco de lado) e os lotes A (na água e restos de batalha) e B (acampamento e masmorra). Precisa de
 * PROP_SHAPE_LIBRARY antes.
 *
 * Única mudança em relação à página: os objetos em pé giram com o objeto (fase 3). Na página a subida na tela era fixa
 * em -y no espaço do objeto (LEAN); aqui é o vetor uLeanVec, que o preparo gira ao contrário do objeto (o objeto gira, a
 * câmera não). Peças redondas em pé (poste, vaso, coluna de moedas, gaiola) são lidas num referencial com a subida em -y
 * (leanFrame), o pé que desce na tela para caber na casa também segue a tela (leanDown) e as tábuas da placa ficam
 * sempre de frente (de quina, sumiam).
 */`,
);

// ajudantes
swap(
  "const float LEAN = 0.5;\n",
  `const float LEAN = 0.5;
// Subida na tela de um ponto em pé, no espaço do objeto, por unidade de altura: parado, (0, -LEAN); girado, gira ao
// contrário do objeto. O preparo passa (propPass.bakeOne).
uniform vec2 uLeanVec;
// Na direção de quem olha (a "frente" na tela), no espaço do objeto: parado, (0, 1).
vec2 towardViewer() { return -uLeanVec / LEAN; }
// Coordenadas com quem olha em +y: peças redondas em pé são desenhadas nelas como na página (parado, não muda nada).
vec2 leanFrame(vec2 p) { vec2 t = towardViewer(); return vec2(dot(p, vec2(t.y, -t.x)), dot(p, t)); }
vec2 fromLeanFrame(vec2 v) { vec2 t = towardViewer(); return v.x * vec2(t.y, -t.x) + v.y * t; }
// Deslocamento para baixo na tela (o pé desce para o conjunto, que sobe na tela, caber na casa).
vec2 leanDown(float d) { return towardViewer() * d; }
// Quanto uma direção do chão aparece de través na tela (parado, |d.x|): a escala da distância à ponta de uma face.
float acrossLean(vec2 d) { return abs(d.x * uLeanVec.y - d.y * uLeanVec.x) / LEAN; }
`,
);
swap(
  `vec2 uprightCoord(vec2 q, vec2 base, vec2 d, float front) {
  vec2 r = q - base - vec2(0.0, front);
  float s = r.x / d.x;
  return vec2(s, (s * d.y - r.y) / LEAN);
}`,
  `vec2 uprightCoord(vec2 q, vec2 base, vec2 d, float front) {
  vec2 r = q - base - vec2(0.0, front);
  // r = s·d + z·uLeanVec (a face de quina, sem área na tela, fica fora)
  float det = d.x * uLeanVec.y - d.y * uLeanVec.x;
  if (abs(det) < 1e-4) return vec2(-1e3);
  return vec2((r.x * uLeanVec.y - r.y * uLeanVec.x) / det, (d.x * r.y - d.y * r.x) / det);
}`,
);
swap(
  "void postAt(inout Hit o, vec2 q, vec2 base, float w, float H, int mat, float tone) {\n  vec2 r = q - base;",
  "void postAt(inout Hit o, vec2 q, vec2 base, float w, float H, int mat, float tone) {\n  vec2 r = leanFrame(q - base);",
);

// barco com vela (o convés é a altura de onde o mastro sobe)
swap("vec2 deckBase = mast + vec2(0.0, DECK * LEAN);", "vec2 deckBase = mast - uLeanVec * DECK;");
swap("mast - vec2(0.0, (HT - DECK) * LEAN)", "mast + uLeanVec * (HT - DECK)", 2);
swap("rotv(q + vec2(0.0, (ZB + 0.05 - DECK) * LEAN) - mast,", "rotv(q - uLeanVec * (ZB + 0.05 - DECK) - mast,");
swap("min(sz.x - 0.04, sailLen - sz.x) * abs(boomDir.x)", "min(sz.x - 0.04, sailLen - sz.x) * acrossLean(boomDir)");
swap("- vec2(0.0, (ZB - DECK) * LEAN)", "+ uLeanVec * (ZB - DECK)", 2);

// cerca, placa (travessas e tábuas com face) e o pé que desce na tela
swap("float ends = min(sz.x + 0.03, len + 0.03 - sz.x) * abs(d.x);", "float ends = min(sz.x + 0.03, len + 0.03 - sz.x) * acrossLean(d);");
swap("vec2 lift = vec2(0.0, 0.2);", "vec2 lift = leanDown(0.2);");
swap("vec2 foot = vec2(0.0, 0.2);", "vec2 foot = leanDown(0.2);");
swap("float across = abs(d.x);", "float across = acrossLean(d);");
// tábuas da placa: sempre de frente para quem olha (de quina, girada 90°, ela sumia); o giro escolhe o lado da seta
swap(
  "    vec2 d = vec2(side * cos(turn), sin(turn));\n",
  `    float facing = leanFrame(vec2(1.0, 0.0)).x < 0.0 ? -1.0 : 1.0;
    vec2 d = fromLeanFrame(vec2(side * facing * cos(turn), sin(turn)));
`,
);

// gaiola, coluna de moedas e vaso: redondos, no referencial de quem olha
swap("vec2 base = vec2(0.0, 0.12);\n  vec2 p = q - base;", "vec2 base = leanDown(0.12);\n  vec2 p = leanFrame(q - base);");
swap("void coinStackAt(inout Hit o, vec2 q, vec2 c, float rad, float H, float tone) {\n  vec2 p = q - c;", "void coinStackAt(inout Hit o, vec2 q, vec2 c, float rad, float H, float tone) {\n  vec2 p = leanFrame(q - c);");
swap("void vesselAt(inout Hit o, vec2 q, vec2 c, float R, float H, float tone, float handles, float ang) {\n  vec2 p = q - c;", "void vesselAt(inout Hit o, vec2 q, vec2 c, float R, float H, float tone, float handles, float ang) {\n  vec2 p = leanFrame(q - c);");

fs.writeFileSync(root + "client/src/map/props/propShapesNew.ts", text);
console.log(text.split("\n").length, "linhas");
