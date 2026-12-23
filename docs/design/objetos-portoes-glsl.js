// GLSL dos objetos dos portões da cidade (B-68): barraca de feira, estandarte, cavalete de armas, balista e tronco (o
// castigo da praça). Escrito no formato do app (client/src/map/props/propShapes.ts e propShader.ts: `Hit`, `take`,
// materiais M_*) e usando os ajudantes da 2.18 (objetos-2-18-glsl.js: takeRound, tintas P_*) e da taverna
// (objetos-taverna-glsl.js: takeBox, takeCylinder, won, onFace, roll), para passar sem reescrever.
//
// Todos são desenhados um pouco de lado, com a subida em uLeanVec. `stemSpan` é a da fazenda (objetos-fazenda-glsl.js),
// repetida aqui porque cada lote leva só o seu GLSL.
window.OBJETOS_PORTOES = {};

OBJETOS_PORTOES.SHAPES = `
// --- portões da cidade (B-68) --------------------------------------------------------------------------------------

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

// Barraca de feira: 2 × 1 casas. Balcão de tábuas com três caixas de mercadoria na frente, painel escuro atrás e o toldo
// listrado, caído para a frente, com a barra recortada. A semente escolhe a cor e o que está à venda.
Hit marketStall(vec2 q, float seed) {
  Hit o = none();
  const float W = 0.88, BACK = -0.46, FRONT = 0.02, Z_BACK = 1.4, Z_FRONT = 1.14, STRIPE = 0.19;
  vec2 L = uLeanVec, g;
  float cloth = pick4(roll(seed, 1.0), P_RED, P_BLUE, P_GREEN, P_GOLD);
  // o painel do fundo e os quatro esteios
  vec4 panel = takeBox(o, q, vec2(0.0, BACK + 0.03), vec2(W, 0.025), 0.0, 1.05, M_DARK, 0.35, g);
  if (won(o, panel, M_DARK)) { float seam = abs(fract(g.x / 0.18) - 0.5); o.edge = min(o.edge, (0.5 - seam) * 0.18); }
  for (int i = 0; i < 4 + uNoUnroll; i++) {
    vec2 c = vec2(i % 2 == 0 ? -W : W, i < 2 ? BACK : FRONT + 0.06);
    stemSpan(o, q, c, c, 0.0, i < 2 ? Z_BACK : Z_FRONT, 0.045, 0.04, M_DARK, 0.75);
  }
  // o balcão: tábuas em pé na frente, tampo de duas tábuas
  vec4 desk = takeBox(o, q, vec2(0.0, 0.31), vec2(0.94, 0.25), 0.0, 0.46, M_WOOD, 0.6, g);
  if (won(o, desk, M_WOOD)) {
    bool top = onFace(desk, 0.0);
    float u = top ? (g.y + 0.25) / 0.25 : (onFace(desk, 1.0) ? g.y : g.x) / 0.21;
    float seam = min(fract(u), 1.0 - fract(u)) * 0.21;
    o.tone = clamp((top ? 0.75 : 0.45) + 0.35 * (hash12(vec2(floor(u), seed)) - 0.5), 0.0, 1.0);
    o.edge = min(o.edge, seam);
    o.h += 0.014 * sqrt(clamp(seam / 0.1, 0.0, 1.0));
    // pano pendurado na frente, da cor do toldo, com a barra em ondas
    float drape = desk.y - 0.14 - 0.03 * cos(g.x * 21.0);
    if (onFace(desk, 2.0) && drape > 0.0 && roll(seed, 2.0) < 0.75) {
      o.mat = M_PAINT; o.tone = cloth; o.edge = drape * 0.5; o.h += 0.03 + 0.012 * sin(g.x * 34.0);
    }
  }
  // três caixas com mercadoria: maçãs, repolhos, pães ou peixes
  for (int i = 0; i < 3 + uNoUnroll; i++) {
    float fi = float(i), pick = roll(seed, 10.0 + fi);
    vec2 c = vec2((fi - 1.0) * 0.6, 0.3);
    vec4 box = takeBox(o, q, c, vec2(0.26, 0.18), 0.46, 0.57, M_WOOD, 0.85, g);
    if (!won(o, box, M_WOOD)) continue;
    float inner = min(0.232 - abs(g.x), 0.152 - abs(g.y));
    if (!onFace(box, 0.0) || inner <= 0.0) continue;
    bool fish = pick > 0.78;
    float tone = pick < 0.3 ? P_RED : pick < 0.55 ? P_GREEN : pick < 0.78 ? P_COPPER : P_STEEL;
    vec2 scale = fish ? vec2(5.0, 17.0) : pick < 0.3 ? vec2(13.0) : pick < 0.55 ? vec2(8.0) : vec2(7.0, 11.0), toCenter;
    vec3 v = voronoi(g * scale + seed + fi * 7.0, toCenter);
    float dome = sqrt(clamp(1.0 - v.x * v.x * 2.2, 0.0, 1.0));
    o.mat = M_PAINT;
    o.tone = tone == P_RED && v.z > 0.7 ? P_YELLOW : tone;
    o.h += -0.03 + 0.1 * dome;
    o.edge = min(inner, v.y / scale.y + 0.003);
  }
  // o toldo: um plano inclinado (z = a + b·y no chão), em tiras de duas cores com barriga
  float y0 = BACK - 0.07, y1 = FRONT + 0.12, b = (Z_FRONT - Z_BACK) / (FRONT - BACK), a = Z_BACK - b * BACK;
  float gy = (q.y - L.y * a) / (1.0 + L.y * b), z = a + b * gy, gx = q.x - L.x * z;
  float u = (gx + W + 0.07) / STRIPE, f = fract(u);
  float roof = min(W + 0.07 - abs(gx), min(gy - y0, y1 - gy));
  // cai um pouco entre os esteios
  float sag = 0.05 * (1.0 - gx * gx / (W * W));
  float hRoof = z + 0.05 - sag + 0.03 * puff(f) + 0.012 * vnoise(vec2(gx * 9.0, gy * 14.0) + seed);
  take(o, roof, hRoof, M_PAINT, mod(floor(u), 2.0) < 0.5 ? cloth : P_WHITE);
  if (roof > 0.0 && o.h == hRoof) o.edge = min(roof, min(f, 1.0 - f) * STRIPE + 0.007);
  // a barra recortada, pendurada na beira da frente
  float zEdge = a + b * y1;
  vec4 hem = leanBox(q, vec2(0.0, y1), vec2(W + 0.07, 0.012), zEdge - 0.2, zEdge + 0.02, g);
  float hu = (g.x + W + 0.07) / STRIPE, hf = fract(hu);
  float cut = min(hem.x, (hem.y - (zEdge - 0.09 - 0.1 * puff(hf))) * 0.5);
  float hHem = hem.y + 0.03 + 0.02 * puff(hf);
  take(o, cut, hHem, M_PAINT, mod(floor(hu), 2.0) < 0.5 ? cloth : P_WHITE);
  return o;
}

// Estandarte: mastro alto com pé de pedra, travessa e o pano da cidade com bordas douradas, brasão e a ponta em rabo de
// andorinha. O pano fica sempre de frente para quem olha. A semente escolhe as cores, a partição e o brasão.
Hit banner(vec2 q, float seed) {
  Hit o = none();
  vec2 L = uLeanVec, up = normalize(L), right = vec2(-up.y, up.x);
  const float HALF = 0.32, TOP = 2.42;
  float field = pick4(roll(seed, 1.0), P_RED, P_BLUE, P_GREEN, P_PURPLE);
  bool parted = roll(seed, 2.0) < 0.45;
  float charge_ = parted ? P_GOLD : roll(seed, 3.0) < 0.5 ? P_GOLD : P_WHITE;
  // pé: três pedras calçando o mastro
  for (int i = 0; i < 4 + uNoUnroll; i++) {
    float turn = float(i) * 1.571 + seed;
    vec2 c = vec2(cos(turn), sin(turn)) * 0.11;
    takeHit(o, rockAt(q - c, 0.125 + 0.03 * roll(seed, 20.0 + float(i)), roll(seed, 30.0 + float(i))));
  }
  stemSpan(o, q, vec2(0.0), vec2(0.0), 0.0, TOP + 0.16, 0.042, 0.034, M_DARK, 0.85);
  // pano: sx de través, z a altura no plano do mastro; balança mais embaixo
  float z = dot(q, up) / length(L);
  float loose = clamp((TOP - z) / 1.6, 0.0, 1.0);
  float sx = dot(q, right) + 0.045 * loose * sin(z * 4.2 + seed);
  float bottom = 0.78 + 0.34 * (1.0 - min(abs(sx) / HALF, 1.0));
  float body = min(HALF - abs(sx), min((z - bottom) * 0.42, (TOP - z) * 0.5));
  float folds = sin(sx * 24.0 + 1.6 * sin(z * 2.6 + seed)) * (0.35 + 0.65 * loose);
  float hBody = 0.8 + 0.72 * z + 0.035 * folds;
  take(o, body, hBody, M_PAINT, field);
  if (body > 0.0 && o.h == hBody) {
    o.edge = body;
    if (parted && sx > 0.0) o.tone = P_WHITE;
    // barra dourada em volta
    float trim = body - 0.034;
    if (trim < 0.0) { o.tone = P_GOLD; o.edge = min(body, -trim); o.h += 0.015; }
    // brasão, no alto do pano (s em casas da tela)
    vec2 s = vec2(sx, (z - 1.83) * 0.5);
    float pick = roll(seed, 4.0), mark;
    if (pick < 0.4) {
      // torre com três ameias e porta
      mark = max(sdBox(s + vec2(0.0, 0.035), vec2(0.088, 0.1)), sdBox(s - vec2(0.0, 0.075), vec2(0.122, 0.03)));
      for (int i = 0; i < 3 + uNoUnroll; i++) mark = max(mark, sdBox(s - vec2((float(i) - 1.0) * 0.094, 0.118), vec2(0.028, 0.026)));
      mark = min(mark, -max(sdBox(s + vec2(0.0, 0.1), vec2(0.03, 0.04)), 0.034 - length(s + vec2(0.0, 0.062))));
    } else if (pick < 0.7) {
      // sol de oito raios
      float turn = atan(s.y, s.x), r = length(s);
      mark = 0.082 + 0.062 * pow(abs(cos(turn * 4.0)), 3.0) - r;
    } else {
      // espada em pé
      mark = max(sdSegment(s, vec2(0.0, -0.13), vec2(0.0, 0.05), 0.02), sdSegment(s, vec2(-0.072, 0.052), vec2(0.072, 0.052), 0.017));
      mark = max(mark, max(sdSegment(s, vec2(0.0, 0.05), vec2(0.0, 0.115), 0.014), 0.025 - length(s - vec2(0.0, 0.132))));
    }
    if (mark > 0.0) { o.tone = charge_; o.edge = mark; o.h += 0.02 * sqrt(clamp(mark / 0.03, 0.0, 1.0)); }
  }
  // travessa, com as pontas douradas, e a lança do mastro
  stemSpan(o, q, -right * 0.38, right * 0.38, TOP + 0.03, TOP + 0.03, 0.032, 0.032, M_DARK, 0.85);
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    vec2 c = right * (i == 0 ? -0.4 : 0.4);
    stemSpan(o, q, c, c, TOP + 0.04, TOP + 0.05, 0.042, 0.042, M_PAINT, P_GOLD);
  }
  stemSpan(o, q, vec2(0.0), vec2(0.0), TOP + 0.16, TOP + 0.42, 0.06, 0.006, M_PAINT, P_GOLD);
  return o;
}

// Cavalete de armas: dois pés em A, duas travessas, quatro lanças ou alabardas encostadas, um escudo na frente e uma
// espada. A semente escolhe as armas e o escudo.
Hit weaponRack(vec2 q, float seed) {
  Hit o = none();
  vec2 L = uLeanVec, up = normalize(L), right = vec2(-up.y, up.x);
  for (int i = 0; i < 4 + uNoUnroll; i++) {
    float x = i % 2 == 0 ? -0.68 : 0.68;
    stemSpan(o, q, vec2(x, i < 2 ? -0.26 : 0.26), vec2(x, 0.0), 0.0, 0.92, 0.05, 0.04, M_DARK, 0.6);
  }
  stemSpan(o, q, vec2(-0.78, 0.0), vec2(0.78, 0.0), 0.9, 0.9, 0.045, 0.045, M_WOOD, 0.7);
  stemSpan(o, q, vec2(-0.74, 0.16), vec2(0.74, 0.16), 0.3, 0.3, 0.036, 0.036, M_WOOD, 0.5);
  for (int i = 0; i < 5 + uNoUnroll; i++) {
    float fi = float(i), pick = roll(seed, 40.0 + fi);
    if (pick < 0.12) continue;
    float x = -0.5 + 0.25 * fi, H = 1.66 + 0.16 * roll(seed, 50.0 + fi);
    vec2 foot = vec2(x, 0.3), head = vec2(x + (pick - 0.5) * 0.08, -0.1);
    stemSpan(o, q, foot, head, 0.0, H, 0.026, 0.022, M_WOOD, 0.95);
    stemSpan(o, q, head, head, H - 0.03, H + 0.05, 0.034, 0.034, M_IRON, 0.5);
    // ponta em folha; na alabarda, também o machado
    vec2 p = q - head - L * (H + 0.19);
    p = vec2(dot(p, right), dot(p, up));
    float blade = min(0.045 * (1.0 - abs(p.y + 0.02) / 0.115), 1.0) - abs(p.x) * 0.9;
    take(o, blade, H + 0.12 + 0.05 * (1.0 - abs(p.x) / 0.045), M_PAINT, P_STEEL);
    if (pick > 0.62) {
      vec2 k = p + vec2(0.0, 0.13);
      float axe = min(0.105 - length(k - vec2(0.055, 0.0)), min(k.x + 0.01, length(k - vec2(0.055, 0.135)) - 0.075));
      axe = min(axe, length(k - vec2(0.055, -0.135)) - 0.075);
      take(o, axe, H + 0.13 + 0.25 * max(0.1 - k.x, 0.0), M_PAINT, P_STEEL);
    }
  }
  // escudo redondo, de frente, encostado embaixo
  float side = roll(seed, 3.0) < 0.5 ? -1.0 : 1.0;
  vec2 c = vec2(side * 0.33, 0.36) + L * 0.36, d = q - c;
  d = vec2(dot(d, right), dot(d, up) * 1.18);
  float r = length(d), disc = 0.255 - r;
  // de pé: a altura sobe com o ponto (a sombra sai do pé, e não de um disco no ar)
  float hDisc = 0.44 + 1.3 * d.y + 0.14 * sqrt(clamp(1.0 - r * r / 0.066, 0.0, 1.0));
  float paint = pick4(roll(seed, 4.0), P_RED, P_BLUE, P_GREEN, P_GOLD);
  take(o, disc, hDisc, M_PAINT, d.x * d.y > 0.0 ? paint : P_WHITE);
  if (disc > 0.0 && o.h == hDisc) {
    o.edge = min(disc, min(abs(d.x), abs(d.y)) + 0.004);
    if (disc < 0.034) { o.mat = M_IRON; o.tone = 0.6; o.h += 0.02; o.edge = min(disc, 0.034 - disc); }
    float boss = 0.07 - r;
    if (boss > 0.0) { o.mat = M_PAINT; o.tone = P_STEEL; o.h += 0.09 * sqrt(boss / 0.07); o.edge = boss; }
  }
  // espada encostada do outro lado, com a ponta no chão
  vec2 tip = vec2(-side * 0.3, 0.42), hilt = vec2(-side * 0.42, 0.2);
  stemSpan(o, q, tip, hilt, 0.02, 0.78, 0.014, 0.032, M_PAINT, P_STEEL);
  stemSpan(o, q, hilt - right * 0.09, hilt + right * 0.09, 0.8, 0.8, 0.022, 0.022, M_PAINT, P_GOLD);
  stemSpan(o, q, hilt, hilt - vec2(side * 0.02, 0.03), 0.8, 0.98, 0.022, 0.02, M_PAINT, P_LEATHER);
  stemSpan(o, q, hilt - vec2(side * 0.02, 0.03), hilt - vec2(side * 0.02, 0.03), 1.0, 1.01, 0.034, 0.034, M_PAINT, P_GOLD);
  return o;
}

// Balista: aponta para +x. Cavalete de três pés, a calha com o dardo, o quadro da frente com os dois feixes de corda
// torcida, os braços puxados para trás pela corda e o molinete atrás.
Hit ballista(vec2 q, float seed) {
  Hit o = none();
  vec2 g;
  const float DECK = 0.52, FRAME = 0.36;
  // o cavalete
  stemSpan(o, q, vec2(-0.72, 0.0), vec2(-0.1, 0.0), 0.0, 0.5, 0.06, 0.055, M_DARK, 0.5);
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float s = i == 0 ? -1.0 : 1.0;
    stemSpan(o, q, vec2(0.42, s * 0.42), vec2(0.12, s * 0.04), 0.0, 0.5, 0.06, 0.055, M_DARK, 0.5);
  }
  stemSpan(o, q, vec2(0.38, -0.34), vec2(0.38, 0.34), 0.13, 0.13, 0.034, 0.034, M_DARK, 0.35);
  // a calha, com o sulco do dardo
  vec4 stock = takeBox(o, q, vec2(-0.06, 0.0), vec2(0.82, 0.095), DECK, DECK + 0.13, M_WOOD, 0.65, g);
  if (won(o, stock, M_WOOD)) {
    if (onFace(stock, 0.0)) {
      float groove = 0.034 - abs(g.y);
      if (groove > 0.0) { o.mat = M_DARK; o.tone = 0.15; o.h -= 0.04; o.edge = groove; }
      // cintas de ferro
      float band = 0.03 - abs(abs(g.x + 0.12) - 0.36);
      if (band > 0.0 && groove <= 0.0) { o.mat = M_IRON; o.tone = 0.5; o.h += 0.012; o.edge = band; }
    } else o.tone = 0.4;
  }
  // o quadro: travessa de baixo e de cima, com os feixes de corda no meio
  takeBox(o, q, vec2(FRAME, 0.0), vec2(0.085, 0.36), DECK - 0.04, DECK + 0.05, M_DARK, 0.7, g);
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float s = i == 0 ? -1.0 : 1.0;
    vec4 rope = takeCylinder(o, q, vec2(FRAME, s * 0.25), 0.075, DECK + 0.05, DECK + 0.3, M_CLOTH, 0.85, g);
    if (won(o, rope, M_CLOTH) && onFace(rope, 2.0)) {
      float twist = fract((g.x - g.y) * 7.0 + rope.y * 9.0);
      o.h += 0.02 * puff(twist);
      if (twist < 0.16) o.tone = 0.35;
    }
    // braço: grosso no feixe, fino na ponta, puxado para trás
    stemSpan(o, q, vec2(FRAME + 0.03, s * 0.24), vec2(FRAME - 0.3, s * 0.78), DECK + 0.18, DECK + 0.2, 0.055, 0.034, M_WOOD, 0.95);
    stemSpan(o, q, vec2(FRAME - 0.27, s * 0.73), vec2(FRAME - 0.3, s * 0.78), DECK + 0.21, DECK + 0.21, 0.042, 0.042, M_IRON, 0.5);
    // corda até a trava
    stemSpan(o, q, vec2(FRAME - 0.3, s * 0.78), vec2(-0.36, 0.0), DECK + 0.21, DECK + 0.17, 0.014, 0.014, M_CLOTH, 0.92);
    // tampa de ferro do feixe
    vec4 lid = takeCylinder(o, q, vec2(FRAME, s * 0.25), 0.088, DECK + 0.3, DECK + 0.35, M_IRON, 0.55, g);
    if (won(o, lid, M_IRON) && onFace(lid, 0.0)) {
      o.h += 0.03 * sqrt(clamp(lid.z / 0.088, 0.0, 1.0));
      if (length(g) < 0.03) { o.mat = M_PAINT; o.tone = P_STEEL; o.edge = 0.03 - length(g); o.h += 0.03; }
    }
  }
  // dardo: haste, penas e a ponta de ferro passando do quadro
  stemSpan(o, q, vec2(-0.36, 0.0), vec2(0.8, 0.0), DECK + 0.17, DECK + 0.17, 0.026, 0.026, M_WOOD, 1.0);
  float feather = roll(seed, 1.0) < 0.5 ? P_RED : P_WHITE;
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float s = i == 0 ? -1.0 : 1.0;
    stemSpan(o, q, vec2(-0.32, s * 0.055), vec2(-0.12, s * 0.02), DECK + 0.18, DECK + 0.18, 0.03, 0.012, M_PAINT, feather);
  }
  stemSpan(o, q, vec2(0.78, 0.0), vec2(1.0, 0.0), DECK + 0.18, DECK + 0.18, 0.058, 0.004, M_PAINT, P_STEEL);
  // molinete: tambor de través com a corda enrolada e as quatro alavancas
  stemSpan(o, q, vec2(-0.68, -0.2), vec2(-0.68, 0.2), DECK + 0.16, DECK + 0.16, 0.062, 0.062, M_DARK, 0.75);
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float s = i == 0 ? -1.0 : 1.0;
    stemSpan(o, q, vec2(-0.82, s * 0.23), vec2(-0.54, s * 0.23), DECK + 0.1, DECK + 0.26, 0.026, 0.026, M_WOOD, 0.85);
    stemSpan(o, q, vec2(-0.7, s * 0.23), vec2(-0.66, s * 0.23), DECK, DECK + 0.36, 0.026, 0.026, M_WOOD, 0.85);
  }
  return o;
}

// Tronco: o castigo da praça. Estrado de tábuas, dois esteios e a tábua dupla com o furo da cabeça e os das mãos,
// dobradiça de um lado e cadeado do outro; às vezes há um tomate estourado.
Hit pillory(vec2 q, float seed) {
  Hit o = none();
  vec2 g;
  const float Z0 = 0.66, Z1 = 1.42, MID = 1.04;
  vec4 floor_ = takeBox(o, q, vec2(0.0, 0.02), vec2(0.72, 0.36), 0.0, 0.15, M_WOOD, 0.5, g);
  if (won(o, floor_, M_WOOD)) {
    if (onFace(floor_, 0.0)) {
      plankTop(o, floor_, M_WOOD, g.x + 0.7, 0.2, seed, 0.55);
      // restos do que jogaram: um tomate estourado e respingos
      vec2 at = g - vec2(0.36 - 0.72 * roll(seed, 2.0), 0.2);
      float splat = max(0.075 + 0.045 * (vnoise(vec2(atan(at.y, at.x) * 2.5, seed)) - 0.3) - length(at), 0.03 - length(at - vec2(0.13, 0.04)));
      if (splat > 0.0 && roll(seed, 1.0) < 0.65) { o.mat = M_PAINT; o.tone = P_RED; o.edge = splat; o.h += 0.03 * sqrt(splat / 0.08); }
    }
    else o.tone = 0.25;
  }
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float x = i == 0 ? -0.5 : 0.5;
    vec4 post = takeBox(o, q, vec2(x, 0.0), vec2(0.06, 0.06), 0.15, 1.58, M_DARK, 0.7, g);
    if (won(o, post, M_DARK) && onFace(post, 0.0)) { o.mat = M_RINGS; o.tone = 0.5; }
  }
  vec4 board = takeBox(o, q, vec2(0.0, 0.05), vec2(0.6, 0.045), Z0, Z1, M_WOOD, 0.8, g);
  if (won(o, board, M_WOOD) && !onFace(board, 0.0)) {
    vec2 s = vec2(g.x, board.y - MID);
    float seam = abs(s.y);
    o.tone = s.y > 0.0 ? 1.0 : 0.8;
    // inclina a tábua um pouco para cima: de pé ela sai na sombra, e os furos são o que identifica a peça
    o.h += (Z1 - board.y) * 0.15 + 0.02 * sqrt(clamp(seam / 0.2, 0.0, 1.0));
    float hole = max(0.135 - length(s * vec2(1.0, 0.62)), 0.07 - length(vec2(abs(s.x) - 0.29, s.y) * vec2(1.0, 0.62)));
    o.edge = min(o.edge, min(seam * 0.5, abs(hole)));
    if (hole > 0.0) { o.mat = M_PAINT; o.tone = P_DARK; o.h -= 0.03; }
    // beiço gasto e claro em volta dos furos
    else if (hole > -0.024) { o.tone = 1.0; o.h += 0.012; }
    // dobradiça à esquerda, fecho e cadeado à direita
    float strap = min(0.05 - abs(s.x + 0.46), 0.16 - abs(s.y));
    float hasp = min(0.036 - abs(s.x - 0.47), 0.13 - abs(s.y));
    if (max(strap, hasp) > 0.0) { o.mat = M_IRON; o.tone = 0.5; o.edge = max(strap, hasp); o.h += 0.02; }
    float lock = sdBox(s - vec2(0.47, -0.06), vec2(0.055, 0.085));
    if (lock > 0.0) { o.mat = M_PAINT; o.tone = P_GOLD; o.edge = lock; o.h += 0.04 * sqrt(clamp(lock / 0.04, 0.0, 1.0)); }
  }
  return o;
}
`;

OBJETOS_PORTOES.SHAPE_CALL = {
  marketStall: "marketStall(q, seed)", banner: "banner(q, seed)", weaponRack: "weaponRack(q, seed)", ballista: "ballista(q, seed)",
  pillory: "pillory(q, seed)",
};
