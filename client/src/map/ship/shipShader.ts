import { SCHOONER_DECK_HEIGHT, type ShipKind } from "@rpg/shared";
import { NO_UNROLL } from "../ground/glKit";
import { HEIGHT_CODE } from "../ground/heightCode";
import { HEIGHT_SAMPLE } from "../ground/lightShader";
import { PROP_NOISE } from "../props/propShader";
import { PROP_MATERIAL_GLSL, PROP_SHAPE_LIBRARY } from "../props/propShapes";
import { PROP_SHAPE_HELPERS_2_18 } from "../props/propShapesNew";
import { GALLEON_HULL_SHAPE, GALLEON_RIG_SHAPE, GALLEON_TRIM } from "./galleonShapes";
import type { ShipPiece } from "./shipLayout";
import { SHIP_COMMON, SHIP_HULL_SHAPE, SHIP_RIG_SHAPE, SHIP_TRIM } from "./shipShapes";

/**
 * Navio na placa de vídeo (docs/design/navio.md), portado da página aprovada (docs/design/navio-teste.html). Como os
 * objetos: a forma de cada peça é assada uma vez (forma e inclinação) e o desenho lê as duas. A diferença é a textura
 * própria, retangular, em vez de um lugar no atlas. Cada navio tem os seus programas: quem só usa a escuna não compila
 * nada do galeão.
 */

const SHAPES: Record<ShipKind, Record<ShipPiece, { call: string; source: string }>> = {
  schooner: {
    hull: { call: "schoonerHull(q, seed)", source: SHIP_HULL_SHAPE },
    rig: { call: "schoonerRig(q, seed)", source: SHIP_RIG_SHAPE },
  },
  galleon: {
    hull: { call: "galleonHull(q, seed)", source: GALLEON_TRIM + GALLEON_HULL_SHAPE },
    rig: { call: "galleonRig(q, seed)", source: GALLEON_TRIM + GALLEON_RIG_SHAPE },
  },
};
/** O contorno e as alturas de cada navio, para os programas de desenho. */
const TRIM: Record<ShipKind, string> = { schooner: SHIP_TRIM, galleon: SHIP_TRIM + GALLEON_TRIM };

/**
 * Assa uma peça (triângulo da tela inteira, com o viewport da textura e o recorte da faixa). Uma saída só (B-45): com
 * `uOutput` 0 sai a forma (R = distância até a borda, G = altura, B = distância até a borda da parte de cima, A =
 * material e tom), que lê o ponto uma vez; com 1, a inclinação com a sombra de cantos, que lê também os vizinhos. O
 * mesmo programa nas duas, para compilar uma vez. `part` = o pedaço da peça (`shipBakeParts`).
 */
export function shipBakeFragment(kind: ShipKind, piece: ShipPiece, part: number): string {
  const { call, source } = SHAPES[kind][piece];
  return `#version 300 es
#define PART ${part}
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
${source}
Hit shapeAt(vec2 q) { float seed = uSeed; return ${call}; }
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
export const shipDrawFragment = (kind: ShipKind) => `${DRAW_COMMON}
#define GALLEON ${kind === "galleon" ? 1 : 0}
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
${TRIM[kind]}
#if GALLEON
// onde a cinta pintada começa (casas para dentro da borda), a largura dela e as alturas em que ela aparece
float strakeAlong(vec2 q, float sd) { return gSd(q) - G_FLARE; }
const float STRAKE_WIDE = G_STRAKE;
bool strakeHere(vec2 q, float h) {
  float rail = gDeck(q.x) + G_RAIL;
  return h > rail - 0.14 && h < rail + 0.015 && q.x < 8.6 + gShift() && q.x > 0.2 - uHalf;
}
#else
float strakeAlong(vec2 q, float sd) { return sd - flareAt(q.x); }
const float STRAKE_WIDE = STRAKE;
bool strakeHere(vec2 q, float h) { return h > 0.3 && h < 0.68 && q.x < uHalf - 0.1; }
#endif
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
  float along = strakeAlong(q, sd);
  int mat = materialOf(part);
  bool smoothed = false;
  if (uHull == 1 && along > -0.02 && along < STRAKE_WIDE + 0.02 && strakeHere(q, h) && mat != M_IRON) {
    float timber = stored(M_DARK, 0.4), strake = stored(M_PAINT, liveryAt(uSeed)), cap = mat == M_WOOD ? part : stored(M_WOOD, 0.6);
#if GALLEON
    if (gDeck(q.x) > G_WAIST + 0.1) timber = stored(M_PAINT, P_GOLD);
#endif
    bool low = along < STRAKE_WIDE * 0.5;
    float past = low ? along : along - STRAKE_WIDE;
    part = low ? (past < 0.0 ? timber : strake) : (past < 0.0 ? strake : cap);
    other = low ? (past < 0.0 ? strake : timber) : (past < 0.0 ? cap : strake);
    otherWeight = clamp(0.5 - abs(past) * perCell, 0.0, 0.5);
    edge = abs(past) + 0.001;
    smoothed = true;
  }
#if GALLEON
  if (uHull == 1 && !smoothed) {
    // o mesmo traço suave no trincaniz (a tábua escura em volta do convés) e nos balaústres dos castelos
    float inner = along - 0.18, past = inner - 0.1, level = gLevel(q);
    float a = q.x > 1.0 ? gForeEdge() - q.x : q.x > gPoopEdge() + 1.0 ? q.x - gQuarterEdge() : q.x - gPoopEdge();
    if (abs(past) < 0.016 && h < level + 0.075 && (mat == M_WOOD || mat == M_DARK) && (a > 0.32 || a < -0.28)) {
      float plank = mat == M_WOOD ? part : stored(M_WOOD, 0.62), edging = stored(M_DARK, 0.75);
      part = past < 0.0 ? edging : plank;
      other = past < 0.0 ? plank : edging;
      otherWeight = clamp(0.5 - abs(past) * perCell, 0.0, 0.5);
      edge = abs(past) + 0.001;
      smoothed = true;
    } else if (inner > 0.0 && abs(abs(q.y) - (q.x > gPoopEdge() + 1.0 ? 2.0 : 1.5)) > 0.4 && a > -0.165 && a < 0.0 && (mat == M_PAINT || mat == M_DARK) && h < level + 0.2 && toneOf(part) < 0.15) {
      float baluster = gBaluster(a, q.y);
      part = baluster > 0.0 ? stored(M_PAINT, P_WHITE) : stored(M_DARK, 0.1);
      other = baluster > 0.0 ? stored(M_DARK, 0.1) : stored(M_PAINT, P_WHITE);
      otherWeight = clamp(0.5 - abs(baluster) * perCell, 0.0, 0.5);
      edge = abs(baluster) + 0.001;
      smoothed = true;
    }
  }
#endif
  if (smoothed) {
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
#if GALLEON
    if (uHull == 1) {
      float level = gLevel(q);
      bool stairs = abs(level - gDeck(q.x)) > 1e-3;
      float limit = level + (stairs ? 0.12 : 0.06), washed = 1.0 - smoothstep(limit, limit + 0.03, h);
      if (mat == M_WOOD) color = mix(color, color * vec3(1.42, 1.5, 1.62) + 0.012, washed);
      // quanto mais alto o convés, mais claro; ao pé de cada castelo o piso escurece (também à noite, sem sombra do sol)
      color *= mix(1.0, mix(0.88, 1.26, (level - G_WAIST) / (G_POOP - G_WAIST)), washed);
      if (stairs) {
        // degraus: cada pisada clareia da sombra do degrau de cima até a quina
        float run = q.x > gForeEdge() - 1.1 ? gForeEdge() - q.x : q.x > gQuarterEdge() ? q.x - gQuarterEdge() : q.x - gPoopEdge();
        color *= mix(1.0, mix(0.42, 1.12, smoothstep(0.0, 0.6, fract(run / 0.204))), step(0.001, washed));
      } else {
        float foot = min(abs(q.x - gQuarterEdge() - 0.3), min(abs(q.x - gForeEdge() + 0.3), abs(q.x - gPoopEdge() - 0.3)));
        bool below = q.x > gQuarterEdge() && q.x < gForeEdge() || q.x > gPoopEdge() && q.x < gPoopEdge() + 1.5;
        if (below) color *= 1.0 - 0.45 * exp(-foot * 4.5) * washed;
      }
    }
#else
    if (uHull == 1 && mat == M_WOOD) color = mix(color, color * vec3(1.42, 1.5, 1.62) + 0.012, 1.0 - smoothstep(0.49, 0.52, h));
#endif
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
export const shipMaskFragment = (kind: ShipKind) => `${DRAW_COMMON}
#define GALLEON ${kind === "galleon" ? 1 : 0}
#if GALLEON
${PROP_NOISE}
${PROP_MATERIAL_GLSL}
${TRIM[kind]}
#endif
void main() {
  vec4 shape = textureLod(uShape, vBaked, 0.0);
  if (shape.r < 0.5) discard;
  float h = shape.g * 4.0;
#if GALLEON
  // as tábuas de cada convés e as escadas, do trincaniz para dentro
  float level = gLevel(vLocal), inner = gSd(vLocal) - G_FLARE - 0.18;
  float under = abs(level - gDeck(vLocal.x)) > 1e-3 ? 0.12 : 0.08;
  // a grade da escotilha fica de fora: a média entre os furos e as ripas cairia na altura do piso
  vec2 hatch = abs(vLocal - vec2(3.00, 0.0)) - vec2(0.80, 0.44);
  outColor = vec4(1.0, smoothstep(level - under, level - under + 0.05, h) * (1.0 - smoothstep(level + 0.07, level + 0.12, h)) * step(0.0, inner) * step(0.0, max(hatch.x, hatch.y)), 0.0, 0.0);
#else
  outColor = vec4(1.0, smoothstep(0.34, 0.39, h) * (1.0 - smoothstep(0.47, 0.52, h)) * step(0.98, shape.r), 0.0, 0.0);
#endif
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
 *
 * No galeão cada andar é chão na sua altura, e a parede de cada castelo (uma faixa na quina) bloqueia a partir do convés
 * de baixo: basta a faixa, porque o raio que entra no castelo passa por ela ou pelo costado. Da mastreação só entram os
 * mastros: o mapa guarda uma altura por ponto, e uma verga alta viraria parede até o convés. A sombra dela vem à parte
 * (`GALLEON_RIG_SHADOW_FRAGMENT`).
 */
export const shipHeightFragment = (kind: ShipKind) => `${DRAW_COMMON}
#define GALLEON ${kind === "galleon" ? 1 : 0}
uniform float uBase;      // chão do relevo embaixo do navio, em casas
uniform int uHull;
${HEIGHT_CODE}
${PROP_NOISE}
${PROP_MATERIAL_GLSL}
${TRIM[kind]}
const float DECK = ${SCHOONER_DECK_HEIGHT.toFixed(2)};
void main() {
  vec4 shape = textureLod(uShape, vBaked, 0.0);
  float sd = (shape.r - 0.5) / 2.0, h = shape.g * 4.0;
#if GALLEON
  if (sd < 0.0) discard;
  if (uHull == 0) {
    int near = vLocal.x > 3.4 + 0.5 * gShift() ? 0 : vLocal.x > -2.8 - 0.5 * gShift() ? 1 : 2;
    if (length(vLocal - vec2(gMastX(near), 0.0)) > 0.17) discard;
    outColor = vec4(encodeHeight(uBase + h), 0.0, 0.0, encodeHeight(uBase + gDeck(gMastX(near))));
    return;
  }
  if (gSd(vLocal) - G_FLARE > 0.18) {
    float level = gLevel(vLocal), x = vLocal.x;
    bool stairs = abs(level - gDeck(x)) > 1e-3;
    // casas para dentro do castelo mais perto, a partir da quina dele
    float castle = min(max(gQuarterEdge() - x, 0.0) + step(gQuarterEdge(), x), max(x - gForeEdge(), 0.0) + step(x, gForeEdge()));
    float poop = max(gPoopEdge() - x, 0.0) + step(gPoopEdge(), x);
    float from = h > level + (stairs ? 0.2 : 0.08) ? level : 99.0;
    if (castle < 0.4) from = G_WAIST;
    if (poop < 0.4) from = G_CASTLE;
    outColor = vec4(encodeHeight(uBase + max(h, level)), 0.0, encodeHeight(uBase + level), encodeHeight(uBase + from));
    return;
  }
#else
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
#endif
  outColor = vec4(encodeHeight(uBase + h), 0.0, encodeHeight(uBase), encodeHeight(uBase));
}`;

/** A mastreação do galeão mais a folga da sombra, em casas do mapa (`uGrow`) em volta. */
export const RIG_SHADOW_VERTEX = `#version 300 es
precision highp float;
in vec2 aCorner;
uniform vec4 uMapGrid;
uniform vec3 uStage, uPlace;
uniform vec2 uScreen, uReach;
uniform float uCenterX, uGrow;
out vec2 vWorld;
void main() {
  vec2 local = vec2(uCenterX, 0.0) + aCorner * (uReach + uGrow);
  float c = cos(uPlace.z), s = sin(uPlace.z);
  vWorld = uPlace.xy + mat2(c, s, -s, c) * local;
  vec2 screen = (vWorld * uMapGrid.z + uMapGrid.xy) * uStage.z + uStage.xy;
  gl_Position = vec4(screen.x / uScreen.x * 2.0 - 1.0, 1.0 - screen.y / uScreen.y * 2.0, 0.0, 1.0);
}`;

/** Do lais mais alto até a água, em casas: até onde a sombra da mastreação do galeão se afasta (vezes o sol). */
export const GALLEON_RIG_TOP = 3.7;

/**
 * Sombra da mastreação do galeão na máscara do sol (pela maior). Está no ar, então cada parte cai de uma vez, deslocada
 * pela altura dela acima do que recebe (o mapa de alturas diz o convés, o castelo, o token ou a água): cinco planos, como
 * na página aprovada. Os mastros são colunas do convés até o alto.
 */
export const GALLEON_RIG_SHADOW_FRAGMENT = `#version 300 es
precision highp float;
${NO_UNROLL}
in vec2 vWorld;
out vec4 outColor;
uniform sampler2D uShape;
uniform vec3 uPlace;
uniform vec2 uReach, uSunDir;
uniform float uCenterX, uShadowCells, uBase;
${HEIGHT_SAMPLE}
${PROP_NOISE}
${PROP_MATERIAL_GLSL}
${SHIP_TRIM}
${GALLEON_TRIM}
vec2 toShip(vec2 v) { float c = cos(uPlace.z), s = sin(uPlace.z); return mat2(c, -s, s, c) * v; }
void main() {
  float ground = heightsAt(vWorld).x - uBase;
  vec2 q = toShip(vWorld - uPlace.xy), fallen = toShip(uSunDir) * uShadowCells;
  vec2 size = vec2(textureSize(uShape, 0));
  float shadow = 0.0;
  // cabos e gurupés; vergas grandes; cestos e pavilhão; vergas da gávea; flâmulas
  for (int k = 0; k < 5 + uNoUnroll; k++) {
    float z = k == 0 ? 1.65 : k == 1 ? 2.35 : k == 2 ? 2.7 : k == 3 ? 3.12 : 3.68;
    float low = k == 0 ? 0.0 : k == 1 ? 2.1 : k == 2 ? 2.56 : k == 3 ? 2.96 : 3.5;
    float high = k == 0 ? 2.1 : k == 1 ? 3.3 : k == 2 ? 2.96 : k == 3 ? 3.3 : 3.8;
    vec2 uv = (q - fallen * (z - ground) - vec2(uCenterX, 0.0)) / uReach * 0.5 + 0.5;
    if (z <= ground || uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) continue;
    float sd = (textureLod(uShape, uv, 0.0).r - 0.5) / 2.0, blur = 0.008 + 0.025 * (z - ground);
    // a altura sem filtro: a média de duas vergas cairia em outro plano
    float h = texelFetch(uShape, ivec2(uv * size), 0).g * 4.0;
    shadow = max(shadow, smoothstep(-blur, blur, sd) * step(low, h) * step(h, high));
  }
  for (int k = 0; k < 3 + uNoUnroll; k++) {
    float foot = max(ground, gDeck(gMastX(k)));
    float above = max(${GALLEON_RIG_TOP.toFixed(1)} - ground, 0.05);
    vec2 along = fallen * above, at = q - vec2(gMastX(k), 0.0);
    float t = clamp(dot(at, along) / max(dot(along, along), 1e-6), min((foot - ground) / above, 1.0), 1.0);
    shadow = max(shadow, smoothstep(-0.02 - 0.02 * t, 0.02 + 0.02 * t, mix(0.125, 0.06, t) * 1.25 - length(at - along * t)));
  }
  outColor = vec4(shadow * 0.8, 0.0, 0.0, 1.0);
}`;
