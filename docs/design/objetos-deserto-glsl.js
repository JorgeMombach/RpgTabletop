// GLSL dos objetos do deserto (B-68): cacto, arbusto seco e ossada grande. Escrito no formato do app
// (client/src/map/props/propShapes.ts e propShader.ts: `Hit`, `take`, materiais M_*) e usando os ajudantes da 2.18
// (objetos-2-18-glsl.js: takeRound, uprightBar, tintas P_*), para passar sem reescrever.
//
// O cacto e a ossada são desenhados um pouco de lado (LEAN): de cima, uma coluna é só um círculo e uma costela em arco,
// só um risco. A subida vem de uLeanVec (declarada nos ajudantes da 2.18 no app e nos da taverna na página), então servem
// para qualquer giro. O arbusto é visto de cima, como o arbusto verde.
window.OBJETOS_DESERTO = {};

OBJETOS_DESERTO.SHAPES = `
// --- deserto (B-68) ------------------------------------------------------------------------------------------------

// Coluna em pé de ponta redonda (raio r, do chão ou de z0 até o centro da ponta em zc), com o pé em c, vista um pouco de
// lado: o ponto da tela é seguido ao longo da subida até a superfície, no lado redondo ou na meia esfera da ponta.
// Devolve x = distância até o contorno, y = altura do ponto visto; em g, o ponto visto relativo ao eixo.
vec2 leanColumn(vec2 q, vec2 c, float r, float z0, float zc, out vec2 g) {
  vec2 L = uLeanVec, p = q - c;
  float l2 = dot(L, L);
  float sd = sdSegment(p, L * z0, L * zc, r);
  // ponta: esfera de centro em zc
  vec2 pc = p - L * zc;
  float along = dot(pc, L), a = 1.0 + l2;
  float disc = along * along - a * (dot(pc, pc) - r * r);
  float dz = disc > 0.0 ? (along + sqrt(disc)) / a : -1.0;
  float z = zc + dz;
  if (dz < 0.0) {
    // lado: o cilindro
    along = dot(p, L);
    disc = along * along - l2 * (dot(p, p) - r * r);
    z = clamp((along + sqrt(max(disc, 0.0))) / l2, z0, zc);
  }
  g = p - L * z;
  return vec2(sd, z);
}

// A pele do cacto numa coluna: gomos ao comprido (o vão mais escuro e fundo) e os espinhos claros, em tufos na crista.
void cactusColumn(inout Hit o, vec2 q, vec2 c, float r, float z0, float zc, float ribs, float seed) {
  vec2 g;
  vec2 column = leanColumn(q, c, r, z0, zc, g);
  float turn = atan(g.y, g.x) / TAU * ribs + seed * 0.37;
  float across = abs(fract(turn) - 0.5) * 2.0;  // 0 na crista, 1 no vão
  // perto do alto da ponta os gomos se juntam
  float open = smoothstep(0.1, 0.55, length(g) / r);
  float h = column.y - 0.045 * r / 0.17 * across * across * open;
  take(o, column.x, h, M_GRASS, clamp(0.86 - 0.62 * across * open, 0.0, 1.0));
  if (column.x <= 0.0 || o.h != h) return;
  // tufos de espinhos na crista, desencontrados de um gomo para o outro
  float step_ = 0.105;
  float up = column.y + length(g - normalize(g + 1e-6) * r) * 0.6;
  float along = fract(up / step_ + 0.5 * mod(floor(turn), 2.0)) - 0.5;
  vec2 tuft = vec2(across * 0.5 * TAU * max(length(g), 0.03) / ribs, along * step_ * 0.62);
  float spines = 0.017 - length(tuft);
  if (spines > 0.0 && open > 0.4) { o.mat = M_BONE; o.tone = 0.95; o.h += 0.012; }
}

// Flor de cacto: pétalas em volta de um miolo claro, na altura z.
void cactusFlower(inout Hit o, vec2 q, vec2 c, float z, float size, float seed, float tone) {
  vec2 p = q - c - uLeanVec * z;
  float a = atan(p.y, p.x) + seed, r = length(p);
  float petals = size * (0.72 + 0.28 * abs(cos(a * 3.5))) - r;
  takeRound(o, petals, z + 0.01, 0.03, size * 0.6, M_PAINT, tone);
  take(o, size * 0.28 - r, z + 0.055, M_PAINT, P_YELLOW);
}

// Cacto: seis em cada dez são altos (a coluna com um a três braços que saem de lado e sobem); os outros são baixos, uma
// touceira de bolas gomadas. Às vezes com flor.
Hit cactus(vec2 q, float seed) {
  Hit o = none();
  bool tall = hash12(vec2(seed * 0.713 + 3.1, seed * 0.193)) < 0.6;
  float flowerTone = hash12(vec2(seed, 9.0)) < 0.5 ? P_RED : P_PURPLE;
  // 0 = o tronco (ou a bola maior); 1 a 3 = braços; na touceira, 1 a 5 = as bolas em volta
  float height = 1.25 + 0.4 * hash12(vec2(seed, 1.0));
  float spin = hash12(vec2(seed, 2.0)) * TAU;
  int count = tall ? 2 + int(hash12(vec2(seed, 3.0)) * 2.99) : 4 + int(hash12(vec2(seed, 3.0)) * 2.99);
  for (int i = 0; i < 6 + uNoUnroll; i++) {
    if (i >= count) break;
    float fi = float(i);
    vec2 roll = hash22(vec2(seed + fi * 3.7, fi * 5.1 + 1.0));
    vec2 c = vec2(0.0);
    float r = 0.165, z0 = 0.0, zc = height, ribs = 13.0;
    if (tall && i > 0) {
      // braço: o cotovelo sai do tronco e a ponta sobe; cada um para um lado
      float a = spin + (fi - 1.0) * 2.35 + (roll.x - 0.5) * 0.7;
      float out_ = 0.33 + 0.07 * roll.y;
      r = 0.105; ribs = 9.0;
      z0 = 0.42 + 0.17 * fi * 0.6 + 0.16 * roll.x;
      zc = min(z0 + 0.3 + 0.3 * roll.y, height - 0.08);
      c = vec2(cos(a), sin(a)) * out_;
      vec2 from = uLeanVec * z0, to = c + uLeanVec * z0;
      float elbow = sdSegment(q, from, to, r);
      float body = z0 + r * sqrt(clamp(elbow / r * (2.0 - elbow / r), 0.0, 1.0));
      float groove = abs(fract((r - elbow) / r * 2.4) - 0.5) * 2.0;
      take(o, elbow, body - 0.012 * groove, M_GRASS, 0.75 - 0.4 * groove);
    } else if (!tall) {
      float a = spin + fi * 2.4;
      r = i == 0 ? 0.25 + 0.04 * roll.x : 0.12 + 0.08 * roll.x;
      c = i == 0 ? vec2(0.0) : vec2(cos(a), sin(a)) * (0.27 + 0.13 * roll.y);
      zc = r * (0.55 + 0.35 * roll.y); ribs = i == 0 ? 15.0 : 11.0;
    }
    cactusColumn(o, q, c, r, z0, zc, ribs, seed + fi * 1.9);
    if (hash12(vec2(seed + fi, 8.0)) < (tall ? 0.3 : 0.45)) cactusFlower(o, q, c, zc + r * 0.93, r * (tall ? 0.6 : 0.42), seed + fi, flowerTone);
  }
  return o;
}

// Arbusto seco: galhos finos que saem do pé em todas as direções, tortos, cada um se abrindo em raminhos; uma roda de
// baixo, comprida e escura, e uma de cima, mais curta, alta e clara (a cúpula que o vento arredonda). Sem folhas, com uma
// ou outra ponta de palha.
Hit dryBush(vec2 q, float seed) {
  Hit o = none();
  if (length(q) > 0.85) { o.sd = 0.62 - length(q); return o; }
  for (int i = 0; i < 17 + uNoUnroll; i++) {
    float fi = float(i);
    bool upper = i >= 10;
    vec2 roll = hash22(vec2(seed + fi * 1.7, fi * 3.3 + 2.0));
    float a = (upper ? (fi - 10.0) / 7.0 : fi / 10.0) * TAU + (roll.x - 0.5) * 0.55 + seed;
    float len = (upper ? 0.32 : 0.44) + 0.12 * roll.y;
    float rise = upper ? 0.34 : 0.17;
    // madeira morta, desbotada pelo sol (o tom de palha do pano)
    float tone = upper ? 0.92 : 0.62;
    float bend = (hash12(vec2(fi, seed)) - 0.5) * 0.9;
    vec2 at = vec2(0.0);
    float z = 0.05;
    // três trechos por galho, cada um torcendo um pouco; do fim de cada trecho sai um raminho
    for (int k = 0; k < 3 + uNoUnroll; k++) {
      float fk = float(k);
      float turn = a + bend * (fk - 0.5) + (hash12(vec2(fi + fk * 7.0, seed + 4.0)) - 0.5) * 0.7;
      vec2 next = at + vec2(cos(turn), sin(turn)) * len / 3.0;
      float zNext = 0.05 + rise * sin((fk + 1.0) / 3.0 * 2.2);
      float w = 0.034 - 0.006 * fk;
      vec2 ab = next - at;
      float t = clamp(dot(q - at, ab) / dot(ab, ab), 0.0, 1.0);
      float branch = w * (1.0 - 0.22 * t) - length(q - at - ab * t);
      takeRound(o, branch, mix(z, zNext, t), 0.03, w, M_CLOTH, min(tone + 0.2 * roll.x, 0.92));
      float side = hash12(vec2(fi * 2.0 + fk, seed + 6.0)) < 0.5 ? -1.0 : 1.0;
      for (int m = 0; m < 2 + uNoUnroll; m++) {
        float twigTurn = turn + side * (m == 0 ? 0.75 : -0.6);
        vec2 tip = next + vec2(cos(twigTurn), sin(twigTurn)) * (0.13 - 0.02 * fk) * (0.8 + 0.4 * roll.y);
        vec2 tw = tip - next;
        float u = clamp(dot(q - next, tw) / dot(tw, tw), 0.0, 1.0);
        float twig = 0.0155 * (1.0 - 0.45 * u) - length(q - next - tw * u);
        takeRound(o, twig, zNext + 0.03 * u, 0.016, 0.0155, M_CLOTH, min(tone + 0.2, 0.92));
        // ponta de palha
        if (k == 2 && m == 0 && roll.x < 0.45) takeRound(o, sdEllipse(rotv(q - tip, twigTurn), vec2(0.045, 0.02)), zNext + 0.03, 0.016, 0.02, M_CLOTH, 0.9);
      }
      at = next; z = zNext;
    }
  }
  // o pé: o nó de onde os galhos saem
  takeRound(o, 0.065 + 0.016 * (vnoise(q * 30.0 + seed) - 0.5) - length(q), 0.06, 0.07, 0.06, M_BARK, 0.3);
  return o;
}

// Trecho de osso em pé que afina: de A (altura zA, raio wA) a B (altura zB, raio wB), A e B no chão do objeto.
void boneSpan(inout Hit o, vec2 q, vec2 a, vec2 b, float zA, float zB, float wA, float wB, float tone) {
  vec2 from = a + uLeanVec * zA, ab = b + uLeanVec * zB - from;
  float t = clamp(dot(q - from, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  float w = mix(wA, wB, t);
  takeRound(o, w - length(q - from - ab * t), mix(zA, zB, t), w * 0.7, w, M_BONE, tone);
}

// Ossada grande: a carcaça de um bicho enorme meio enterrada na areia, ao comprido em x. A espinha no chão, os pares de
// costelas que saem dos lados, sobem e se curvam para dentro (maiores no peito, algumas quebradas), e na frente (+x) a
// caveira de focinho comprido com chifres.
Hit carcass(vec2 q, float seed) {
  Hit o = none();
  // espinha: vértebras em fila, afinando para a cauda, com uma curva leve
  float bow = (hash12(vec2(seed, 1.0)) - 0.5) * 0.24;
  float u = clamp((q.x + 0.2) / 1.2, -1.0, 1.0);
  float mid = bow * (1.0 - u * u);
  float cell = 0.115, k = floor(q.x / cell), f = (fract(q.x / cell) - 0.5) * cell;
  float girth = mix(0.03, 0.078, smoothstep(-1.45, -0.2, q.x));
  vec2 v = vec2(f, q.y - mid);
  float inSpine = min(q.x + 1.42, 0.78 - q.x);
  float vertebra = min(sdRound(v, vec2(0.043, girth), 0.028), inSpine);
  takeRound(o, vertebra, 0.03, 0.09, girth, M_BONE, 0.6 + 0.3 * hash12(vec2(k, seed)));
  // apófise: a crista no meio e as pontas de lado de cada vértebra
  takeRound(o, min(sdSegment(v, vec2(-0.02, 0.0), vec2(0.03, 0.0), 0.018), inSpine), 0.12, 0.04, 0.018, M_BONE, 0.75);
  takeRound(o, min(sdSegment(v, vec2(0.0, -girth * 1.5), vec2(0.0, girth * 1.5), 0.014), inSpine), 0.04, 0.03, 0.014, M_BONE, 0.5);
  // costelas: sete pares, cada uma em oito trechos de um arco
  for (int i = 0; i < 14 + uNoUnroll; i++) {
    float pair = float(i / 2), side = i % 2 == 0 ? -1.0 : 1.0;
    float x = 0.62 - pair * 0.215;
    float chest = sin(3.14159 * (pair + 1.6) / 8.6);
    float W = 0.24 + 0.34 * chest, H = 0.24 + 0.52 * chest;
    float state = hash12(vec2(seed + float(i) * 2.3, 11.0));
    // inteira, quebrada no meio ou faltando
    float reach = state < 0.62 ? 1.0 : state < 0.9 ? 0.45 + 0.25 * hash12(vec2(float(i), seed)) : 0.0;
    float y0 = bow * (1.0 - pow(clamp((x + 0.2) / 1.2, -1.0, 1.0), 2.0));
    float sweep = -0.1 - 0.05 * hash12(vec2(float(i), seed + 3.0));
    vec2 from = vec2(x, y0 + side * 0.05);
    float zFrom = 0.07;
    for (int j = 1; j < 9 + uNoUnroll; j++) {
      float t = float(j) / 8.0;
      if (t > reach + 0.01) break;
      // arco: abre para o lado rente ao chão, sobe e fecha para dentro no alto
      float angle = t * 2.6;
      vec2 to = vec2(x + sweep * t * 1.6, y0 + side * (0.05 + W * sin(angle)));
      float zTo = 0.07 + H * (1.0 - cos(angle)) * 0.56;
      float girthAt = 0.05 + 0.012 * chest;
      float wA = girthAt * (1.0 - 0.55 * (t - 0.125)), wB = girthAt * (1.0 - 0.55 * t);
      boneSpan(o, q, from, to, zFrom, zTo, wA, wB, 0.75 + 0.25 * state);
      from = to; zFrom = zTo;
    }
  }
  // caveira: virada um pouco para um lado, a caixa larga, o focinho comprido, as órbitas fundas e os chifres
  float look = (hash12(vec2(seed, 5.0)) - 0.5) * 0.9;
  vec2 p = rotv(q - vec2(1.02, bow * 0.2) - uLeanVec * 0.1, look);
  float brain = sdEllipse(p, vec2(0.21, 0.185));
  float snoutHalf = mix(0.125, 0.075, smoothstep(0.1, 0.5, p.x));
  float snout = min(min(p.x, 0.52 - p.x), snoutHalf - abs(p.y));
  snout = min(snout, 0.56 - length(p * vec2(1.0, 1.6)));
  float skull = max(brain, snout);
  float crown = 0.17 * sqrt(clamp(brain / 0.17, 0.0, 1.0)), bridge = 0.13 * sqrt(clamp(snout / 0.08, 0.0, 1.0));
  float top = 0.1 + max(crown, bridge);
  take(o, skull, top, M_BONE, 0.85);
  if (skull > 0.0 && o.h == top) {
    o.edge = skull;
    vec2 m = vec2(p.x, abs(p.y));
    float socket = sdEllipse(rotv(m - vec2(0.1, 0.108), 0.35), vec2(0.062, 0.04));
    if (socket > 0.0) { o.mat = M_DARK; o.tone = 0.0; o.h -= 0.1 * sqrt(clamp(socket / 0.04, 0.0, 1.0)); o.edge = socket; }
    float nostril = sdEllipse(rotv(m - vec2(0.42, 0.034), 0.2), vec2(0.05, 0.018));
    if (nostril > 0.0) { o.mat = M_DARK; o.tone = 0.0; o.h -= 0.06; o.edge = nostril; }
    // a sutura no meio da testa
    if (p.x > -0.16 && p.x < 0.3 && abs(p.y + 0.01 * sin(p.x * 60.0)) < 0.004) o.edge = 0.0;
  }
  // chifres: saem do alto da caixa para os lados e viram para a frente, em três trechos que afinam
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    if (i == 1 && hash12(vec2(seed, 7.0)) < 0.25) break;
    vec2 a = vec2(-0.08, side * 0.13);
    float w = 0.055;
    for (int j = 0; j < 4 + uNoUnroll; j++) {
      float turn = 1.75 - float(j) * 0.5;
      vec2 b = a + vec2(cos(turn), side * sin(turn)) * 0.135;
      vec2 ab = b - a;
      float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0), wide = w * (1.0 - 0.27 * t);
      float horn = wide - length(p - a - ab * t);
      takeRound(o, horn, 0.17 + 0.035 * (float(j) + t), wide, wide, M_BARK, 0.4);
      // anéis do chifre
      if (horn > 0.0 && o.mat == M_BARK && fract((float(j) + t) * 3.0) < 0.16) o.edge = min(o.edge, 0.004);
      a = b; w *= 0.73;
    }
  }
  return o;
}
`;

OBJETOS_DESERTO.SHAPE_CALL = { cactus: "cactus(q, seed)", dryBush: "dryBush(q, seed)", carcass: "carcass(q, seed)" };
