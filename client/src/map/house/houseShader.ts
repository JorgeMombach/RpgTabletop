import { NO_UNROLL } from "../ground/glKit";
import { HEIGHT_CODE } from "../ground/heightCode";
import { PROP_NOISE } from "../props/propShader";
import { ROOF_GLSL } from "./houseShapes";

/**
 * Casas de telhado na placa de vídeo (docs/design/gerador.md), da página aprovada (docs/design/telhados-teste.html). Como
 * no navio, o telhado é assado uma vez numa textura própria; aqui a cor já sai pronta do preparo, e o desenho de cada
 * quadro só gira, dá o tom e ilumina: uma rua inteira custa pouco.
 */

/** Altura máxima guardada (casas): cabe o sobrado de palha com a chaminé. */
const HEIGHT_RANGE = "8.0";

/**
 * Assa um telhado (triângulo da tela inteira, com o viewport da textura e o recorte da faixa). Uma saída só (B-45): com
 * `uOutput` 0 sai a cor pré-multiplicada, com o escuro do contato no chão em volta; com 1, a inclinação (RG) e a altura
 * (B). O mesmo programa nas duas, para compilar uma vez.
 */
export const HOUSE_BAKE_FRAGMENT = `#version 300 es
precision highp float;
${NO_UNROLL}
out vec4 outColor;
uniform vec2 uReach, uResolution;
uniform int uOutput;
uniform float uPhotoLod;
${PROP_NOISE}
vec4 roofPhoto(sampler2D photo, vec2 uv) { return textureLod(photo, uv, uPhotoLod); }
${ROOF_GLSL}
/** A cor do telhado num ponto (alfa 0 fora dele). */
vec4 roofColor(vec2 q) {
  Roof roof = roofAt(q);
  float cut = trimmed(roof);
  vec4 result = vec4(0.0);
  if (cut > 0.0) {
    vec3 col = finishedColor(roof, q, cut);
    // calha entre duas alas: menos luz do céu; beira: o contorno
    col *= 1.0 - 0.3 * exp(-roof.valley * 5.0);
    result = vec4(mix(col * 0.16, col, smoothstep(0.006, 0.026, cut)), 1.0);
  }
  return result;
}
void main() {
  vec2 q = (gl_FragCoord.xy / uResolution * 2.0 - 1.0) * uReach;
  float texel = uReach.x * 2.0 / uResolution.x;
  if (uOutput == 0) {
    vec4 total = vec4(0.0);
    for (int k = 0; k < 4 + uNoUnroll; k++) total += roofColor(q + (vec2(float(k % 2), float(k / 2)) - 0.5) * 0.5 * texel) * 0.25;
    float contact = 0.5 * smoothstep(-0.3, 0.0, max(roofAt(q).sd, -0.3));
    outColor = vec4(total.rgb, total.a + (1.0 - total.a) * contact);
  } else {
    float e = max(0.007, 0.6 * texel);
    float h = 0.0, top = 0.0, inside = 0.0;
    vec2 grad = vec2(0.0);
    for (int k = 0; k < 3 + uNoUnroll; k++) {
      vec2 at = q + (k == 1 ? vec2(e, 0.0) : k == 2 ? vec2(0.0, e) : vec2(0.0));
      Roof roof = roofAt(at);
      float height = roof.sd > 0.0 ? finished(roof, at) : h - e;
      if (k == 0) { h = height; top = roof.h; inside = trimmed(roof); }
      else if (k == 1) grad.x = height - h;
      else grad.y = height - h;
    }
    grad /= e;
    grad *= min(1.0, 1.9 / max(length(grad), 1e-4));
    vec3 n = normalize(vec3(-grad * 0.8, 1.0));
    outColor = inside > 0.0 ? vec4(n.xy * 0.5 + 0.5, clamp(top / ${HEIGHT_RANGE}, 0.0, 1.0), 1.0) : vec4(0.5, 0.5, 0.0, 1.0);
  }
}`;

/** Um retângulo por casa: a caixa assada, no lugar e no giro dela. */
export const HOUSE_VERTEX = `#version 300 es
precision highp float;
in vec2 aCorner;
uniform vec4 uMapGrid;
uniform vec3 uStage;
uniform vec2 uScreen;
uniform vec3 uPlace;      // centro (casas) e giro (rad)
uniform vec2 uReach;
out vec2 vBaked;
void main() {
  float c = cos(uPlace.z), s = sin(uPlace.z);
  vec2 world = uPlace.xy + mat2(c, s, -s, c) * (aCorner * uReach);
  vec2 screen = (world * uMapGrid.z + uMapGrid.xy) * uStage.z + uStage.xy;
  gl_Position = vec4(screen.x / uScreen.x * 2.0 - 1.0, 1.0 - screen.y / uScreen.y * 2.0, 0.0, 1.0);
  vBaked = aCorner * 0.5 + 0.5;
}`;

const DRAW_COMMON = `#version 300 es
precision highp float;
in vec2 vBaked;
out vec4 outColor;
uniform sampler2D uSlope;   // inclinação (RG) e altura (B)
`;

/** A cor, com a luz relativa ao chão plano (a da cena, a sombra e as tochas vêm do mapa de luz). */
export const HOUSE_DRAW_FRAGMENT = `${DRAW_COMMON}
uniform sampler2D uColor;
uniform vec3 uPlace;
uniform vec3 uTone;
uniform vec3 uLightDir;
uniform float uLightAmount, uAmbientLum, uSunLum;
/** Luz da face relativa ao chão plano (1 no plano), a mesma dos objetos. */
float relativeShade(vec3 n) {
  float flatLit = max(uLightDir.z, 0.35);
  float flatLight = uAmbientLum + uSunLum * 0.8;
  float shade = (uAmbientLum + uSunLum * 0.8 * max(dot(n, uLightDir), 0.0) / flatLit) / max(flatLight, 0.001);
  return clamp(mix(1.0, shade, max(uLightAmount, 0.5)), 0.3, 1.6);
}
void main() {
  vec4 baked = texture(uColor, vBaked);
  vec2 slope = texture(uSlope, vBaked).rg * 2.0 - 1.0;
  float c = cos(uPlace.z), s = sin(uPlace.z);
  vec3 n = vec3(mat2(c, s, -s, c) * slope, sqrt(max(0.05, 1.0 - dot(slope, slope))));
  outColor = vec4(baked.rgb * uTone * relativeShade(n), baked.a);
}`;

/**
 * O telhado na máscara do que está por cima da água (weatherShader.ts): só o G, que ponte e navio nunca têm maior que o
 * R. A neve e as folhas pousam nele; poça não.
 */
export const HOUSE_MASK_FRAGMENT = `${DRAW_COMMON}
void main() {
  if (texture(uSlope, vBaked).b < 0.02) discard;
  outColor = vec4(0.0, 1.0, 0.0, 0.0);
}`;

/** A casa no mapa de alturas da luz (heightCode.ts; mistura pela maior e, no A, pela menor): maciça, do chão ao telhado. */
export const HOUSE_HEIGHT_FRAGMENT = `${DRAW_COMMON}
uniform float uBase;        // chão do relevo embaixo da casa, em casas
${HEIGHT_CODE}
void main() {
  float h = texture(uSlope, vBaked).b * ${HEIGHT_RANGE};
  if (h < 0.4) discard;
  outColor = vec4(encodeHeight(uBase + h), 0.0, encodeHeight(uBase), encodeHeight(uBase));
}`;
