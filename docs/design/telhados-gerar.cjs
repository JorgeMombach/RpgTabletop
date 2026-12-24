// Gera client/src/map/house/houseShapes.ts a partir do GLSL aprovado da página dos telhados (telhados-glsl.js), sem
// reescrever: só troca o `texture` das fotos por `roofPhoto` (nível de detalhe do preparo, sem derivada dentro de
// condicional) e os nomes dos formatos pelos ids do app. Uso, da raiz do repositório: node docs/design/telhados-gerar.cjs
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "../..");
const window = {};
const source = fs.readFileSync(path.join(root, "docs/design/telhados-glsl.js"), "utf8").replace(/\r\n/g, "\n");
new Function("window", source.replace("window.TELHADOS = {};", "window.TELHADOS = {}; var TELHADOS = window.TELHADOS;"))(window);
const page = window.TELHADOS;
for (const key of ["HEIGHT", "SURFACE", "FINISH"]) {
  if (page[key].includes("`") || page[key].includes("${")) throw new Error(`${key}: crase ou \${ no GLSL`);
}
const IDS = { casebre: "hut", casa: "house", estreita: "narrow", sobrado: "townhouse", emL: "lshape", estalagem: "inn" };
const numbers = (rows) => `[${rows.map((row) => `[${row.join(", ")}]`).join(", ")}]`;
const models = Object.entries(IDS).map(([name, id]) => {
  const { wings, chimneys, dormers } = page.MODELS[name];
  return `  ${id}: { wings: ${numbers(wings)}, chimneys: ${numbers(chimneys)}, dormers: ${numbers(dormers.map(([x, y, side]) => [x, y, side ? -1 : 1]))} },`;
});
const glsl = [page.HEIGHT, page.SURFACE, page.FINISH].join("").trim().replace(/\btexture\(/g, "roofPhoto(");
const out = `import type { HouseModel } from "@rpg/shared";

/**
 * Casas só de telhado (B-68), vindas sem reescrever da página aprovada (docs/design/telhados-teste.html, GLSL em
 * docs/design/telhados-glsl.js). Gerado por \`node docs/design/telhados-gerar.cjs\`: não editar à mão.
 */

/** Uma casa em peças, em casas a partir do centro do lote. */
export interface HouseParts {
  /** Alas: centro, meias medidas, cumeeira (0 = ao longo de x, 1 = de y), ponta (0 = empena, 1 = quatro águas), pé-direito. */
  wings: readonly (readonly [number, number, number, number, number, number, number])[];
  /** Centro de cada chaminé. */
  chimneys: readonly (readonly [number, number])[];
  /** Lucarnas: centro e lado para onde a janela olha (1 = baixo, -1 = cima). */
  dormers: readonly (readonly [number, number, number])[];
}

export const HOUSE_PARTS: Record<HouseModel, HouseParts> = {
${models.join("\n")}
};

/** Altura, cobertura e acabamento do telhado. Precisa de PROP_NOISE, uNoUnroll e \`roofPhoto\` antes. */
export const ROOF_GLSL = \`
${glsl}
\`;
`;
fs.mkdirSync(path.join(root, "client/src/map/house"), { recursive: true });
fs.writeFileSync(path.join(root, "client/src/map/house/houseShapes.ts"), out);
console.log(out.split("\n").length, "linhas");
