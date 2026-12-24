import { STAIR_SHAPES, type StairShape } from "@rpg/shared";
import { NO_UNROLL } from "./glKit";
import { HEIGHT_CODE } from "./heightCode";
import { RELIEF_SAMPLE, SCREEN } from "./reliefShader";

/**
 * Escadas na placa de vídeo (docs/design/escadas.md; visual aprovado em docs/design/escadas-teste.html). Um programa
 * por formato; cada um desenha, das escadas do seu formato (o resto da linha da textura de dados é ignorado):
 * - no chão em volta: a sombra das partes acima do chão (o sol desloca na medida da altura, como a das pontes) e o
 *   contato rente a onde a escada pousa;
 * - a lateral construída (onde a rampa fica acima do chão) e a moldura do alçapão (solta descendo);
 * - a escada: parede cavada (onde o chão do lado é mais alto que a rampa), mureta ou corrimão, patamar e degraus.
 * Cor pré-multiplicada; a luz absoluta e a sombra do relevo vêm do mapa de luz por cima.
 *
 * Textura de dados (RGBA32F, uma linha por escada, na ordem da cena), lida com texelFetch:
 * - texel 0: largura, material (0 pedra, 1 madeira), modo (0 relevo, 1 solta subindo, 2 solta descendo), comprimento;
 * - texel 1: formato (índice de STAIR_SHAPES), nº de trechos, nº de lances, nível do chão no pé;
 * - texel 2: caixa (x e y mínimos e máximos, com a largura) em casas;
 * - caminho: os trechos a partir do texel 3 (2 texels cada) e os lances a partir de `STAIR_SEGMENTS_AT` (2 cada):
 *   reto (a.xy, b.xy | u inicial, 0); arco (centro.xy, raio, ângulo inicial | u inicial, 1, -, giro);
 *   lance (u0, u1, nível no começo, nível no fim | degraus, 0 = patamar);
 * - caracol e de mão: texel 3 com os dois pontos (xy e zw).
 */

/** Escadas que o shader conhece (o limite da cena). */
export const MAX_STAIRS = 64;
/** Trechos de um caminho (16 pontos: 15 retas e 14 arcos) e lances do perfil. */
export const MAX_STAIR_PRIMS = 29;
export const MAX_STAIR_SEGMENTS = 64;
export const STAIR_PRIMS_AT = 3;
export const STAIR_SEGMENTS_AT = STAIR_PRIMS_AT + MAX_STAIR_PRIMS * 2;
/** Texels por linha da textura de dados. */
export const STAIR_ROW = STAIR_SEGMENTS_AT + MAX_STAIR_SEGMENTS * 2;

const COMMON = `#version 300 es
precision highp float;
${NO_UNROLL}
out vec4 outColor;
const int SHAPE = SHAPE_INDEX;   // o formato deste programa
const int MAXP = ${MAX_STAIR_PRIMS};
const int MAXG = ${MAX_STAIR_SEGMENTS};
const int PRIMS_AT = ${STAIR_PRIMS_AT};
const int SEGS_AT = ${STAIR_SEGMENTS_AT};
const float PI2 = 6.2831853;
const float STAIR_WALL = 0.6;    // casas de face por nível (lateral construída e parede cavada)
// B-16: atravessando a encosta de lado, um pouco de desnível (níveis) fica sem barranco nem lateral (a escada assenta
// no chão), e o barranco do morro suave não passa de SOFT_BANK_MAX casas
const float SOFT_BANK_FREE = 0.12;
const float SOFT_BANK_MAX = 0.14;
const float LIFT_FREE = 0.1;
uniform highp sampler2D uStairData;
uniform int uStairCount;
uniform float uHasRelief;
uniform vec2 uSunShift;          // para onde cai a sombra de um nível de altura (casas); 0 sem sol
uniform vec3 uLightDir;
uniform float uLightAmount, uAmbientLum, uSunLum;
uniform float uOpacity;          // 1 nas escadas da cena; o rascunho sendo desenhado vem meio transparente (B-12)
${SCREEN}
${RELIEF_SAMPLE}
float hash(vec2 p) {
  highp uvec2 q = floatBitsToUint(p);
  highp uint h = (q.x * 1597334677u) ^ (q.y * 3812015801u);
  h ^= h >> 16u; h *= 2246822519u; h ^= h >> 13u; h *= 3266489917u; h ^= h >> 16u;
  return float(h) * (1.0 / 4294967296.0);
}
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4 + uNoUnroll; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
/** Casas por pixel do aparelho. */
float px() { return (uScreen.x / uCanvas.x) / (uStage.z * uMapGrid.z); }
/** Quanto de um detalhe com perCell repetições por casa ainda aparece: some (vira a média) abaixo de ~2 pixels. */
float detail(float perCell) { return 1.0 - smoothstep(0.35, 0.8, px() * perCell); }
/** Luz da face relativa ao chão plano: 1 no plano. */
float relativeShade(vec3 n) {
  float flatLit = max(uLightDir.z, 0.35);
  float flatLight = uAmbientLum + uSunLum * 0.8;
  float shade = (uAmbientLum + uSunLum * 0.8 * max(dot(normalize(n), uLightDir), 0.0) / flatLit) / max(flatLight, 0.001);
  return clamp(mix(1.0, shade, uLightAmount), 0.5, 1.5);
}

// ---------- o chão (atlas do relevo) ----------
float groundLevel(vec2 c) {
  if (uHasRelief < 0.5) return 0.0;
  vec2 texel;
  return reliefTexel(c, texel) ? reliefHeight(texel) : 0.0;
}
/** Quanto a encosta é suave ali (0 = escarpa: rocha; 1 = morro: barranco de terra). */
float groundSoft(vec2 c) {
  if (uHasRelief < 0.5) return 0.0;
  vec2 texel;
  if (!reliefTexel(c, texel)) return 0.0;
  return textureLod(uReliefA, texel / uReliefAtlas, 0.0).a;
}

// ---------- materiais ----------
vec4 data(int s, int i) { return texelFetch(uStairData, ivec2(i, s), 0); }
vec3 stoneCol(vec2 id) { return mix(vec3(0.55, 0.52, 0.47), vec3(0.66, 0.63, 0.57), hash(id)); }
vec3 wood(vec2 q, float plankId, float base) {
  vec3 w = mix(vec3(0.42, 0.28, 0.16), vec3(0.55, 0.38, 0.22), hash(vec2(plankId, base)));
  w *= 0.85 + 0.25 * mix(0.5, fbm(vec2(q.x * 1.5 + plankId, q.y * 14.0)), detail(14.0));
  w *= 0.92 + 0.12 * sin(q.y * 70.0 + fbm(q * 2.0 + plankId) * 8.0) * detail(12.0);
  return w;
}
vec3 rockAt(vec2 c, float h) {
  float strata = fract(h * 4.0 + (fbm(c * 1.5) - 0.5) * 0.3);
  vec3 r = mix(vec3(0.46, 0.43, 0.39), vec3(0.6, 0.57, 0.51), fbm(vec2(c.x * 1.5 + c.y * 0.5, h * 12.0)));
  r *= mix(0.82, 1.08, smoothstep(0.0, 0.15, strata)) * mix(1.0, 0.86, smoothstep(0.8, 1.0, strata));
  float crack = 1.0 - smoothstep(0.0, 0.025, abs(fbm(c * 1.3 + 7.0) - 0.5)) * step(0.5, noise(c * 0.8 + 2.0));
  return r * mix(1.0, 0.75, (1.0 - crack) * detail(4.0)) * (0.92 + 0.12 * noise(c * 14.0) * detail(14.0));
}
/** Hachura do corte (o andar de cima é outra cena). */
vec3 hatch(vec2 c) { float stripe = smoothstep(0.3, 0.42, abs(fract((c.x + c.y) * 6.0) - 0.5)); return mix(vec3(0.42, 0.38, 0.32), vec3(0.17, 0.15, 0.13), mix(0.5, stripe, detail(6.0))); }
/** Junta escura entre blocos, que some de longe. */
float joint(float d, float width) { return mix(0.62, 1.0, mix(1.0, smoothstep(0.0, width, d), detail(4.0))); }
`;

/** Geometria da escada com caminho (lê a textura de dados por `data`): também a usa o programa da altura. */
const PATH_GEOMETRY = `
// ---------- escada com caminho ----------
struct Local { float u; float v; float dist; vec2 side; };
/** u ao longo (casas desde o pé), v através (com sinal), a distância e o lado, pelo trecho mais perto. */
Local stairLocal(int s, vec2 c) {
  Local best = Local(0.0, 0.0, 1e9, vec2(0.0, 1.0));
  int pc = int(data(s, 1).y);
  for (int i = 0; i < MAXP + uNoUnroll; i++) {
    if (i >= pc) break;
    vec4 A = data(s, PRIMS_AT + i * 2), B = data(s, PRIMS_AT + i * 2 + 1);
    if (B.y < 0.5) {
      vec2 a = A.xy, ab = A.zw - A.xy; float len = max(length(ab), 1e-5); vec2 dir = ab / len;
      float t = dot(c - a, dir);
      float d = length(c - (a + dir * clamp(t, 0.0, len)));
      if (d < best.dist) {
        float tu = t; if (i > 0) tu = max(tu, 0.0); if (i < pc - 1) tu = min(tu, len);
        vec2 side = vec2(-dir.y, dir.x);
        best = Local(B.x + tu, dot(c - a, side), d, side);
      }
    } else {
      vec2 rel = c - A.xy; float sg = sign(B.w), sweep = abs(B.w);
      float turned = mod((atan(rel.y, rel.x) - A.w) * sg, PI2);
      if (turned <= sweep) {
        float ang = A.w + sg * turned;
        vec2 onArc = A.xy + A.z * vec2(cos(ang), sin(ang));
        vec2 tg = sg * vec2(-sin(ang), cos(ang)); vec2 side = vec2(-tg.y, tg.x);
        float v = dot(c - onArc, side);
        if (abs(v) < best.dist) best = Local(B.x + A.z * turned, v, abs(v), side);
      }
    }
  }
  return best;
}
bool onStair(int s, Local L) { vec4 A = data(s, 0); return abs(L.v) < A.x * 0.5 && L.u >= 0.0 && L.u <= A.w; }
/** O lance (ou patamar) que contém u: u0, u1, nível no começo e no fim; degraus em n. */
vec4 segmentAt(int s, float u, out float n) {
  int gc = int(data(s, 1).z);
  vec4 seg = data(s, SEGS_AT); n = data(s, SEGS_AT + 1).x;
  for (int i = 0; i < MAXG + uNoUnroll; i++) {
    if (i >= gc) break;
    seg = data(s, SEGS_AT + i * 2); n = data(s, SEGS_AT + i * 2 + 1).x;
    if (u <= seg.y) break;
  }
  return seg;
}
// Altura (níveis) do degrau em u; f = posição dentro do degrau (0..1), tl = comprimento do degrau (0 = patamar),
// dh = quanto o lance sobe (negativo desce), k = índice do degrau.
float stairHeight(int s, float u, out float f, out float tl, out float dh, out float k) {
  float n;
  vec4 seg = segmentAt(s, u, n);
  float uc = clamp(u, seg.x, seg.y);
  f = 0.0; tl = 0.0; dh = 0.0; k = 0.0;
  if (n < 0.5) return seg.z;
  tl = (seg.y - seg.x) / n; dh = seg.w - seg.z;
  k = clamp(floor((uc - seg.x) / tl), 0.0, n - 1.0);
  f = (uc - seg.x) / tl - k;
  return dh > 0.0 ? seg.z + dh * k / n : seg.z + dh * (k + 1.0) / n;
}
/** Altura sem os degraus (a rampa do lance): para as paredes cavadas, a lateral e a sombra ficarem lisas. */
float rampAt(int s, float u) {
  float n;
  vec4 seg = segmentAt(s, u, n);
  return mix(seg.z, seg.w, clamp((u - seg.x) / max(seg.y - seg.x, 1e-4), 0.0, 1.0));
}
`;

const PATH = `${PATH_GEOMETRY}
/** A escada no ponto (opaca). */
// Escadas legíveis (docs/design/estruturas-ajustes.md, teste em escadas-relevo-teste.html, "Legível"): espelho escuro,
// nariz claro, mais claras conforme sobem e contorno escuro na mureta.
const float LEGIBLE = 0.6;
/** Mais escuro no pé, mais claro no alto (rel = altura desde o pé, em níveis). */
float climbTone(float rel) { return mix(1.0 - 0.2 * LEGIBLE, 1.0 + 0.12 * LEGIBLE, clamp(rel / 2.0, 0.0, 1.0)); }
vec3 drawPathStair(int s, Local L, vec2 c) {
  vec4 A = data(s, 0); float w = A.x; bool isWood = A.y > 0.5; int mode = int(A.z + 0.5); float len = A.w;
  float base = data(s, 1).w;
  float f, tl, dh, k;
  float hs = stairHeight(s, L.u, f, tl, dh, k);
  float rel = hs - base;   // altura desde o pé (a escada solta clareia subindo e escurece descendo)
  float halfW = w * 0.5, edge = halfW - abs(L.v);
  vec2 sideOut = L.side * sign(L.v);
  vec2 along = vec2(L.side.y, -L.side.x);
  vec3 col; vec3 n = vec3(0, 0, 1);
  float dark = mode == 2 ? exp(-1.6 * max(-rel, 0.0)) : 1.0;
  // o chão logo fora da borda mais alto que a rampa: parede cavada dentro da borda (rocha, barranco ou alvenaria)
  vec2 outside = c + sideOut * (edge + 0.08);
  float cut = groundLevel(outside) - rampAt(s, L.u);
  // no morro suave, atravessando a encosta de lado (B-16): o barranco do lado de cima é só um rebordo estreito e claro,
  // e um pouco de desnível não vira barranco (senão a faixa de terra escura comia a madeira ao longo da escada toda)
  bool softBank = mode == 0 && groundSoft(outside) >= 0.5;
  float wallW = mode == 2 ? min(cut * STAIR_WALL, 0.1) : softBank ? min(max(cut - SOFT_BANK_FREE, 0.0) * STAIR_WALL, SOFT_BANK_MAX) : cut * STAIR_WALL;
  bool inCut = cut > 0.04 && edge < wallW;
  float railW = isWood ? 0.09 : 0.13;
  bool onRail = edge < railW, landing = tl <= 0.0;
  // grão da pedra e do barranco e madeira: cada parte só escolhe onde ler, e a conta aparece uma vez no programa (o
  // Direct3D copia a função em cada chamada, e cada cópia do fbm custa na compilação; B-80)
  float grain = 0.0;
  if (inCut || !isWood) grain = fbm(c * (inCut ? 6.0 : onRail ? 8.0 : 9.0));
  if (inCut) {
    float t = edge / wallW;
    if (mode == 0 && !softBank) col = rockAt(c, hs + t);
    else if (mode == 0) col = mix(vec3(0.33, 0.42, 0.19), vec3(0.42, 0.32, 0.21) * (0.85 + 0.25 * grain), smoothstep(0.0, 0.45, t));
    else {
      vec2 b = vec2(L.u / 0.4 + floor(t * cut * 7.0) * 0.5, t * cut * 7.0);
      col = stoneCol(floor(b) + 11.0) * joint(min(min(fract(b.x), 1.0 - fract(b.x)) * 0.4, min(fract(b.y), 1.0 - fract(b.y)) * 0.14), 0.05);
    }
    col *= mix(1.0, softBank ? 0.86 : 0.72, t);
    return col * relativeShade(vec3(-sideOut * 1.3, 0.6)) * dark;
  }
  float boards = max(1.0, floor(tl / 0.24));   // tábuas por degrau
  vec3 planks = vec3(0.0);
  if (isWood) {
    vec2 plankAt = vec2(L.v, L.u); float plankId, plankBase;
    if (onRail) { plankAt = vec2(L.u, L.v * 3.0); plankId = 99.0; plankBase = 3.0; }
    else if (landing) { plankId = floor(L.u / 0.22) + float(s) * 7.0; plankBase = 4.0; }
    else { plankId = k * 3.0 + floor(f * boards) + float(s) * 17.0; plankBase = 5.0; }
    planks = wood(plankAt, plankId, plankBase);
  }
  // mureta (pedra) ou corrimão com postes (madeira) nas bordas
  if (onRail) {
    if (isWood) {
      bool post = fract((L.u + 0.2) / 0.9) < 0.12;
      col = planks * (post ? 1.05 : 0.85);
      n = vec3(sideOut * (edge < railW * 0.5 ? 0.7 : -0.4), 1.0);
    } else {
      float bx = L.u / 0.42;
      col = stoneCol(vec2(floor(bx), 5.0 + float(s))) * (0.92 + 0.14 * grain) * 1.06;
      col *= joint(min(fract(bx), 1.0 - fract(bx)) * 0.42, 0.025);
      n = vec3(sideOut * (edge < railW * 0.5 ? 0.8 : -0.4), 1.0);
    }
    col *= (1.0 - 0.22 * LEGIBLE) * mix(1.0 - 0.6 * LEGIBLE, 1.0, smoothstep(0.0, 0.035, edge));
    return col * relativeShade(n) * (1.0 + 0.1 * rel * (mode == 1 || mode == 3 ? 1.0 : 0.0)) * dark;
  }
  // piso um pouco irregular (só para a luz)
  vec2 rough = vec2(noise(c * 9.0) - 0.5, noise(c * 9.0 + 4.0) - 0.5);
  if (landing) {
    // patamar: lajes (pedra) ou tábuas atravessadas (madeira)
    if (isWood) {
      float t = fract(L.u / 0.22);
      col = planks * mix(0.7, 1.0, mix(1.0, smoothstep(0.0, 0.08, min(t, 1.0 - t)), detail(5.0)));
    } else {
      float row = floor(L.u / 0.5);
      vec2 b = vec2((L.v + hash(vec2(row, 4.0)) * 0.5) / 0.55, L.u / 0.5);
      col = stoneCol(floor(b) + float(s) * 3.0) * (0.92 + 0.12 * grain);
      col *= joint(min(min(fract(b.x), 1.0 - fract(b.x)) * 0.55, min(fract(b.y), 1.0 - fract(b.y)) * 0.5), 0.03);
    }
    n = vec3(rough * 0.25, 1.0);
    return col * relativeShade(n) * (1.0 - 0.16 * LEGIBLE) * climbTone(rel) * dark;
  }
  // degrau: piso, espelho do lado de baixo (largura de face), nariz claro e sombra na base do espelho
  bool rising = dh > 0.0;
  float rw = min(0.4, 0.08 / tl);
  float riser = rising ? smoothstep(1.0 - rw - 0.03, 1.0 - rw, f) : 1.0 - smoothstep(rw, rw + 0.03, f);
  vec3 tread;
  if (isWood) {
    float t = fract(f * boards);
    tread = planks * mix(0.75, 1.0, mix(1.0, smoothstep(0.0, 0.02, min(t, 1.0 - t) * tl / boards), detail(8.0)));
  } else {
    float split = (hash(vec2(k, 3.0 + float(s))) - 0.5) * 0.6 * halfW;
    tread = stoneCol(vec2(k + float(s) * 31.0, L.v > split ? 1.0 : 0.0)) * (0.9 + 0.14 * grain);
    tread *= joint(abs(L.v - split), 0.03);
    tread *= 1.0 + 0.06 * (1.0 - smoothstep(0.0, halfW, abs(L.v)));   // gasto no meio
  }
  vec3 lowDir = vec3(rising ? -along : along, 0.0);
  vec3 treadLit = tread * relativeShade(vec3(rough * 0.2, 1.0));
  vec3 riserLit = mix(tread * 0.9 * relativeShade(lowDir * 1.3 + vec3(0, 0, 0.6)), treadLit * 0.7, 0.35);
  col = mix(treadLit, riserLit, riser);
  float nw = min(0.25, 0.025 / tl);
  float nose = rising ? 1.0 - smoothstep(0.0, nw, f) : smoothstep(1.0 - nw, 1.0, f);
  float baseShade = rising ? smoothstep(1.0 - rw - 0.03 / tl, 1.0 - rw, f) * (1.0 - riser) : (1.0 - smoothstep(rw, rw + 0.03 / tl, f)) * (1.0 - riser);
  col *= (1.0 + 0.16 * nose) * (1.0 - 0.18 * baseShade);
  col = mix(col, col * 0.42, riser * LEGIBLE);
  col *= (1.0 - 0.4 * baseShade * LEGIBLE) * (1.0 + 0.3 * nose * LEGIBLE) * climbTone(rel);
  if (mode == 1 || mode == 3) col *= 1.0 + 0.18 * rel;
  if (mode == 2) col *= dark;
  if (mode == 1 && L.u > len - 0.4) {
    // borda cortada: o andar de cima é outra cena
    float cutLine = 1.0 - smoothstep(0.02, 0.04, abs(L.u - (len - 0.4)));
    return mix(hatch(c), vec3(0.08), cutLine);
  }
  if (mode == 2 && L.u > len - 0.3) return mix(col, vec3(0.02), smoothstep(len - 0.3, len - 0.05, L.u));
  return col;
}
/** O que a escada mostra no ponto. */
const int PART_NONE = 0;
const int PART_STAIR = 1;
const int PART_HATCH_END = 2;   // moldura do fim da que desce
const int PART_WELL = 3;        // alvenaria em volta do poço
const int PART_FACE = 4;        // lateral construída

void main() {
  vec2 c = screenCell();
  float hg = groundLevel(c);
  // de lado no morro suave, um pouco acima do chão a escada assenta (sem lateral nem sombra); no penhasco, como antes
  float liftFree = groundSoft(c) >= 0.5 ? LIFT_FREE : 0.0;
  float reach = 1.0 + 5.0 * length(uSunShift);
  float shade = 0.0, contact = 0.0;
  // sombra das partes acima do chão (procura o ponto que tapa o sol: três voltas) e contato rente
  for (int s = 0; s < ${MAX_STAIRS} + uNoUnroll; s++) {
    if (s >= uStairCount) break;
    if (int(data(s, 1).x) != SHAPE) continue;
    vec4 box = data(s, 2);
    if (c.x < box.x - reach || c.y < box.y - reach || c.x > box.z + reach || c.y > box.w + reach) continue;
    vec4 A = data(s, 0);
    int mode = int(A.z + 0.5);
    if (mode != 2 && dot(uSunShift, uSunShift) > 0.0) {
      float h = 0.5; bool hit = false;
      for (int it = 0; it < 3 + uNoUnroll; it++) {
        Local q = stairLocal(s, c - uSunShift * h);
        if (onStair(s, q)) { h = max(rampAt(s, q.u) - hg, 0.0); hit = true; } else { hit = false; h *= 0.5; }
      }
      // assentada no chão (até liftFree acima, de lado na encosta suave): sem sombra além do contato
      if (hit && h > liftFree + 0.05) shade = max(shade, 0.8 * (liftFree > 0.0 ? smoothstep(liftFree + 0.05, liftFree + 0.15, h) : 1.0));
    }
    Local L = stairLocal(s, c);
    float out_ = abs(L.v) - A.x * 0.5;
    if (out_ > 0.0 && out_ < 0.25 && L.u >= 0.0 && L.u <= A.w && abs(rampAt(s, L.u) - hg) < liftFree + 0.12) contact = max(contact, pow(1.0 - out_ / 0.25, 2.0));
  }
  float dark = clamp(0.45 * shade + 0.3 * contact * (1.0 - shade), 0.0, 0.8);
  // o que aparece no ponto: a escada, a moldura ou a lateral da última da lista que passa ali (a de cima). O laço só
  // escolhe; a cor vem depois dele, uma vez: os materiais (vários fbm) dentro do laço das escadas levavam ~30 s para
  // compilar no Direct3D (B-80)
  int part = PART_NONE, top = 0;
  Local topLocal = Local(0.0, 0.0, 0.0, vec2(0.0, 1.0));
  float topRise = 0.0;   // lateral: quanto a rampa passa do chão ali (níveis)
  for (int s = 0; s < ${MAX_STAIRS} + uNoUnroll; s++) {
    if (s >= uStairCount) break;
    if (int(data(s, 1).x) != SHAPE) continue;
    vec4 box = data(s, 2);
    if (c.x < box.x - 1.2 || c.y < box.y - 1.2 || c.x > box.z + 1.2 || c.y > box.w + 1.2) continue;
    vec4 A = data(s, 0);
    int mode = int(A.z + 0.5);
    Local L = stairLocal(s, c);
    if (onStair(s, L)) {
      part = PART_STAIR; top = s; topLocal = L;
      continue;
    }
    float halfW = A.x * 0.5, out_ = abs(L.v) - halfW;
    if (mode == 2 && L.u > A.w && L.u < A.w + 0.12 && abs(L.v) < halfW + 0.12) {
      // moldura do fim da escada descendo (a boca do alçapão)
      part = PART_HATCH_END; top = s; topLocal = L;
      continue;
    }
    if (out_ <= 0.0 || L.u < 0.0 || L.u > A.w || out_ > 1.0) continue;
    if (mode == 2) {
      // alvenaria fina em volta do poço
      if (out_ < 0.12) { part = PART_WELL; top = s; topLocal = L; }
      continue;
    }
    // lateral só onde a escada passa acima do chão de fato (de lado na encosta suave, um pouco acima ela assenta)
    float rise = rampAt(s, L.u) - hg;
    float faceW = (rise - liftFree) * STAIR_WALL;
    if (faceW > 0.02 && out_ < faceW && !(mode == 1 && L.u > A.w - 0.4)) { part = PART_FACE; top = s; topLocal = L; topRise = rise; }
  }
  vec3 color = vec3(0.0);
  float alpha = part == PART_NONE ? dark : 1.0;
  vec4 topData = data(top, 0);
  float topOut = abs(topLocal.v) - topData.x * 0.5;
  vec2 sideOut = topLocal.side * sign(topLocal.v);
  if (part == PART_STAIR) color = drawPathStair(top, topLocal, c);
  else if (part == PART_HATCH_END) color = stoneCol(vec2(floor(topLocal.v / 0.35), 91.0)) * 0.85;
  else if (part == PART_WELL) color = stoneCol(vec2(floor(topLocal.u / 0.35), 90.0)) * 0.85 * relativeShade(vec3(sideOut * (topOut < 0.06 ? -0.4 : 0.4), 1.0));
  else if (part == PART_FACE) {
    float t = topOut / ((topRise - liftFree) * STAIR_WALL);
    vec3 face;
    if (topData.y > 0.5) {
      float b = fract(topLocal.u / 0.18);
      face = wood(vec2(t, topLocal.u), floor(topLocal.u / 0.18), 6.0) * mix(0.6, 1.0, mix(1.0, smoothstep(0.0, 0.1, min(b, 1.0 - b)), detail(6.0))) * (t < 0.12 ? 0.75 : 1.0);
    } else {
      vec2 b = vec2(topLocal.u / 0.38 + floor(t * topRise * 7.0) * 0.5, t * topRise * 7.0);
      face = stoneCol(floor(b) + 61.0) * 0.92 * joint(min(min(fract(b.x), 1.0 - fract(b.x)) * 0.38, min(fract(b.y), 1.0 - fract(b.y)) * 0.14), 0.05);
    }
    color = face * mix(1.0, 0.72, t) * relativeShade(vec3(sideOut * 1.4, 0.5)) * (1.0 - dark);
  }
  if (alpha <= 0.001) discard;
  outColor = vec4(color, alpha) * uOpacity;
}`;

const SPIRAL = `
// ---------- caracol (centro e borda: a direção dá o primeiro degrau; largura = diâmetro) ----------
const float SP_TURN = PI2 * 0.88;   // 12 degraus em 0,88 de volta
const float SP_STEPS = 12.0;
/** Ângulo girado desde o primeiro degrau, o degrau k e a posição f nele; devolve a altura (níveis, ±1 no último). */
float spiralHeight(int s, vec2 c, out float k, out float f, out float turned) {
  vec4 P = data(s, PRIMS_AT);
  vec2 rel = c - P.xy;
  float start = atan(P.w - P.y, P.z - P.x);
  turned = mod(atan(rel.y, rel.x) - start, PI2);
  k = floor(turned / (SP_TURN / SP_STEPS));
  f = fract(turned / (SP_TURN / SP_STEPS));
  if (turned > SP_TURN) return 0.0;
  return (int(data(s, 0).z + 0.5) == 1 ? 1.0 : -1.0) * (k + 1.0) / SP_STEPS;
}
/** Espessura da parede redonda (pedra) ou da moldura (madeira) por fora do raio. */
float spiralOuter(int s) { return (data(s, 0).y > 0.5 ? 0.1 : 0.17) * clamp(data(s, 0).x * 0.5, 0.6, 1.0); }

vec4 drawSpiral(int s, vec2 c) {
  vec4 A = data(s, 0), P = data(s, PRIMS_AT);
  float R = A.x * 0.5;
  bool up = int(A.z + 0.5) == 1, isWood = A.y > 0.5;
  vec2 rel = c - P.xy;
  float r = length(rel);
  float outer = spiralOuter(s);
  if (r > R + outer) return vec4(0.0);
  float k, f, turned;
  float hs = spiralHeight(s, c, k, f, turned);
  float ang = atan(rel.y, rel.x);
  vec2 radial = rel / max(r, 1e-4), tg = vec2(-radial.y, radial.x);
  if (r > R) {
    if (isWood) {
      // moldura do alçapão redondo
      vec3 frame = wood(vec2(ang * 3.0, r * 4.0), floor(ang * 4.0), 8.0) * 0.8;
      return vec4(frame * relativeShade(vec3(radial * (r > R + outer * 0.5 ? 0.5 : -0.5), 1.0)), 1.0);
    }
    // parede redonda da torre: blocos ao longo do giro
    float bx = ang * (R + 0.08) / 0.4;
    vec3 stone = stoneCol(vec2(floor(bx), 21.0 + float(s))) * 0.95 * joint(min(fract(bx), 1.0 - fract(bx)) * 0.4, 0.03);
    return vec4(stone * relativeShade(vec3(-radial * (r < R + outer * 0.5 ? 0.6 : -0.6), 1.0)), 1.0);
  }
  float pillar = 0.2 * R;
  if (r < pillar) {
    vec3 top = isWood ? mix(vec3(0.42, 0.29, 0.18), vec3(0.58, 0.43, 0.28), fract(r / R * 40.0)) : stoneCol(vec2(3.0, 9.0)) * (0.95 + 0.1 * fract(r / R * 30.0));
    return vec4(top * relativeShade(vec3(rel / R * 2.5, 1.0)) * (up ? 1.18 : 1.0), 1.0);
  }
  vec3 col;
  if (turned > SP_TURN) {
    // vão entre o fim e o começo do giro: o patamar no nível do piso
    col = isWood ? wood(c, floor(c.y / 0.22), 6.0) : stoneCol(floor(c * 2.0) + 40.0) * 0.95;
    return vec4(col * (up ? 1.0 : 0.9), 1.0);
  }
  float stepAng = SP_TURN / SP_STEPS;
  float rf = 0.16;
  float riser = up ? smoothstep(1.0 - rf - 0.03, 1.0 - rf, f) : 1.0 - smoothstep(rf, rf + 0.03, f);
  vec3 tread = isWood ? wood(vec2(r, turned), k * 5.0 + 3.0 + float(s), 2.0) : stoneCol(vec2(k, 15.0 + float(s))) * (0.9 + 0.14 * fbm(c * 9.0));
  float seam = min(f, 1.0 - f) * r * stepAng;
  tread *= mix(0.72, 1.0, mix(1.0, smoothstep(0.0, 0.012 + 0.012 * r, seam), detail(6.0)));
  vec3 lowDir = vec3(up ? -tg : tg, 0.0);
  vec3 treadLit = tread;
  col = mix(treadLit, mix(tread * 0.9 * relativeShade(lowDir * 1.3 + vec3(0.0, 0.0, 0.6)), treadLit * 0.7, 0.35), riser);
  // nariz claro na borda de cima do espelho
  col *= 1.0 + 0.14 * (up ? 1.0 - smoothstep(0.0, 0.06, f) : smoothstep(0.94, 1.0, f));
  if (isWood) {
    // corrimão por fora e balaústres em cada degrau
    if (r > R - 0.07) col = wood(vec2(ang * 4.0, r), 50.0, 1.0) * 0.8 * relativeShade(vec3(radial * 0.4, 1.0));
    float start = atan(P.w - P.y, P.z - P.x);
    vec2 baluster = P.xy + (R - 0.05) * vec2(cos(start + (k + 0.5) * stepAng), sin(start + (k + 0.5) * stepAng));
    if (length(c - baluster) < 0.045) col = vec3(0.5, 0.36, 0.22) * relativeShade(vec3((c - baluster) * 10.0, 1.0));
  }
  if (up) {
    col *= 1.0 + 0.18 * hs;
    // último degrau cortado: o andar de cima é outra cena
    if (k >= SP_STEPS - 1.0) {
      float cutLine = 1.0 - smoothstep(0.02, 0.04, f * r * stepAng);
      col = mix(hatch(c), vec3(0.08), cutLine);
    }
  } else {
    col *= exp(-2.2 * max(-hs, 0.0));
    if (k >= SP_STEPS - 2.0) col = mix(col, vec3(0.02), smoothstep(SP_STEPS - 2.0, SP_STEPS - 0.3, k + f));
  }
  return vec4(col, 1.0);
}

void main() {
  vec2 c = screenCell();
  float reach = 1.2 + 2.0 * length(uSunShift);
  float shade = 0.0;
  // sombra do caracol que sobe (procura o degrau que tapa o sol: três voltas)
  for (int s = 0; s < ${MAX_STAIRS} + uNoUnroll; s++) {
    if (s >= uStairCount) break;
    if (int(data(s, 1).x) != SHAPE) continue;
    vec4 box = data(s, 2);
    if (c.x < box.x - reach || c.y < box.y - reach || c.x > box.z + reach || c.y > box.w + reach) continue;
    vec4 A = data(s, 0), P = data(s, PRIMS_AT);
    float R = A.x * 0.5;
    if (int(A.z + 0.5) != 1 || dot(uSunShift, uSunShift) <= 0.0 || length(c - P.xy) <= R + spiralOuter(s)) continue;
    // marcha pelo raio do sol: na altura h, o ponto que tapa está em c − deslocamento·h; há sombra se o degrau ali é
    // pelo menos tão alto (os degraus têm alturas em saltos: a busca por ponto fixo da escada com caminho serrilharia)
    for (int it = 1; it <= 24 + uNoUnroll; it++) {
      float h = float(it) / 24.0;
      vec2 q = c - uSunShift * h;
      float rq = length(q - P.xy);
      if (rq >= R || rq <= 0.0) continue;
      float k, f, turned;
      float hs = spiralHeight(s, q, k, f, turned);
      if (turned <= SP_TURN && hs >= h - 0.5 / SP_STEPS) { shade = max(shade, 0.75); break; }
    }
  }
  vec3 color = vec3(0.0);
  float alpha = 0.45 * shade;
  for (int s = 0; s < ${MAX_STAIRS} + uNoUnroll; s++) {
    if (s >= uStairCount) break;
    if (int(data(s, 1).x) != SHAPE) continue;
    vec4 box = data(s, 2);
    if (c.x < box.x - 0.4 || c.y < box.y - 0.4 || c.x > box.z + 0.4 || c.y > box.w + 0.4) continue;
    vec4 spiral = drawSpiral(s, c);
    if (spiral.a > 0.0) { color = spiral.rgb; alpha = 1.0; }
  }
  if (alpha <= 0.001) discard;
  outColor = vec4(color, alpha) * uOpacity;
}`;

const LADDER = `
// ---------- escada de mão (no relevo: da ponta baixa à alta, encostada na face; solta: do pé ao topo) ----------
/** u ao longo desde a primeira ponta, v através, L o comprimento. */
vec3 ladderLocal(int s, vec2 c) {
  vec4 P = data(s, PRIMS_AT);
  vec2 dir = normalize(P.zw - P.xy);
  return vec3(dot(c - P.xy, dir), dot(c - P.xy, vec2(-dir.y, dir.x)), length(P.zw - P.xy));
}
/** 1 no trilho ou na travessa; rung = 1 na travessa. No relevo abre de 0,17 a 0,23 para cima e os ganchos passam a borda. */
float ladderMask(int s, vec2 c, out float u, out float L, out float rung) {
  int mode = int(data(s, 0).z + 0.5);
  vec3 l = ladderLocal(s, c);
  u = l.x; L = l.z; rung = 0.0;
  float spread = mode == 0 ? mix(0.17, 0.23, clamp(u / L, 0.0, 1.0)) : 0.2;
  float v = l.y * 0.2 / spread;
  float end = mode == 0 ? L + 0.16 : mode == 1 ? L - 0.3 : L;
  bool rail = abs(abs(v) - 0.2) < 0.04 && u > -0.02 && u < end;
  bool step_ = abs(v) < 0.2 && u > 0.05 && u < min(L - 0.05, end) && abs(fract(u / 0.28) - 0.5) < 0.09;
  if (step_) rung = 1.0;
  return rail || step_ ? 1.0 : 0.0;
}
vec4 drawLadder(int s, vec2 c) {
  float u, L, rung;
  if (ladderMask(s, c, u, L, rung) < 0.5) return vec4(0.0);
  int mode = int(data(s, 0).z + 0.5);
  vec4 P = data(s, PRIMS_AT);
  vec2 dir = normalize(P.zw - P.xy), side = vec2(-dir.y, dir.x);
  vec3 col = wood(vec2(u, rung), rung > 0.5 ? floor(u / 0.28) : 1.0, 12.0 + float(s)) * (rung > 0.5 ? 1.05 : 0.85);
  // no penhasco, deitada na face: pega a luz da face (virada para a ponta de baixo)
  vec3 n = mode == 0 ? normalize(vec3(-dir * 0.9, 1.0)) : vec3(0.0, 0.0, 1.0);
  if (rung < 0.5) n = normalize(n + vec3(side * sign(dot(c - P.xy, side)) * 0.35, 0.0));   // trilho redondo
  vec3 lit = col * relativeShade(n);
  if (mode == 0 && u > L + 0.03) lit = vec3(0.3, 0.3, 0.33) * (1.0 - 0.5 * smoothstep(L + 0.1, L + 0.16, u));   // gancho de ferro na borda
  if (mode == 2) lit *= mix(1.0, 0.08, clamp(u / L, 0.0, 1.0));   // para dentro do buraco, escurece
  return vec4(lit, 1.0);
}
/**
 * Alçapão quadrado da escada que desce, com a tampa aberta deitada ao lado (a = -1: a sombra curta da tampa).
 * hole = dentro do buraco (onde a escada aparece).
 */
vec4 drawHatch(int s, vec2 c, out bool hole) {
  vec4 P = data(s, PRIMS_AT);
  vec2 dir = normalize(P.zw - P.xy), side = vec2(-dir.y, dir.x);
  float halfAlong = max(0.45, length(P.zw - P.xy) * 0.5 + 0.05);
  vec2 middle = (P.xy + P.zw) * 0.5;
  vec2 q = vec2(dot(c - middle, side), dot(c - middle, dir));   // x através, y ao longo
  hole = false;
  if (abs(q.x) < 0.45 && abs(q.y) < halfAlong) {
    hole = true;
    float depth = (q.y + halfAlong) / (2.0 * halfAlong);
    return vec4(mix(vec3(0.16, 0.13, 0.1), vec3(0.015), smoothstep(0.0, 0.9, depth)), 1.0);
  }
  if (abs(q.x) < 0.56 && abs(q.y) < halfAlong + 0.11) return vec4(wood(vec2(q.x + q.y, q.x - q.y), 70.0, 2.0) * 0.75, 1.0);
  if (q.x > 0.6 && q.x < 1.5 && abs(q.y) < halfAlong) {
    float t = fract((q.x - 0.6) / 0.225);
    vec3 lid = wood(vec2(q.y, q.x), floor((q.x - 0.6) / 0.225) + 80.0, 3.0) * 0.72 * mix(0.6, 1.0, mix(1.0, smoothstep(0.0, 0.08, min(t, 1.0 - t)), detail(5.0)));
    float rim = min(min(q.x - 0.6, 1.5 - q.x), halfAlong - abs(q.y));
    lid *= mix(0.45, 1.0, smoothstep(0.0, 0.03, rim));
    if (abs(q.x - 0.78) < 0.04 || abs(q.x - 1.32) < 0.04) lid = vec3(0.22, 0.22, 0.24);   // cintas de ferro
    if (abs(length(q - vec2(1.4, 0.0)) - 0.07) < 0.018) lid = vec3(0.3, 0.3, 0.32);       // argola
    return vec4(lid, 1.0);
  }
  // sombra curta da tampa (é grossa)
  vec2 back = q - vec2(dot(uSunShift, side), dot(uSunShift, dir)) * 0.08;
  if (back.x > 0.6 && back.x < 1.5 && abs(back.y) < halfAlong) return vec4(-1.0);
  return vec4(0.0);
}

void main() {
  vec2 c = screenCell();
  float shade = 0.0;
  // apoiada (no relevo ou subindo solta): sombra rente, halo de contato e o pé assentado no chão
  for (int s = 0; s < ${MAX_STAIRS} + uNoUnroll; s++) {
    if (s >= uStairCount) break;
    if (int(data(s, 1).x) != SHAPE) continue;
    vec4 box = data(s, 2);
    if (c.x < box.x - 0.6 || c.y < box.y - 0.6 || c.x > box.z + 0.6 || c.y > box.w + 0.6) continue;
    if (int(data(s, 0).z + 0.5) == 2) continue;
    float u, L, rung;
    if (ladderMask(s, c, u, L, rung) < 0.5) {
      float near = 0.0;
      for (int k = 0; k < 8 + uNoUnroll; k++) {
        float a = float(k) * 0.785;
        if (ladderMask(s, c + vec2(cos(a), sin(a)) * 0.035, u, L, rung) > 0.5) near += 0.125;
      }
      shade = max(shade, near * 1.2);
      if (dot(uSunShift, uSunShift) > 0.0 && ladderMask(s, c - uSunShift * 0.05, u, L, rung) > 0.5) shade = max(shade, 0.75);
    }
    vec3 l = ladderLocal(s, c);
    float foot = length(vec2(l.y / 0.42, (l.x + 0.03) / 0.13));
    if (foot < 1.0) shade = max(shade, 1.1 * (1.0 - foot));
  }
  vec3 color = vec3(0.0);
  float alpha = clamp(0.45 * shade, 0.0, 0.6);
  for (int s = 0; s < ${MAX_STAIRS} + uNoUnroll; s++) {
    if (s >= uStairCount) break;
    if (int(data(s, 1).x) != SHAPE) continue;
    vec4 box = data(s, 2);
    if (c.x < box.x - 1.2 || c.y < box.y - 1.2 || c.x > box.z + 1.2 || c.y > box.w + 1.2) continue;
    int mode = int(data(s, 0).z + 0.5);
    if (mode == 2) {
      bool hole;
      vec4 hatchColor = drawHatch(s, c, hole);
      if (hatchColor.a > 0.0) { color = hatchColor.rgb; alpha = 1.0; }
      else if (hatchColor.a < 0.0) { color *= 0.6; alpha = alpha + 0.4 * (1.0 - alpha); }
      if (!hole) continue;
    }
    vec4 ladder = drawLadder(s, c);
    if (ladder.a > 0.0) { color = ladder.rgb; alpha = 1.0; }
    if (mode == 1) {
      // topo cortado: o andar de cima é outra cena
      vec3 l = ladderLocal(s, c);
      if (l.x > l.z - 0.3 && l.x < l.z && abs(l.y) < 0.26) {
        float cutLine = 1.0 - smoothstep(0.02, 0.04, abs(l.x - (l.z - 0.3)));
        color = mix(hatch(c), vec3(0.08), cutLine);
        alpha = 1.0;
      }
    }
  }
  if (alpha <= 0.001) discard;
  outColor = vec4(color, alpha) * uOpacity;
}`;

/**
 * Altura das escadas no relevo no mapa de alturas da luz (B-16): o piso do degrau em casas (o nível × 1,4), no topo (R)
 * e no chão (B), sem bloquear nada (A fica no teto; a escada faz a própria sombra no passo dela). Assim a sombra do
 * relevo e a dos objetos caem no degrau, e não no chão embaixo dele. Só as com caminho no relevo (a solta fica no chão).
 * Mistura pela maior (pela menor no A), feita por quem chama.
 */
export function stairHeightFragment(): string {
  return `#version 300 es
precision highp float;
${NO_UNROLL}
out vec4 outColor;
const int SHAPE = ${STAIR_SHAPES.indexOf("path")};
const int MAXP = ${MAX_STAIR_PRIMS};
const int MAXG = ${MAX_STAIR_SEGMENTS};
const int PRIMS_AT = ${STAIR_PRIMS_AT};
const int SEGS_AT = ${STAIR_SEGMENTS_AT};
const float PI2 = 6.2831853;
uniform highp sampler2D uStairData;
uniform int uStairCount;
uniform float uLevelHeight;      // casas de altura por nível do relevo
${SCREEN}
${HEIGHT_CODE}
vec4 data(int s, int i) { return texelFetch(uStairData, ivec2(i, s), 0); }
${PATH_GEOMETRY}
void main() {
  vec2 c = screenCell();
  float top = -99.0;
  for (int s = 0; s < ${MAX_STAIRS} + uNoUnroll; s++) {
    if (s >= uStairCount) break;
    if (int(data(s, 1).x) != SHAPE || int(data(s, 0).z + 0.5) != 0) continue;
    vec4 box = data(s, 2);
    if (c.x < box.x || c.y < box.y || c.x > box.z || c.y > box.w) continue;
    Local L = stairLocal(s, c);
    if (!onStair(s, L)) continue;
    float f, tl, dh, k;
    top = max(top, stairHeight(s, L.u, f, tl, dh, k));
  }
  if (top < -90.0) discard;
  float h = encodeHeight(top * uLevelHeight);
  outColor = vec4(h, 0.0, h, 1.0);
}`;
}

/** Programa das escadas de um formato. */
export function stairFragment(shape: StairShape): string {
  const body = shape === "path" ? PATH : shape === "spiral" ? SPIRAL : LADDER;
  return `${COMMON.replace("SHAPE_INDEX", String(STAIR_SHAPES.indexOf(shape)))}${body}`;
}
