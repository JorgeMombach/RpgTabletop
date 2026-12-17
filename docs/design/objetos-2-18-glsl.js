// GLSL dos objetos novos da 2.18 (B-28): lote A (na água e restos de batalha) em SHAPES e lote B (acampamento e
// masmorra) em SHAPES_B. Escrito no formato do app
// (client/src/map/props/propShapes.ts e propShader.ts: `Hit`, `take`, materiais M_*), para passar sem reescrever.
//
// Materiais: o atlas guarda o material em 4 bits e os 16 já estão em uso. As cores novas entram como tons da tinta
// (M_PAINT), que o atlas guarda em 16 níveis (tom × 15): as 8 cores de hoje ficam nos níveis 0, 2, 4, 6, 9, 11, 13 e 15
// (onde caem hoje, tom = i / 7), e as novas nos níveis vagos (1, 3, 5, 7, 8, 10, 12, 14). Nada muda nos objetos de hoje.
window.OBJETOS_2_18 = {};

// Cor, detalhe fino e brilho da tinta (substitui `paintColor` do app). `edge` é a distância até a borda da parte.
OBJETOS_2_18.PAINT = `
const float P_WHITE = 0.0, P_COPPER = 1.0 / 15.0, P_RED = 2.0 / 15.0, P_CHAR = 3.0 / 15.0, P_YELLOW = 4.0 / 15.0;
const float P_ASH = 5.0 / 15.0, P_PURPLE = 6.0 / 15.0, P_CLAY = 7.0 / 15.0, P_GOLD = 8.0 / 15.0, P_BLUE = 9.0 / 15.0;
const float P_LEATHER = 10.0 / 15.0, P_GREEN = 11.0 / 15.0, P_STEEL = 12.0 / 15.0, P_BLOOD = 13.0 / 15.0, P_DARK = 14.0 / 15.0;
const float P_BROWN = 1.0;
int paintLevel(float tone) { return int(floor(clamp(tone, 0.0, 1.0) * 15.0 + 0.5)); }
vec3 paintBase(int i) {
  if (i == 0) return vec3(0.9, 0.87, 0.8);
  if (i == 1) return vec3(0.72, 0.42, 0.22);
  if (i == 2) return vec3(0.68, 0.15, 0.12);
  if (i == 3) return vec3(0.085, 0.075, 0.07);
  if (i == 4) return vec3(0.92, 0.76, 0.25);
  if (i == 5) return vec3(0.4, 0.385, 0.36);
  if (i == 6) return vec3(0.5, 0.3, 0.6);
  if (i == 7) return vec3(0.66, 0.36, 0.22);
  if (i == 8) return vec3(0.86, 0.66, 0.26);
  if (i == 9) return vec3(0.25, 0.38, 0.62);
  if (i == 10) return vec3(0.36, 0.23, 0.13);
  if (i == 11) return vec3(0.3, 0.5, 0.25);
  if (i == 12) return vec3(0.64, 0.67, 0.71);
  if (i == 13) return vec3(0.27, 0.03, 0.025);
  if (i == 14) return vec3(0.22, 0.21, 0.2);
  return vec3(0.55, 0.38, 0.22);
}
vec3 paintColor(float tone, vec2 q, float seed, float edge) {
  int i = paintLevel(tone);
  vec3 c = paintBase(i);
  if (i == 3) {
    // carvão: rachado em quadradinhos (as gretas claras de cinza)
    vec2 cell; vec3 v = voronoi(q * 38.0 + seed, cell);
    return mix(c * (0.8 + 0.6 * v.z), vec3(0.32, 0.31, 0.3), (1.0 - smoothstep(0.0, 0.06, v.y)) * 0.55);
  }
  // cinza: pó fino, com manchas de fuligem e de cinza branca
  if (i == 5) return c * (0.75 + 0.35 * vnoise(q * 160.0 + seed)) * (0.8 + 0.4 * fbm(q * 9.0 + seed));
  // terracota: barro cozido, manchado de leve
  if (i == 7) return c * (0.86 + 0.18 * vnoise(q * 60.0 + seed)) * (0.92 + 0.12 * vnoise(q * 9.0 + seed));
  if (i == 12) {
    // aço: escovado ao comprido, com manchas de uso
    float brushed = vnoise(vec2(q.x * 6.0, q.y * 380.0) + seed);
    return c * (0.86 + 0.2 * brushed) * (0.9 + 0.12 * vnoise(q * 30.0 + seed));
  }
  if (i == 8 || i == 1) return c * (0.85 + 0.25 * vnoise(q * 70.0 + seed));
  if (i == 10) return c * (0.8 + 0.28 * vnoise(q * 130.0 + seed)) * (0.9 + 0.15 * vnoise(q * 18.0));
  if (i == 13) {
    // sangue: a borda secando mais escura e parda, o miolo ainda molhado
    float dry = 1.0 - smoothstep(0.0, 0.045, edge);
    vec3 wet = c * (0.85 + 0.3 * vnoise(q * 40.0 + seed));
    return mix(wet, vec3(0.2, 0.05, 0.03), dry * 0.7);
  }
  return c * (0.9 + 0.12 * vnoise(q * 80.0 + seed));
}
// Brilho (reflexo do sol) por nível: aço, ouro, cobre e sangue molhado.
float paintGloss(float tone) {
  int i = paintLevel(tone);
  return i == 12 ? 0.75 : i == 8 ? 0.55 : i == 1 ? 0.45 : i == 13 ? 0.3 : 0.0;
}
// Contorno por nível: a mancha de sangue quase sem traço (é líquido no chão, não um objeto).
float paintInk(float tone) { return paintLevel(tone) == 13 ? 0.25 : 1.0; }
`;

// Ajudantes dos dois lotes.
OBJETOS_2_18.HELPERS = `
float pick4(float h, float a, float b, float c, float d) { return h < 0.25 ? a : h < 0.5 ? b : h < 0.75 ? c : d; }
// Parte arredondada: a altura sobe da borda para o meio (a luz desenha o volume).
void takeRound(inout Hit o, float sd, float base, float rise, float w, int mat, float tone) {
  take(o, sd, base + rise * sqrt(clamp(sd / w, 0.0, 1.0)), mat, tone);
}
// Mancha no chão (sangue, chão molhado): borda irregular pela direção, no raio pedido, na cor da tinta pedida.
void stainAt(inout Hit o, vec2 q, vec2 c, vec2 rad, float seed, float tone) {
  vec2 p = (q - c) / rad;
  float r = length(p);
  vec2 dir = r > 0.0 ? p / r : vec2(1.0, 0.0);
  float edge = 1.0 + 0.5 * (fbm(dir * 1.8 + seed * 3.0) - 0.5) + 0.15 * (vnoise(dir * 9.0 + seed) - 0.5);
  // a superfície coalha um pouco: o reflexo do sol sai em manchas, não na poça inteira
  take(o, (edge - r) * min(rad.x, rad.y), 0.004 + 0.012 * vnoise(q * 22.0 + seed) * smoothstep(0.0, 0.3, edge - r), M_PAINT, tone);
}
void bloodPool(inout Hit o, vec2 q, vec2 c, vec2 rad, float seed) { stainAt(o, q, c, rad, seed, P_BLOOD); }
// Inclinação dos objetos altos e finos (placa, cerca, gaiola): visto de cima só aparece a ponta, então eles são
// desenhados um pouco de lado, como se a câmera estivesse um pouco para baixo (+y): um ponto na altura z aparece LEAN·z
// mais para cima (-y). Ao longo do raio de visão, o mais alto é o mais perto, então a altura (h = z) já decide quem
// fica na frente, e a luz pela inclinação já escurece as faces viradas para longe do sol.
const float LEAN = 0.5;
// Face em pé de uma tábua (plano vertical pela direção horizontal d, recuado em y por front): devolve (s, z), a posição
// ao longo da tábua e a altura do ponto da face que aparece em q.
vec2 uprightCoord(vec2 q, vec2 base, vec2 d, float front) {
  vec2 r = q - base - vec2(0.0, front);
  float s = r.x / d.x;
  return vec2(s, (s * d.y - r.y) / LEAN);
}
// Barra em pé de A (altura zA) a B (altura zB), já na tela (LEAN): a altura vai junto ao longo da barra.
void uprightBar(inout Hit o, vec2 q, vec2 a, vec2 b, float zA, float zB, float w, int mat, float tone) {
  vec2 ab = b - a;
  float t = clamp(dot(q - a, ab) / dot(ab, ab), 0.0, 1.0);
  float d = length(q - a - ab * t);
  takeRound(o, w - d, mix(zA, zB, t), 0.015, w, mat, tone);
}
// Poste em pé (seção quadrada 2w, altura H) no ponto base: face da frente e topo. Material e tom do corpo; o topo mostra
// os anéis.
void postAt(inout Hit o, vec2 q, vec2 base, float w, float H, int mat, float tone) {
  vec2 r = q - base;
  float z = (w - r.y) / LEAN;
  float side = w - abs(r.x);
  take(o, min(side, min(r.y + H * LEAN + w, w - r.y)), clamp(z, 0.0, H), mat, tone);
  if (o.mat == mat && r.y < -H * LEAN + w && side > 0.0) {
    o.mat = M_RINGS; o.tone = 0.5; o.h = H + 0.01; o.edge = min(side, min(r.y + H * LEAN + w, -H * LEAN + w - r.y));
  }
}
`;

OBJETOS_2_18.SHAPES = `
// --- na água -------------------------------------------------------------------------------------------------------

// Casco visto de cima: proa fina em +x, popa larga e reta em -x. Distância aproximada até a borda.
float hullSd(vec2 p, float len, float wid) {
  float t = clamp(p.x / len, -1.0, 1.0);
  float half_ = wid * (t > 0.0 ? 1.0 - t * t : 0.62 + 0.38 * sqrt(max(1.0 - t * t, 0.0)));
  return min((half_ - abs(p.y)) * 0.85, len - abs(p.x));
}
// Fundo do barco: tábuas ao comprido (o tom muda por tábua, a emenda vira traço), subindo para os lados.
void hullFloor(inout Hit o, vec2 q, float inner, float wid, float seed) {
  float plank = (q.y + 1.0) / 0.075;
  float across = abs(q.y) / wid;
  take(o, inner, 0.1 + 0.2 * across * across, M_WOOD, 0.3 + 0.4 * hash12(vec2(floor(plank), seed)));
  if (inner > 0.0 && o.mat == M_WOOD) o.edge = min(o.edge, min(fract(plank), 1.0 - fract(plank)) * 0.075);
  // cavernas: as costelas do casco, atravessadas
  float rib = 0.012 - abs(mod(q.x + 2.0, 0.17) - 0.085);
  take(o, min(inner, rib), 0.12 + 0.2 * across * across, M_DARK, 0.4);
}
void thwart(inout Hit o, vec2 q, float x, float half_, float inner) {
  take(o, min(half_ - abs(q.x - x), inner + 0.035), 0.27, M_WOOD, 0.7);
}

// Barco a remo: casco de tábuas, dois bancos, remos nos toletes (para fora) ou guardados ao comprido, às vezes um
// rolo de corda na proa.
Hit rowboat(vec2 q, float seed) {
  Hit o = none();
  float tone = hash12(vec2(seed, 1.0));
  float outer = hullSd(q, 0.95, 0.34), inner = hullSd(q, 0.89, 0.29);
  take(o, min(outer, -inner), 0.34, M_DARK, tone);
  hullFloor(o, q, inner, 0.29, seed);
  thwart(o, q, -0.3, 0.055, inner);
  thwart(o, q, 0.22, 0.05, inner);
  thwart(o, q, -0.74, 0.09, inner);
  bool rowing = hash12(vec2(seed, 2.0)) < 0.5;
  for (int k = 0; k < 2 + uNoUnroll; k++) {
    float sy = k == 0 ? -1.0 : 1.0;
    vec2 lock = vec2(-0.02, sy * 0.32);
    vec2 a = rowing ? vec2(0.1, sy * 0.08) : vec2(-0.62, sy * 0.13);
    vec2 b = rowing ? a + normalize(lock - a) * (1.05 + 0.08 * hash12(vec2(seed, 5.0 + float(k)))) : vec2(0.6, sy * 0.1);
    vec2 d = normalize(b - a);
    takeRound(o, sdSegment(q, a, b - d * 0.2, 0.021), 0.38, 0.02, 0.021, M_WOOD, 0.8);
    vec2 r = rotv(q - (b - d * 0.12), atan(d.y, d.x));
    takeRound(o, sdEllipse(r, vec2(0.14, 0.052)), 0.38, 0.015, 0.05, M_WOOD, 0.75);
    take(o, 0.024 - length(q - lock), 0.37, M_IRON, 0.5);
  }
  if (hash12(vec2(seed, 3.0)) < 0.6) {
    vec2 c = vec2(0.58, (hash12(vec2(seed, 4.0)) - 0.5) * 0.08);
    float coil = 0.02 - abs(length(q - c) - 0.065);
    take(o, min(coil, inner), 0.2 + 0.02 * sin(atan(q.y - c.y, q.x - c.x) * 3.0), M_CLOTH, 0.62);
    if (coil > 0.0 && o.mat == M_CLOTH) o.edge = min(o.edge, abs(fract(atan(q.y - c.y, q.x - c.x) * 4.0) - 0.5) * 0.03);
  }
  return o;
}

// Barco pequeno com vela: casco maior com convés de proa, mastro, retranca no ângulo sorteado e a vela enfunada para
// o lado (ou enrolada na retranca, uma em cada três), leme e cana na popa, estai do mastro à proa.
Hit sailboat(vec2 q, float seed) {
  Hit o = none();
  float tone = hash12(vec2(seed, 1.0));
  float outer = hullSd(q, 1.42, 0.47), inner = hullSd(q, 1.35, 0.41);
  take(o, min(outer, -inner), 0.4, M_DARK, tone);
  hullFloor(o, q, inner, 0.41, seed);
  float deck = min(inner + 0.035, q.x - 0.62);
  take(o, deck, 0.38, M_WOOD, 0.55 + 0.3 * hash12(vec2(floor(q.x / 0.075), seed)));
  if (deck > 0.0 && o.mat == M_WOOD) o.edge = min(o.edge, min(fract(q.x / 0.075), 1.0 - fract(q.x / 0.075)) * 0.075);
  thwart(o, q, -0.25, 0.06, inner);
  thwart(o, q, -0.9, 0.06, inner);
  float tiller = hash12(vec2(seed, 6.0)) - 0.5;
  takeRound(o, sdSegment(q, vec2(-1.36, 0.0), vec2(-1.58, 0.0), 0.03), 0.3, 0.03, 0.03, M_DARK, 0.6);
  takeRound(o, sdSegment(q, vec2(-1.36, 0.0), vec2(-1.0, tiller * 0.3), 0.018), 0.44, 0.02, 0.018, M_WOOD, 0.8);
  // mastro, retranca e vela em pé, um pouco de lado (LEAN). O casco é visto de cima na altura do convés (DECK), então o
  // mastro sobe a partir do convés: o pé fica no meio do casco e o estai desce até a roda de proa.
  const float DECK = 0.4, HT = 1.2, ZB = 0.58;
  vec2 mast = vec2(0.45, 0.0);
  vec2 deckBase = mast + vec2(0.0, DECK * LEAN);
  float swing = (hash12(vec2(seed, 3.0)) - 0.5) * 1.2;
  vec2 boomDir = vec2(-cos(swing), sin(swing));
  float boomLen = 1.2;
  // estai: do alto do mastro à roda de proa (a ponta do casco, no convés)
  uprightBar(o, q, mast - vec2(0.0, (HT - DECK) * LEAN), vec2(1.3, 0.0), HT, DECK + 0.02, 0.007, M_DARK, 0.2);
  if (hash12(vec2(seed, 4.0)) < 0.33) {
    // vela enrolada em cima da retranca, amarrada
    vec2 r = rotv(q + vec2(0.0, (ZB + 0.05 - DECK) * LEAN) - mast, atan(boomDir.y, boomDir.x));
    float roll = sdSegment(r, vec2(0.06, 0.0), vec2(boomLen - 0.05, 0.0), 0.05 - 0.015 * clamp(r.x / boomLen, 0.0, 1.0));
    takeRound(o, roll, ZB + 0.03, 0.06, 0.05, M_CLOTH, 0.88);
    if (roll > 0.0 && o.mat == M_CLOTH && abs(fract(r.x * 3.5) - 0.5) < 0.04) { o.mat = M_DARK; o.tone = 0.2; }
  } else {
    // vela: triângulo do pé do mastro ao fim da retranca e ao alto do mastro, um pouco enfunada (a luz desenha a barriga)
    float sailLen = boomLen - 0.08;
    vec2 sz = uprightCoord(q, deckBase, boomDir, 0.0);
    float t = clamp(sz.x / sailLen, 0.0, 1.0);
    float topZ = ZB + (HT - 0.05 - ZB) * (1.0 - t) + 0.06 * sin(3.14159 * t);
    float up = clamp((sz.y - ZB) / max(topZ - ZB, 0.01), 0.0, 1.0);
    float sail = min(min(sz.x - 0.04, sailLen - sz.x) * abs(boomDir.x), min(sz.y - ZB, topZ - sz.y) * LEAN);
    float belly = 0.12 * sin(3.14159 * t) * sin(3.14159 * up);
    take(o, sail, sz.y + belly, M_CLOTH, 0.72 + 0.12 * hash12(vec2(seed, 7.0)));
    if (sail > 0.0 && o.mat == M_CLOTH) {
      // panos da vela: costuras atravessadas; numa em cada duas, uma faixa pintada
      o.edge = min(o.edge, abs(fract(sz.y * 4.0) - 0.5) / 4.0 * LEAN);
      if (hash12(vec2(seed, 8.0)) < 0.5 && abs(sz.y - (ZB + (HT - ZB) * 0.35)) < 0.07) { o.mat = M_PAINT; o.tone = hash12(vec2(seed, 9.0)) < 0.5 ? P_RED : P_BLUE; }
    }
  }
  uprightBar(o, q, mast - vec2(0.0, (ZB - DECK) * LEAN), mast + boomDir * boomLen - vec2(0.0, (ZB - DECK) * LEAN), ZB, ZB, 0.024, M_WOOD, 0.75);
  uprightBar(o, q, mast, mast - vec2(0.0, (HT - DECK) * LEAN), DECK, HT, 0.036, M_WOOD, 0.5);
  // carlinga: o reforço de madeira onde o mastro entra no convés
  takeRound(o, 0.06 - length(q - mast), DECK - 0.01, 0.02, 0.06, M_DARK, 0.4);
  return o;
}

// Destroços boiando: um pedaço de casco partido (borda, fundo de tábuas e costelas, as duas pontas quebradas em farpas
// claras e as costelas passando da quebra), tábuas soltas, às vezes um caixote ou um barril inteiro boiando e um pedaço
// de corda.
Hit wreckage(vec2 q, float seed) {
  Hit o = none();
  {
    vec2 hc = (hash22(vec2(seed, 20.0)) - 0.5) * 0.25;
    vec2 hp = rotv(q - hc, hash12(vec2(seed, 21.0)) * TAU);
    float jagA = (vnoise(vec2(hp.y * 30.0, seed)) - 0.5) * 0.16;
    float jagB = (vnoise(vec2(hp.y * 34.0, seed + 5.0)) - 0.5) * 0.18;
    // só a proa ficou: a quebra atravessa o casco perto do meio
    float cut = hp.x + 0.32 + jagA + jagB * 0.5;
    float outer = hullSd(hp + vec2(0.4, 0.0), 0.9, 0.36), inner = hullSd(hp + vec2(0.4, 0.0), 0.83, 0.29);
    // costelas quebradas passando da quebra
    float rib = 0.014 - abs(mod(hp.x + 2.0, 0.17) - 0.085);
    take(o, min(min(inner + 0.05, rib), cut + 0.07), 0.12, M_DARK, 0.35);
    take(o, min(min(outer, -inner), cut), 0.26, M_DARK, hash12(vec2(seed, 22.0)));
    hullFloor(o, hp, min(inner, cut), 0.28, seed);
    // farpas claras junto da quebra
    if (cut > 0.0 && cut < 0.035 && outer > 0.0 && (o.mat == M_WOOD || o.mat == M_DARK)) { o.mat = M_WOOD; o.tone = 0.97; }
  }
  int n = 2 + int(hash12(vec2(seed, 1.0)) * 3.0);
  for (int i = 0; i < 4 + uNoUnroll; i++) {
    if (i >= n) break;
    float fi = float(i);
    // tábuas soltas em volta do casco
    vec2 c = rotv(vec2(0.5 + 0.12 * hash12(vec2(seed, fi + 2.0)), 0.0), fi * 1.9 + seed * 3.0);
    float ang = hash12(vec2(fi, seed * 1.7)) * TAU;
    float len = 0.18 + 0.2 * hash12(vec2(seed, fi * 3.1)), wid = 0.055 + 0.03 * hash12(vec2(fi * 2.3, seed));
    vec2 r = rotv(q - c, ang);
    float jag = (vnoise(vec2(r.y * 45.0, fi * 7.0 + seed)) - 0.5) * 0.1 - 0.03;
    float plank = min(wid - abs(r.y), len - abs(r.x) + (r.x > 0.0 ? jag : 0.0));
    take(o, plank, 0.05 + 0.012 * fi, M_WOOD, 0.12 + 0.3 * hash12(vec2(fi, seed + 4.0)));
    if (plank > 0.0 && o.mat == M_WOOD && abs(r.x + len * 0.75) < 0.02 && abs(r.y) < 0.02) { o.mat = M_IRON; o.h += 0.004; }
  }
  // carga boiando: um caixote ou um barril de pé (a tampa de tábuas, o aro de ferro e a borda das aduelas)
  float cargo = hash12(vec2(seed, 9.0));
  vec2 cargoAt = rotv(vec2(0.6, 0.0), seed * 5.0 + 2.5);
  if (cargo < 0.4) takeHit(o, crateBox(rotv(q - cargoAt, seed * 2.0), 0.3, seed, 0.0));
  else if (cargo < 0.8) {
    vec2 r = rotv(q - cargoAt, seed * 3.0);
    float d = length(r);
    float plankRow = (r.x + 0.2) / 0.07;
    take(o, 0.15 - d, 0.24, M_WOOD, 0.3 + 0.4 * hash12(vec2(seed, floor(plankRow))));
    if (d < 0.15 && o.mat == M_WOOD) o.edge = min(o.edge, min(fract(plankRow), 1.0 - fract(plankRow)) * 0.07);
    take(o, min(0.18 - d, d - 0.15), 0.26, M_DARK, 0.3);
    take(o, min(0.195 - d, d - 0.18), 0.22, M_IRON, 0.5);
  }
  if (hash12(vec2(seed, 12.0)) < 0.5) {
    vec2 r = rotv(q - (hash22(vec2(seed, 13.0)) - 0.5) * 0.5, hash12(vec2(seed, 14.0)) * TAU);
    float rope = min(0.014 - abs(r.y - 0.06 * sin(r.x * 9.0)), 0.42 - abs(r.x));
    take(o, rope, 0.06, M_CLOTH, 0.55);
  }
  return o;
}

// --- restos de batalha ---------------------------------------------------------------------------------------------

// Flecha cravada: entra no chão em \`at\` e sobe íngreme para \`dir\` (\`len\` é o comprimento visto de cima; a ponta de
// cima fica a \`len × rise\` do chão). Vista de cima, a flecha em pé fica curta: o que diz "cravada" é a haste engrossando
// e clareando para cima (mais perto de quem olha), escura junto do chão, e as penas vistas de ponta, em estrela.
void arrowAt(inout Hit o, vec2 q, vec2 at, vec2 dir, float len, float base, float rise, float fletch) {
  vec2 r = rotv(q - at, atan(dir.y, dir.x));
  float t = clamp(r.x / len, 0.0, 1.0);
  float top = base + len * rise;
  take(o, min(mix(0.008, 0.015, t) - abs(r.y), min(r.x + 0.004, len - r.x)), base + len * rise * t, M_WOOD, 0.15 + 0.7 * t);
  // penas vistas de ponta (a flecha em pé): três aletas finas em estrela em volta do fim da haste, e o entalhe escuro
  // no meio. Penas ao longo da haste ficam de fora: vistas de cima viram um triângulo que parece ponta de flecha voando.
  vec2 tip = r - vec2(len, 0.0);
  for (int k = 0; k < 3 + uNoUnroll; k++) {
    vec2 spoke = rotv(tip, float(k) * 2.0944 + 0.5);
    float s = clamp(spoke.x / 0.036, 0.0, 1.0);
    take(o, min(0.0075 * sin(3.14159 * s) + 0.0015 - abs(spoke.y), min(spoke.x, 0.036 - spoke.x)), top + 0.01 - 0.01 * s, M_PAINT, fletch);
  }
  take(o, 0.007 - length(tip), top + 0.02, M_DARK, 0.1);
}

// Osso de esqueleto: nós nas duas pontas e seção redonda (a receita de \`bones\`, 2.16).
void skelBone(inout Hit o, vec2 p, vec2 a, vec2 b, float w, float base) {
  float bone = boneSd(p, a, b, w);
  take(o, bone, base + 0.05 * sqrt(clamp(bone / (w * 0.6), 0.0, 1.0)), M_BONE, 0.45 + 0.2 * hash12(a * 13.0));
}

// Esqueleto inteiro de barriga para cima: crânio virado para o corpo, espinha, costelas, bacia, braços e pernas na pose
// sorteada, mãos e pés em ossinhos; às vezes um antebraço fora do lugar.
Hit skeleton(vec2 q, float seed) {
  Hit o = none();
  vec2 p = rotv(q, (hash12(vec2(seed, 1.0)) - 0.5) * 0.3);
  // crânio (o mesmo de \`bones\`): a caixa para cima, o queixo para o peito
  vec2 head = vec2((hash12(vec2(seed, 2.0)) - 0.5) * 0.06, -0.5);
  vec2 s = rotv(p - head, 3.14159 + (hash12(vec2(seed, 3.0)) - 0.5) * 0.5);
  float dome = max(sdEllipse(s, vec2(0.12, 0.13)), sdEllipse(s - vec2(0.0, -0.1), vec2(0.08, 0.065)));
  vec2 inDome = s / vec2(0.12, 0.14);
  take(o, dome, 0.05 + 0.1 * sqrt(clamp(1.0 - dot(inDome, inDome), 0.0, 1.0)), M_BONE, 0.65);
  if (o.mat == M_BONE && dome > 0.0) {
    for (int i = 0; i < 2 + uNoUnroll; i++) {
      float socket = 0.031 - length((s - vec2(i == 0 ? -0.044 : 0.044, -0.05)) / vec2(1.0, 0.85));
      if (socket > 0.0) { o.mat = M_DARK; o.tone = 0.0; o.h -= 0.05 * sqrt(socket / 0.031); o.edge = socket; }
    }
    float nose = sdEllipse(s - vec2(0.0, -0.1), vec2(0.015, 0.022));
    if (nose > 0.0) { o.mat = M_DARK; o.tone = 0.0; o.h -= 0.035; o.edge = nose; }
    if (s.y < -0.143 && abs(s.x) < 0.055 && fract(s.x * 42.0) < 0.22) { o.mat = M_DARK; o.tone = 0.0; o.h -= 0.01; o.edge = 0.004; }
  }
  // espinha e costelas
  float spine = sdSegment(p, vec2(0.0, -0.38), vec2(0.0, 0.1), 0.018 + 0.007 * cos(p.y * 110.0));
  take(o, spine, 0.02 + 0.04 * sqrt(clamp(spine / 0.02, 0.0, 1.0)), M_BONE, 0.45);
  // costelas: saem da espinha, abrem em arco e voltam para o meio (as de baixo mais curtas); uma ou outra quebrada
  for (int i = 0; i < 6 + uNoUnroll; i++) {
    float fi = float(i);
    float y = -0.33 + fi * 0.045;
    float reach = 0.15 - fi * fi * 0.004;
    for (int k = 0; k < 2 + uNoUnroll; k++) {
      float sx = k == 0 ? -1.0 : 1.0;
      vec2 a = vec2(0.0, y), b = vec2(sx * reach * 0.75, y - 0.008), c = vec2(sx * reach, y + 0.04), e = vec2(sx * reach * 0.7, y + 0.1);
      if (i == 5 || hash12(vec2(seed + fi, sx)) < 0.12) e = mix(c, e, 0.35);
      float rib = max(max(sdSegment(p, a, b, 0.011), sdSegment(p, b, c, 0.01)), sdSegment(p, c, e, 0.008));
      take(o, rib, 0.015 + 0.03 * sqrt(clamp(rib / 0.01, 0.0, 1.0)) + fi * 0.002, M_BONE, 0.55);
    }
  }
  // esterno: a peça chata no meio do peito, por cima das costelas
  take(o, sdSegment(p, vec2(0.0, -0.335), vec2(0.0, -0.16), 0.017), 0.075, M_BONE, 0.7);
  // clavículas
  for (int k = 0; k < 2 + uNoUnroll; k++) {
    float sx = k == 0 ? -1.0 : 1.0;
    skelBone(o, p, vec2(sx * 0.02, -0.365), vec2(sx * 0.135, -0.345), 0.024, 0.04);
  }
  // bacia: duas asas largas (o ílio) abrindo para fora, o sacro no meio e o arco do púbis embaixo, com os dois furos
  for (int k = 0; k < 2 + uNoUnroll; k++) {
    float sx = k == 0 ? -1.0 : 1.0;
    // asa achatada, mais alta na crista de cima (a borda que pega a luz) e funda no meio
    vec2 wing = rotv(p - vec2(sx * 0.095, 0.105), sx * 0.3);
    float ilium = sdEllipse(wing, vec2(0.095, 0.042));
    take(o, ilium, 0.035 + 0.03 * smoothstep(0.01, -0.03, wing.y) + 0.015 * sqrt(clamp(ilium / 0.03, 0.0, 1.0)), M_BONE, 0.6);
    if (ilium > 0.0 && o.mat == M_BONE && ilium > 0.012 && wing.y > -0.01) o.h -= 0.012;
    float pubis = max(sdSegment(p, vec2(sx * 0.07, 0.15), vec2(sx * 0.055, 0.205), 0.024), sdSegment(p, vec2(sx * 0.055, 0.205), vec2(0.0, 0.205), 0.016));
    take(o, pubis, 0.045 + 0.02 * sqrt(clamp(pubis / 0.016, 0.0, 1.0)), M_BONE, 0.55);
    float hole = sdEllipse(p - vec2(sx * 0.045, 0.18), vec2(0.018, 0.014));
    if (hole > 0.0 && o.mat == M_BONE) { o.mat = M_DARK; o.tone = 0.0; o.h -= 0.03; o.edge = hole; }
  }
  float sacrum = sdEllipse(p - vec2(0.0, 0.13), vec2(0.035, 0.05));
  take(o, sacrum, 0.06 + 0.025 * sqrt(clamp(sacrum / 0.03, 0.0, 1.0)), M_BONE, 0.5);
  // braços e pernas
  bool loose = hash12(vec2(seed, 4.0)) < 0.35;
  for (int k = 0; k < 2 + uNoUnroll; k++) {
    float fk = float(k), sx = k == 0 ? -1.0 : 1.0;
    vec2 shoulder = vec2(sx * 0.14, -0.33);
    float lift = mix(0.15, 2.4, hash12(vec2(seed, 5.0 + fk)));
    vec2 elbow = shoulder + vec2(sx * sin(lift), cos(lift)) * 0.24;
    float lift2 = lift + (hash12(vec2(seed, 7.0 + fk)) - 0.5) * 1.2;
    vec2 wrist = elbow + vec2(sx * sin(lift2), cos(lift2)) * 0.2;
    skelBone(o, p, shoulder, elbow, 0.045, 0.03);
    vec2 fa = elbow, fb = wrist;
    if (loose && k == 0) { vec2 c = vec2(-0.38, 0.32) + (hash22(vec2(seed, 9.0)) - 0.5) * 0.1; float ang = hash12(vec2(seed, 10.0)) * TAU; fa = c; fb = c + vec2(cos(ang), sin(ang)) * 0.2; }
    skelBone(o, p, fa, fb, 0.036, 0.025);
    vec2 hd = normalize(fb - fa);
    for (int f = 0; f < 4 + uNoUnroll; f++) {
      float ff = float(f) - 1.5;
      vec2 tip = fb + rotv(hd, ff * 0.35) * 0.07;
      take(o, sdSegment(p, fb + hd * 0.015, tip, 0.008), 0.03, M_BONE, 0.5);
    }
    vec2 hip = vec2(sx * 0.08, 0.17);
    float spread = 0.05 + 0.35 * hash12(vec2(seed, 11.0 + fk));
    float bend = (hash12(vec2(seed, 13.0 + fk)) - 0.3) * 0.6;
    vec2 knee = hip + vec2(sx * sin(spread), cos(spread)) * 0.3;
    vec2 ankle = knee + vec2(sx * sin(spread + bend), cos(spread + bend)) * 0.27;
    skelBone(o, p, hip, knee, 0.05, 0.035);
    skelBone(o, p, knee, ankle, 0.042, 0.03);
    take(o, 0.024 - length(p - knee), 0.08, M_BONE, 0.6);
    vec2 fd = normalize(ankle - knee);
    for (int f = 0; f < 3 + uNoUnroll; f++) {
      vec2 tip = ankle + rotv(fd, (float(f) - 1.0) * 0.3) * 0.08;
      take(o, sdSegment(p, ankle, tip, 0.011), 0.03, M_BONE, 0.5);
    }
  }
  return o;
}

// Espada caída: lâmina de aço com aresta no meio (dois tons pela luz) e sulco, guarda reta ou curva (ouro ou aço),
// cabo com tiras de couro e pomo; uma em cada cinco quebrada no meio.
Hit sword(vec2 q, float seed) {
  Hit o = none();
  vec2 p = q + vec2(0.06, 0.0);
  bool broken = hash12(vec2(seed, 1.0)) < 0.2;
  float tip = broken ? 0.1 + 0.18 * hash12(vec2(seed, 2.0)) : 0.55;
  float w = broken ? 0.04 : 0.04 * clamp((tip - p.x) / 0.11, 0.0, 1.0);
  float end = broken ? tip + (vnoise(vec2(p.y * 70.0, seed)) - 0.5) * 0.05 - p.x : tip - p.x;
  float blade = min(min(w - abs(p.y), end), p.x + 0.28);
  take(o, blade, 0.02 + 0.03 * (1.0 - abs(p.y) / 0.04), M_PAINT, P_STEEL);
  if (blade > 0.0 && abs(p.y) < 0.007 && p.x < tip * 0.62) { o.h -= 0.012; o.edge = min(o.edge, 0.007 - abs(p.y)); }
  float guardTone = hash12(vec2(seed, 3.0)) < 0.45 ? P_GOLD : P_STEEL;
  vec2 g = p - vec2(-0.29, 0.0);
  g.x -= (hash12(vec2(seed, 4.0)) < 0.5 ? 0.0 : 1.6) * g.y * g.y;
  takeRound(o, sdRound(g, vec2(0.022, 0.12), 0.014), 0.045, 0.025, 0.02, M_PAINT, guardTone);
  float grip = min(0.022 - abs(p.y), min(-0.3 - p.x, p.x + 0.46));
  takeRound(o, grip, 0.035, 0.02, 0.02, M_PAINT, P_LEATHER);
  if (grip > 0.0 && o.tone == P_LEATHER) o.edge = min(o.edge, abs(fract((p.x + p.y * 0.6) * 40.0) - 0.5) / 40.0);
  takeRound(o, 0.034 - length(p - vec2(-0.485, 0.0)), 0.045, 0.03, 0.034, M_PAINT, guardTone);
  return o;
}

// Machado caído: cabo de madeira com couro na pega, cabeça de aço com gume curvo e barba (afia na borda), talão de
// ferro atrás; um em cada três de dois gumes.
Hit axe(vec2 q, float seed) {
  Hit o = none();
  takeRound(o, sdSegment(q, vec2(-0.5, 0.0), vec2(0.39, 0.0), 0.026), 0.02, 0.025, 0.026, M_WOOD, 0.65);
  float wrap = min(0.03 - abs(q.y), min(q.x + 0.5, -0.34 - q.x));
  take(o, wrap, 0.05, M_PAINT, P_LEATHER);
  if (wrap > 0.0 && o.tone == P_LEATHER) o.edge = min(o.edge, abs(fract(q.x * 30.0) - 0.5) / 30.0);
  vec2 h = q - vec2(0.3, 0.0);
  bool double_ = hash12(vec2(seed, 1.0)) < 0.33;
  if (double_) h.y = -abs(h.y);
  float t = clamp(-h.y / 0.24, 0.0, 1.0);
  float half_ = mix(0.045, 0.13, t * t);
  float arc = 0.29 - length(h - vec2(0.0, 0.05));
  float head = min(min(half_ - abs(h.x), 0.035 - h.y), arc);
  float hh = 0.07 - 0.035 * t;
  if (arc < 0.03) hh -= 0.03 * (1.0 - arc / 0.03);
  take(o, head, hh, M_PAINT, P_STEEL);
  if (!double_) take(o, min(0.04 - abs(h.x), min(h.y + 0.03, 0.075 - h.y)), 0.065, M_IRON, 0.5);
  return o;
}

// Lança: haste longa com ponta de aço em folha e alvado de ferro, ponteira no pé; uma em cada três partida em dois
// pedaços, o de trás caído ao lado.
Hit spear(vec2 q, float seed) {
  Hit o = none();
  bool broken = hash12(vec2(seed, 1.0)) < 0.35;
  float end = broken ? -0.1 - 0.3 * hash12(vec2(seed, 2.0)) : -0.86;
  float jag = broken ? (vnoise(vec2(q.y * 80.0, seed)) - 0.5) * 0.06 : 0.0;
  float haft = min(0.02 - abs(q.y), min(q.x - end + jag, 0.6 - q.x));
  take(o, haft, 0.02 + 0.02 * sqrt(clamp(haft / 0.02, 0.0, 1.0)), M_WOOD, 0.7);
  takeRound(o, sdSegment(q, vec2(0.52, 0.0), vec2(0.62, 0.0), 0.026), 0.03, 0.02, 0.026, M_IRON, 0.5);
  float t = (q.x - 0.6) / 0.3;
  float leaf = min(0.056 * sin(3.14159 * pow(clamp(t, 0.0, 1.0), 0.65)) - abs(q.y), min(q.x - 0.6, 0.9 - q.x));
  take(o, leaf, 0.02 + 0.03 * (1.0 - abs(q.y) / 0.056), M_PAINT, P_STEEL);
  if (!broken) takeRound(o, sdSegment(q, vec2(-0.86, 0.0), vec2(-0.82, 0.0), 0.024), 0.03, 0.015, 0.024, M_IRON, 0.5);
  else {
    vec2 c = vec2(end - 0.1, 0.16 * (hash12(vec2(seed, 3.0)) < 0.5 ? -1.0 : 1.0));
    vec2 r = rotv(q - c, (hash12(vec2(seed, 4.0)) - 0.5) * 0.7);
    float len = 0.86 + end;
    float piece = min(0.02 - abs(r.y), min(r.x + len * 0.5, len * 0.5 - r.x + (vnoise(vec2(r.y * 80.0, seed + 3.0)) - 0.5) * 0.06));
    take(o, piece, 0.02 + 0.02 * sqrt(clamp(piece / 0.02, 0.0, 1.0)), M_WOOD, 0.7);
    take(o, min(0.024 - abs(r.y), min(r.x + len * 0.5, -len * 0.5 + 0.04 - r.x)), 0.045, M_IRON, 0.5);
  }
  return o;
}

// Escudo caído: redondo (tábuas pintadas, aro de ferro com rebites, umbo de aço) ou de cavaleiro; pintura numa de
// quatro figuras (metades, faixa, anel, quartos) em duas cores, gasta onde a madeira aparece; às vezes com um talho.
Hit shield(vec2 q, float seed) {
  Hit o = none();
  bool round_ = hash12(vec2(seed, 1.0)) < 0.65;
  vec2 p = q;
  float r = length(p);
  float sd = round_ ? 0.38 - r : min(p.y + 0.32, min(0.3 - abs(p.x), 0.62 - length(p - vec2(p.x > 0.0 ? -0.32 : 0.32, -0.32))));
  if (hash12(vec2(seed, 2.0)) < 0.4) {
    float a = hash12(vec2(seed, 3.0)) * TAU;
    sd = min(sd, length(p - vec2(cos(a), sin(a)) * 0.38) - 0.07 - 0.02 * vnoise(p * 60.0));
  }
  float ca = pick4(hash12(vec2(seed, 4.0)), P_RED, P_BLUE, P_GREEN, P_YELLOW);
  float cb = pick4(hash12(vec2(seed, 5.0)), P_WHITE, P_YELLOW, P_DARK, P_WHITE);
  if (cb == ca) cb = P_WHITE;
  float design = hash12(vec2(seed, 6.0));
  bool second = design < 0.25 ? p.x > 0.0 : design < 0.5 ? abs(p.y) < 0.07 || (!round_ && abs(p.x) < 0.07) : design < 0.75 ? abs(r - 0.22) < 0.05 : (p.x > 0.0) != (p.y > -0.02);
  float face = 0.06 + 0.025 * (1.0 - r / 0.4);
  bool worn = fbm(p * 9.0 + seed) > 0.66;
  take(o, sd, face, worn ? M_WOOD : M_PAINT, worn ? 0.6 : (second ? cb : ca));
  float plank = (round_ ? p.x : p.x * 1.2) / 0.09 + 0.5;
  if (sd > 0.0) o.edge = min(o.edge, min(fract(plank), 1.0 - fract(plank)) * 0.09);
  if (round_) {
    float rim = min(sd, 0.028 - sd);
    take(o, rim, face + 0.02, M_IRON, 0.5);
    float a = atan(p.y, p.x) / TAU * 10.0;
    float rivet = 0.012 - length(vec2((fract(a) - 0.5) * TAU * r / 10.0, r - 0.365));
    take(o, min(rivet, sd), face + 0.03, M_IRON, 0.7);
    takeRound(o, 0.085 - r, face + 0.03, 0.06, 0.085, M_PAINT, P_STEEL);
  } else take(o, min(sd, 0.022 - sd), face + 0.018, M_IRON, 0.5);
  return o;
}

// Flechas cravadas no chão: três a seis, de uma saraivada só (todas mais ou menos inclinadas para o mesmo lado), com
// terra levantada onde entraram; às vezes uma caída inteira, com a ponta de aço.
Hit arrows(vec2 q, float seed) {
  Hit o = none();
  float va = hash12(vec2(seed, 1.0)) * TAU;
  vec2 volley = vec2(cos(va), sin(va));
  int n = 3 + int(hash12(vec2(seed, 2.0)) * 4.0);
  float fletch = pick4(hash12(vec2(seed, 3.0)), P_WHITE, P_RED, P_DARK, P_ASH);
  for (int i = 0; i < 6 + uNoUnroll; i++) {
    if (i >= n) break;
    float fi = float(i);
    vec2 at = (hash22(vec2(seed, fi + 4.0)) - 0.5) * 0.75;
    vec2 dir = rotv(volley, (hash12(vec2(fi, seed * 1.3)) - 0.5) * 0.5);
    // bem em pé: de 72° a 80° (vista de cima, de 0,08 a 0,15 casa); a sombra comprida é que mostra a altura
    float rise = 3.0 + 2.6 * hash12(vec2(fi * 3.3, seed));
    float len = 0.46 / rise * (0.85 + 0.3 * hash12(vec2(seed, fi * 2.7)));
    // terra levantada: um anel baixo e irregular em volta do furo, mais grosso do lado para onde a flecha ia (o contrário
    // da ponta de cima), alguns torrões soltos desse lado, e o furo escuro
    vec2 g = rotv(q - at, atan(dir.y, dir.x));
    float clods = vnoise(g * 140.0 + fi * 9.0);
    float thick = 0.006 + 0.006 * smoothstep(0.02, -0.03, g.x);
    float ring = thick - abs(length(g) - 0.022 - 0.006 * smoothstep(0.0, -0.03, g.x)) + 0.005 * (clods - 0.5);
    take(o, ring, 0.006 + 0.008 * clods, M_PAINT, P_LEATHER);
    for (int c = 0; c < 3 + uNoUnroll; c++) {
      vec2 clod = vec2(-0.045 - 0.04 * hash12(vec2(fi, float(c) + seed)), (hash12(vec2(float(c), fi + seed)) - 0.5) * 0.08);
      take(o, 0.007 + 0.004 * hash12(vec2(fi + float(c), seed)) - length(g - clod), 0.01, M_PAINT, P_LEATHER);
    }
    take(o, 0.014 - length(g / vec2(1.3, 1.0)), 0.003, M_DARK, 0.0);
    arrowAt(o, q, at, dir, len, 0.0, rise, fletch);
  }
  if (hash12(vec2(seed, 11.0)) < 0.5) {
    vec2 c = (hash22(vec2(seed, 12.0)) - 0.5) * 0.6;
    vec2 r = rotv(q - c, hash12(vec2(seed, 13.0)) * TAU);
    take(o, min(0.012 - abs(r.y), 0.26 - abs(r.x)), 0.014, M_WOOD, 0.8);
    float u = (-r.x - 0.12) / 0.12;
    take(o, min(0.018 * clamp(1.3 - u, 0.0, 1.0) - abs(r.y), min(u, 1.0 - u) * 0.12), 0.018, M_PAINT, fletch);
    take(o, min(0.03 * (0.33 - r.x) / 0.07 - abs(r.y), min(r.x - 0.26, 0.33 - r.x)), 0.02, M_PAINT, P_STEEL);
  }
  return o;
}

// Mancha de sangue: poça de borda irregular (secando mais escura na beira) e respingos que apontam para fora.
Hit blood(vec2 q, float seed) {
  Hit o = none();
  bloodPool(o, q, vec2(0.0), vec2(0.27, 0.24), seed);
  if (hash12(vec2(seed, 1.0)) < 0.6) bloodPool(o, q, (hash22(vec2(seed, 2.0)) - 0.5) * 0.6, vec2(0.11, 0.09), seed + 5.0);
  for (int i = 0; i < 10 + uNoUnroll; i++) {
    float fi = float(i);
    float ang = hash12(vec2(seed, fi + 3.0)) * TAU;
    float dist = 0.3 + 0.25 * hash12(vec2(fi, seed + 1.0));
    float size = 0.01 + 0.022 * hash12(vec2(seed * 1.7, fi));
    vec2 c = vec2(cos(ang), sin(ang)) * dist;
    vec2 r = rotv(q - c, ang);
    float drop = max(sdEllipse(r, vec2(size * 1.8, size)), sdSegment(r, vec2(-size * 3.0, 0.0), vec2(0.0), size * 0.35));
    take(o, drop, 0.004, M_PAINT, P_BLOOD);
  }
  return o;
}
`;

// Lote B: acampamento e estrada, masmorra. Usa do app `rockAt`, `crateBox`, `sackAt` e `takeHit` (propShapes.ts).
OBJETOS_2_18.SHAPES_B = `
// --- acampamento e estrada -----------------------------------------------------------------------------------------

// Fogueira apagada: roda de pedras, cinza no meio e tições carbonizados cruzados (a ponta de fora ainda madeira). A
// acesa já existe como fonte de luz (MAP_TORCH_STYLES, "campfire").
Hit campfireOut(vec2 q, float seed) {
  Hit o = none();
  float r = length(q);
  vec2 dir = r > 0.0 ? q / r : vec2(1.0, 0.0);
  float ashEdge = 0.27 * (1.0 + 0.3 * (vnoise(dir * 3.0 + seed) - 0.5));
  take(o, ashEdge - r, 0.015 + 0.03 * clamp(1.0 - r / 0.3, 0.0, 1.0) + 0.01 * vnoise(q * 30.0 + seed), M_PAINT, P_ASH);
  // no meio, brasa apagada: pedaços de carvão sobre a cinza
  float coal = 0.13 * (1.0 + 0.5 * (vnoise(dir * 4.0 + seed * 2.0) - 0.5)) - r;
  vec2 cc; vec3 cv = voronoi(q * 26.0 + seed, cc);
  if (coal > 0.0 && cv.y > 0.08) take(o, min(coal, cv.y / 26.0), 0.05 + 0.01 * cv.z, M_PAINT, P_CHAR);
  int n = 8 + int(hash12(vec2(seed, 1.0)) * 3.0);
  for (int i = 0; i < 10 + uNoUnroll; i++) {
    if (i >= n) break;
    float fi = float(i);
    float a = (fi + 0.35 * hash12(vec2(fi, seed))) / float(n) * TAU;
    vec2 c = vec2(cos(a), sin(a)) * (0.33 + 0.03 * hash12(vec2(seed, fi + 2.0)));
    takeHit(o, rockAt(q - c, 0.075 + 0.025 * hash12(vec2(fi, seed + 3.0)), seed + fi * 1.7));
  }
  int m = 3 + int(hash12(vec2(seed, 4.0)) * 2.0);
  for (int i = 0; i < 4 + uNoUnroll; i++) {
    if (i >= m) break;
    float fi = float(i);
    float a = fi / float(m) * TAU + hash12(vec2(seed, fi + 5.0)) * 0.8;
    vec2 d = vec2(cos(a), sin(a));
    vec2 outer = d * (0.27 + 0.07 * hash12(vec2(fi, seed + 6.0))), inner = -d * 0.04 + (hash22(vec2(fi, seed)) - 0.5) * 0.06;
    float w = 0.034 + 0.012 * hash12(vec2(seed, fi + 7.0));
    float stick = sdSegment(q, outer, inner, w);
    float along = clamp(dot(q - inner, outer - inner) / dot(outer - inner, outer - inner), 0.0, 1.0);
    bool burnt = along < 0.72 + 0.15 * vnoise(q * 30.0 + fi);
    take(o, stick, 0.05 + 0.015 * fi + 0.04 * sqrt(clamp(stick / w, 0.0, 1.0)), burnt ? M_PAINT : M_BARK, burnt ? P_CHAR : 0.5);
  }
  return o;
}

// Roda de carroça deitada, de frente para o céu: aro de ferro, cambota, oito raios e o cubo.
void wheelAt(inout Hit o, vec2 q, vec2 c, float R, float h, float seed) {
  vec2 p = q - c;
  float r = length(p), a = atan(p.y, p.x);
  take(o, min(R - r, r - (R - 0.035)), h + 0.02, M_IRON, 0.5);
  take(o, min(R - 0.03 - r, r - (R - 0.095)), h + 0.01, M_DARK, 0.45);
  float spoke = abs(fract(a / TAU * 8.0 + seed) - 0.5) * r * TAU / 8.0;
  take(o, min(0.02 - spoke, min(R - 0.08 - r, r - 0.04)), h, M_WOOD, 0.65);
  take(o, 0.065 - r, h + 0.04, M_DARK, 0.3);
  take(o, 0.028 - r, h + 0.06, M_IRON, 0.5);
}

// Carroça tombada: perdeu a roda de um lado (+y) e a caixa assentou inclinada, com o canto no chão. Vista de cima como a
// carroça do app (caixa aberta com guarda, roda de pé vista de lado), mas o fundo e a guarda descem de um lado para o outro
// (a luz pega a rampa) e a carga escorregou para o lado baixo e caiu no chão. A roda solta fica deitada ao lado, com raios
// quebrados; um varal está partido.
Hit cartTipped(vec2 q, float seed) {
  Hit o = none();
  // roda solta deitada no chão, do lado que caiu, com dois raios faltando e o aro rachado
  vec2 wheelCenter = vec2(-0.25 + 0.5 * hash12(vec2(seed, 7.0)), 0.86);
  {
    vec2 p = q - wheelCenter;
    float r = length(p), a = atan(p.y, p.x) + seed;
    float R = 0.3;
    float crack = abs(fract(a / TAU + 0.2) - 0.5) * r * TAU;
    take(o, min(min(R - r, r - (R - 0.035)), crack - 0.012), 0.07, M_IRON, 0.5);
    takeRound(o, min(min(R - 0.03 - r, r - (R - 0.09)), crack - 0.02), 0.02, 0.05, 0.03, M_WOOD, 0.35);
    float spokeIndex = floor(a / TAU * 8.0 + 0.5);
    float spoke = abs(fract(a / TAU * 8.0 + 0.5) - 0.5) * r * TAU / 8.0;
    bool missing = mod(spokeIndex + floor(seed * 3.0), 8.0) < 2.0;
    float spokeLength = missing ? 0.07 + 0.03 * hash12(vec2(spokeIndex, seed)) : R - 0.08;
    takeRound(o, min(0.018 - spoke, min(spokeLength - r, r - 0.04)), 0.02, 0.03, 0.018, M_WOOD, 0.55);
    takeRound(o, 0.06 - r, 0.03, 0.05, 0.06, M_DARK, 0.3);
    take(o, 0.025 - r, 0.1, M_IRON, 0.5);
  }
  // carga derramada no chão, do lado baixo
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float fi = float(i);
    vec2 c = vec2(0.35 + fi * 0.32 + (hash12(vec2(seed, fi)) - 0.5) * 0.12, 0.6 + 0.12 * hash12(vec2(fi, seed)));
    takeHit(o, sackAt(q, c, 0.15 + 0.03 * hash12(vec2(fi, seed + 2.0)), hash12(vec2(seed, fi + 3.0)) * TAU, 0.45 + 0.4 * hash12(vec2(fi, seed + 4.0))));
  }
  if (hash12(vec2(seed, 5.0)) < 0.6) takeHit(o, crateBox(rotv(q - vec2(-0.7, 0.72), hash12(vec2(seed, 6.0)) * 1.5), 0.36, seed, 0.0));
  // varais: um inteiro, apoiado no chão na ponta; o outro partido, com a ponta solta mais adiante
  takeRound(o, sdSegment(q, vec2(0.72, -0.3), vec2(1.45, -0.18), 0.034), 0.08 + 0.25 * clamp((1.45 - q.x) / 0.73, 0.0, 1.0), 0.04, 0.034, M_WOOD, 0.6);
  float brokenEnd = 1.05 + 0.1 * (vnoise(vec2(q.y * 60.0, seed)) - 0.5);
  takeRound(o, min(sdSegment(q, vec2(0.72, 0.28), vec2(1.2, 0.2), 0.034), brokenEnd - q.x), 0.1, 0.04, 0.034, M_WOOD, 0.6);
  takeRound(o, sdSegment(q, vec2(1.18, 0.34), vec2(1.5, 0.52), 0.032), 0.03, 0.03, 0.032, M_WOOD, 0.6);
  // roda que ficou, de pé, vista de lado (como na carroça do app), do lado alto
  {
    vec2 w = q - vec2(-0.05, -0.5);
    float t = clamp(w.x / 0.34, -1.0, 1.0);
    take(o, sdBox(w, vec2(0.34, 0.055)), 0.3 + 0.5 * sqrt(1.0 - t * t), abs(w.y) < 0.022 ? M_IRON : M_DARK, 0.3);
  }
  // eixo quebrado aparecendo do lado baixo
  takeRound(o, sdSegment(q, vec2(-0.05, 0.38), vec2(-0.05, 0.5), 0.028), 0.1, 0.05, 0.028, M_IRON, 0.5);
  // caixa inclinada: alta do lado da roda (-y), com o canto no chão do outro lado
  float slant = clamp((0.42 - q.y) / 0.84, 0.0, 1.0);
  float floorH = 0.14 + 0.5 * slant;
  float sb = sdBox(q, vec2(0.75, 0.42));
  float k = floor((q.y + 0.42) / 0.12), fy = fract((q.y + 0.42) / 0.12);
  if (sb < 0.065) {
    // guarda: tábua grossa com o topo arredondado
    float across = clamp(sb / 0.065, 0.0, 1.0);
    take(o, sb, floorH + 0.12 + 0.05 * sqrt(1.0 - (2.0 * across - 1.0) * (2.0 * across - 1.0)), M_DARK, 0.2 + 0.2 * hash12(vec2(seed, 11.0)));
    // cantoneiras de ferro nos quatro cantos
    if (sb > 0.0 && o.mat == M_DARK && min(0.75 - abs(q.x), 0.42 - abs(q.y)) < 0.09 && max(0.75 - abs(q.x), 0.42 - abs(q.y)) < 0.13) o.mat = M_IRON;
  } else {
    take(o, sb, floorH, M_WOOD, hash12(vec2(seed, k)));
    if (o.mat == M_WOOD && o.h == floorH) o.edge = min(sb - 0.065, min(fy, 1.0 - fy) * 0.12);
  }
  // carga que ficou dentro, escorregada para o lado baixo
  for (int i = 0; i < 3 + uNoUnroll; i++) {
    float fi = float(i);
    if (hash12(vec2(seed, fi + 20.0)) < 0.25) continue;
    vec2 c = vec2(-0.45 + fi * 0.36 + (hash12(vec2(seed, fi + 21.0)) - 0.5) * 0.1, 0.12 + 0.12 * hash12(vec2(fi, seed + 22.0)));
    Hit sack = sackAt(q, c, 0.17 - fi * 0.015, hash12(vec2(seed, fi + 23.0)) * TAU, hash12(vec2(seed, fi + 9.0)));
    sack.h += 0.14 + 0.5 * clamp((0.42 - c.y) / 0.84, 0.0, 1.0);
    takeHit(o, sack);
  }
  return o;
}

// Barril quebrado: deitado, com duas ou três aduelas faltando (o escuro de dentro aparece), um aro partido, aduelas
// soltas em volta e o chão molhado do que vazou.
Hit barrelBroken(vec2 q, float seed) {
  Hit o = none();
  vec2 p = rotv(q, hash12(vec2(seed, 1.0)) * TAU);
  for (int i = 0; i < 3 + uNoUnroll; i++) {
    float fi = float(i);
    vec2 c = vec2(-0.25 + 0.25 * fi, 0.3 + 0.12 * hash12(vec2(seed, fi + 2.0)));
    vec2 r = rotv(p - c, (hash12(vec2(fi, seed)) - 0.5) * 1.6);
    float bow = r.y + 0.04 * (1.0 - (r.x / 0.2) * (r.x / 0.2));
    take(o, min(0.035 - abs(bow), 0.2 - abs(r.x)), 0.035 + 0.01 * fi, M_WOOD, 0.3 + 0.4 * hash12(vec2(seed, fi + 4.0)));
  }
  float L = 0.36;
  float R = 0.22 + 0.05 * (1.0 - (p.x / L) * (p.x / L));
  float body = min(R - abs(p.y), L - abs(p.x));
  float ay = clamp(p.y / R, -1.0, 1.0);
  // cada aduela levemente abaulada: a luz muda de uma para a outra
  float hb = 0.04 + 0.42 * sqrt(1.0 - ay * ay) + 0.03 * sin(fract((asin(ay) + 1.5708) / 0.33) * 3.14159);
  float st = (asin(ay) + 1.5708) / 0.33;
  float k = floor(st);
  float k0 = 4.0 + floor(hash12(vec2(seed, 7.0)) * 2.0);
  float jag = abs(p.x) + (vnoise(vec2(p.y * 40.0, seed)) - 0.5) * 0.1 + (k - k0) * 0.03;
  bool gap = k >= k0 && k <= k0 + 2.0 && jag < 0.27;
  if (gap) {
    // por dentro: as aduelas do outro lado, côncavas e escuras, com a borra do vinho no fundo
    // a sombra de dentro: junto da borda quebrada fica quase preto
    bool deep = 0.27 - jag < 0.05 || st - k0 < 0.45 || k0 + 3.0 - st < 0.45;
    take(o, body, 0.06 + 0.05 * (1.0 - sqrt(1.0 - ay * ay)), deep ? M_PAINT : M_DARK, deep ? P_CHAR : 0.1 + 0.3 * sqrt(1.0 - ay * ay) * hash12(vec2(seed, k + 20.0)));
    if (body > 0.0) o.edge = min(o.edge, min(min(fract(st), 1.0 - fract(st)) * 0.07, 0.27 - jag));
  } else {
    take(o, body, hb, M_WOOD, hash12(vec2(seed, k)));
    if (body > 0.0 && k >= k0 && k <= k0 + 2.0 && jag < 0.3) o.tone = 0.97;
    if (body > 0.0 && o.mat == M_WOOD) o.edge = min(o.edge, min(fract(st), 1.0 - fract(st)) * 0.07);
  }
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float x = i == 0 ? -0.24 : 0.24;
    if (!gap && (i == 0 || p.y < 0.0)) take(o, min(body, 0.022 - abs(p.x - x)), hb + 0.012, M_IRON, 0.5);
  }
  take(o, min(body, 0.025 - abs(abs(p.x) - L + 0.012)), hb + 0.006, M_DARK, 0.4);
  return o;
}

// Caixote quebrado: a tampa arrombada (as pontas das tábuas em lascas claras, a palha de dentro aparecendo), tábuas
// soltas com prego e palha derramada.
Hit crateBroken(vec2 q, float seed) {
  Hit o = none();
  vec2 p = rotv(q, (hash12(vec2(seed, 1.0)) - 0.5) * 0.6);
  vec2 sp = p - vec2(0.36, 0.2);
  float straw = 0.22 * (1.0 + 0.5 * (fbm(normalize(sp + 1e-4) * 2.0 + seed) - 0.5)) - length(sp * vec2(0.8, 1.2));
  float strands = abs(fract(dot(p, vec2(0.6, 0.8)) * 55.0 + vnoise(p * 20.0) * 2.0) - 0.5);
  take(o, straw, 0.02 + 0.006 * strands, M_CLOTH, 0.95);
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float fi = float(i);
    vec2 c = i == 0 ? vec2(0.5, -0.3) : vec2(-0.15, 0.5);
    vec2 r = rotv(p - c, hash12(vec2(seed, fi + 2.0)) * 3.0);
    float jag = (vnoise(vec2(r.y * 60.0, fi + seed)) - 0.5) * 0.06;
    float plank = min(0.05 - abs(r.y), 0.22 - abs(r.x) + (r.x > 0.0 ? jag - 0.02 : 0.0));
    take(o, plank, 0.04 + 0.01 * fi, M_WOOD, 0.4 + 0.3 * hash12(vec2(fi, seed)));
    if (plank > 0.0 && o.mat == M_WOOD && length(r + vec2(0.17, 0.0)) < 0.012) { o.mat = M_IRON; o.h += 0.004; }
  }
  Hit box = crateBox(p, 0.66, seed, 0.0);
  vec2 hp = p - vec2(0.08, 0.06);
  float ha = atan(hp.y, hp.x);
  float hole = 0.19 + 0.05 * (vnoise(vec2(ha * 2.5, seed)) - 0.5) + 0.03 * (vnoise(vec2(ha * 9.0, seed + 3.0)) - 0.5) - length(hp * vec2(0.85, 1.1));
  if (box.sd > 0.0 && hole > 0.025) { box.mat = M_CLOTH; box.tone = 0.95; box.h = 0.3 + 0.03 * vnoise(p * 12.0); box.edge = hole - 0.025; }
  else if (box.sd > 0.0 && hole > 0.0) { box.mat = M_DARK; box.tone = 0.0; box.h = 0.25; box.edge = 1.0; }
  else if (box.sd > 0.0 && hole > -0.03 && box.mat == M_WOOD) { box.tone = 0.97; box.edge = min(box.edge, -hole); }
  takeHit(o, box);
  return o;
}

// Mourão de cerca (pelo índice, o mesmo sorteio para quem desenha a travessa).
vec2 fencePost(int i, float seed) {
  float fi = float(i);
  return vec2(-1.0 + fi * 0.5 + (hash12(vec2(seed, fi)) - 0.5) * 0.06, (hash12(vec2(fi, seed)) - 0.5) * 0.04);
}
// Travessa em pé na frente dos mourões (LEAN): face da frente entre as alturas zA (no começo, s = 0) e zB (no fim, s = len),
// meia altura hw, e o topo da tábua à vista logo acima.
void railAt(inout Hit o, vec2 q, vec2 a, vec2 b, float front, float zA, float zB, float hw, float tone) {
  vec2 d = normalize(b - a);
  float len = length(b - a);
  vec2 sz = uprightCoord(q, a, d, front);
  float zc = mix(zA, zB, clamp(sz.x / len, 0.0, 1.0));
  float ends = min(sz.x + 0.03, len + 0.03 - sz.x) * abs(d.x);
  // face (de zc - hw a zc + hw) e topo (a espessura da tábua vista de cima, logo acima da face)
  float face = min(hw - abs(sz.y - zc), ends / LEAN);
  float top = min(min(sz.y - (zc + hw), zc + hw + 0.06 - sz.y), ends / LEAN);
  take(o, face * LEAN, sz.y + 0.02, M_WOOD, tone);
  take(o, top * LEAN, zc + hw + 0.03, M_WOOD, min(1.0, tone + 0.15));
}
// Cerca de madeira, um pouco de lado (LEAN): trecho de duas casas com cinco mourões em pé (topo com os anéis) e duas
// travessas por vão pregadas na frente; num vão sorteado uma travessa caiu de um lado e ficou pendurada até o chão, e a
// outra está atravessada no chão.
Hit fence(vec2 q, float seed) {
  Hit o = none();
  const float H = 0.72, W = 0.045;
  // o pé fica abaixo do centro, para o conjunto (que sobe na tela) caber na casa
  vec2 lift = vec2(0.0, 0.2);
  int broken = int(hash12(vec2(seed, 1.0)) * 6.0);
  for (int i = 0; i < 5 + uNoUnroll; i++) {
    vec2 c = fencePost(i, seed) + lift;
    float fi = float(i);
    if (i < 4) {
      vec2 n = fencePost(i + 1, seed) + lift;
      if (i == broken) {
        vec2 m = (c + n) * 0.5 + vec2(0.0, 0.14 + 0.06 * hash12(vec2(seed, fi + 3.0)));
        vec2 d = rotv(vec2(0.25, 0.0), (hash12(vec2(fi, seed + 4.0)) - 0.5) * 0.9);
        takeRound(o, sdSegment(q, m - d, m + d, 0.045), 0.02, 0.035, 0.045, M_WOOD, 0.4);
        railAt(o, q, c, n, W + 0.012, 0.55, 0.05, 0.05, 0.5);
      } else {
        railAt(o, q, c, n, W + 0.012, 0.28, 0.28, 0.05, 0.4 + 0.2 * hash12(vec2(seed, fi + 5.0)));
        railAt(o, q, c, n, W + 0.012, 0.55, 0.55, 0.05, 0.55 + 0.2 * hash12(vec2(fi, seed + 6.0)));
      }
    }
    postAt(o, q, c, W, H + 0.05 * hash12(vec2(seed, fi + 9.0)), M_DARK, 0.4 + 0.2 * hash12(vec2(fi, seed + 10.0)));
  }
  return o;
}

// Placa de caminho, um pouco de lado (LEAN): poste quadrado em pé com o topo à vista, de uma a três tábuas em seta
// pregadas na frente, apontando para a esquerda ou para a direita, com letras entalhadas na face; pedras no pé.
Hit signpost(vec2 q, float seed) {
  Hit o = none();
  const float H = 0.95, W = 0.045;
  // o pé fica um pouco abaixo do centro, para o conjunto (que sobe na tela) caber na casa
  vec2 foot = vec2(0.0, 0.2);
  for (int i = 0; i < 3 + uNoUnroll; i++) {
    float fi = float(i);
    vec2 c = foot + rotv(vec2(0.1 + 0.03 * hash12(vec2(seed, fi + 30.0)), 0.0), fi * 2.2 + seed) * vec2(1.0, 0.55) + vec2(0.0, 0.03);
    Hit stone = rockAt(q - c, 0.05 + 0.02 * hash12(vec2(fi, seed + 31.0)), seed + fi);
    stone.h *= 0.6;
    takeHit(o, stone);
  }
  postAt(o, q, foot, W, H, M_DARK, 0.45);
  int n = 1 + int(hash12(vec2(seed, 1.0)) * 3.0);
  for (int i = 0; i < 3 + uNoUnroll; i++) {
    if (i >= n) break;
    float fi = float(i);
    // para um lado ou para o outro, um pouco virada (a face fica de frente, nunca de quina)
    float side = hash12(vec2(seed, fi + 2.0)) < 0.5 ? 1.0 : -1.0;
    float turn = (hash12(vec2(fi, seed + 5.0)) - 0.5) * 0.7;
    vec2 d = vec2(side * cos(turn), sin(turn));
    float zc = H - 0.13 - fi * 0.2;
    float len = 0.42 + 0.08 * hash12(vec2(seed, fi + 3.0));
    vec2 sz = uprightCoord(q, foot, d, W + 0.012);
    float half_ = 0.075 * (1.0 - clamp((sz.x - (len - 0.1)) / 0.1, 0.0, 1.0) * 0.999);
    float across = abs(d.x);
    float board = min((half_ - abs(sz.y - zc)) * LEAN, min((sz.x + 0.07) * across, (len - sz.x) * across));
    take(o, board, sz.y + 0.03, M_WOOD, 0.45 + 0.3 * hash12(vec2(fi, seed + 4.0)));
    if (board <= 0.0 || o.mat != M_WOOD) continue;
    // letras: cada casa sorteia um traço em pé, um deitado (em cima, no meio ou embaixo) e às vezes um inclinado
    float cell = floor(sz.x / 0.045);
    vec2 f = vec2(fract(sz.x / 0.045) - 0.5, (sz.y - zc) / 0.055);
    vec3 pickL = vec3(hash12(vec2(cell + fi * 31.0, seed)), hash12(vec2(seed, cell + fi * 17.0)), hash12(vec2(cell, seed + fi)));
    bool strokeV = abs(f.x - (pickL.x - 0.5) * 0.5) < 0.1 && abs(f.y) < 0.45;
    bool strokeH = abs(f.y - (floor(pickL.y * 3.0) - 1.0) * 0.4) < 0.09 && abs(f.x) < 0.32;
    bool strokeD = pickL.z < 0.4 && abs(f.x - f.y * 0.6) < 0.1 && abs(f.y) < 0.45;
    bool letter = pickL.z > 0.15 && (strokeV || strokeH || strokeD);
    if (sz.x > 0.09 && sz.x < len - 0.12 && letter) { o.mat = M_DARK; o.tone = 0.05; o.edge = 0.0; }
    // prego perto do poste
    if (length(vec2((sz.x - 0.03) * across, (sz.y - zc) * LEAN)) < 0.009) { o.mat = M_IRON; o.tone = 0.5; }
  }
  return o;
}

// Saco de dormir: estendido (cobertor com faixa no pé, a cabeceira dobrada mostrando o forro, travesseiro de pano
// enrolado) ou enrolado e amarrado com duas correias, uma vez em cada três.
Hit bedroll(vec2 q, float seed) {
  Hit o = none();
  float colA = pick4(hash12(vec2(seed, 1.0)), P_RED, P_BLUE, P_GREEN, P_BROWN);
  float colB = pick4(hash12(vec2(seed, 2.0)), P_WHITE, P_DARK, P_YELLOW, P_WHITE);
  vec2 p = rotv(q, (hash12(vec2(seed, 3.0)) - 0.5) * 0.4);
  if (hash12(vec2(seed, 4.0)) < 0.33) {
    float R = 0.12, L = 0.34;
    float body = min(R - abs(p.y), L - abs(p.x));
    float ay = clamp(p.y / R, -1.0, 1.0);
    float h = 0.03 + 0.2 * sqrt(1.0 - ay * ay);
    take(o, body, h, M_PAINT, abs(abs(p.y) - R * 0.6) < R * 0.1 ? colB : colA);
    if (body > 0.0 && abs(p.x) > L - 0.035) o.edge = min(o.edge, abs(fract(p.y / R * 2.5) - 0.5) * 0.02);
    for (int k = 0; k < 2 + uNoUnroll; k++) {
      float x = k == 0 ? -0.19 : 0.19;
      take(o, min(body + 0.012, 0.024 - abs(p.x - x)), h + 0.012, M_PAINT, P_LEATHER);
      take(o, min(0.02 - abs(p.x - x), 0.025 - abs(p.y + R * 0.5)), h + 0.02, M_PAINT, P_STEEL);
    }
  } else {
    float W = 0.25, L = 0.52;
    float wrinkle = 0.008 * sin(p.x * 30.0 + vnoise(p * 6.0 + seed) * 5.0);
    float blanket = sdRound(p, vec2(W, L), 0.04) + wrinkle * 0.5;
    // canto do pé virado: o forro aparece num triângulo
    float foldLine = (L - p.y) + 0.9 * (W - p.x) - 0.3;
    bool lining = foldLine < 0.0;
    bool band = abs(p.y - (L - 0.09)) < 0.025;
    take(o, blanket, 0.04 + wrinkle + (lining ? 0.03 : 0.0), lining ? M_CLOTH : M_PAINT, lining ? 0.78 : (band ? colB : colA));
    // costura do acolchoado: faixas de través
    float quilt = abs(fract((p.y + L) / 0.17) - 0.5) * 0.17;
    if (blanket > 0.0 && !lining && !band && quilt > 0.08) o.edge = min(o.edge, 0.085 - quilt);
    if (blanket > 0.0 && abs(foldLine) < 0.006) o.edge = 0.0;
    takeRound(o, sdEllipse(p - vec2(0.0, -L + 0.05), vec2(0.2, 0.065)), 0.08, 0.05, 0.05, M_CLOTH, 0.45);
  }
  return o;
}

// --- masmorra ------------------------------------------------------------------------------------------------------

// Corrente: elos alternando deitado (anel visto de cima) e em pé (barrinha), numa curva caída para o lado (\`sag\`).
void chainAt(inout Hit o, vec2 q, vec2 a, vec2 b, float sag, float base) {
  vec2 d = b - a;
  float L = length(d);
  vec2 dir = d / L, side = vec2(-dir.y, dir.x);
  float along = dot(q - a, dir);
  float t = clamp(along / L, 0.0, 1.0);
  float v = dot(q - a, side) - sag * sin(3.14159 * t);
  float link = 0.085;
  float k = floor(along / link);
  float fu = (fract(along / link) - 0.5) * link;
  bool flat_ = mod(k, 2.0) < 1.0;
  float sd = flat_ ? 0.012 - abs(length(vec2(fu, v) / vec2(1.0, 0.65)) - 0.034) : min(0.011 - abs(v), 0.05 - abs(fu));
  sd = min(sd, min(along + 0.02, L + 0.02 - along));
  take(o, sd, base + (flat_ ? 0.012 : 0.022), M_IRON, 0.55);
}
// Grilhão: argola grossa aberta (em C), com a dobradiça.
void manacleAt(inout Hit o, vec2 q, vec2 c, float ang) {
  vec2 p = rotv(q - c, ang);
  float r = length(p);
  // a abertura do C fica em -x (cos do ângulo abaixo de -0,85)
  takeRound(o, min(0.028 - abs(r - 0.09), p.x / max(r, 1e-4) + 0.85), 0.015, 0.04, 0.028, M_IRON, 0.5);
  take(o, 0.03 - length(p - vec2(0.0, 0.09)), 0.07, M_IRON, 0.7);
}
// Corrente e grilhões: chapa de ferro com argola (o lado da parede, em -x), uma ou duas correntes caídas até os
// grilhões abertos no chão.
Hit shackles(vec2 q, float seed) {
  Hit o = none();
  int n = 1 + int(hash12(vec2(seed, 1.0)) * 2.0);
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    if (i >= n) break;
    float fi = float(i);
    vec2 end = vec2(0.28 + 0.12 * hash12(vec2(seed, fi + 2.0)), (n == 1 ? 0.0 : (fi - 0.5) * 0.44) + (hash12(vec2(fi, seed + 3.0)) - 0.5) * 0.12);
    chainAt(o, q, vec2(-0.5, 0.0), end - normalize(end - vec2(-0.5, 0.0)) * 0.1, (hash12(vec2(seed, fi + 4.0)) - 0.5) * 0.16, 0.0);
    manacleAt(o, q, end, atan(end.y, end.x + 0.5) + 3.14159 + (hash12(vec2(fi, seed + 5.0)) - 0.5) * 0.8);
  }
  float plate = sdRound(q - vec2(-0.6, 0.0), vec2(0.06, 0.11), 0.015);
  take(o, plate, 0.07, M_IRON, 0.4);
  for (int k = 0; k < 4 + uNoUnroll; k++) {
    vec2 rv = vec2(-0.6, 0.0) + vec2(k % 2 == 0 ? -0.03 : 0.03, k < 2 ? -0.075 : 0.075);
    take(o, 0.011 - length(q - rv), 0.085, M_IRON, 0.7);
  }
  take(o, 0.017 - abs(length(q - vec2(-0.5, 0.0)) - 0.045), 0.09, M_IRON, 0.6);
  return o;
}

// Gaiola: redonda, em cúpula: doze barras do aro de baixo até a argola de cima (de cima, raios que sobem para o meio),
// um aro no meio, chão de tábuas com palha e às vezes ossos de quem ficou lá.
// Gaiola redonda, um pouco de lado (LEAN): parede de barras em pé até o aro do meio e uma cúpula até a argola de cima;
// as barras da frente passam na frente do chão de tábuas (com palha e às vezes ossos de quem ficou lá) e das barras de
// trás. Cadeado na portinhola da frente.
Hit cage(vec2 q, float seed) {
  Hit o = none();
  const float R = 0.38, HW = 0.55, HT = 0.85;
  // o pé fica abaixo do centro, para a gaiola (que sobe na tela) caber na casa
  vec2 base = vec2(0.0, 0.12);
  vec2 p = q - base;
  // barras: em pé (do aro de baixo ao do meio), depois a cúpula em dois trechos até o topo
  for (int i = 0; i < 14 + uNoUnroll; i++) {
    float ang = (float(i) + 0.5) / 14.0 * TAU;
    vec2 dir = vec2(cos(ang), sin(ang));
    vec2 a0 = dir * R, a1 = a0 - vec2(0.0, HW * LEAN);
    vec2 a2 = dir * R * 0.72 - vec2(0.0, (HW + (HT - HW) * 0.7) * LEAN);
    vec2 a3 = vec2(0.0, -HT * LEAN);
    uprightBar(o, p, a0, a1, 0.03, HW, 0.016, M_IRON, 0.5);
    uprightBar(o, p, a1, a2, HW, HW + (HT - HW) * 0.7, 0.016, M_IRON, 0.5);
    uprightBar(o, p, a2, a3, HW + (HT - HW) * 0.7, HT, 0.016, M_IRON, 0.5);
  }
  // aros: o de baixo (uma cinta), o do meio e a argola do topo; a metade da frente de cada um é a mais perto
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float z = i == 0 ? 0.05 : HW;
    vec2 c = vec2(0.0, -z * LEAN);
    float ring = (i == 0 ? 0.028 : 0.018) - abs(length(p - c) - R);
    take(o, ring, z + 0.02 + 0.02 * clamp((p.y - c.y) / R, 0.0, 1.0), M_IRON, 0.6);
  }
  take(o, 0.018 - abs(length(p - vec2(0.0, -HT * LEAN)) - 0.05), HT + 0.02, M_IRON, 0.7);
  // argola de pendurar, em pé no topo
  take(o, 0.013 - abs(length((p - vec2(0.0, -HT * LEAN - 0.07)) / vec2(1.0, 1.3)) - 0.045), HT + 0.08, M_IRON, 0.75);
  // cadeado da portinhola, na frente, na altura do meio
  vec2 lockAt = vec2(0.0, R - 0.3 * LEAN);
  take(o, sdRound(p - lockAt, vec2(0.028, 0.034), 0.008), 0.34, M_PAINT, P_COPPER);
  take(o, 0.007 - abs(length((p - lockAt - vec2(0.0, -0.04)) / vec2(1.0, 1.2)) - 0.02), 0.33, M_PAINT, P_COPPER);
  // chão: o disco de tábuas na altura do pé, com a palha e os ossos por cima
  q = p + vec2(0.0, 0.02);
  float r = length(q);
  float row = (q.y + R) / 0.09;
  take(o, R - 0.01 - r, 0.04, M_WOOD, 0.05 + 0.3 * hash12(vec2(seed, floor(row))));
  if (r < R - 0.01 && o.mat == M_WOOD && o.h == 0.04) o.edge = min(o.edge, min(fract(row), 1.0 - fract(row)) * 0.09);
  float straw = fbm(q * 7.0 + seed) - 0.5;
  float strands = abs(fract(dot(q, vec2(0.8, -0.6)) * 50.0 + vnoise(q * 18.0) * 2.0) - 0.5);
  take(o, min(R - 0.03 - r, straw * 0.2), 0.05 + 0.004 * strands, M_CLOTH, 0.95);
  if (hash12(vec2(seed, 1.0)) < 0.5) {
    for (int i = 0; i < 3 + uNoUnroll; i++) {
      float fi = float(i);
      vec2 b0 = (hash22(vec2(seed, fi + 2.0)) - 0.5) * 0.4;
      float ang = hash12(vec2(fi, seed + 3.0)) * TAU;
      float bone = boneSd(q, b0, b0 + vec2(cos(ang), sin(ang)) * 0.2, 0.04);
      take(o, bone, 0.07 + 0.04 * sqrt(clamp(bone / 0.025, 0.0, 1.0)), M_BONE, 0.5);
    }
  }
  return o;
}

// Moeda vista de cima: o disco e o relevo (um anel por dentro).
void coinAt(inout Hit o, vec2 q, vec2 c, float rad, float h, float tone) {
  float d = length(q - c);
  take(o, rad - d, h, M_PAINT, tone);
  if (rad - d > 0.0 && o.h == h) o.edge = min(o.edge, abs(d - rad * 0.7) + 0.0015);
}
// Coluna de moedas em pé, um pouco de lado (LEAN): o topo é a moeda de cima (com o relevo), o lado mostra a borda de
// cada moeda (uma linha a cada espessura).
void coinStackAt(inout Hit o, vec2 q, vec2 c, float rad, float H, float tone) {
  vec2 p = q - c;
  float half_ = sqrt(max(rad * rad - p.x * p.x, 0.0));
  float zFront = (half_ - p.y) / LEAN;
  float topDist = length(vec2(p.x, p.y + H * LEAN));
  float sd = max(rad - topDist, min(rad - abs(p.x), min(half_ - p.y, p.y + H * LEAN)));
  float z = min(zFront, H);
  take(o, sd, max(z, 0.0), M_PAINT, tone);
  if (sd <= 0.0 || o.h != max(z, 0.0)) return;
  if (zFront >= H) o.edge = min(o.edge, abs(topDist - rad * 0.7) + 0.0015);
  else {
    float layer = z / 0.022;
    o.edge = min(o.edge, min(fract(layer), 1.0 - fract(layer)) * 0.022 * LEAN + 0.0008);
  }
}
// Pilha de moedas: moedas soltas (ouro, cobre e prata), duas a quatro colunas um pouco desalinhadas (a de baixo
// aparece em meia-lua) e, às vezes, uma pedra preciosa lapidada.
Hit coins(vec2 q, float seed) {
  Hit o = none();
  for (int i = 0; i < 12 + uNoUnroll; i++) {
    float fi = float(i);
    vec2 h2 = hash22(vec2(seed, fi + 1.0));
    vec2 c = vec2(cos(h2.y * TAU), sin(h2.y * TAU)) * (0.3 + 0.16 * h2.x);
    float ht = hash12(vec2(fi, seed + 2.0));
    coinAt(o, q, c, 0.045 + 0.01 * hash12(vec2(seed, fi + 30.0)), 0.006 + 0.0015 * fi, ht < 0.6 ? P_GOLD : ht < 0.8 ? P_COPPER : P_STEEL);
  }
  // o monte: moedas amontoadas (uma por célula), mais alto no meio
  vec2 hc = (hash22(vec2(seed, 11.0)) - 0.5) * 0.12;
  vec2 hp = (q - hc) * vec2(1.0, 1.2);
  float hr = length(hp);
  vec2 hdir = hr > 0.0 ? hp / hr : vec2(1.0, 0.0);
  float heapEdge = 0.3 * (1.0 + 0.35 * (fbm(hdir * 1.5 + seed) - 0.5));
  float heap = heapEdge - hr;
  if (heap > -0.05) {
    vec2 cc; vec3 v = voronoi(q * 11.0 + seed, cc);
    float rise = 0.3 * clamp(1.0 - (hr / heapEdge) * (hr / heapEdge), 0.0, 1.0);
    // cada moeda de cima está inclinada para um lado (vira uma elipse, e a luz e o brilho mudam de uma para outra)
    vec2 tiltDir = normalize(hash22(vec2(v.z * 37.0, seed)) - 0.5 + 1e-4);
    float tilt = 0.15 + 0.45 * fract(v.z * 7.3);
    float along = dot(cc, tiltDir);
    float coinR = length(cc + tiltDir * along * (1.0 / cos(tilt) - 1.0));
    float coin = 0.47 - coinR;
    bool copper = fract(v.z * 13.0) < 0.15;
    // entre as moedas de cima aparecem as de baixo (mais baixas, sem contorno próprio)
    take(o, heap, 0.005 + rise * 0.92, M_PAINT, P_GOLD);
    if (coin > 0.0) {
      take(o, min(heap, coin / 11.0), 0.016 + rise + along / 11.0 * tan(tilt), M_PAINT, copper ? P_COPPER : P_GOLD);
      if (heap > 0.0) o.edge = min(o.edge, max(abs(coinR - 0.33) / 11.0, 0.0008));
    }
  }
  int stacks = 2 + int(hash12(vec2(seed, 3.0)) * 3.0);
  for (int i = 0; i < 4 + uNoUnroll; i++) {
    if (i >= stacks) break;
    float fi = float(i);
    float a = (fi + hash12(vec2(seed, fi + 40.0)) * 0.6) / float(stacks) * TAU;
    vec2 c = vec2(cos(a), sin(a)) * (0.3 + 0.06 * hash12(vec2(fi, seed + 41.0))) + vec2(0.0, 0.08);
    float n = 4.0 + floor(hash12(vec2(fi, seed + 5.0)) * 7.0);
    coinStackAt(o, q, c, 0.058, 0.022 * n, hash12(vec2(fi, seed + 7.0)) < 0.25 ? P_STEEL : P_GOLD);
  }
  if (hash12(vec2(seed, 7.0)) < 0.5) {
    vec2 p = q - (hash22(vec2(seed, 8.0)) - 0.5) * 0.35;
    float a = atan(p.y, p.x);
    float hexd = length(p) * cos(mod(a + 0.2, TAU / 6.0) - TAU / 12.0);
    take(o, 0.06 - hexd, 0.27 - 0.9 * max(hexd - 0.028, 0.0), M_PAINT, pick4(hash12(vec2(seed, 9.0)), P_RED, P_BLUE, P_GREEN, P_PURPLE));
    if (0.06 - hexd > 0.0 && o.h > 0.22) o.edge = min(o.edge, abs(hexd - 0.028) + 0.002);
  }
  return o;
}

// Raio do vaso na altura t (0 = pé, 1 = boca), em frações do bojo: pé, barriga, ombro, pescoço estreito e boca aberta.
float vesselProfile(float t) {
  if (t < 0.82) return 0.42 + 0.58 * sin(3.14159 * pow(t / 0.82, 0.8));
  return 0.42 + 0.7 * (t - 0.82);
}
// Vaso em pé, um pouco de lado (LEAN): sólido de revolução achado descendo da boca até o pé pelo raio de visão (o
// primeiro ponto dentro é o da frente); a faixa pintada contorna a barriga, a boca é um anel com o escuro de dentro e as
// alças ficam dos lados.
void vesselAt(inout Hit o, vec2 q, vec2 c, float R, float H, float tone, float handles, float ang) {
  vec2 p = q - c;
  float best = -1.0, zHit = -1.0, zOut = H;
  for (int k = 0; k < 24 + uNoUnroll; k++) {
    float z = H * (1.0 - float(k) / 23.0);
    float inside = R * vesselProfile(z / H) - length(vec2(p.x, p.y + z * LEAN));
    best = max(best, inside);
    if (inside > 0.0) { zHit = z; break; }
    zOut = z;
  }
  if (zHit >= 0.0) {
    // acerta a altura entre o último ponto fora e o primeiro dentro
    float lo = zHit, hi = zOut;
    for (int k = 0; k < 5 + uNoUnroll; k++) {
      float mid = (lo + hi) * 0.5;
      if (R * vesselProfile(mid / H) - length(vec2(p.x, p.y + mid * LEAN)) > 0.0) lo = mid; else hi = mid;
    }
    zHit = lo;
  }
  float hTop = zHit >= H - 1e-4 ? H : zHit;
  take(o, best, max(hTop, 0.0), M_PAINT, tone);
  if (best > 0.0 && o.h == max(hTop, 0.0)) {
    float t = zHit / H;
    float band = min(abs(t - 0.6), abs(t - 0.7));
    if (t > 0.6 && t < 0.7) { o.tone = P_DARK; o.edge = min(o.edge, band * H * LEAN); }
    else if (band * H * LEAN < 0.004) o.edge = min(o.edge, band * H * LEAN);
    // boca: o anel da borda e o escuro de dentro
    float mouth = length(vec2(p.x, p.y + H * LEAN));
    if (zHit >= H - 1e-4 && mouth < R * vesselProfile(1.0) - 0.018) { o.mat = M_DARK; o.tone = 0.02; o.h = H - 0.04; o.edge = R * vesselProfile(1.0) - 0.018 - mouth; }
  }
  // alças: argolas em pé dos lados, na altura do ombro
  for (int k = 0; k < 2 + uNoUnroll; k++) {
    if (float(k) >= handles) break;
    float sx = k == 0 ? 1.0 : -1.0;
    float zh = H * 0.72;
    vec2 hc = vec2(sx * R * vesselProfile(0.72), -zh * LEAN);
    float arc = 0.016 - abs(length((p - hc) / vec2(1.0, 1.4)) - 0.05);
    take(o, min(arc, sx * (p.x - hc.x) + 0.005), zh, M_PAINT, tone);
  }
}
// Ânfora deitada: corpo comprido do pé (bico, -x) ao ombro largo, gargalo e boca em +x, duas alças no ombro.
void amphoraAt(inout Hit o, vec2 q, vec2 c, float ang, float tone) {
  vec2 p = rotv(q - c, ang);
  float t = clamp((p.x + 0.36) / 0.56, 0.0, 1.0);
  float w = 0.16 * sin(3.14159 * pow(t, 0.75)) + 0.015;
  float body = min(w - abs(p.y), min(p.x + 0.38, 0.22 - p.x));
  float ay = clamp(p.y / w, -1.0, 1.0);
  take(o, body, 0.04 + 0.28 * sqrt(1.0 - ay * ay), M_PAINT, tone);
  takeRound(o, min(0.05 - abs(p.y), min(p.x - 0.15, 0.34 - p.x)), 0.12, 0.06, 0.05, M_PAINT, tone);
  takeRound(o, min(0.066 - abs(p.y), min(p.x - 0.32, 0.37 - p.x)), 0.13, 0.06, 0.06, M_PAINT, tone);
  for (int k = 0; k < 2 + uNoUnroll; k++) {
    float sy = k == 0 ? 1.0 : -1.0;
    take(o, max(sdSegment(p, vec2(0.1, sy * 0.15), vec2(0.18, sy * 0.13), 0.016), sdSegment(p, vec2(0.18, sy * 0.13), vec2(0.26, sy * 0.06), 0.016)), 0.33, M_PAINT, tone);
  }
}
// Jarro e ânfora: um vaso grande de pé, às vezes um jarro menor, e uma ânfora deitada ou os cacos de uma quebrada.
// Barro cozido, às vezes vidrado (azul ou verde).
Hit pottery(vec2 q, float seed) {
  Hit o = none();
  float hg = hash12(vec2(seed, 1.0));
  float main_ = hg < 0.15 ? P_BLUE : hg < 0.28 ? P_GREEN : P_CLAY;
  vesselAt(o, q, vec2(-0.14, 0.2), 0.22, 0.52, main_, hash12(vec2(seed, 2.0)) < 0.5 ? 2.0 : 1.0, hash12(vec2(seed, 3.0)) * TAU);
  if (hash12(vec2(seed, 4.0)) < 0.7) vesselAt(o, q, vec2(0.24, 0.34), 0.14, 0.34, P_CLAY, 1.0, hash12(vec2(seed, 5.0)) * TAU);
  float h3 = hash12(vec2(seed, 6.0));
  if (h3 < 0.45) amphoraAt(o, q, vec2(0.12, -0.34), (hash12(vec2(seed, 7.0)) - 0.5) * 1.2, P_CLAY);
  else if (h3 < 0.8) {
    for (int i = 0; i < 5 + uNoUnroll; i++) {
      float fi = float(i);
      vec2 r = rotv(q - vec2(0.15, -0.3) - (hash22(vec2(seed, fi + 8.0)) - 0.5) * 0.3, hash12(vec2(fi, seed)) * TAU);
      float shard = min(0.022 - abs(length(r - vec2(0.0, -0.12)) - 0.12), 0.05 + 0.03 * hash12(vec2(seed, fi)) - abs(r.x));
      take(o, shard, 0.02 + 0.03 * clamp(1.0 + r.y / 0.05, 0.0, 1.0), M_PAINT, P_CLAY);
    }
  }
  return o;
}

// Tapeçaria rasgada no chão: pano bordado (fundo, barra escura com fio claro, losango no meio, motivos repetidos)
// com dobras, uma ponta rasgada em farpas, buracos, a franja na ponta inteira e um canto virado mostrando o avesso.
Hit tapestry(vec2 q, float seed) {
  Hit o = none();
  vec2 p = rotv(q, (hash12(vec2(seed, 1.0)) - 0.5) * 0.5);
  float field = pick4(hash12(vec2(seed, 2.0)), P_RED, P_BLUE, P_GREEN, P_PURPLE);
  float W = 0.72, H = 0.46;
  float torn = 0.12 * fbm(vec2(p.y * 5.0, seed)) + 0.035 * vnoise(vec2(p.y * 45.0, seed));
  float sd = min(H - abs(p.y), min(W + p.x, W - 0.05 - torn - p.x));
  sd = min(sd, (0.71 - fbm(p * 4.5 + seed * 3.0)) * 0.9);
  // pano amarrotado: ondas largas e dois ou três vincos marcados numa direção sorteada
  vec2 creaseDir = vec2(cos(seed * 2.3), sin(seed * 2.3));
  float crease = pow(1.0 - abs(sin(dot(p, creaseDir) * 4.5 + 2.0 * fbm(p * 2.0 + seed))), 4.0);
  float folds = 0.03 + 0.016 * sin(p.x * 9.0 + 2.0 * vnoise(p * 3.0 + seed)) + 0.008 * sin(p.y * 15.0 + p.x * 4.0) + 0.09 * crease;
  float inEdge = min(H - abs(p.y), min(W + p.x, W - p.x));
  bool border = inEdge < 0.09;
  bool borderLine = abs(inEdge - 0.09) < 0.012;
  float dia = abs(p.x + 0.05) * 0.75 + abs(p.y);
  bool medallion = (dia < 0.24 && dia > 0.2) || dia < 0.11;
  vec2 m = fract(p * 6.0 + 0.5) - 0.5;
  bool motif = !border && abs(m.x) + abs(m.y) < 0.12 && dia > 0.3;
  take(o, sd, folds, M_PAINT, borderLine || medallion || motif ? P_YELLOW : border ? P_DARK : field);
  if (sd > 0.0 && p.x + p.y < -(W + H) + 0.36) { o.mat = M_CLOTH; o.tone = 0.42; o.h += 0.02; o.edge = min(o.edge, abs(p.x + p.y + W + H - 0.36)); }
  take(o, min(0.006 - abs(fract(p.y * 32.0) - 0.5) / 32.0, min(min(p.x + W + 0.07, -W + 0.01 - p.x), H - 0.02 - abs(p.y))), 0.012, M_CLOTH, 0.7);
  return o;
}
`;

// Chamada de cada tipo (como SHAPE_CALL no app).
OBJETOS_2_18.SHAPE_CALL = {
  campfireOut: "campfireOut(q, seed)", cartTipped: "cartTipped(q, seed)", barrelBroken: "barrelBroken(q, seed)",
  crateBroken: "crateBroken(q, seed)", fence: "fence(q, seed)", signpost: "signpost(q, seed)", bedroll: "bedroll(q, seed)",
  shackles: "shackles(q, seed)", cage: "cage(q, seed)", coins: "coins(q, seed)", pottery: "pottery(q, seed)",
  tapestry: "tapestry(q, seed)",
  rowboat: "rowboat(q, seed)", sailboat: "sailboat(q, seed)", wreckage: "wreckage(q, seed)",
  skeleton: "skeleton(q, seed)",
  sword: "sword(q, seed)", axe: "axe(q, seed)", spear: "spear(q, seed)",
  shield: "shield(q, seed)", arrows: "arrows(q, seed)", blood: "blood(q, seed)",
};
