// Copia as formas de alguns objetos do app para docs/design/objetos-referencia-glsl.js (linha de referência da página).
const fs = require("fs");
const path = require("path");
// Uso, da raiz do repositório: node docs/design/objetos-referencia-gerar.cjs
const root = path.resolve(__dirname, "../..");
const props = path.join(root, "client/src/map/props");
const shaderSource = fs.readFileSync(path.join(props, "propShader.ts"), "utf8");
const shapesSource = fs.readFileSync(path.join(props, "propShapes.ts"), "utf8");
const MATERIALS = { leaves: "M_LEAF", needles: "M_NEEDLE", stone: "M_STONE", wood: "M_WOOD", darkWood: "M_DARK", iron: "M_IRON", cloth: "M_CLOTH" };

function extract(source, signature) {
  const lines = source.split("\n");
  const start = lines.findIndex((line) => line.startsWith(signature));
  if (start < 0) throw new Error("não achei " + signature);
  const end = lines.findIndex((line, index) => index > start && line === "}");
  const oneLine = lines[start].trimEnd().endsWith("}");
  // comentários logo acima da função vão junto
  let first = start;
  while (first > 0 && lines[first - 1].startsWith("//")) first--;
  return lines.slice(first, oneLine ? start + 1 : end + 1).join("\n");
}

const parts = [
  extract(shapesSource, "float dome("),
  extract(shaderSource, "Hit boulder("),
  extract(shaderSource, "Hit barrel("),
  extract(shaderSource, "Hit cart("),
  extract(shapesSource, "Hit crates("),
  extract(shapesSource, "Hit logShape("),
  extract(shapesSource, "Hit stump("),
  extract(shapesSource, "Hit well("),
  extract(shapesSource, "Hit statue("),
  extract(shapesSource, "Hit tent("),
  extract(shapesSource, "Hit tableShape("),
  extract(shapesSource, "Hit shelf("),
];
let glsl = parts.join("\n\n").replace(/\$\{PROP_MATERIALS\.(\w+)\}/g, (_, name) => {
  if (!MATERIALS[name]) throw new Error("material " + name);
  return MATERIALS[name];
});
if (glsl.includes("${")) throw new Error("sobrou interpolação");
glsl = glsl.replace(/`/g, "'");

const out = `// Formas de objetos que já estão no app (cópia de client/src/map/props/propShader.ts e propShapes.ts em 2026-12-13),
// para a linha de Referência da página de teste dos objetos da 2.18: os novos são comparados com o padrão de hoje.
// Gerado por docs/design/objetos-referencia-gerar.cjs; se o app mudar, gerar de novo em vez de editar à mão.
window.OBJETOS_REFERENCIA = {};
OBJETOS_REFERENCIA.SHAPES = \`
${glsl}
\`;
OBJETOS_REFERENCIA.SHAPE_CALL = {
  boulder: "boulder(q, seed)", barrel: "barrel(q, seed)", cart: "cart(q, seed)", crates: "crates(q, seed)",
  log: "logShape(q, seed)", stump: "stump(q, seed)", well: "well(q, seed)", statue: "statue(q, seed)", tent: "tent(q, seed)",
  table: "tableShape(q, seed)", shelf: "shelf(q, seed)",
};
`;
fs.writeFileSync(path.join(root, "docs/design/objetos-referencia-glsl.js"), out);
console.log("ok", out.split("\n").length, "linhas");
