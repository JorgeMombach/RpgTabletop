import { isWaterTerrain, TERRAINS, type TerrainId } from "@rpg/shared";
import { SCREEN } from "./reliefShader";
import { NO_UNROLL } from "./glKit";

/**
 * Shaders do terreno pintado na placa de vídeo (docs/design/renderizador-chao.md; detalhe por pixel da etapa 3 do
 * relevo, teste aprovado em `docs/design/chao-hd-teste.html`; mistura, luz e molhado do B-19, teste aprovado em
 * `docs/design/terreno-hd-teste.html`). Um programa por terreno: cada um desenha a sua camada, na ordem de `TERRAINS`.
 * A terra disputa a borda com os terrenos de baixo (`landLayerFragment`); por cima da aquarela, o detalhe é calculado
 * por pixel (folhas, grão, pedrinhas, lajes, ondinhas da areia) e o relevo fino pega a luz da cena, relativa ao chão
 * plano. A água pintada só entra durante a passada do pincel (`uWaterDraft`): fora dela, quem desenha a água é o
 * passo da água. O desenho sem placa de vídeo (`renderChunk.ts`) continua o de antes.
 */

/** Um triângulo que cobre a tela inteira. */
export const FULLSCREEN_VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const COMMON = `#version 300 es
precision highp float;
${NO_UNROLL}
precision highp int;
out vec4 outColor;
uniform sampler2D uWeights;   // a textura de pesos com a camada deste terreno
uniform sampler2D uWatercolor;
uniform vec2 uWeightsOrigin;  // ponto fino do primeiro texel (com a borda de um texel vazio)
uniform vec2 uWeightsSize;    // tamanho das texturas de pesos (texels)
uniform float uWaterDraft;    // 1 = passada do pincel: a aquarela da água aparece
uniform vec3 uLightDir;       // de onde vem a luz (unitário; z = altura)
uniform float uLightAmount, uAmbientLum, uSunLum;
uniform float uQuality;       // qualidade do mapa: 0 Leve, 1 Automática, 2 Nítida (B-19)
${SCREEN}

// O mesmo sorteio de renderChunk.ts (contas de inteiros de 32 bits): a borda irregular sai igual.
// Os bits de um inteiro como uint (complemento de dois, como o Math.imul): uint() de negativo a GLSL ES não garante;
// ~(−(v + 1)) dá os mesmos bits sem converter negativo.
uint intBits(int v) { return v >= 0 ? uint(v) : ~uint(-(v + 1)); }
float cornerHash(int x, int y) {
  uint h = intBits(x) * 374761393u + intBits(y) * 668265263u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  return float(h ^ (h >> 16u)) / 4294967296.0;
}
float cornerNoise(vec2 p) {
  vec2 cellStart = floor(p);
  vec2 f = p - cellStart;
  vec2 u = f * f * (3.0 - 2.0 * f);
  int xi = int(cellStart.x), yi = int(cellStart.y);
  float a = cornerHash(xi, yi), b = cornerHash(xi + 1, yi), c = cornerHash(xi, yi + 1), d = cornerHash(xi + 1, yi + 1);
  return a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y;
}
// Ruído da borda (renderChunk.ts: edgeNoise), pela posição no mapa em casas.
float edgeNoise(vec2 p) {
  float sum = 0.0, amplitude = 0.5, frequency = 1.82;
  for (int octave = 0; octave < 4 + uNoUnroll; octave++) {
    sum += amplitude * cornerNoise(p * frequency);
    frequency *= 2.03;
    amplitude *= 0.5;
  }
  return sum - 0.5;
}
// Cobertura da camada: EDGE_LOW 0,32 a EDGE_HIGH 0,6, suavizada.
float edgeSmooth(float value) {
  float t = clamp((value - 0.32) / (0.6 - 0.32), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

// Detalhe (do teste aprovado).
// Sorteio pelos bits do número (inteiros de 32 bits): igual perto e longe da origem do mapa.
float hash(vec2 p) {
  highp uvec2 q = floatBitsToUint(p);
  highp uint h = (q.x * 1597334677u) ^ (q.y * 3812015801u);
  h ^= h >> 16u; h *= 2246822519u; h ^= h >> 13u; h *= 3266489917u; h ^= h >> 16u;
  return float(h) * (1.0 / 4294967296.0);
}
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + vec2(31.7, 17.3))); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4 + uNoUnroll; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
/** Casas por pixel do aparelho. */
float pixelCells() { return (uScreen.x / uCanvas.x) / (uStage.z * uMapGrid.z); }
/**
 * Quanto de um detalhe com perCell repetições por casa ainda aparece: some (vira a média) abaixo de ~2 pixels; na
 * Nítida, só abaixo de ~1 pixel (B-19: é o que ela ganha de detalhe no zoom normal).
 */
float detail(float perCell) {
  vec2 fade = uQuality > 1.5 ? vec2(0.55, 1.1) : vec2(0.35, 0.8);
  return 1.0 - smoothstep(fade.x, fade.y, pixelCells() * perCell);
}
/** Ruído fino que vai para a média de longe. */
float fineNoise(vec2 c, float perCell) { return mix(0.5, noise(c * perCell), detail(perCell)); }
// Grão solto: ponto sorteado dentro de cada célula (não fica em fileira); some de longe.
float speck(vec2 c, float scale, float chance, float seed) { vec2 g = c * scale + seed; vec2 id = floor(g); vec2 at = 0.5 + (hash2(id) - 0.5) * 0.6; return (hash(id + seed) > chance ? 1.0 - smoothstep(0.18, 0.32, length(fract(g) - at)) : 0.0) * detail(scale); }
// Voronoi: id, distância ao ponto mais perto e folga até a borda.
vec4 voronoi(vec2 p) {
  vec2 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0; vec2 id = vec2(0);
  for (int y = -1; y <= 1 + uNoUnroll; y++) for (int x = -1; x <= 1 + uNoUnroll; x++) { vec2 o = vec2(x, y), r = o + hash2(i + o) - f; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; id = i + o; } else if (d < d2) d2 = d; }
  return vec4(id, sqrt(d1), sqrt(d2) - sqrt(d1));
}
/** Luz da face relativa ao chão plano (a do relevo): 1 no plano. */
float relativeShade(vec3 n) {
  float flatLit = max(uLightDir.z, 0.35);
  float flatLight = uAmbientLum + uSunLum * 0.8;
  float shade = (uAmbientLum + uSunLum * 0.8 * max(dot(n, uLightDir), 0.0) / flatLit) / max(flatLight, 0.001);
  return clamp(mix(1.0, shade, uLightAmount), 0.5, 1.5);
}
`;

/** Folhas de grama (grama e grama seca). */
const GRASS = `
// Folhas de grama: tufos (8 por casa de lado) com folhas finas saindo do meio, cada uma um risco que afina na ponta.
// x = cobertura (anti-serrilhado pelo tamanho do pixel), y = onde na folha (0 base, 1 ponta), z = sorteio da folha.
vec3 grassBlades(vec2 c, float density, int count) {
  float px = pixelCells();
  vec2 i = floor(c * 8.0);
  vec3 best = vec3(0.0);
  for (int y = -1; y <= 1 + uNoUnroll; y++) for (int x = -1; x <= 1 + uNoUnroll; x++) {
    vec2 cell = i + vec2(x, y);
    if (hash(cell + 11.0) > density) continue;
    vec2 base = (cell + hash2(cell)) / 8.0;
    // folhas deitadas mais ou menos para o mesmo lado, que muda devagar pelo campo
    float a0 = noise(base * 0.6) * 6.283;
    for (int k = 0; k < 5 + uNoUnroll; k++) {
      if (k >= count) break;
      float fk = float(k);
      float a = a0 + (hash(cell + fk * 7.0) - 0.5) * 1.6;
      float len = 0.06 + 0.08 * hash(cell + fk + 5.0);
      vec2 d = vec2(cos(a), sin(a));
      vec2 rel = c - base;
      float along = clamp(dot(rel, d) / len, 0.0, 1.0);
      float dist = length(rel - d * along * len);
      float width = 0.011 * (1.0 - along * 0.9);
      float cover = 1.0 - smoothstep(width - px * 0.5, width + px * 0.5, dist);
      // a de cima ganha (sorteio por folha)
      float order = hash(cell + fk * 13.0);
      if (cover > 0.02 && (best.x < 0.02 || order > best.z)) best = vec3(max(cover, best.x), along, order);
    }
  }
  return best;
}
vec3 grassColor(vec2 c, vec3 w, float density, int count) {
  vec3 blade = grassBlades(c, density, count);
  vec3 mat = w * (0.74 + 0.14 * noise(c * 20.0)) * (0.92 + 0.12 * fineNoise(c, 90.0));   // fundo entre as folhas
  vec3 leaf = w * (0.88 + 0.28 * blade.y) * (0.88 + 0.26 * blade.z);                 // ponta mais clara
  leaf = mix(leaf, w * vec3(1.3, 1.32, 0.8), smoothstep(0.7, 1.0, blade.y) * 0.25 * step(0.5, blade.z));
  // De longe, as folhas viram a média (cerca de metade coberta), sem sortear folha por pixel.
  vec3 col = mix(mix(mat, w * 1.02, 0.45), mix(mat, leaf, blade.x), detail(45.0));
  return col * (0.9 + 0.2 * fbm(c * 0.7));                                            // tufos mais claros/escuros
}
`;

/** Altura fina (casas) e cor de cada terreno; `w` = aquarela (já com o ajuste de cor do app). */
interface LayerArt {
  height: string;
  color: string;
  grass?: boolean;
}

const SAND_COLOR =
  "vec3(0.86, 0.74, 0.52) * (0.92 + 0.1 * (dot(w, vec3(0.333)) - 0.5))";

const LAYER_ART: Record<TerrainId, LayerArt> = {
  grass: {
    grass: true,
    height: `return fbm(c * 3.0) * 0.025;`,
    color: `
    vec3 col = grassColor(c, w, 0.95, 5);
    // flores miúdas, raras
    vec2 f = fract(c * 6.0) - 0.5; float pick = hash(floor(c * 6.0));
    if (pick > 0.985 && length(f) < 0.1 && detail(30.0) > 0.5) col = mix(col, pick > 0.993 ? vec3(0.95, 0.9, 0.6) : vec3(0.92, 0.92, 0.95), 0.8);
    return col;`,
  },
  grassDry: {
    grass: true,
    height: `
    float bare = smoothstep(0.42, 0.3, fbm(c * 1.6 + 4.0));
    return mix(fbm(c * 3.0) * 0.02, (fbm(c * 12.0) - 0.5) * 0.01, bare);`,
    color: `
    float bare = smoothstep(0.42, 0.3, fbm(c * 1.6 + 4.0));
    vec3 col = grassColor(c, w, 0.75 - bare * 0.6, 4);
    vec3 soil = vec3(0.55, 0.43, 0.3) * (0.85 + 0.25 * fbm(c * 14.0)) * (0.94 + 0.12 * fineNoise(c, 55.0));
    return mix(col, soil, bare * 0.75);`,
  },
  dirt: {
    height: `
    vec4 v = voronoi(c * 7.0); float r = 0.2 + 0.15 * hash(v.xy + 1.0);
    float pebble = hash(v.xy) > 0.86 ? sqrt(max(0.0, 1.0 - pow(v.z / r, 2.0))) : 0.0; pebble *= detail(30.0);
    float crack = (1.0 - smoothstep(0.0, 0.04, voronoi(c * 1.4 + 9.0).w)) * detail(25.0);
    return pebble * 0.035 + (fbm(c * 10.0) - 0.5) * 0.016 - crack * 0.012 * smoothstep(0.5, 0.7, fbm(c * 0.9));`,
    color: `
    vec4 v = voronoi(c * 7.0); float r = 0.2 + 0.15 * hash(v.xy + 1.0);
    float pebble = hash(v.xy) > 0.86 ? smoothstep(r, r * 0.8, v.z) * 0.8 : 0.0; pebble *= detail(30.0);
    vec3 col = w * (0.84 + 0.3 * fbm(c * 9.0));
    col *= 0.94 + 0.12 * fineNoise(c, 55.0);
    vec3 stone = mix(w * 1.2, vec3(0.5, 0.45, 0.4), 0.3 + 0.25 * hash(v.xy + 7.0)) * (0.9 + 0.2 * fineNoise(c, 60.0));
    col = mix(col, stone, pebble);
    float crack = (1.0 - smoothstep(0.0, 0.04, voronoi(c * 1.4 + 9.0).w)) * detail(25.0);
    col *= 1.0 - crack * 0.35 * smoothstep(0.5, 0.7, fbm(c * 0.9));
    return col;`,
  },
  dirtDark: {
    height: `
    float clod = fbm(c * 6.0);
    vec4 v = voronoi(c * 5.0); float r = 0.16 + 0.1 * hash(v.xy + 1.0);
    float pebble = hash(v.xy) > 0.86 ? sqrt(max(0.0, 1.0 - pow(v.z / r, 2.0))) : 0.0; pebble *= detail(30.0);
    return clod * 0.03 + pebble * 0.03 + (fineNoise(c, 30.0) - 0.5) * 0.006;`,
    color: `
    float clod = fbm(c * 6.0);
    vec4 v = voronoi(c * 5.0); float r = 0.16 + 0.1 * hash(v.xy + 1.0);
    float pebble = hash(v.xy) > 0.86 ? smoothstep(r, r * 0.8, v.z) : 0.0; pebble *= detail(30.0);
    vec3 col = w * (0.78 + 0.4 * clod);
    col *= 0.93 + 0.14 * fineNoise(c, 50.0);
    col = mix(col, vec3(0.3, 0.38, 0.2), smoothstep(0.62, 0.75, fbm(c * 1.2 + 2.0)) * 0.35);  // musgo úmido
    col = mix(col, vec3(0.42, 0.38, 0.33) * (0.9 + 0.2 * fineNoise(c, 60.0)), pebble);
    return col;`,
  },
  stone: {
    height: `
    vec4 v = voronoi(c * 1.1);
    float slab = smoothstep(0.02, 0.07, v.w);
    vec2 tilt = (hash2(v.xy) - 0.5) * 0.04;
    vec2 inSlab = c * 1.1 - (v.xy + hash2(v.xy));
    return slab * (0.05 + dot(inSlab, tilt)) + (fbm(c * 8.0) - 0.5) * 0.01 * slab;`,
    color: `
    vec4 v = voronoi(c * 1.1);
    float slab = smoothstep(0.02, 0.07, v.w);
    vec3 col = w * (0.82 + 0.3 * hash(v.xy));
    col *= 0.86 + 0.28 * fbm(c * 12.0);
    col = mix(col, col * 1.18, (1.0 - smoothstep(0.07, 0.16, v.w)) * slab * 0.6);   // aresta gasta clara
    col = mix(col, col * 1.35, step(0.96, hash(floor(c * 48.0))) * 0.6 * detail(48.0));             // mica
    vec3 gap = vec3(0.3, 0.27, 0.22) * (0.8 + 0.3 * fineNoise(c, 40.0));
    gap = mix(gap, vec3(0.28, 0.36, 0.18), smoothstep(0.55, 0.7, fbm(c * 3.0)) * 0.6);  // musgo nas juntas
    return mix(gap, col, slab);`,
  },
  stoneLight: {
    height: `
    vec4 v = voronoi(c * 2.6);
    float dome = smoothstep(0.0, 0.28, v.w);
    return 0.045 * sqrt(dome) + (fbm(c * 14.0) - 0.5) * 0.006 * dome;`,
    color: `
    vec4 v = voronoi(c * 2.6);
    float dome = smoothstep(0.0, 0.28, v.w);
    vec3 col = w * (0.78 + 0.38 * hash(v.xy)) * mix(vec3(1.0), vec3(1.05, 1.0, 0.92), hash(v.xy + 3.0));
    col *= 0.88 + 0.24 * fbm(c * 16.0);
    vec3 gap = vec3(0.42, 0.37, 0.29) * (0.8 + 0.3 * fineNoise(c, 50.0));
    return mix(gap, col, smoothstep(0.0, 0.08, v.w));`,
  },
  sand: {
    height: `
    vec2 dir = normalize(vec2(1.0, 0.35 + (noise(c * 0.12) - 0.5) * 0.5));
    float phase = dot(c, dir) * 12.0 + noise(c * 0.5) * 2.0;
    return pow(0.5 + 0.5 * sin(phase), 2.2) * 0.012 + (fineNoise(c, 70.0) - 0.5) * 0.002;`,
    color: `
    vec3 col = ${SAND_COLOR} * (0.93 + 0.1 * fbm(c * 2.0));
    col *= 0.96 + 0.06 * fineNoise(c, 80.0);
    col = mix(col, col * 0.62, speck(c, 90.0, 0.97, 0.0));   // grãos escuros
    col = mix(col, col * 1.18, speck(c, 90.0, 0.98, 5.0));   // grãos claros
    return col;`,
  },
  // Terra batida (docs/design/moldura.md, teste em moldura-teste.html): barro claro compactado, no tom da margem da
  // água, com rachaduras finas e pedrinhas raras.
  packedEarth: {
    height: `
    float crack = (1.0 - smoothstep(0.0, 0.035, voronoi(c * 1.8 + 5.0).w)) * smoothstep(0.55, 0.7, fbm(c * 0.7)) * detail(25.0);
    vec4 v = voronoi(c * 6.0);
    float pebble = hash(v.xy) > 0.9 ? sqrt(max(0.0, 1.0 - pow(v.z / 0.2, 2.0))) : 0.0; pebble *= detail(30.0);
    return fbm(c * 3.0) * 0.012 + pebble * 0.02 - crack * 0.01;`,
    color: `
    vec3 col = mix(vec3(0.62, 0.5, 0.35), vec3(0.74, 0.62, 0.45), fbm(c * 0.9 + 3.0));
    col *= 0.93 + 0.1 * fbm(c * 6.0);
    col *= 0.96 + 0.06 * fineNoise(c, 55.0);
    float crack = (1.0 - smoothstep(0.0, 0.035, voronoi(c * 1.8 + 5.0).w)) * smoothstep(0.55, 0.7, fbm(c * 0.7)) * detail(25.0);
    col *= 1.0 - crack * 0.22;
    vec4 v = voronoi(c * 6.0);
    float pebble = hash(v.xy) > 0.9 ? smoothstep(0.22, 0.16, v.z) : 0.0; pebble *= detail(30.0);
    return mix(col, vec3(0.55, 0.5, 0.45) * (0.9 + 0.2 * fineNoise(c, 70.0)), pebble * 0.7);`,
  },
  // Neve: branco azulado; os montinhos macios saem da altura fina (a luz faz a sombra azulada do lado de lá) e os
  // cristais brilham em pontinhos.
  snow: {
    height: `
    float drift = fbm(c * 0.8) * 0.7 + fbm(c * 2.4) * 0.3;
    return drift * 0.16 + (fineNoise(c, 50.0) - 0.5) * 0.003;`,
    color: `
    float drift = fbm(c * 0.8) * 0.7 + fbm(c * 2.4) * 0.3;
    // o lado do montinho contra o sol (de cima à esquerda) fica azulado; o de frente, mais claro
    vec2 toSun = vec2(-0.55, -0.65) * 0.08;
    float ahead = fbm((c + toSun) * 0.8) * 0.7 + fbm((c + toSun) * 2.4) * 0.3;
    float facing = clamp((drift - ahead) * 9.0, -1.0, 1.0);
    vec3 col = mix(vec3(0.84, 0.88, 0.95), vec3(0.97, 0.98, 1.0), drift);
    col = facing < 0.0 ? mix(col, col * vec3(0.74, 0.82, 0.96), -facing) : mix(col, vec3(1.0), facing * 0.35);
    col *= 0.97 + 0.04 * fineNoise(c, 50.0);
    return mix(col, vec3(1.0), speck(c, 30.0, 0.985, 2.0) * 0.6);`,
  },
  // Água pintada: só a aquarela, e só durante a passada do pincel (depois quem desenha é o passo da água).
  water: { height: `return 0.0;`, color: `return w;` },
  waterDark: { height: `return 0.0;`, color: `return w;` },
  sea: { height: `return 0.0;`, color: `return w;` },
};

/**
 * Como cada terreno de terra se mistura e se ilumina (B-19, desenho aprovado em docs/design/terreno-hd-teste.html):
 * `lift` = altura fina máxima (casas, para a altura relativa 0..1); `stature` = "altura" na disputa da borda (grama e
 * pedra avançam em tufos sobre a areia); `soft` = largura da transição; `porous` = quanto escurece molhado; `tint` =
 * mancha de escala grande; `glint` = brilho de cristal (Nítida); `cavity` = fundo das frestas; `relief` = força do
 * relevo fino na luz. A água não entra (quem desenha é o passo da água).
 */
interface LandLook {
  lift: number;
  stature: number;
  soft: number;
  porous: number;
  tint: string;
  glint: number;
  cavity: number;
  relief: number;
}

const WATER_LOOK: LandLook = { lift: 1, stature: 0, soft: 0.1, porous: 0, tint: "vec3(1.0)", glint: 0, cavity: 0, relief: 1 };

const LAND_LOOK: Record<TerrainId, LandLook> = {
  grass: { lift: 0.025, stature: 0.7, soft: 0.06, porous: 0.35, tint: "vec3(1.12, 1.04, 0.72)", glint: 0, cavity: 0.18, relief: 1.8 },
  grassDry: { lift: 0.02, stature: 0.55, soft: 0.07, porous: 0.35, tint: "vec3(0.86, 1.02, 0.8)", glint: 0, cavity: 0.15, relief: 1.8 },
  dirt: { lift: 0.04, stature: 0.25, soft: 0.06, porous: 0.8, tint: "vec3(1.08, 1.04, 0.95)", glint: 0.15, cavity: 0.2, relief: 1.8 },
  dirtDark: { lift: 0.06, stature: 0.3, soft: 0.07, porous: 0.6, tint: "vec3(0.86, 0.96, 0.8)", glint: 0, cavity: 0.22, relief: 1.8 },
  stone: { lift: 0.055, stature: 0.8, soft: 0.04, porous: 0.25, tint: "vec3(0.9, 1.0, 0.86)", glint: 0.5, cavity: 0.25, relief: 1.8 },
  stoneLight: { lift: 0.048, stature: 0.6, soft: 0.05, porous: 0.3, tint: "vec3(1.05, 1.0, 0.9)", glint: 0.4, cavity: 0.25, relief: 1.8 },
  // areia e neve: o relevo de sempre (a ondulação e os montinhos já são fortes)
  sand: { lift: 0.013, stature: 0.1, soft: 0.07, porous: 1, tint: "vec3(1.06, 1.05, 1.0)", glint: 0.6, cavity: 0.08, relief: 1 },
  water: WATER_LOOK,
  waterDark: WATER_LOOK,
  packedEarth: { lift: 0.022, stature: 0.15, soft: 0.06, porous: 0.7, tint: "vec3(1.08, 0.95, 0.85)", glint: 0.1, cavity: 0.15, relief: 1.8 },
  snow: { lift: 0.16, stature: 0.9, soft: 0.1, porous: 0, tint: "vec3(0.92, 0.95, 1.03)", glint: 1, cavity: 0.1, relief: 1 },
  sea: WATER_LOOK,
};

/** Número como literal de ponto flutuante do GLSL (1 → "1.0"). */
const glslFloat = (value: number) => (Number.isInteger(value) ? value.toFixed(1) : String(value));

// A linha da maré na areia: algas e conchas a ~2 casas da água (logo acima da areia molhada).
const SAND_TIDE = `
    float tide = 1.0 - smoothstep(0.0, 0.035, abs(gWetRaw + (noise(c * 1.3) - 0.5) * 0.1 - 0.42));
    float weed = tide * smoothstep(0.45, 0.75, noise(c * 12.0 + 4.0)) * smoothstep(0.3, 0.5, noise(c * 1.7)) * detail(16.0);
    col = mix(col, vec3(0.3, 0.3, 0.17) * (0.8 + 0.4 * fineNoise(c, 40.0)), weed * 0.4);
    float shell = speck(c, 9.0, 0.985, 7.0) * smoothstep(0.2, 0.42, gWetRaw);
    col = mix(col, vec3(0.95, 0.9, 0.84), shell * 0.8);`;

const LAND_COMMON = `
uniform sampler2D uW0, uW1, uW2;   // pesos dos 12 terrenos (ordem de TERRAINS): a disputa com os de baixo
uniform sampler2D uWet;            // perto da água: 1 na beira, 0 a partir de 4 casas (WET_FRAGMENT)
const float STATURE[${TERRAINS.length}] = float[${TERRAINS.length}](${TERRAINS.map((terrain) => glslFloat(LAND_LOOK[terrain].stature)).join(", ")});
float gWetRaw = 0.0;
float weightAt(int k, vec4 a, vec4 b, vec4 d) { return k < 4 ? a[k] : (k < 8 ? b[k - 4] : d[k - 8]); }
vec2 weightsUv(vec2 c) { return (c * 4.0 - uWeightsOrigin + 0.5) / uWeightsSize; }
/**
 * A disputa da borda: x = placar deste terreno menos o do melhor terreno de baixo (> 0 este ganha; 9 se não há
 * ninguém embaixo), y = a "altura" desse de baixo, z = a pintura total (a borda com o vazio, como antes).
 * Placar = peso + altura (a do próprio desenho para este; tufos sorteados para os de baixo) + a borda irregular. A
 * altura só deixa a borda irregular, sem empurrá-la (centrada no zero: uma trilha fina não se quebra).
 */
vec3 contest(vec2 c, float ownLift) {
  vec2 uv = weightsUv(c);
  vec4 a = texture(uW0, uv), b = texture(uW1, uv), d = texture(uW2, uv);
  float own = weightAt(LAYER, a, b, d);
  float total = dot(a, vec4(1.0)) + dot(b, vec4(1.0)) + dot(d, vec4(1.0));
  float edge = edgeNoise(c);
  float ragged = edge * 0.15 + (noise(c * 0.33 + 5.0) - 0.5) * 0.08;
  float best = -9.0, stature = 0.0;
  for (int k = 0; k < LAYER + uNoUnroll; k++) {
    if (k == ${TERRAINS.indexOf("water")} || k == ${TERRAINS.indexOf("waterDark")} || k == ${TERRAINS.indexOf("sea")}) continue;   // água: quem desenha é o passo da água
    float v = weightAt(k, a, b, d);
    if (v < 0.02) continue;
    float s = v + 0.3 * STATURE[k] * (noise(c * 2.3 + float(k) * 13.1) - 0.5);
    if (s > best) { best = s; stature = STATURE[k]; }
  }
  // (+0,1: na dúvida ganha o de cima, como antes, em que ele aparecia a partir de ~0,46 de peso)
  float diff = best < -1.0 ? 9.0 : own + 0.1 + 0.3 * STATURE[LAYER] * (ownLift - 0.5) + ragged - (best - ragged);
  return vec3(diff, stature, total + edge * 0.3);
}
// Brilho de cristal: facetas sorteadas que acendem quando viradas para o sol (muda com a luz).
float glint(vec2 c, vec3 halfway) {
  vec2 g = c * 24.0; vec2 id = floor(g);
  vec2 at = 0.5 + (hash2(id + 3.1) - 0.5) * 0.6;
  float spot = 1.0 - smoothstep(0.08, 0.22, length(fract(g) - at));
  vec3 facet = normalize(vec3((hash2(id + 9.0) - 0.5) * 1.4, 1.0));
  return spot * smoothstep(0.975, 0.995, dot(facet, halfway)) * 1.6 * detail(24.0);
}
// Ruído de escala grande, só duas oitavas (as manchas não precisam de detalhe; mais barato que o fbm).
float broadNoise(vec2 p) { return noise(p) * 0.65 + noise(p * 2.03 + 1.7) * 0.35; }
float microGrit(vec2 c) { return (noise(c * 150.0) - 0.5) * 0.0015 * detail(150.0); }
`;

/**
 * Programa da camada de um terreno de terra (B-19): disputa a borda com os de baixo (mistura por altura, sem a faixa
 * escura de antes), sombra de contato, manchas de escala grande, aquarela lida duas vezes contra a repetição, relevo
 * fino mais forte, molhado perto da água; a qualidade tira (Leve) ou soma (Nítida) detalhe. Cor pré-multiplicada; o
 * alfa também leva a sombra que este terreno faz no de baixo.
 */
function landLayerFragment(terrain: TerrainId): string {
  const index = TERRAINS.indexOf(terrain);
  const art = LAYER_ART[terrain];
  const look = LAND_LOOK[terrain];
  const ownSampler = `uW${index >> 2}`;
  const channel = "rgba"[index % 4];
  const color = terrain === "sand" ? art.color.replace(/return col;\s*$/, `${SAND_TIDE}\n    return col;`) : art.color;
  return `${COMMON.replace("precision highp int;", `precision highp int;\n#define LAYER ${index}\n#define RELIEF ${glslFloat(look.relief)}`)}${LAND_COMMON}${art.grass ? GRASS : ""}
float layerHeight(vec2 c) { ${art.height} }
vec3 layerColor(vec2 c, vec3 w) { ${color} }
void main() {
  vec2 c = screenCell();
  vec2 uv = weightsUv(c);
  float px = pixelCells();
  // Para onde fica o sol, em casas por unidade de altura (sombra mais longa com o sol baixo).
  vec2 toSun = normalize(uLightDir.xy + vec2(1e-5)) / max(uLightDir.z, 0.25);
  vec2 reach = toSun * 0.22;
  float ownHere = texture(${ownSampler}, uv).${channel};
  float ownNear = max(ownHere, texture(${ownSampler}, weightsUv(c + reach)).${channel});
  if (ownNear < 0.12) discard;   // abaixo de 0,12 o de cima sempre ganha (peso 0,88)

  // A disputa com os de baixo, primeiro com a altura máxima deste (a conta é linear na altura): se nem assim ganha
  // nem faz sombra, sai antes de desenhar a arte.
  vec3 here = contest(c, 1.0);
  float band = max(${glslFloat(look.soft)}, px * 0.8);
  float taller = STATURE[LAYER] - here.y;   // > 0: este é mais alto que o de baixo
  bool shadows = uQuality > 0.5 && abs(taller) > 0.05;
  if (here.x < -band && !(shadows && taller > 0.0 && here.x > -0.8)) discard;

  // Relevo fino (Leve: plano; Nítida: com o grão microscópico). As três alturas num laço: uma cópia só do desenho no
  // programa compilado (compila bem mais rápido no Direct3D).
  float e = 0.5 * px;
  float h = 0.0, hx = 0.0, hy = 0.0;
  for (int i = 0; i < 3 + uNoUnroll; i++) {
    if (i > 0 && uQuality < 0.5) break;
    vec2 at = c + (i == 1 ? vec2(e, 0.0) : i == 2 ? vec2(0.0, e) : vec2(0.0));
    float height = layerHeight(at) + (uQuality > 1.5 ? microGrit(at) : 0.0);
    if (i == 0) h = height; else if (i == 1) hx = height; else hy = height;
  }
  vec3 n = uQuality < 0.5 ? vec3(0.0, 0.0, 1.0) : normalize(vec3(-(hx - h) / e * RELIEF, -(hy - h) / e * RELIEF, 1.0));
  float lift = clamp(h / ${glslFloat(look.lift)}, 0.0, 1.0);

  // A borda com a altura de verdade deste ponto, e com o vazio.
  float liftDrop = 0.3 * STATURE[LAYER] * (1.0 - lift);
  here.x -= liftDrop;
  float alpha = edgeSmooth(here.z) * smoothstep(-band, band, here.x);
  float sunShare = uLightAmount * uSunLum * 0.8 / max(uAmbientLum + uSunLum * 0.8, 0.001);
  float castOut = 0.0, castIn = 0.0;
  // sombra só perto da borda (longe dela, a disputa no ponto do lado do sol dá o mesmo resultado)
  if (shadows && abs(here.x) < 0.8) {
    vec3 there = contest(c + reach * abs(taller), 1.0);
    there.x -= liftDrop;
    if (taller > 0.0) castOut = smoothstep(-band, band, there.x) * edgeSmooth(there.z) * taller * 0.7 * sunShare;
    else castIn = smoothstep(band, -band, there.x) * -taller * 0.7 * sunShare;
  }
  // Contato, mesmo sem sol: o mais baixo escurece encostado no mais alto.
  float contact = taller < 0.0 ? (1.0 - smoothstep(0.0, 0.3, here.x)) * -taller * 0.35 : 0.0;
  if (alpha <= 0.002 && castOut <= 0.002) discard;

  // Aquarela: duas leituras (girada e em outro tamanho) misturadas por ruído grande, contra a repetição de 8 casas.
  // (leitura dentro de condicional: o nível de detalhe vai calculado, sem derivada automática)
  float size = float(textureSize(uWatercolor, 0).x);
  vec3 w = textureLod(uWatercolor, c / 8.0, max(0.0, log2(max(size / 8.0 * px, 1e-6)))).rgb;
  if (uQuality > 0.5) {
    vec2 turned = mat2(0.8, -0.6, 0.6, 0.8) * c / 11.3 + vec2(0.37, 0.61);
    vec3 w2 = textureLod(uWatercolor, turned, max(0.0, log2(max(size / 11.3 * px, 1e-6)))).rgb;
    w = mix(w, w2, smoothstep(0.35, 0.65, broadNoise(c * 0.08 + 3.0)));
  }
  gWetRaw = texture(uWet, uv).r;
  vec3 col = layerColor(c, w);
  // Manchas de escala grande (~20 casas).
  col *= mix(0.88, 1.1, broadNoise(c * 0.045 + ${glslFloat(index * 3.7)}));
  col = mix(col, col * ${look.tint}, smoothstep(0.45, 0.7, broadNoise(c * 0.11 + ${glslFloat(index * 5.3 + 7)})) * 0.7);
  // Molhado perto da água (até ~2 casas, mais forte encostado): mais escuro e um pouco frio.
  float wet = smoothstep(0.45, 0.95, gWetRaw + (broadNoise(c * 0.6) - 0.5) * 0.12);
  float soak = wet * ${glslFloat(look.porous)};
  col = mix(col, col * vec3(0.58, 0.61, 0.63), soak);
  ${art.grass ? "col = mix(col, col * vec3(0.82, 1.02, 0.84), wet * 0.6);   // grama da beira mais verde" : ""}
  // Fundo das frestas mais escuro; a luz do relevo.
  col *= 1.0 - ${glslFloat(look.cavity)} * (1.0 - lift);
  col *= relativeShade(n);
  vec3 halfway = normalize(uLightDir + vec3(0.0, 0.0, 1.0));
  if (uQuality > 0.5) col += vec3(1.0, 0.97, 0.9) * pow(max(dot(n, halfway), 0.0), 30.0) * soak * 0.3 * sunShare;
  ${look.glint > 0 ? `if (uQuality > 1.5) col += vec3(1.0, 0.96, 0.88) * glint(c, halfway) * ${glslFloat(look.glint)} * sunShare * (1.0 + soak);` : ""}
  col *= 1.0 - min(0.6, castIn + contact);
  outColor = vec4(col * alpha, alpha + (1.0 - alpha) * castOut);
}`;
}

/**
 * "Perto da água" (B-19), uma vez por terreno pintado, na grade dos pesos: 1 dentro da água pintada (água, água escura,
 * mar), caindo até 0 a 4 casas dela; a areia e a terra molham por ela. Procura a água mais perto em anéis (16 passos de
 * 1/4 de casa, 16 direções).
 */
export const WET_FRAGMENT = `#version 300 es
precision highp float;
${NO_UNROLL}
out vec4 outColor;
uniform sampler2D uW1, uW2;   // os pesos com a água (canais de TERRAINS: água em uW1.a; água escura e mar em uW2)
float waterAt(ivec2 at) {
  ivec2 size = textureSize(uW1, 0);
  if (at.x < 0 || at.y < 0 || at.x >= size.x || at.y >= size.y) return 0.0;
  vec4 b = texelFetch(uW1, at, 0), d = texelFetch(uW2, at, 0);
  return max(b.${"rgba"[TERRAINS.indexOf("water") % 4]}, max(d.${"rgba"[TERRAINS.indexOf("waterDark") % 4]}, d.${"rgba"[TERRAINS.indexOf("sea") % 4]}));
}
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  float nearest = waterAt(at) > 0.5 ? 0.0 : 99.0;
  for (int ring = 1; ring <= 16 + uNoUnroll; ring++) {
    if (nearest < 99.0) break;
    for (int k = 0; k < 16 + uNoUnroll; k++) {
      float angle = float(k) * 0.3926991;
      if (waterAt(at + ivec2(round(vec2(cos(angle), sin(angle)) * float(ring)))) > 0.5) { nearest = float(ring); break; }
    }
  }
  outColor = vec4(clamp(1.0 - nearest / 16.0, 0.0, 1.0), 0.0, 0.0, 1.0);
}`;

/** Programa da camada de um terreno: o de terra (B-19) ou, para a água, só a aquarela durante a passada do pincel. */
export function terrainLayerFragment(terrain: TerrainId): string {
  return isWaterTerrain(terrain) ? waterLayerFragment(terrain) : landLayerFragment(terrain);
}

/** A água pintada: cobertura pela borda irregular e a aquarela, só durante a passada do pincel (`uWaterDraft`). */
function waterLayerFragment(terrain: TerrainId): string {
  const index = TERRAINS.indexOf(terrain);
  const art = LAYER_ART[terrain];
  return `${COMMON}${art.grass ? GRASS : ""}
float layerHeight(vec2 c) { ${art.height} }
vec3 layerColor(vec2 c, vec3 w) { ${art.color} }
void main() {
  vec2 c = screenCell();
  vec2 uv = (c * 4.0 - uWeightsOrigin + 0.5) / uWeightsSize;
  float value = texture(uWeights, uv).${"rgba"[index % 4]} * uWaterDraft;
  // Longe da borda pintada: nada (aparece o que está embaixo).
  if (value <= 0.32 - 0.15) discard;
  // Borda irregular, mas fina: ruído de 0,3 (o mesmo do desenho sem WebGL, renderChunk.ts).
  float alpha = edgeSmooth(value + edgeNoise(c) * 0.3);
  if (alpha <= 0.0) discard;
  float px = pixelCells();
  // Aquarela com o nível de detalhe pelo tamanho do pixel (leitura dentro de condicional: sem derivada automática).
  vec3 w = textureLod(uWatercolor, c / 8.0, max(0.0, log2(max(float(textureSize(uWatercolor, 0).x) / 8.0 * px, 1e-6)))).rgb;
  // Relevo fino pela luz (meio pixel para cada lado).
  float e = 0.5 * px;
  // as três alturas num laço: uma cópia só do desenho no programa compilado (compila bem mais rápido no Direct3D)
  float h = 0.0, hx = 0.0, hy = 0.0;
  for (int i = 0; i < 3 + uNoUnroll; i++) {
    float height = layerHeight(c + (i == 1 ? vec2(e, 0.0) : i == 2 ? vec2(0.0, e) : vec2(0.0)));
    if (i == 0) h = height; else if (i == 1) hx = height; else hy = height;
  }
  vec3 n = normalize(vec3(-(hx - h) / e, -(hy - h) / e, 1.0));
  vec3 texel = layerColor(c, w) * relativeShade(n);
  // Borda entre terrenos um pouco escurecida, como no desenho no processador.
  float shade = 1.0 - 0.32 * min(1.0, alpha * (1.0 - alpha) * 4.0);
  outColor = vec4(texel * shade * alpha, alpha);
}`;
}

/** Copia uma textura do tamanho da tela para a tela. */
export const BLIT_FRAGMENT = `#version 300 es
precision highp float;
${NO_UNROLL}
out vec4 outColor;
uniform sampler2D uImage;
uniform vec2 uCanvas;
void main() { outColor = texture(uImage, gl_FragCoord.xy / uCanvas); }`;
