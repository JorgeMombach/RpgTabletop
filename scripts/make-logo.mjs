// Gera o logo do app (B-33): o escudo em contorno que sobe pela direita e vira a cabeça do dragão, com o J dentro,
// e o selo escuro com "JAMAL'S TABLETOP" em volta. Desenho aprovado em docs/design/logo-teste.html (bateria 5, D1).
// As letras são da fonte MedievalSharp (OFL, @fontsource/medievalsharp) convertidas em contorno aqui, para o logo
// não depender de fonte instalada nem de rede. Saídas:
//   client/src/components/logoPaths.ts  (caminhos usados por Logo.tsx: Logo e LogoSeal)
//   o favicon embutido em client/index.html
//   assets/logo.svg, assets/logo-pequeno.svg, assets/logo-selo.svg  (README, npm run icon)
// Rodar: npm run logo (depois, npm run icon para os ícones do executável).
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import opentype from "opentype.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fontFile = path.join(root, "node_modules/@fontsource/medievalsharp/files/medievalsharp-latin-400-normal.woff");
const fontBuffer = readFileSync(fontFile);
const font = opentype.parse(fontBuffer.buffer.slice(fontBuffer.byteOffset, fontBuffer.byteOffset + fontBuffer.byteLength));

const BRONZE = "#c9a467";
const DARK = "#1b161f";

// ---------------- Desenho em 256 × 256 ----------------
/** O escudo: um traço só, do topo (perto da cabeça) pela esquerda, ponta embaixo e subindo pela direita. */
const SHIELD = "M164 60 L66 60 L66 120 C66 168 94 198 128 218 C162 198 190 168 190 120 L190 76";
/** A cabeça do dragão, onde o traço da direita termina, olhando para fora. */
const HEAD = "M183 80 L183 50 L200 40 L232 46 L214 55 L228 62 L204 62 L197 80 Z";
const HORN = "M188 46 L166 26 L198 40 Z";
const EYE = "M200 46 L210 46 L204 50 Z";

/** Transforma os comandos de um caminho do opentype.js ponto a ponto. */
function mapPath(glyphPath, transform) {
  for (const command of glyphPath.commands) {
    for (const [xKey, yKey] of [
      ["x", "y"],
      ["x1", "y1"],
      ["x2", "y2"],
    ]) {
      if (command[xKey] === undefined) continue;
      const [x, y] = transform(command[xKey], command[yKey]);
      command[xKey] = x;
      command[yKey] = y;
    }
  }
  return glyphPath;
}

/** O J centrado em (cx, cy), com `size` de corpo. */
function letterJ(size, cx, cy) {
  const glyphPath = font.getPath("J", 0, 0, size);
  const box = glyphPath.getBoundingBox();
  const dx = cx - (box.x1 + box.x2) / 2;
  const dy = cy - (box.y1 + box.y2) / 2;
  return mapPath(glyphPath, (x, y) => [x + dx, y + dy]).toPathData(2);
}

/**
 * Texto em arco, centrado no alto (`top`) ou embaixo do círculo, com a base das letras no raio `radius`.
 * No alto a leitura vai da esquerda para a direita por cima; embaixo, por baixo, com as letras de pé.
 */
function arcText(text, size, spacing, radius, top, cx = 128, cy = 128) {
  const scale = size / font.unitsPerEm;
  const glyphs = font.stringToGlyphs(text);
  const advances = glyphs.map((glyph) => glyph.advanceWidth * scale);
  const length = advances.reduce((sum, advance) => sum + advance, 0) + spacing * (glyphs.length - 1);
  let offset = -length / 2;
  const parts = [];
  glyphs.forEach((glyph, index) => {
    const middle = offset + advances[index] / 2;
    const angle = top ? (3 * Math.PI) / 2 + middle / radius : Math.PI / 2 - middle / radius;
    const rotation = top ? angle + Math.PI / 2 : angle - Math.PI / 2;
    const baseX = cx + radius * Math.cos(angle);
    const baseY = cy + radius * Math.sin(angle);
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    const glyphPath = glyph.getPath(-advances[index] / 2, 0, size);
    parts.push(mapPath(glyphPath, (x, y) => [baseX + x * cos - y * sin, baseY + x * sin + y * cos]).toPathData(2));
    offset += advances[index] + spacing;
  });
  return parts.join("");
}

const J = letterJ(128, 128, 132);
const NAME_TOP = arcText("JAMAL'S", 23, 4, 94, true);
const NAME_BOTTOM = arcText("TABLETOP", 23, 4, 106, false);

// ---------------- SVGs ----------------
/** O desenho do ícone; `heavy` engrossa o traço para 32 px ou menos (senão some). */
function markShapes(heavy) {
  const stroke = heavy ? 22 : 14;
  const letterStroke = heavy ? 10 : 5;
  return [
    `<path d="${SHIELD}" fill="none" stroke="${BRONZE}" stroke-width="${stroke}" stroke-linejoin="round"/>`,
    `<path d="${HEAD}" fill="${BRONZE}"/>`,
    `<path d="${HORN}" fill="${BRONZE}"/>`,
    heavy ? "" : `<path d="${EYE}" fill="${DARK}"/>`,
    `<path d="${J}" fill="${BRONZE}" stroke="${BRONZE}" stroke-width="${letterStroke}" stroke-linejoin="round"/>`,
  ].join("");
}

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">${body}</svg>\n`;
const sealBody = [
  `<circle cx="128" cy="128" r="122" fill="${DARK}"/>`,
  `<circle cx="128" cy="128" r="116" fill="none" stroke="${BRONZE}" stroke-width="5"/>`,
  `<circle cx="128" cy="128" r="84" fill="none" stroke="${BRONZE}" stroke-width="3"/>`,
  `<path d="${NAME_TOP}${NAME_BOTTOM}" fill="${BRONZE}"/>`,
  `<path d="M22 128L28 122L34 128L28 134ZM222 128L228 122L234 128L228 134Z" fill="${BRONZE}"/>`,
  `<g transform="translate(50 50) scale(${156 / 256})">${markShapes(false)}</g>`,
].join("");

// Favicon: a versão grossa num quadrado escuro (na aba clara, o bronze sozinho some). Vai embutido no index.html,
// como antes, para não depender do caminho em que o app é servido.
const favicon = svg(`<rect x="4" y="4" width="248" height="248" rx="52" fill="${DARK}"/>${markShapes(true)}`).trim();
const indexFile = path.join(root, "client/index.html");
const indexHtml = readFileSync(indexFile, "utf8");
const iconLink = /<link rel="icon" type="image\/svg\+xml" href="[^"]*" \/>/;
if (!iconLink.test(indexHtml)) throw new Error('client/index.html: não achei o <link rel="icon">');
writeFileSync(indexFile, indexHtml.replace(iconLink, `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(favicon)}" />`));

writeFileSync(path.join(root, "assets/logo.svg"), svg(markShapes(false)));
writeFileSync(path.join(root, "assets/logo-pequeno.svg"), svg(markShapes(true)));
writeFileSync(path.join(root, "assets/logo-selo.svg"), svg(sealBody));

const module = `// Gerado por scripts/make-logo.mjs (não editar à mão): caminhos do logo em 256 × 256.
// Letras da fonte MedievalSharp (SIL Open Font License 1.1) convertidas em contorno.
export const LOGO_BRONZE = "${BRONZE}";
export const LOGO_DARK = "${DARK}";
export const LOGO_SHIELD = "${SHIELD}";
export const LOGO_HEAD = "${HEAD}";
export const LOGO_HORN = "${HORN}";
export const LOGO_EYE = "${EYE}";
export const LOGO_J = "${J}";
export const LOGO_NAME = "${NAME_TOP}${NAME_BOTTOM}";
`;
writeFileSync(path.join(root, "client/src/components/logoPaths.ts"), module);
console.log("✓ client/src/components/logoPaths.ts, favicon em client/index.html, assets/logo.svg, assets/logo-pequeno.svg, assets/logo-selo.svg");
