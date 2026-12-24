// GLSL dos objetos da cidade (B-68): chafariz e varal. Escrito no formato do app (client/src/map/props/propShapes.ts e
// propShader.ts: `Hit`, `take`, materiais M_*) e usando os ajudantes da 2.18 (objetos-2-18-glsl.js: takeRound, tintas
// P_*), da taverna (objetos-taverna-glsl.js: takeBox, takeCylinder, won, onFace, roll), e a haste dos portões
// (objetos-portoes-glsl.js: stemSpan, puff), para passar sem reescrever.
//
// Os dois são desenhados um pouco de lado, com a subida em uLeanVec. `stemSpan` e `puff` vêm repetidos aqui porque cada
// lote leva só o seu GLSL.
window.OBJETOS_CIDADE = {};

OBJETOS_CIDADE.SHAPES = `
// --- cidade (B-68) -------------------------------------------------------------------------------------------------

// Haste que afina: de A (altura zA, raio wA) a B (altura zB, raio wB), A e B no chão do objeto.
float stemSpan(inout Hit o, vec2 q, vec2 a, vec2 b, float zA, float zB, float wA, float wB, int mat, float tone) {
  vec2 from = a + uLeanVec * zA, ab = b + uLeanVec * zB - from;
  float t = clamp(dot(q - from, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  float w = mix(wA, wB, t), sd = w - length(q - from - ab * t);
  takeRound(o, sd, mix(zA, zB, t), w * 0.7, w, mat, tone);
  return sd;
}
// Barriga de uma tira de pano (0 nas costuras, 1 no meio).
float puff(float f) { return sqrt(max(1.0 - (2.0 * f - 1.0) * (2.0 * f - 1.0), 0.0)); }

// Água clara (chafariz) e espuma: tons altos de M_WATER, que no shader têm cor própria (a do poço continua escura).
const float WATER_CLEAR = 14.0 / 15.0, WATER_FOAM = 1.0;
// Fio de água caindo de A a B: fita quase chata (não é um cano), desfiada, com falhas.
void streamAt(inout Hit o, vec2 q, vec2 a, vec2 b, float zA, float zB, float wA, float wB, float seed) {
  vec2 from = a + uLeanVec * zA, ab = b + uLeanVec * zB - from;
  float len = max(length(ab), 1e-4), along = dot(q - from, ab) / (len * len), across = (ab.x * (q.y - from.y) - ab.y * (q.x - from.x)) / len;
  float t = clamp(along, 0.0, 1.0);
  float frayed = (vnoise(vec2(across * 60.0, t * len * 9.0) + seed) - 0.5) * 0.026;
  float sd = mix(wA, wB, t) + frayed - length(q - from - ab * t);
  // achatada: com a altura de verdade a fita é uma ladeira a pique e sai cinza de sombra
  float h = 0.5 + 0.57 * mix(zA, zB, t);
  take(o, sd, h, M_WATER, vnoise(vec2(across * 85.0, t * len * 7.0) + seed * 1.7) > 0.3 ? WATER_FOAM : WATER_CLEAR);
  if (sd > 0.0 && o.h == h) o.edge = 0.1;
}

// Pedras de um anel: junta radial (e a altura e o tom de cada pedra). a = volta em partes, r = raio.
void ringBlocks(inout Hit o, vec2 g, float count, float seed, float baseTone) {
  float u = atan(g.y, g.x) / TAU * count + seed, k = mod(floor(u), count), f = fract(u);
  float seam = min(f, 1.0 - f) * length(g) * TAU / count;
  o.tone = clamp(baseTone + 0.5 * (hash12(vec2(k, seed)) - 0.5), 0.0, 1.0);
  o.edge = min(o.edge, seam);
  o.h += 0.02 * sqrt(clamp(seam / 0.09, 0.0, 1.0)) + 0.012 * hash12(vec2(seed, k));
}

// Bacia redonda com água: a parede de pedra de z0 a z1, a borda de ri a r e a água em zw, com a parede de dentro à vista
// do outro lado. Devolve quanto o ponto está para dentro da água (negativo fora), e em w o ponto dela no chão.
float basinAt(inout Hit o, vec2 q, float r, float ri, float z0, float z1, float zw, int mat, float tone, float count, float seed, out vec2 w) {
  vec2 g;
  float inside = -1.0;
  w = q - uLeanVec * zw;
  vec4 wall = takeCylinder(o, q, vec2(0.0), r, z0, z1, mat, tone, g);
  if (won(o, wall, mat)) {
    if (onFace(wall, 0.0)) {
      float hole = ri - length(g);
      if (hole > 0.0) {
        inside = ri - length(w);
        if (inside > 0.0) { o.h = zw + 0.01 * vnoise(w * 9.0 + seed); o.mat = M_WATER; o.tone = WATER_CLEAR; o.edge = 0.2; }
        else { o.h = mix(z1, zw, clamp(hole / 0.1, 0.0, 1.0)); o.tone = tone * 0.4; o.edge = min(hole, -inside); }
      } else {
        o.edge = min(o.edge, -hole);
        float crown = min(-hole, r - length(g)) / max((r - ri) * 0.5, 1e-3);
        o.h += 0.03 * sqrt(clamp(crown, 0.0, 1.0));
        ringBlocks(o, g, count, seed, tone);
      }
    } else ringBlocks(o, g, count, seed + 3.0, tone * 0.8);
  }
  return inside;
}

// Chafariz: degrau, bacia de blocos com água, coluna e taça de onde a água cai em fios. A semente escolhe o que há no
// alto (pinha, urna ou bola dourada), os fios de água, as moedas no fundo e o musgo.
Hit fountain(vec2 q, float seed) {
  Hit o = none();
  const float RI = 0.96, ZW = 0.31, CUP = 0.5, Z_CUP = 1.2;
  vec2 g, w, wc;
  float jets = 5.0 + floor(roll(seed, 1.0) * 3.0), spin = roll(seed, 2.0) * TAU;
  vec4 tread = takeCylinder(o, q, vec2(0.0), 1.36, 0.0, 0.12, M_STONE, 0.6, g);
  if (won(o, tread, M_STONE)) ringBlocks(o, g, 18.0, seed + 7.0, 0.6);
  float pool = basinAt(o, q, 1.15, RI, 0.12, 0.45, ZW, M_CUT, 0.85, 14.0, seed, w);
  if (pool > 0.0) {
    // moedas no fundo, e a água crespa em volta de onde cada fio cai
    vec2 toCenter;
    vec3 coin = voronoi(w * 7.0 + seed, toCenter);
    if (coin.z > 0.8 && coin.x < 0.2) { o.mat = M_PAINT; o.tone = P_GOLD; o.edge = (0.2 - coin.x) / 7.0; }
    // só o fio mais perto conta: a volta dobrada em partes iguais, sem laço
    float slice = TAU / jets, turn = spin + slice * floor((atan(w.y, w.x) - spin) / slice + 0.5);
    float d = length(w - vec2(cos(turn), sin(turn)) * 0.74);
    float foam = 0.05 + 0.06 * vnoise(w * 24.0 + seed) - d;
    if (foam > 0.0) { o.mat = M_WATER; o.tone = WATER_FOAM; o.h = ZW + 0.02 * sqrt(foam / 0.1); o.edge = 0.1; }
    else if (d < 0.3 && o.mat == M_WATER) {
      float ring = sin(d * 62.0);
      o.h += 0.014 * ring * (1.0 - d / 0.3);
      if (ring > 0.86 && vnoise(w * 11.0 + seed) > 0.42) o.tone = WATER_FOAM;
    }
  }
  // a coluna: base, fuste e colar
  vec4 foot = takeCylinder(o, q, vec2(0.0), 0.27, ZW, 0.5, M_CUT, 0.45, g);
  if (won(o, foot, M_CUT) && onFace(foot, 0.0)) o.h += 0.04 * sqrt(clamp(foot.z / 0.1, 0.0, 1.0));
  vec4 shaft = takeCylinder(o, q, vec2(0.0), 0.15, 0.5, 1.02, M_CUT, 0.65, g);
  if (won(o, shaft, M_CUT) && onFace(shaft, 2.0)) {
    float flute = fract(atan(g.y, g.x) / TAU * 14.0);
    o.h += 0.02 * puff(flute);
    o.edge = min(o.edge, min(flute, 1.0 - flute) * 0.067);
  }
  // a taça, que abre em dois passos, com água em cima
  takeCylinder(o, q, vec2(0.0), 0.3, 0.98, 1.08, M_CUT, 0.4, g);
  basinAt(o, q, CUP, CUP - 0.09, 1.06, Z_CUP, Z_CUP - 0.05, M_CUT, 0.75, 8.0, seed + 11.0, wc);
  // os fios de água, da beira da taça até a bacia, em arco
  for (int i = 0; i < 8 + uNoUnroll; i++) {
    if (float(i) >= jets) continue;
    float turn = spin + float(i) * TAU / jets;
    vec2 dir = vec2(cos(turn), sin(turn));
    streamAt(o, q, dir * (CUP - 0.07), dir * (CUP + 0.08), Z_CUP + 0.03, Z_CUP - 0.08, 0.06, 0.05, seed + float(i));
    streamAt(o, q, dir * (CUP + 0.08), dir * 0.68, Z_CUP - 0.08, 0.78, 0.05, 0.04, seed + float(i));
    streamAt(o, q, dir * 0.68, dir * 0.74, 0.78, ZW, 0.04, 0.055, seed + float(i));
  }
  // o alto
  takeCylinder(o, q, vec2(0.0), 0.12, Z_CUP - 0.05, 1.36, M_CUT, 0.6, g);
  float pick = roll(seed, 3.0);
  vec2 top = q - uLeanVec * 1.52;
  float r = length(top);
  if (pick < 0.4) {
    // pinha: gomos em espiral
    float cone = 0.17 - length(top * vec2(1.0, 0.85));
    float before = o.h;
    takeRound(o, cone, 1.46, 0.2, 0.17, M_CUT, 0.7);
    if (cone > 0.0 && o.h > before) {
      vec2 toCenter;
      vec3 v = voronoi(top * 17.0 + seed, toCenter);
      o.h += 0.03 * (1.0 - v.x); o.edge = min(cone, v.y / 17.0 + 0.002);
    }
  } else if (pick < 0.7) {
    takeRound(o, 0.16 - r, 1.46, 0.18, 0.16, M_PAINT, P_GOLD);
    stemSpan(o, q, vec2(0.0), vec2(0.0), 1.64, 1.84, 0.03, 0.006, M_PAINT, P_GOLD);
  } else {
    // urna de pedra
    takeRound(o, 0.17 - length(top * vec2(1.0, 0.9)), 1.44, 0.14, 0.17, M_CUT, 0.55);
    takeCylinder(o, q, vec2(0.0), 0.13, 1.62, 1.7, M_CUT, 0.85, g);
  }
  // musgo nas pedras de baixo
  if ((o.mat == M_STONE || o.mat == M_CUT) && o.h < 0.34) {
    float moss = fbm(q * 3.1 + seed * 3.0) - 0.62;
    if (moss > 0.0) { o.mat = M_GRASS; o.tone = 0.35; o.h += 0.02 * vnoise(q * 40.0); o.edge = 0.1; }
  }
  return o;
}

// Uma peça de roupa pendurada pela linha de cima (s.y = 0; para baixo é negativo). > 0 dentro.
float garment(vec2 s, float kind) {
  if (kind < 0.28) {
    // camisa: corpo, mangas abertas e o decote
    float shirt = max(sdBox(s + vec2(0.0, 0.32), vec2(0.13, 0.3)), sdSegment(vec2(abs(s.x), s.y), vec2(0.1, -0.08), vec2(0.215, -0.26), 0.05));
    return min(shirt, length(s) - 0.06);
  }
  if (kind < 0.5) {
    // calça: cós e duas pernas
    float legs = sdSegment(vec2(abs(s.x), s.y), vec2(0.06, -0.12), vec2(0.085, -0.68), 0.058);
    return max(legs, sdBox(s + vec2(0.0, 0.08), vec2(0.125, 0.08)));
  }
  if (kind < 0.72) {
    // vestido: cintura fina e saia aberta
    float half_ = s.y > -0.26 ? 0.12 - 0.12 * -s.y : 0.09 + 0.3 * (-s.y - 0.26);
    return min(min(half_ - abs(s.x), min(-s.y, s.y + 0.74)), length(s) - 0.055);
  }
  // lençol dobrado
  return sdBox(s + vec2(0.0, 0.34), vec2(0.22, 0.34));
}

// Varal: dois paus com travessa, a corda com barriga e a roupa pendurada; às vezes um cesto embaixo. A semente escolhe
// as peças e as cores.
Hit clothesline(vec2 q, float seed) {
  Hit o = none();
  const float X = 1.28, H = 1.5;
  vec2 g;
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float x = i == 0 ? -X : X;
    stemSpan(o, q, vec2(x, 0.0), vec2(x, 0.0), 0.0, H + 0.1, 0.055, 0.042, M_DARK, 0.75);
    stemSpan(o, q, vec2(x - sign(x) * 0.02, 0.3), vec2(x, 0.0), 0.0, 0.7, 0.036, 0.03, M_DARK, 0.6);
    stemSpan(o, q, vec2(x, -0.17), vec2(x, 0.17), H, H, 0.034, 0.034, M_WOOD, 0.8);
  }
  // a corda em seis pedaços, mais baixa no meio
  for (int i = 0; i < 6 + uNoUnroll; i++) {
    float a = -X + float(i) * X / 3.0, b = a + X / 3.0;
    stemSpan(o, q, vec2(a, 0.0), vec2(b, 0.0), H - 0.12 * (1.0 - a * a / (X * X)), H - 0.12 * (1.0 - b * b / (X * X)), 0.016, 0.016, M_CLOTH, 0.9);
  }
  // a largura da roupa segue a corda; com a corda quase na direção da subida a peça ficaria de quina e sumiria: ela torce
  // na corda, como com vento, até mostrar a face
  vec2 up = normalize(uLeanVec), across = vec2(-up.y, up.x), wide = vec2(1.0, 0.0);
  if (abs(up.y) < 0.86) wide = up * (up.x < 0.0 ? -0.51 : 0.51) + across * (across.x < 0.0 ? -0.86 : 0.86);
  float facing = wide.x * uLeanVec.y - wide.y * uLeanVec.x;
  for (int i = 0; i < 5 + uNoUnroll; i++) {
    float fi = float(i), kind = roll(seed, 10.0 + fi), pick = roll(seed, 20.0 + fi);
    if (roll(seed, 30.0 + fi) < 0.1) continue;
    float x = (fi - 2.0) * 0.475 + 0.04 * (pick - 0.5), top = H - 0.12 * (1.0 - x * x / (X * X)) + 0.01;
    // o ponto na peça: quanto ao longo da largura e a que altura
    vec2 d = q - vec2(x, 0.0);
    float along = (d.x * uLeanVec.y - d.y * uLeanVec.x) / facing, z = (wide.x * d.y - wide.y * d.x) / facing;
    vec2 s = vec2(along + 0.03 * sin((top - z) * 5.0 + seed + fi) * (top - z), z - top) / vec2(1.08, 1.24);
    float cloth = min(0.27 - abs(along), garment(s, kind)) * min(1.0, abs(facing) * 2.0);
    float fold = sin(s.x * 34.0 + 2.0 * sin(s.y * 5.0 + fi + seed));
    float hCloth = 0.86 + 0.42 * z + 0.026 * fold * clamp(-s.y * 2.5, 0.25, 1.0);
    float tone = pick < 0.34 ? P_WHITE : pick < 0.5 ? P_BLUE : pick < 0.64 ? P_RED : pick < 0.78 ? P_YELLOW : pick < 0.9 ? P_GREEN : P_CLAY;
    take(o, cloth, hCloth, M_PAINT, tone);
    if (cloth > 0.0 && o.h == hCloth) {
      o.edge = cloth;
      // barra de outra cor no lençol e no vestido
      if (kind >= 0.5 && s.y < -0.54 && s.y > -0.61) { o.tone = tone == P_WHITE ? P_BLUE : P_WHITE; o.edge = min(cloth, min(-0.54 - s.y, s.y + 0.61)); }
    }
    // os dois pregadores
    for (int j = 0; j < 2 + uNoUnroll; j++) {
      float side = kind >= 0.72 ? 0.17 : 0.09;
      vec2 at = vec2(x, 0.03) + wide * (j == 0 ? -side : side);
      stemSpan(o, q, at, at, top - 0.05, top + 0.05, 0.017, 0.017, M_WOOD, 1.0);
    }
  }
  if (roll(seed, 4.0) < 0.75) {
    // o cesto de vime com o resto da roupa
    vec2 c = vec2(0.75 * (roll(seed, 5.0) < 0.5 ? -1.0 : 1.0), 0.36);
    vec4 basket = takeCylinder(o, q, c, 0.21, 0.0, 0.24, M_WOOD, 0.95, g);
    if (won(o, basket, M_WOOD)) {
      if (onFace(basket, 0.0)) {
        float inner = 0.17 - length(g);
        if (inner > 0.0) {
          vec2 toCenter;
          vec3 v = voronoi(g * 8.0 + seed, toCenter);
          o.mat = M_PAINT; o.tone = v.z < 0.6 ? P_WHITE : v.z < 0.8 ? P_BLUE : P_RED;
          o.h += 0.02 + 0.09 * sqrt(inner / 0.17) + 0.03 * (1.0 - v.x);
          o.edge = min(inner, v.y / 8.0 + 0.003);
        }
      } else {
        vec2 weave = vec2(atan(g.y, g.x) * 5.0, basket.y * 22.0);
        float over = mod(floor(weave.x) + floor(weave.y), 2.0);
        o.h += 0.012 * over; o.tone = 0.7 + 0.3 * over;
        o.edge = min(o.edge, min(fract(weave.y), 1.0 - fract(weave.y)) * 0.045 + 0.002);
      }
    }
  }
  return o;
}
`;

OBJETOS_CIDADE.SHAPE_CALL = { fountain: "fountain(q, seed)", clothesline: "clothesline(q, seed)" };
