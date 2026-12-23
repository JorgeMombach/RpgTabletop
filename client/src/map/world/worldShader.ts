/**
 * O chão do mundo por pixel (B-36, docs/design/mundo.md): mar, costa, cores e papel, nítidos em qualquer zoom. O mesmo
 * desenho aprovado na página `docs/design/mundo-teste.html`.
 */
export const WORLD_VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

export const WORLD_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uOrigin;      // canto de cima, à esquerda, da folha inteira, em pontos do mundo
uniform float uScale;      // pixels da imagem por ponto do mundo
uniform float uTop;        // linha da folha em que esta faixa termina (a imagem sai em faixas)
uniform vec2 uWorld;
uniform float uSeed;
uniform bool uColored;     // ilustrado; sem isso, pergaminho
uniform sampler2D uShape;  // distância à costa (+ terra) e altura
uniform sampler2D uTint;   // cor do bioma, já no estilo
out vec4 outColor;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
const mat2 TURN = mat2(0.8, 0.6, -0.6, 0.8);
// Oitava menor que um pixel vira chuvisco: some aos poucos conforme o zoom afasta.
float fbm(vec2 p, int octaves, float frequency) {
  float total = 0.0, weight = 0.0, amplitude = 0.5;
  p *= frequency;
  for (int i = 0; i < octaves; i++) {
    float seen = clamp(uScale / frequency - 0.7, 0.0, 1.0);
    total += mix(0.5, noise(p + uSeed), seen) * amplitude;
    weight += amplitude;
    amplitude *= 0.52;
    p = TURN * p * 2.03 + 7.1;
    frequency *= 2.03;
  }
  return total / weight;
}
// Bicúbica (B-spline) com quatro leituras lineares: sem ela o relevo mostra a grade ao aproximar.
vec4 smoothTexture(sampler2D image, vec2 p) {
  vec2 at = p - 0.5, i = floor(at), f = at - i;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0;
  vec2 w3 = f * f * f / 6.0;
  vec2 w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 a = (i - 0.5 + w1 / g0) / uWorld, b = (i + 1.5 + w3 / g1) / uWorld;
  return g0.y * (g0.x * texture(image, vec2(a.x, a.y)) + g1.x * texture(image, vec2(b.x, a.y)))
       + g1.y * (g0.x * texture(image, vec2(a.x, b.y)) + g1.x * texture(image, vec2(b.x, b.y)));
}
float coastAt(vec2 p, vec4 shape) {
  // O recorte fino da costa, que a grade não guarda.
  return shape.r + (fbm(p, 4, 0.42) - 0.5) * 2.4;
}

// Papel: fibras, manchas de idade e o vinco das dobras.
vec3 paper(vec2 p, vec3 base, float age) {
  float stain = fbm(p, 5, 0.014);
  float fiber = fbm(p * vec2(1.0, 3.4), 3, 0.9) + fbm(p * vec2(2.7, 1.0) + 31.0, 3, 0.8);
  base *= 1.0 + (stain - 0.5) * 0.34 * age + (fiber - 1.0) * 0.1;
  base = mix(base, base * vec3(0.86, 0.74, 0.56), smoothstep(0.58, 0.76, fbm(p + 200.0, 5, 0.022)) * 0.5 * age);
  float grain = hash(floor(p * 5.0)) - 0.5;
  base *= 1.0 + grain * 0.035 * clamp(uScale / 5.0, 0.0, 1.0);
  for (int i = 1; i < 4; i++) {
    float fold = p.x - uWorld.x * float(i) / 4.0 + (noise(vec2(p.y * 0.05, float(i))) - 0.5) * 1.6;
    base *= 1.0 - 0.13 * age * exp(-fold * fold * 1.8) + 0.07 * age * exp(-(fold - 1.3) * (fold - 1.3) * 1.2);
  }
  float fold = p.y - uWorld.y * 0.5 + (noise(vec2(p.x * 0.05, 9.0)) - 0.5) * 1.6;
  base *= 1.0 - 0.13 * age * exp(-fold * fold * 1.8) + 0.07 * age * exp(-(fold - 1.3) * (fold - 1.3) * 1.2);
  vec2 rim = min(p, uWorld - p);
  float edge = min(rim.x, rim.y) + (fbm(p, 5, 0.05) - 0.5) * 26.0;
  return mix(base, base * vec3(0.66, 0.5, 0.34), (1.0 - smoothstep(-6.0, 26.0, edge)) * 0.75 * age);
}

// Linha à mão: some e engrossa um pouco ao longo do traço.
// A pena é da folha, não do zoom: de perto, a linha para de engrossar em uns 4 pixels.
float penLine(float distance, float width, vec2 p) {
  float w = clamp(width * (0.72 + 0.56 * noise(p * 0.55)), 0.62 / uScale, (1.5 + noise(p * 0.55)) / uScale);
  return 1.0 - smoothstep(w - 0.5 / uScale, w + 0.7 / uScale, abs(distance));
}

vec3 drawnStyle(vec2 p, bool colored) {
  vec4 shape = smoothTexture(uShape, p);
  float coast = coastAt(p, shape);
  float line = 1.0 / uScale;
  vec3 ink = colored ? vec3(0.22, 0.17, 0.13) : vec3(0.27, 0.17, 0.095);

  vec2 bent = p + (vec2(fbm(p, 4, 0.16), fbm(p + 57.0, 4, 0.16)) - 0.5) * 13.0;
  vec3 land = smoothTexture(uTint, bent).rgb;
  // aguada: a tinta junta na borda das manchas
  float wash = fbm(p, 5, 0.05);
  land *= 0.93 + 0.14 * wash;
  land = mix(land, land * (colored ? vec3(0.8, 0.82, 0.72) : vec3(0.86, 0.79, 0.67)), (1.0 - smoothstep(0.0, 9.0, coast + (wash - 0.5) * 7.0)) * 0.55);
  float hill = smoothTexture(uShape, p + vec2(1.4, 1.4)).g - smoothTexture(uShape, p - vec2(1.4, 1.4)).g;
  land *= 1.0 - clamp(hill * (colored ? 1.5 : 1.0), -0.12, 0.22);

  vec3 sea = colored ? mix(vec3(0.6, 0.77, 0.75), vec3(0.42, 0.63, 0.68), smoothstep(2.0, 62.0, -coast + (wash - 0.5) * 50.0)) : vec3(0.845, 0.755, 0.575);
  if (colored) {
    sea *= 0.93 + 0.14 * fbm(p + 20.0, 5, 0.03);
    sea = mix(sea, vec3(0.75, 0.87, 0.82), (1.0 - smoothstep(0.0, 8.0, -coast)) * 0.55);
  } else {
    sea = mix(sea, sea * vec3(0.8, 0.73, 0.61), (1.0 - smoothstep(0.0, 15.0, -coast + (wash - 0.5) * 7.0)) * 0.75);
  }
  // linhas que acompanham a costa, cada vez mais fracas
  float away = -shape.r + (fbm(p, 3, 0.12) - 0.5) * 1.8;
  float gap = 1.0;
  float ringAt = 2.3;
  for (int i = 0; i < 4; i++) {
    float broken = smoothstep(0.24 + float(i) * 0.08, 0.4 + float(i) * 0.08, noise(p * 0.13 + float(i) * 13.0));
    sea = mix(sea, colored ? vec3(0.16, 0.36, 0.42) : ink, penLine(away - ringAt, 0.13, p) * broken * (0.5 - float(i) * 0.1));
    gap += 0.75;
    ringAt += 1.6 + gap;
  }
  // ondinhas soltas em alto-mar
  vec2 cell = floor(p / vec2(17.0, 11.0));
  vec2 pick = hash2(cell + uSeed);
  vec2 local = p - (cell + 0.25 + 0.5 * pick) * vec2(17.0, 11.0);
  if (pick.x > 0.52 && shape.r < -19.0 && abs(local.x) < 3.3) {
    float curve = local.y - 0.55 * abs(sin(local.x * 0.95 + 1.57)) ;
    sea = mix(sea, colored ? vec3(0.16, 0.36, 0.42) : ink, penLine(curve, 0.1, p) * 0.42 * (1.0 - smoothstep(2.2, 3.3, abs(local.x))));
  }

  vec3 color = mix(sea, land, smoothstep(-line * 0.6, line * 0.6, coast));
  color = mix(color, ink, penLine(coast, 0.3, p) * 0.92);
  // sombra do traço para o lado do mar
  color = mix(color, ink, (1.0 - smoothstep(0.0, 1.5, -coast)) * step(coast, 0.0) * 0.22);
  return paper(p, color, colored ? 0.45 : 1.0);
}

void main() {
  vec2 p = uOrigin + vec2(gl_FragCoord.x, uTop - gl_FragCoord.y) / uScale;
  vec3 color = drawnStyle(p, uColored);
  color += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  outColor = vec4(color, 1.0);
}`;
