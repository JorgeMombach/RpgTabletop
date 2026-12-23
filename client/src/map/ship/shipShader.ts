import { SCHOONER_DECK_HEIGHT } from "@rpg/shared";
import { NO_UNROLL } from "../ground/glKit";
import { HEIGHT_CODE } from "../ground/heightCode";
import { PROP_NOISE } from "../props/propShader";
import { PROP_MATERIAL_GLSL, PROP_SHAPE_LIBRARY } from "../props/propShapes";
import { PROP_SHAPE_HELPERS_2_18 } from "../props/propShapesNew";
import type { ShipPiece } from "./shipLayout";
import { SHIP_COMMON, SHIP_HULL_SHAPE, SHIP_RIG_SHAPE, SHIP_TRIM } from "./shipShapes";

/**
 * Navio na placa de vídeo (docs/design/navio.md), portado da página aprovada (docs/design/navio-teste.html). Como os
 * objetos: a forma de cada peça é assada uma vez (forma e inclinação) e o desenho lê as duas. A diferença é a textura
 * própria, retangular, em vez de um lugar no atlas.
 */

const SHAPE_CALL: Record<ShipPiece, string> = { hull: "schoonerHull(q, seed)", rig: "schoonerRig(q, seed)" };
const SHAPE_SOURCE: Record<ShipPiece, string> = { hull: SHIP_HULL_SHAPE, rig: SHIP_RIG_SHAPE };

/**
 * Assa uma peça (triângulo da tela inteira, com o viewport da textura e o recorte da faixa). Uma saída só (B-45): com
 * `uOutput` 0 sai a forma (R = distância até a borda, G = altura, B = distância até a borda da parte de cima, A =
 * material e tom), que lê o ponto uma vez; com 1, a inclinação com a sombra de cantos, que lê também os vizinhos. O
 * mesmo programa nas duas, para compilar uma vez.
 */
export function shipBakeFragment(piece: ShipPiece): string {
  return `#version 300 es
precision highp float;
${NO_UNROLL}
out vec4 outColor;
uniform vec2 uReach, uResolution;
uniform float uCenterX, uSeed;
uniform int uOutput;
${PROP_NOISE}
${PROP_MATERIAL_GLSL}
${PROP_SHAPE_LIBRARY}
${PROP_SHAPE_HELPERS_2_18}
${SHIP_TRIM}
${SHIP_COMMON}
${SHAPE_SOURCE[piece]}
Hit shapeAt(vec2 q) { float seed = uSeed; return ${SHAPE_CALL[piece]}; }
void main() {
  vec2 q = vec2(uCenterX, 0.0) + (gl_FragCoord.xy / uResolution * 2.0 - 1.0) * uReach;
  float texel = uReach.x * 2.0 / uResolution.x;
  Hit o = none();
  float hx = 0.0, hy = 0.0, ex = 0.0, ey = 0.0, occlusion = 0.0;
  int samples = uOutput == 0 ? 1 : 15;
  for (int k = 0; k < samples + uNoUnroll; k++) {
    int ring = k - 3;
    float ringRadius = ring < 6 ? 0.045 : 0.12;
    float ringAngle = (float(ring % 6) + (ring < 6 ? 0.0 : 0.5)) / 6.0 * TAU;
    vec2 at = k >= 3 ? q + vec2(cos(ringAngle), sin(ringAngle)) * ringRadius : q + (k == 1 ? vec2(texel, 0.0) : k == 2 ? vec2(0.0, texel) : vec2(0.0));
    Hit part = shapeAt(at);
    if (k == 0) {
      o = part;
      // longe de tudo: só a distância importa
      if (o.sd < -0.3) break;
    } else if (k == 1) { hx = part.h; ex = part.edge; }
    else if (k == 2) {
      hy = part.h; ey = part.edge;
      // fora da silhueta: sem acabamento (só a inclinação)
      if (o.sd <= 0.0) break;
    } else {
      float rise = (part.sd > 0.0 ? part.h : 0.0) - o.h;
      occlusion += clamp(rise / ringRadius * 0.5, 0.0, 1.0) * (ring < 6 ? 1.0 : 0.6);
    }
  }
  if (uOutput == 0) {
    outColor = vec4(clamp(0.5 + o.sd * 2.0, 0.0, 1.0), clamp(o.h / 4.0, 0.0, 1.0), clamp(o.edge * 4.0, 0.0, 1.0), (float(o.mat) * 16.0 + floor(clamp(o.tone, 0.0, 1.0) * 15.0 + 0.5)) / 255.0);
    return;
  }
  // degrau entre partes não vira parede (o contorno de dentro marca): a inclinação é limitada
  vec2 grad = vec2(hx - o.h, hy - o.h) / texel;
  grad *= min(1.0, 2.5 / max(length(grad), 1e-4));
  vec2 slope = -grad;
  float ao = 1.0;
  if (o.sd > 0.0) {
    vec2 towardInside = vec2(ex - o.edge, ey - o.edge);
    float bevel = o.edge < 0.25 && length(towardInside) > 1e-6 ? 1.0 - smoothstep(0.0, max(0.03, 2.5 * texel), o.edge) : 0.0;
    slope += -normalize(towardInside + 1e-9) * 2.0 * bevel;
    ao = clamp(1.0 - 1.5 * clamp(occlusion / 9.6, 0.0, 1.0), 0.3, 1.0);
  }
  vec3 n = normalize(vec3(slope, 1.0));
  outColor = vec4(n.xy * 0.5 + 0.5, ao, 1.0);
}`;
}

/** Um retângulo por peça: a caixa assada, no lugar e no giro do navio. */
export const SHIP_VERTEX = `#version 300 es
precision highp float;
in vec2 aCorner;
uniform vec4 uMapGrid;
uniform vec3 uStage;
uniform vec2 uScreen;
uniform vec3 uPlace;      // centro do casco (casas) e giro (rad)
uniform vec2 uReach;
uniform float uCenterX;
out vec2 vLocal;
out vec2 vWorld;
out vec2 vBaked;
void main() {
  vec2 local = vec2(uCenterX, 0.0) + aCorner * uReach;
  float c = cos(uPlace.z), s = sin(uPlace.z);
  vec2 world = uPlace.xy + mat2(c, s, -s, c) * local;
  vec2 screen = (world * uMapGrid.z + uMapGrid.xy) * uStage.z + uStage.xy;
  gl_Position = vec4(screen.x / uScreen.x * 2.0 - 1.0, 1.0 - screen.y / uScreen.y * 2.0, 0.0, 1.0);
  vLocal = local;
  vWorld = world;
  vBaked = aCorner * 0.5 + 0.5;
}`;

const DRAW_COMMON = `#version 300 es
precision highp float;
${NO_UNROLL}
in vec2 vLocal;
in vec2 vWorld;
in vec2 vBaked;
out vec4 outColor;
uniform sampler2D uShape;
`;

/**
 * A cor de uma peça (casco ou mastreação, `uHull` 1 ou 0), no alvo ligado, com a luz relativa ao chão plano (a da cena,
 * a sombra e as tochas vêm do mapa de luz). O navio só usa madeira, ferro, pano e tinta: com os 16 materiais dos
 * objetos o programa levava 5,5 s para compilar na integrada.
 */
export const SHIP_DRAW_FRAGMENT = `${DRAW_COMMON}
uniform vec4 uMapGrid;
uniform vec3 uStage;
uniform vec3 uPlace;
uniform vec2 uScreen, uCanvas, uReach;
uniform sampler2D uSlope, uDirt;
// detalhe de foto (propDetails.ts): RG = relevo, B = claro/escuro em volta de 0,5, A = ferrugem; uDetailOn 0 = ainda sem
uniform sampler2D uWoodLight, uWoodDark, uIronTex;
uniform int uDetailOn, uHull;
uniform vec3 uLightDir;
uniform float uLightAmount, uAmbientLum, uSunLum, uSeed;
${PROP_NOISE}
${PROP_MATERIAL_GLSL}
${SHIP_TRIM}
/** Pixels do aparelho por casa do mapa. */
float devicePerCell() { return uMapGrid.z * uStage.z * (uCanvas.x / uScreen.x); }
/** Nível de detalhe pelo tamanho do pixel (leitura sem derivada: dentro de condicional não pode). */
float detailLod(int side, float uvPerCell) { return max(0.0, log2(max(float(side) * uvPerCell / devicePerCell(), 1e-6))); }
/** Luz da face relativa ao chão plano (1 no plano), a mesma dos objetos. */
float relativeShade(vec3 n) {
  float flatLit = max(uLightDir.z, 0.35);
  float flatLight = uAmbientLum + uSunLum * 0.8;
  float shade = (uAmbientLum + uSunLum * 0.8 * max(dot(n, uLightDir), 0.0) / flatLit) / max(flatLight, 0.001);
  return clamp(mix(1.0, shade, max(uLightAmount, 0.5)), 0.3, 1.6);
}
int materialOf(float stored) { return int(floor(floor(stored * 255.0 + 0.5) / 16.0)); }
float toneOf(float stored) { return mod(floor(stored * 255.0 + 0.5), 16.0) / 15.0; }
float stored(int mat, float tone) { return (float(mat) * 16.0 + floor(tone * 15.0 + 0.5)) / 255.0; }
/** Cor base, sem textura, da parte guardada no A da forma (material e tom). */
vec3 baseTint(float packed) {
  int mat = materialOf(packed);
  float tone = toneOf(packed);
  if (mat == M_PAINT) return paintBase(paintLevel(tone));
  if (mat == M_IRON) return vec3(0.25);
  if (mat == M_CLOTH) return mix(vec3(0.3, 0.24, 0.16), vec3(0.74, 0.64, 0.46), tone);
  return (mat == M_WOOD ? vec3(0.52, 0.36, 0.21) : vec3(0.36, 0.25, 0.15)) * (0.75 + 0.35 * tone);
}
void main() {
  vec4 shape = textureLod(uShape, vBaked, 0.0);
  float perCell = devicePerCell();
  float sd = (shape.r - 0.5) / 2.0, px = sd * perCell;
  if (px < -0.5) discard;
  vec2 q = vLocal;
  float h = shape.g * 4.0;
  vec2 size = vec2(textureSize(uShape, 0));
  // material e tom sem filtro (o filtro misturaria dois materiais na divisa); distância, altura e borda com filtro
  float part = texelFetch(uShape, ivec2(min(vBaked * size, size - 1.0)), 0).a;
  // traço de dentro pela distância suave, descontado meio ponto
  float edge = max(0.0, shape.b / 4.0 - 0.6 * uReach.x / size.x);
  bool traced = shape.b < 0.999;
  // cinta pintada: os dois limites dela pela distância suave; other = a parte do outro lado do limite mais perto
  float other = part, otherWeight = 0.0;
  float along = sd - flareAt(q.x);
  int mat = materialOf(part);
  if (uHull == 1 && along > -0.02 && along < STRAKE + 0.02 && h > 0.3 && h < 0.68 && mat != M_IRON && q.x < uHalf - 0.1) {
    float timber = stored(M_DARK, 0.4), strake = stored(M_PAINT, liveryAt(uSeed)), cap = mat == M_WOOD ? part : stored(M_WOOD, 0.6);
    bool low = along < STRAKE * 0.5;
    float past = low ? along : along - STRAKE;
    part = low ? (past < 0.0 ? timber : strake) : (past < 0.0 ? strake : cap);
    other = low ? (past < 0.0 ? strake : timber) : (past < 0.0 ? cap : strake);
    otherWeight = clamp(0.5 - abs(past) * perCell, 0.0, 0.5);
    edge = abs(past) + 0.001;
    traced = true;
    mat = materialOf(part);
  } else {
    // emenda entre partes sem degrau: onde o ponto assado vizinho é de outra parte (tábua, amarra), leva a cor na
    // direção da base da vizinha, pela posição entre os pontos
    vec2 at = vBaked * size - 0.5, corner = floor(at), f = at - corner;
    vec2 near = step(0.5, f), wide = max(f, 1.0 - f);
    float beside = texelFetch(uShape, ivec2(clamp(corner + vec2(1.0 - near.x, near.y), vec2(0.0), size - 1.0)), 0).a;
    float above = texelFetch(uShape, ivec2(clamp(corner + vec2(near.x, 1.0 - near.y), vec2(0.0), size - 1.0)), 0).a;
    float besideWeight = beside != part ? 1.0 - wide.x : 0.0, aboveWeight = above != part ? 1.0 - wide.y : 0.0;
    other = besideWeight > aboveWeight ? beside : above;
    otherWeight = max(besideWeight, aboveWeight);
  }
  float tone = toneOf(part);
  bool wood = mat == M_WOOD || mat == M_DARK;
  // a foto do material: relevo, claro/escuro e ferrugem (neutra no pano e na tinta)
  vec4 photo = vec4(0.5, 0.5, 0.5, 0.0);
  float bump = 0.0, contrast = 0.0;
  if (uDetailOn == 1) {
    vec2 shift = vec2(hash12(vec2(uSeed, 41.0)), hash12(vec2(uSeed, 42.0)));
    float lod = detailLod(textureSize(uWoodLight, 0).x, 1.4);
    if (mat == M_WOOD) photo = textureLod(uWoodLight, q * vec2(0.9, 1.4) + shift, lod);
    else if (mat == M_DARK) photo = textureLod(uWoodDark, q * vec2(0.9, 1.4) + shift, lod);
    else if (mat == M_IRON) photo = textureLod(uIronTex, q * 1.6 + shift, lod);
    if (wood) { bump = 0.55; contrast = 1.1; } else if (mat == M_IRON) { bump = 0.5; contrast = 0.8; }
  }
  // cor do material: um ruído só, na escala de cada um
  vec3 color = baseTint(part);
  float fine = vnoise(wood ? vec2(q.x * 3.0, q.y * 70.0) : q * (mat == M_IRON ? 40.0 : 80.0));
  if (wood) {
    float grain = uDetailOn == 1 ? mix(0.5, fine, 0.35) : fine;
    color *= (0.78 + 0.32 * grain) * (0.7 + 0.5 * textureLod(uDirt, vWorld * 0.6, detailLod(textureSize(uDirt, 0).x, 0.6)).rgb);
    // convés lavado de sol e sal: madeira mais clara e menos vermelha que a da borda, para os tokens se destacarem
    if (uHull == 1 && mat == M_WOOD) color = mix(color, color * vec3(1.42, 1.5, 1.62) + 0.012, 1.0 - smoothstep(0.49, 0.52, h));
  } else if (mat == M_IRON) {
    color = mix(color * (0.85 + 0.3 * fine), vec3(0.42, 0.22, 0.11), smoothstep(0.55, 0.8, photo.a) * 0.75);
  } else if (mat == M_CLOTH) {
    color *= 0.85 + 0.075 * (abs(sin(q.x * 240.0)) + abs(sin(q.y * 240.0)));
  } else color *= 0.9 + 0.12 * fine;
  color *= max(0.2, 1.0 + (photo.b * 2.0 - 1.0) * contrast);
  // contorno: borda de fora e a da parte de cima, com largura fixa em pixels do aparelho
  float inkWidth = 1.15 * (uCanvas.x / uScreen.x);
  float outer = 1.0 - smoothstep(inkWidth * 0.55, inkWidth * 1.25, px);
  float inner = traced ? (1.0 - smoothstep(inkWidth * 0.4, inkWidth * 1.1, edge * perCell)) * 0.55 : 0.0;
  color = mix(color, color * 0.18 + vec3(0.03, 0.025, 0.02), max(outer, inner));
  if (otherWeight > 0.0) color *= mix(vec3(1.0), baseTint(other) / baseTint(part), otherWeight);
  // relevo da foto somado à inclinação assada (subida por casa, antes de girar o navio)
  vec4 slopeAo = textureLod(uSlope, vBaked, 0.0);
  vec2 slope = slopeAo.rg * 2.0 - 1.0;
  vec2 rise = slope / max(0.2, sqrt(max(0.0, 1.0 - dot(slope, slope)))) + (photo.rg * 2.0 - 1.0) * bump;
  float c = cos(uPlace.z), s = sin(uPlace.z);
  vec3 n = normalize(vec3(mat2(c, s, -s, c) * rise, 1.0));
  color *= relativeShade(n) * mix(1.0, slopeAo.b, 0.75);
  float gloss = mat == M_PAINT ? paintGloss(tone) : 0.0;
  if (gloss > 0.0) color += vec3(gloss * 0.9 * uSunLum * max(uLightAmount, 0.5)) * pow(max(dot(n, normalize(uLightDir + vec3(0.0, 0.0, 1.0))), 0.0), 40.0);
  float alpha = clamp(px + 0.5, 0.0, 1.0);
  outColor = vec4(color * alpha, alpha);
}`;

/**
 * O casco na máscara do que está por cima da água. R = casco (ali não é água: a neve e as poças pousam); G = tábuas do
 * convés, onde pousam mesmo (a amurada, a gaiuta e as escotilhas aparecem na neve). O alfa fica 0, porque ele apaga os
 * objetos de baixo (o tabuleiro das pontes), e os do convés ficam por cima.
 */
export const SHIP_MASK_FRAGMENT = `${DRAW_COMMON}
void main() {
  vec4 shape = textureLod(uShape, vBaked, 0.0);
  if (shape.r < 0.5) discard;
  float h = shape.g * 4.0;
  outColor = vec4(1.0, smoothstep(0.34, 0.39, h) * (1.0 - smoothstep(0.47, 0.52, h)) * step(0.98, shape.r), 0.0, 0.0);
}`;

/**
 * Em volta do casco, por baixo dele, a cada quadro: a água escurece e a espuma corre em manchas, sem anel perfeito. Em
 * terra (navio encalhado, no estaleiro), só o escuro do contato.
 */
export const SHIP_FOAM_FRAGMENT = `${DRAW_COMMON}
uniform sampler2D uWaterA, uWaterB;
uniform vec2 uWeightsOrigin, uWeightsSize;
uniform float uHasWater, uTime;
${PROP_NOISE}
void main() {
  float away = (0.5 - textureLod(uShape, vBaked, 0.0).r) / 2.0;
  if (away < -0.03 || away > 0.24) discard;
  away = max(away, 0.0);
  float water = 0.0;
  if (uHasWater > 0.5) {
    vec2 uv = (vWorld * 4.0 - uWeightsOrigin + 0.5) / uWeightsSize;
    water = smoothstep(0.35, 0.65, textureLod(uWaterA, uv, 0.0).a + textureLod(uWaterB, uv, 0.0).r + textureLod(uWaterB, uv, 0.0).a);
  }
  float dark = (1.0 - smoothstep(0.0, 0.24, away)) * 0.5;
  float foam = 0.0;
  if (water > 0.0) {
    vec2 q = vLocal;
    vec2 drift = q * 7.0 + 0.8 * vec2(fbm(q * 3.0 + uTime * 0.1), fbm(q * 3.0 + 9.0)) + vec2(uTime * 0.15, 0.0);
    float lace = 1.0 - abs(2.0 * fbm(drift) - 1.0);
    foam = water * max(smoothstep(0.8, 0.98, lace) * (1.0 - smoothstep(0.04, 0.22, away)) * 0.6, (1.0 - smoothstep(0.0, 0.03 + 0.03 * vnoise(q * 6.0), away)) * 0.2);
  }
  outColor = vec4(vec3(0.85, 0.9, 0.9) * foam, dark * (1.0 - foam) + foam);
}`;

/**
 * O navio no mapa de alturas da luz (heightCode.ts; mistura pela maior e, no A, pela menor). O convés é chão: levanta o
 * R e o B e não bloqueia; o que sobe dele (gaiuta, molinete, amurada) bloqueia a partir dele e o costado, a partir da
 * água. A mastreação está no ar: bloqueia só na altura dela, e o sol passa por baixo; os mastros vão até o convés. Os
 * cabos ficam de fora (mais finos que um ponto deste mapa, cintilariam).
 */
export const SHIP_HEIGHT_FRAGMENT = `${DRAW_COMMON}
uniform float uBase;      // chão do relevo embaixo do navio, em casas
uniform int uHull;
${HEIGHT_CODE}
${PROP_NOISE}
${PROP_MATERIAL_GLSL}
${SHIP_TRIM}
const float DECK = ${SCHOONER_DECK_HEIGHT.toFixed(2)};
void main() {
  vec4 shape = textureLod(uShape, vBaked, 0.0);
  float sd = (shape.r - 0.5) / 2.0, h = shape.g * 4.0;
  if (uHull == 0) {
    if (sd < 0.02) discard;
    bool mast = min(length(vLocal - vec2(mastX(0), 0.0)), length(vLocal - vec2(mastX(1), 0.0))) < bySize(0.12, 0.15);
    outColor = vec4(encodeHeight(uBase + h), 0.0, 0.0, encodeHeight(uBase + (mast ? DECK : max(DECK, h - 0.14))));
    return;
  }
  if (sd < 0.0) discard;
  // dentro da amurada (a distância guardada vai até 0,25)
  if (sd > 0.235) {
    float deck = encodeHeight(uBase + DECK);
    outColor = vec4(encodeHeight(uBase + max(h, DECK)), 0.0, deck, h > DECK + 0.08 ? deck : 1.0);
    return;
  }
  outColor = vec4(encodeHeight(uBase + h), 0.0, encodeHeight(uBase), encodeHeight(uBase));
}`;
