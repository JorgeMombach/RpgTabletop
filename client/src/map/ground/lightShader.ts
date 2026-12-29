import { NO_UNROLL } from "./glKit";
import { HEIGHT_CODE } from "./heightCode";
/**
 * Shaders da luz (docs/design/luz.md), do teste aprovado (`docs/design/luz-teste.html`). Em vez de testar cada parede
 * em cada pixel (o teste), o recorte de cada tocha e a sombra de cada parede são polígonos (contas de
 * `shared/src/light.ts`) desenhados pela placa: a mesma imagem, com o custo de uns poucos triângulos.
 *
 * O mapa de luz é guardado pela metade (0–1 = luz de 0 a 2), para caber a luz forte perto da tocha numa textura comum.
 */

/** O teste foi feito a 48 px por casa. */
export const TEST_CELL = 48;

const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
// Cor da chama no instante: oscila entre laranja e amarelo (a luz no chão acompanha).
float flameShift(float seed) { return noise(vec2(uTime * 2.3 + seed * 5.0, seed * 3.1)); }
vec3 flameColor(float seed) { return mix(vec3(1.0, 0.5, 0.18), vec3(1.0, 0.8, 0.38), flameShift(seed)); }
float flicker(float seed) { return 0.86 + 0.14 * noise(vec2(uTime * 7.0 + seed * 13.0, seed)); }
`;

/** Polígonos em casas (recortes, sombras, quadrados das chamas) levados para a tela. */
export const GEOMETRY_VERTEX = `#version 300 es
in vec2 aCell;
uniform vec4 uMapGrid;     // offsetX, offsetY, cellPx do mapa e 0
uniform vec3 uStage;       // x, y e escala do palco (mapa -> tela)
uniform vec2 uScreen;      // tamanho da tela (px CSS)
out vec2 vCell;
void main() {
  vCell = aCell;
  vec2 screen = (uMapGrid.xy + aCell * uMapGrid.z) * uStage.z + uStage.xy;
  vec2 clip = screen / uScreen * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`;

/** Sombra do sol: soma a sua parte na máscara (5 sombras um pouco diferentes = borda macia). */
export const SHADOW_FRAGMENT = `#version 300 es
precision highp float;
${NO_UNROLL}
out vec4 outColor;
uniform float uWeight;
void main() { outColor = vec4(uWeight, 0.0, 0.0, 1.0); }`;

/**
 * Sombra macia (docs/design/sombras.md): a máscara da sombra do sol desfocada numa direção (`uStep`, um passo em
 * fração da textura), nove amostras com pesos de gaussiana. Duas passadas (de lado e de cima) fazem o desfoque inteiro.
 */
export const SHADOW_BLUR_FRAGMENT = `#version 300 es
precision highp float;
${NO_UNROLL}
out vec4 outColor;
uniform sampler2D uImage;
uniform vec2 uCanvas;
uniform vec2 uStep;
const float WEIGHTS[5] = float[5](0.2270, 0.1945, 0.1216, 0.0541, 0.0162);
void main() {
  vec2 at = gl_FragCoord.xy / uCanvas;
  float sum = texture(uImage, at).r * WEIGHTS[0];
  for (int k = 1; k < 5 + uNoUnroll; k++) {
    sum += (texture(uImage, at + uStep * float(k)).r + texture(uImage, at - uStep * float(k)).r) * WEIGHTS[k];
  }
  outColor = vec4(sum, 0.0, 0.0, 1.0);
}`;

/**
 * Ambiente + sol fora da sombra (guardado pela metade). Debaixo do telhado invisível (cômodo fechado,
 * docs/design/paredes.md): sem sombra e só uma parte do sol (`uIndoor`).
 */
export const AMBIENT_FRAGMENT = `#version 300 es
precision highp float;
${NO_UNROLL}
out vec4 outColor;
uniform sampler2D uShadow, uRoof;
uniform vec2 uCanvas;
uniform vec3 uAmbient, uSun;
uniform float uIndoor;
void main() {
  vec2 at = gl_FragCoord.xy / uCanvas;
  float shadow = clamp(texture(uShadow, at).r, 0.0, 1.0);
  float roof = clamp(texture(uRoof, at).r, 0.0, 1.0);
  outColor = vec4((uAmbient + uSun * mix(1.0 - shadow, uIndoor, roof)) * 0.5, 1.0);
}`;

/**
 * Leitura do mapa de alturas (docs/design/sombras.md): a altura em casas num ponto do mapa (fora da área: chão) e,
 * em `heightsAt`, tudo o que o mapa guarda ali, em casas: topo (x), onde começa a copa do ponto, tronco incluído (y,
 * 0 fora de copa) e onde começa o que bloqueia (w; a copa começa no alto, o resto no chão; sem nada, 4). E o começo
 * dos passos, um pouco diferente em cada pixel (a borda da sombra sai macia, sem degraus).
 */
export const HEIGHT_SAMPLE = `
uniform sampler2D uHeights;
uniform vec4 uHeightArea;   // canto e tamanho, em casas
${HEIGHT_CODE}
// Alturas absolutas no ponto (casas): topo, começo da copa, chão do relevo, começo do que bloqueia (heightCode.ts).
vec4 heightsAt(vec2 cell) {
  vec2 uv = (cell - uHeightArea.xy) / uHeightArea.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0, HEIGHT_FLOOR, 0.0, 99.0);
  vec4 v = textureLod(uHeights, vec2(uv.x, 1.0 - uv.y), 0.0);
  return vec4(decodeHeight(v.r), decodeHeight(v.g), decodeHeight(v.b), decodeHeight(v.a));
}
// Topo do que bloqueia no ponto (objeto ou token); só chão: nada (o relevo faz a própria sombra no passo dele).
float blockerTop(vec4 span) { return span.w < span.x - 0.005 ? span.x : -99.0; }
float stepJitter() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
`;

/** Luz de uma tocha dentro do recorte dela: cai devagar, tremula e tem a cor da chama (somada, pela metade). */
/**
 * A marcha da tocha no mapa de alturas (docs/design/sombras.md), dividida entre a tocha e a luz dos efeitos: usa
 * `vCell`, `uCenter`, `uTorchHeight`, `uTorchSkip` e `uUseHeights` (e `HEIGHT_SAMPLE` antes).
 */
const HEIGHT_SHADE = `
/**
 * Quanto de sombra de objetos e tokens (docs/design/sombras.md): do ponto até a tocha, o raio vai da altura do ponto à
 * da chama; quem o raio atravessar faz sombra (o portador, dentro de uTorchSkip, não conta). A conta da página
 * aprovada, com a copa começando no alto: a tocha abaixo dela passa por baixo e ilumina o chão embaixo da copa.
 */
float heightShade() {
  if (uUseHeights == 0) return 0.0;
  vec4 here = heightsAt(vCell);
  // embaixo da copa, com a tocha abaixo dela: o ponto recebe como chão (no tronco, sem a sombra dele mesmo)
  bool under = uTorchHeight < here.y;
  float h0 = under ? here.z : here.x;
  vec2 to = uCenter - vCell;
  float dist = length(to);
  float jitter = stepJitter();
  float shade = 0.0;
  for (int i = 0; i < 16 + uNoUnroll; i++) {
    float k = (float(i) + jitter) / 17.0;
    vec2 at = vCell + to * k;
    vec4 span = heightsAt(at);
    float ray = mix(h0, uTorchHeight, k);
    // dentro do objeto: abaixo do topo e, na copa, acima do começo (no chão, o começo não conta: a sombra no pé fica)
    // começa no pé (no chão do relevo): só o topo conta; copa ou nada (só chão, começo no teto): entre o começo e o topo
    float inside = span.w <= span.z + 0.01 ? span.x - ray : min(span.x - ray, ray - span.w);
    float above = distance(at, uCenter) < uTorchSkip || (under && distance(at, vCell) < 0.2) ? -1.0 : inside;
    shade = max(shade, smoothstep(0.02, 0.06 + dist * (1.0 - k) * 0.04, above));
  }
  return shade;
}
`;

/**
 * Só a sombra de objetos e tokens de uma tocha (B-39), no quadrado em volta dela: o mapa de luz da tocha a lê depois em
 * cada leque. A marcha usa o meio da tocha (não a origem macia), então era a mesma nos 4 leques e saía 4 vezes.
 */
export const TORCH_SHADE_FRAGMENT = `#version 300 es
precision highp float;
${NO_UNROLL}
in vec2 vCell;
out vec4 outColor;
uniform vec2 uCenter;
uniform float uTorchHeight, uTorchSkip;
uniform int uUseHeights;
${HEIGHT_SAMPLE}
${HEIGHT_SHADE}
void main() {
  outColor = vec4(heightShade(), 0.0, 0.0, 1.0);
}`;

export const TORCH_FRAGMENT = `#version 300 es
precision highp float;
${NO_UNROLL}
in vec2 vCell;
out vec4 outColor;
uniform vec2 uCenter;
uniform float uReach, uSeed, uStrength, uWeight, uTime;
uniform float uTinted;   // 1 = luz colorida (docs/design/luzes.md), com a cor uColor; 0 = a chama de sempre
uniform vec3 uColor;
uniform int uFlicker;    // 0 chama, 1 pouco (lanterna), 2 pulso (orbe)
// sombra de objetos e tokens já calculada (TORCH_SHADE_FRAGMENT), no mesmo pixel do mapa de luz; 0 = sem sombra
uniform sampler2D uShade;
uniform int uShaded;
${NOISE}
float heightShade() {
  return uShaded == 0 ? 0.0 : texelFetch(uShade, ivec2(gl_FragCoord.xy), 0).r;
}
void main() {
  float d = distance(vCell, uCenter);
  float wobble = 1.0 + 0.04 * (noise(vec2(uTime * 3.0, uSeed * 7.0)) - 0.5);
  float fall = pow(max(1.0 - d / (uReach * wobble), 0.0), 1.7);
  vec3 warm = uTinted > 0.5 ? uColor * mix(0.92, 1.05, flameShift(uSeed)) : mix(vec3(1.0, 0.6, 0.3), vec3(1.0, 0.78, 0.45), flameShift(uSeed));
  float shake = uFlicker == 2 ? 0.82 + 0.18 * sin(uTime * 1.7 + uSeed) : uFlicker == 1 ? 0.95 + 0.05 * noise(vec2(uTime * 5.0, uSeed)) : flicker(uSeed);
  outColor = vec4(warm * fall * uStrength * shake * 1.6 * uWeight * 0.5 * (1.0 - heightShade()), 1.0);
}`;

/**
 * Mapa de luz para a tela: dobra de volta e aplica o brilho mínimo (o do mestre). Com `uLift`, ele soma em vez de cortar:
 * alto (construindo no escuro), o corte por canal deixava vermelha a luz das tochas.
 */
export const LIGHT_OUT_FRAGMENT = `#version 300 es
precision highp float;
${NO_UNROLL}
out vec4 outColor;
uniform sampler2D uLight;
uniform vec2 uCanvas;
uniform vec3 uFloor;
uniform float uLift;
uniform vec4 uMapGrid;      // offsetX, offsetY, cellPx do mapa e 0
uniform vec3 uStage;        // x, y e escala do palco
uniform vec2 uScreen;       // tela (px CSS)
uniform vec3 uFrame;        // moldura: colunas, linhas e 1 (0 = sem moldura)
uniform vec3 uOpen;         // luz geral da cena (ambiente + sol), sem sombra
void main() {
  vec3 light = texture(uLight, gl_FragCoord.xy / uCanvas).rgb * 2.0;
  // fora da moldura (a mesa): só a luz geral, sem a sombra do relevo nem a poça das tochas
  if (uFrame.z > 0.5) {
    vec2 screen = vec2(gl_FragCoord.x, uCanvas.y - gl_FragCoord.y) * (uScreen / uCanvas);
    vec2 cell = ((screen - uStage.xy) / uStage.z - uMapGrid.xy) / uMapGrid.z;
    if (cell.x < 0.0 || cell.y < 0.0 || cell.x > uFrame.x || cell.y > uFrame.y) light = uOpen;
  }
  // Um tico de ruído some com os degraus da queda da luz (anéis) na imagem de 8 bits.
  float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  vec3 lit = uLift > 0.5 ? light + uFloor * (1.0 - min(light, vec3(1.0))) : max(light, uFloor);
  outColor = vec4(min(lit, vec3(1.0)) + dither, 1.0);
}`;

/**
 * Brilho em volta da tocha de um token (no quadrado em volta dela); a chama vai no selo, desenhado com o token. As
 * fontes fixas têm corpo, chama e brilho próprios (passo das fontes de luz, docs/design/luzes.md).
 */
export const FLAME_FRAGMENT = `#version 300 es
precision highp float;
${NO_UNROLL}
in vec2 vCell;
out vec4 outColor;
uniform vec2 uFlame;      // centro do token, em casas
uniform float uSeed, uTime, uTorch;
${NOISE}
void main() {
  // Em px do teste (48 por casa).
  vec2 local = (vCell - uFlame) * ${TEST_CELL}.0;
  float d = length(local);
  vec3 color = flameColor(uSeed) * exp(-d / (10.0 * flicker(uSeed))) * uTorch * 0.5;
  // Somado por cima (mistura "tela" na camada). A cor vai pré-multiplicada de verdade (alfa ≥ cada canal): com alfa
  // zero e cor acesa, o navegador pode zerar o brilho ao copiar a imagem. Com a mistura "tela", dá o mesmo resultado.
  outColor = vec4(color, clamp(max(color.r, max(color.g, color.b)), 0.0, 1.0));
}`;

/**
 * Sombra do sol ou da lua de objetos e tokens (docs/design/sombras.md), na máscara de sombra (pela maior): do ponto,
 * anda até a luz; quem estiver acima do raio (que sobe 1/shadowCells por casa) faz sombra. A conta da página aprovada.
 */
export const HEIGHT_SUN_FRAGMENT = `#version 300 es
precision highp float;
${NO_UNROLL}
out vec4 outColor;
uniform vec4 uMapGrid;
uniform vec3 uStage;
uniform vec2 uScreen, uCanvas;
uniform vec2 uSunDir;        // para onde a sombra cai
uniform float uShadowCells;  // comprimento da sombra por casa de altura
${HEIGHT_SAMPLE}
void main() {
  vec2 screen = vec2(gl_FragCoord.x, uCanvas.y - gl_FragCoord.y) * (uScreen / uCanvas);
  vec2 p = ((screen - uStage.xy) / uStage.z - uMapGrid.xy) / uMapGrid.z;
  float h0 = heightsAt(p).x;
  float jitter = stepJitter();
  float reach = 2.6 * uShadowCells;
  float shade = 0.0;
  for (int i = 0; i < 32 + uNoUnroll; i++) {
    float d = (float(i) + jitter) / 32.0 * reach;
    float above = blockerTop(heightsAt(p - uSunDir * d)) - (h0 + d / uShadowCells);
    shade = max(shade, smoothstep(0.02, 0.06 + d * 0.05, above));
  }
  outColor = vec4(shade * 0.85, 0.0, 0.0, 1.0);
}`;

/**
 * Luz de um efeito de área (docs/design/efeitos.md): perto, pela área desfocada (a máscara do efeito); mais longe,
 * caindo com a distância ao meio menos o raio da área (sem blocos). Tremido do fogo, pisca da eletricidade ou calma;
 * a força segue a da tocha da cena; objetos e tokens fazem sombra pela marcha da tocha, a partir do meio.
 */
export const AREA_LIGHT_FRAGMENT = `#version 300 es
precision highp float;
${NO_UNROLL}
in vec2 vCell;
out vec4 outColor;
uniform vec2 uCenter;
uniform float uTime, uSeed, uStrength, uScene, uReach, uRadius;
uniform vec3 uColor;
uniform int uFlicker;            // 0 calmo, 1 fogo, 2 eletricidade
uniform float uTorchHeight, uTorchSkip;
uniform int uUseHeights;
uniform sampler2D uMask;
uniform vec4 uBox;               // caixa da máscara (casas, sem o arrasto)
uniform vec2 uOffset;            // arrasto do token que o efeito acompanha
${NOISE}
${HEIGHT_SAMPLE}
${HEIGHT_SHADE}
float maskAt(vec2 cell, float cells) {
  vec2 uv = (cell - uOffset - uBox.xy) / uBox.zw;
  float lod = max(0.0, log2(max(1.0, cells * 8.0)) - 1.0);
  vec2 step = vec2(cells * 0.35) / uBox.zw;
  float sum = textureLod(uMask, uv, lod).r * 2.0;
  sum += textureLod(uMask, uv + vec2(step.x, step.y), lod).r + textureLod(uMask, uv + vec2(-step.x, step.y), lod).r;
  sum += textureLod(uMask, uv + vec2(step.x, -step.y), lod).r + textureLod(uMask, uv - step, lod).r;
  return sum / 6.0;
}
void main() {
  float near = maskAt(vCell, 1.0);
  float dist = max(0.0, distance(vCell, uCenter) - uRadius);
  float far = pow(clamp(1.0 - dist / uReach, 0.0, 1.0), 2.0);
  float glow = clamp(near * 0.6 + far * 0.9, 0.0, 1.0);
  float wave = uFlicker == 1 ? 0.85 + 0.15 * noise(vec2(uTime * 0.7 * 10.0, uSeed)) : uFlicker == 2 ? 0.6 + 0.4 * step(0.3, fract(sin(floor(uTime * 9.0) * 12.98) * 437.5)) : 1.0;
  outColor = vec4(uColor * glow * uStrength * uScene * wave * (1.0 - heightShade()), 1.0);
}`;

/** Escuridão de um efeito (docs/design/efeitos.md): multiplica a luz por 1 − 0,93 × área. */
export const AREA_DARK_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vCell;
out vec4 outColor;
uniform sampler2D uMask;
uniform vec4 uBox;
uniform vec2 uOffset;
void main() {
  vec2 uv = (vCell - uOffset - uBox.xy) / uBox.zw;
  float area = textureLod(uMask, uv, 2.0).r;
  outColor = vec4(vec3(1.0 - 0.93 * smoothstep(0.15, 0.6, area)), 1.0);
}`;
