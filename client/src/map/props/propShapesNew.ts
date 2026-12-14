/**
 * Formas dos objetos da 2.18 (B-28), vindas sem reescrever da página aprovada (docs/design/objetos-2-18-teste.html,
 * GLSL em docs/design/objetos-2-18-glsl.js): os ajudantes comuns dos dois lotes (peça arredondada, mancha, objetos em
 * pé desenhados um pouco de lado) e o lote A (na água e restos de batalha). Precisa de PROP_SHAPE_LIBRARY antes.
 */
export const PROP_SHAPE_HELPERS_2_18 = `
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

/** Lote A: barco a remo, barco com vela, destroços, esqueleto, espada, machado, lança, escudo, flechas e sangue. */
export const PROP_SHAPES_LOT_A = `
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

// Flecha cravada: entra no chão em 'at' e sobe íngreme para 'dir' ('len' é o comprimento visto de cima; a ponta de
// cima fica a 'len × rise' do chão). Vista de cima, a flecha em pé fica curta: o que diz "cravada" é a haste engrossando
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

// Osso de esqueleto: nós nas duas pontas e seção redonda (a receita de 'bones', 2.16).
void skelBone(inout Hit o, vec2 p, vec2 a, vec2 b, float w, float base) {
  float bone = boneSd(p, a, b, w);
  take(o, bone, base + 0.05 * sqrt(clamp(bone / (w * 0.6), 0.0, 1.0)), M_BONE, 0.45 + 0.2 * hash12(a * 13.0));
}

// Esqueleto inteiro de barriga para cima: crânio virado para o corpo, espinha, costelas, bacia, braços e pernas na pose
// sorteada, mãos e pés em ossinhos; às vezes um antebraço fora do lugar.
Hit skeleton(vec2 q, float seed) {
  Hit o = none();
  vec2 p = rotv(q, (hash12(vec2(seed, 1.0)) - 0.5) * 0.3);
  // crânio (o mesmo de 'bones'): a caixa para cima, o queixo para o peito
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
