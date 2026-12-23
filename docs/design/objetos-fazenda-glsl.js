// GLSL dos objetos da fazenda (B-68): trigo, milho, horta, monte de feno, fardos, cocho e espantalho. Escrito no formato
// do app (client/src/map/props/propShapes.ts e propShader.ts: `Hit`, `take`, materiais M_*) e usando os ajudantes da
// 2.18 (objetos-2-18-glsl.js: takeRound, tintas P_*) e da taverna (objetos-taverna-glsl.js: takeBox, roll), para passar
// sem reescrever.
//
// As plantações são FAIXAS de 2 × 1 casas que se encostam: um campo de 8 × 6 casas são 24 objetos, e não 48. Por isso
// nenhuma tem chão próprio (o contorno de um chão marcaria a emenda): a terra vem do terreno, e cada pé traz só o seu
// montinho. Tudo, menos a horta (baixa, vista de cima), é desenhado um pouco de lado, com a subida em uLeanVec.
window.OBJETOS_FAZENDA = {};

OBJETOS_FAZENDA.SHAPES = `
// --- fazenda (B-68) ------------------------------------------------------------------------------------------------

// Haste que afina: de A (altura zA, raio wA) a B (altura zB, raio wB), A e B no chão do objeto. Devolve a distância até
// a borda dela na tela.
float stemSpan(inout Hit o, vec2 q, vec2 a, vec2 b, float zA, float zB, float wA, float wB, int mat, float tone) {
  vec2 from = a + uLeanVec * zA, ab = b + uLeanVec * zB - from;
  float t = clamp(dot(q - from, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  float w = mix(wA, wB, t), sd = w - length(q - from - ab * t);
  takeRound(o, sd, mix(zA, zB, t), w * 0.7, w, mat, tone);
  return sd;
}

// Folha comprida em arco: nasce em c na altura z0, sai para a direção dir (no chão) por len casas, sobe rise e cai drop.
// O ponto mais perto do arco sai em três passos. A nervura do meio é clara e a folha dobra em V.
void archedLeaf(inout Hit o, vec2 q, vec2 c, vec2 dir, float len, float z0, float rise, float drop_, float w, float tone) {
  vec2 p = q - c - uLeanVec * z0, chord = dir * len + uLeanVec * (rise - drop_);
  float s = clamp(dot(p, chord) / max(dot(chord, chord), 1e-5), 0.0, 1.0);
  vec2 off = vec2(0.0), tangent = chord;
  for (int i = 0; i < 3 + uNoUnroll; i++) {
    off = p - dir * len * s - uLeanVec * (rise * s * (2.0 - s) - drop_ * s * s);
    tangent = dir * len + uLeanVec * (rise * (2.0 - 2.0 * s) - 2.0 * drop_ * s);
    s = clamp(s + 0.8 * dot(off, tangent) / max(dot(tangent, tangent), 1e-3), 0.0, 1.0);
  }
  float wide = w * min(1.0, 0.45 + 3.0 * s) * sqrt(max(1.0 - s, 0.0));
  float across = length(off), sd = wide - across;
  float fold = clamp(across / max(w, 1e-4), 0.0, 1.0);
  float z = z0 + rise * s * (2.0 - s) - drop_ * s * s + 0.03 * fold;
  take(o, sd, z, M_GRASS, clamp(tone + 0.18 * s - 0.25 * fold, 0.0, 1.0));
  if (sd > 0.0 && o.h == z && across < 0.0075) o.tone = 1.0;
}

// Trigo maduro: faixa de 2 × 1 casas com cinco fileiras cerradas de pés, todos um pouco dobrados para o mesmo lado pelo
// peso da espiga. Os pés que podem aparecer no ponto são achados andando pela subida (cinco alturas, seis vizinhos em
// cada), em vez de passar pelos cento e tantos da faixa.
Hit wheat(vec2 q, float seed) {
  Hit o = none();
  const float PITCH = 0.105, ROWS = 5.0;
  // dobra para o lado da tela, qualquer que seja o giro da faixa
  vec2 up = normalize(uLeanVec), nod = vec2(-up.y, up.x) * 0.11;
  o.sd = min(0.0, 1.0 - length(max(abs(q - uLeanVec * 0.45) - vec2(0.7, 0.25), 0.0))) - 0.3;
  for (int k = 0; k < 5 + uNoUnroll; k++) {
    float zk = 0.04 + float(k) * 0.2;
    vec2 g = q - uLeanVec * zk - nod * zk * zk;
    vec2 cell = vec2(g.x / PITCH, (g.y + 0.5) * ROWS);
    vec2 base = vec2(floor(cell.x) - 1.0, floor(cell.y - 0.5));
    for (int j = 0; j < 6 + uNoUnroll; j++) {
      vec2 id = base + vec2(float(j % 3), float(j / 3));
      if (id.y < 0.0 || id.y > ROWS - 1.0 || abs((id.x + 0.5) * PITCH) > 0.985) continue;
      vec2 r1 = hash22(id * 1.7 + seed), r2 = hash22(id * 2.9 + seed + 31.0);
      vec2 c = vec2((id.x + 0.5 + (r1.x - 0.5) * 0.8) * PITCH, (id.y + 0.5 + (r1.y - 0.5) * 0.7) / ROWS - 0.5);
      float H = 0.6 + 0.2 * r2.x;
      vec2 lean = nod * (0.5 + r2.y) + (r1.yx - 0.5) * 0.1;
      vec2 neck = c + lean * 0.4, tip = c + lean * 1.2;
      stemSpan(o, q, c, neck, 0.03, H * 0.7, 0.017, 0.014, M_PAINT, r1.y < 0.5 ? P_BROWN : P_GOLD);
      // folha seca, caída, em parte dos pés
      if (r2.x > 0.6) stemSpan(o, q, c + lean * 0.1, c + vec2(r1.x - 0.5, r2.y - 0.5) * 0.36, H * 0.42, H * 0.3, 0.023, 0.005, M_PAINT, P_BROWN);
      // espiga: gorda no meio, com os grãos em duas carreiras desencontradas e a ponta de barbas
      vec2 from = neck + uLeanVec * H * 0.68, axis = tip + uLeanVec * H - from;
      float len2 = max(dot(axis, axis), 1e-5);
      vec2 d = q - from;
      float t = dot(d, axis) / len2, side = (d.x * axis.y - d.y * axis.x) / sqrt(len2);
      float grains = t * 6.0 + (side > 0.0 ? 0.5 : 0.0), bead = abs(fract(grains) - 0.5) * 2.0;
      float tc = clamp(t, 0.0, 1.0);
      float wide = 0.05 * (0.6 + 0.4 * sin(3.14159 * (0.18 + 0.75 * tc))) - 0.007 * bead;
      float ear = wide - length(d - axis * tc);
      float z = mix(H * 0.68, H, tc) + 0.035 * sqrt(clamp(ear / 0.05, 0.0, 1.0)) - 0.014 * bead;
      take(o, ear, z, M_PAINT, r1.x < 0.5 ? P_GOLD : P_YELLOW);
      // traço fino entre as espigas: com o de sempre, de longe o campo ficava preto
      if (ear > 0.0 && o.h == z) o.edge = ear + 0.011;
      stemSpan(o, q, tip, tip + lean * 0.4 + (r1 - 0.5) * 0.05, H, H + 0.11, 0.016, 0.005, M_PAINT, P_GOLD);
    }
  }
  return o;
}

// Milho: faixa de 2 × 1 casas com duas fileiras de quatro pés altos: colmo com nós, folhas compridas em arco saindo de
// um lado e do outro, uma ou duas espigas amarelas saindo da palha verde e o pendão claro no alto.
Hit corn(vec2 q, float seed) {
  Hit o = none();
  for (int i = 0; i < 8 + uNoUnroll; i++) {
    float fi = float(i);
    vec2 r1 = hash22(vec2(seed + fi * 3.1, fi * 7.3 + 2.0)), r2 = hash22(vec2(fi * 5.7 + 1.0, seed * 1.3 + fi));
    vec2 c = vec2((float(i % 4) - 1.5) * 0.5 + (r1.x - 0.5) * 0.14, (i < 4 ? -0.25 : 0.25) + (r1.y - 0.5) * 0.1);
    float H = 1.05 + 0.22 * r2.x;
    float near = sdSegment(q, c, c + uLeanVec * H, 0.46);
    if (near < 0.0) { o.sd = max(o.sd, near - 0.25); continue; }
    vec2 sway = (r2 - 0.5) * 0.12;
    // montinho de terra no pé
    float mound = sdEllipse(q - c, vec2(0.16, 0.12)) + (vnoise(q * 24.0 + fi) - 0.5) * 0.04;
    takeRound(o, mound, 0.0, 0.06, 0.09, M_BARK, 0.25);
    float cane = stemSpan(o, q, c, c + sway, 0.0, H, 0.029, 0.015, M_GRASS, 0.62);
    float plane = r2.y * TAU;
    for (int j = 0; j < 7 + uNoUnroll; j++) {
      float fj = float(j);
      vec2 r3 = hash22(vec2(fi * 9.1 + fj, seed + fj * 2.7));
      float up = (fj + 0.8) / 7.6;
      float a = plane + 3.14159 * fj + (r3.x - 0.5) * 1.1;
      float len = (0.4 - 0.16 * up) * (0.85 + 0.3 * r3.y);
      archedLeaf(o, q, c + sway * up, vec2(cos(a), sin(a)), len, H * up, 0.2, 0.3 + 0.16 * r3.x, 0.056, 0.45 + 0.35 * up);
    }
    // espigas: a palha verde em volta e os grãos à mostra na ponta
    for (int j = 0; j < 2 + uNoUnroll; j++) {
      if (j == 1 && r1.x < 0.45) break;
      float a = plane + 1.3 + 2.7 * float(j), zc = H * (0.42 + 0.13 * float(j));
      vec2 out_ = vec2(cos(a), sin(a));
      vec2 foot = c + out_ * 0.035, top = c + out_ * 0.12;
      float cob = stemSpan(o, q, mix(foot, top, 0.35), top, zc + 0.12, zc + 0.31, 0.046, 0.024, M_PAINT, P_YELLOW);
      if (cob > 0.0 && o.mat == M_PAINT) {
        vec2 k = fract(vec2(dot(q, vec2(0.0, 1.0)), q.x) * 34.0) - 0.5;
        o.h -= 0.016 * dot(k, k) * 4.0;
      }
      stemSpan(o, q, foot, mix(foot, top, 0.55), zc, zc + 0.19, 0.04, 0.054, M_GRASS, 0.95);
    }
    // pendão
    for (int j = 0; j < 5 + uNoUnroll; j++) {
      float a = plane + float(j) * 1.257;
      float open = j == 0 ? 0.0 : 0.1;
      stemSpan(o, q, c + sway, c + sway + vec2(cos(a), sin(a)) * open, H - 0.02, H + (j == 0 ? 0.24 : 0.15), 0.019, 0.015, M_PAINT, P_GOLD);
    }
  }
  return o;
}

// Repolho: três voltas de folhas abertas, largas, de beira ondulada e nervuras claras, e a cabeça fechada no meio.
void cabbageAt(inout Hit o, vec2 q, vec2 c, float R, float seed, bool purple) {
  vec2 p = q - c;
  float r = length(p), a = atan(p.y, p.x);
  int mat = purple ? M_PAINT : M_GRASS;
  for (int ring = 0; ring < 3 + uNoUnroll; ring++) {
    float fr = float(ring), n = 6.0 - fr;
    float u = (a + seed + fr * 0.6) / TAU * n + n, k = floor(u), f = fract(u) - 0.5;
    float own = hash12(vec2(mod(k, n), seed + fr));
    float reach = R * (1.0 - 0.21 * fr) * (0.92 + 0.16 * own);
    float ruffle = R * (0.03 * sin(a * 13.0 + seed * 7.0 + fr * 2.0) + 0.035 * (vnoise(p * 26.0 + seed + fr) - 0.5));
    float leaf = reach * (1.03 - 1.25 * f * f) + ruffle - r;
    float t = clamp(r / reach, 0.0, 1.0), across = abs(f) * r * TAU / n;
    // cada folha é uma concha: sobe na beira e tem a nervura funda no meio, com as de lado saindo dela
    float ribs = abs(fract((r / R - across / R * 0.9) * 5.5) - 0.5) * 2.0;
    float vein = min(across, (1.0 - ribs) * 0.02 + 0.004);
    float h = 0.05 + 0.055 * fr + 0.11 * t * t - 0.08 * across + 0.007 * ribs + 0.02 * own;
    take(o, leaf, h, mat, purple ? P_PURPLE : across < 0.007 ? 1.0 : clamp(0.5 + 0.15 * fr + 0.2 * t + 0.14 * own - 0.1 * ribs, 0.0, 1.0));
    if (leaf > 0.0 && o.h == h) o.edge = min(leaf, max(0.5 - abs(f), 0.0) * r * TAU / n + 0.003);
  }
  // a cabeça: redonda, com três folhas que se fecham uma sobre a outra
  float Rh = R * 0.56, head = Rh - r, dome = sqrt(clamp(1.0 - r * r / (Rh * Rh), 0.0, 1.0));
  float hHead = 0.15 + R * 0.6 * dome;
  take(o, head, hHead, mat, purple ? P_PURPLE : 1.0);
  if (head > 0.0 && o.h == hHead) {
    float fold = 1.0;
    for (int i = 0; i < 3 + uNoUnroll; i++) {
      float turn = seed + float(i) * 2.1;
      float rim = length(p - vec2(cos(turn), sin(turn)) * Rh * 0.62) - Rh * 0.8;
      fold = min(fold, abs(rim));
    }
    o.edge = min(head, fold + 0.003);
    o.h -= 0.02 * (1.0 - smoothstep(0.0, 0.03, fold));
  }
}
// Abóbora: gomos em volta do cabo, funda no meio.
void pumpkinAt(inout Hit o, vec2 q, vec2 c, float R, float seed) {
  vec2 p = rotv(q - c, seed);
  float r = length(p * vec2(1.0, 1.1)), a = atan(p.y, p.x);
  float rib = abs(cos(a * 5.0)), edge = R * (0.93 + 0.07 * rib) - r, t = clamp(r / R, 0.0, 1.0);
  float h = 0.06 + R * (1.15 * sqrt(clamp(1.0 - t * t, 0.0, 1.0)) + 0.13 * rib * t - 0.45 * exp(-t * t * 22.0));
  take(o, edge, h, M_PAINT, P_COPPER);
  if (edge > 0.0 && o.h == h) o.edge = min(edge, 0.004 + rib * r * 0.35);
  stemSpan(o, q, c, c + rotv(vec2(0.05, 0.02), -seed), 0.06 + R * 0.75, 0.13 + R * 1.05, 0.024, 0.017, M_BARK, 0.8);
}

// Horta: faixa de 2 × 1 casas vista de cima, com duas fileiras. Variação 0, repolhos (uma fileira às vezes roxa); 1,
// abóboras deitadas entre a rama e as folhas largas.
Hit vegetables(vec2 q, float seed) {
  Hit o = none();
  bool pumpkins = int(floor(mod(seed, 2.0))) == 1;
  float purpleRow = hash12(vec2(seed, 4.0)) < 0.4 ? floor(hash12(vec2(seed, 5.0)) * 2.0) : -1.0;
  for (int i = 0; i < 8 + uNoUnroll; i++) {
    float fi = float(i), row = i < 4 ? 0.0 : 1.0;
    vec2 r1 = hash22(vec2(seed + fi * 2.3, fi * 4.1 + 3.0));
    vec2 c = vec2((float(i % 4) - 1.5) * 0.5 + (r1.x - 0.5) * 0.08, (row - 0.5) * 0.5 + (r1.y - 0.5) * 0.06);
    float mound = sdEllipse(q - c, vec2(0.29, 0.2)) + (vnoise(q * 13.0 + seed) - 0.5) * 0.07;
    takeRound(o, mound, 0.0, 0.05, 0.12, M_BARK, 0.15 + 0.4 * vnoise(q * 40.0));
    if (!pumpkins) {
      if (length(q - c) < 0.34) cabbageAt(o, q, c, 0.215 + 0.035 * r1.y, fi * 1.7 + seed, row == purpleRow);
      continue;
    }
    // rama: um arco que passa pelo pé, com folhas largas de cinco pontas
    vec2 next = c + vec2(0.5, (r1.y - 0.5) * 0.16);
    vec2 mid = q - vec2(0.0, 0.05 * sin((q.x - c.x) * 12.0 + fi));
    takeRound(o, sdSegment(mid, c, i % 4 == 3 ? c + vec2(0.12, 0.05) : next, 0.014), 0.05, 0.02, 0.014, M_GRASS, 0.8);
    for (int j = 0; j < 4 + uNoUnroll; j++) {
      vec2 r2 = hash22(vec2(fi * 6.1 + float(j), seed + 8.0));
      float turn = float(j) * 1.571 + r2.x * 1.2;
      vec2 at = c + vec2(cos(turn), sin(turn)) * (0.15 + 0.05 * r2.y);
      vec2 p = rotv(q - at, turn);
      float a = atan(p.y, p.x), r = length(p), R = 0.105 + 0.03 * r2.y;
      float leaf = R * (0.76 + 0.24 * abs(cos(a * 2.5))) - r;
      float vein = abs(sin(a * 2.5)) * r;
      float h = 0.1 + 0.05 * r2.x + 0.04 * (1.0 - r / R) * 0.5 + 0.25 * min(vein, 0.05);
      take(o, leaf, h, M_GRASS, vein < 0.006 ? 1.0 : 0.35 + 0.3 * r2.y);
    }
    if (r1.x < 0.62) pumpkinAt(o, q, c + (r1.yx - 0.5) * 0.1, 0.125 + 0.07 * r1.y, fi + seed);
  }
  return o;
}

// Monte de feno: sólido redondo em pé, de barriga larga e ponta em cone, com a palha escorrendo em mechas, a estaca do
// meio saindo no alto e um forcado encostado; palha solta em volta do pé.
float hayRadius(float z, float H) {
  float t = clamp(z / H, 0.0, 1.0);
  return 0.8 * (0.9 + 0.35 * t) * pow(max(1.0 - pow(t, 1.5), 0.0), 0.75);
}
Hit haystack(vec2 q, float seed) {
  Hit o = none();
  float H = 1.2 + 0.12 * roll(seed, 1.0);
  vec2 L = uLeanVec;
  // do alto para o chão: a primeira altura em que o ponto cai dentro do monte é a que aparece
  float sd = -1e3, zHit = -1.0;
  for (int k = 0; k < 25 + uNoUnroll; k++) {
    float z = H * (1.0 - float(k) / 24.0);
    float inside = hayRadius(z, H) - length(q - L * z);
    sd = max(sd, inside);
    if (inside > 0.0 && zHit < 0.0) {
      float above = min(z + H / 24.0, H);
      for (int b = 0; b < 5 + uNoUnroll; b++) {
        float half_ = (above + z) * 0.5;
        if (hayRadius(half_, H) - length(q - L * half_) > 0.0) z = half_; else above = half_;
      }
      zHit = z;
    }
  }
  // a saia: mechas de palha que passam do pé, umas mais compridas que as outras
  float around = atan(q.y, q.x);
  float shaggy = sd + 0.07 * (vnoise(vec2(around * 13.0, seed)) - 0.4) + 0.05 * (vnoise(vec2(around * 34.0, seed + 5.0)) - 0.5);
  float z = max(zHit, 0.0);
  vec2 g = q - L * z;
  float a = atan(g.y, g.x), t = z / H;
  // mechas: compridas para baixo, tortas, em camadas que se cobrem
  float bend = a * 9.0 + 1.6 * vnoise(vec2(a * 3.0, t * 5.0) + seed);
  float layer = t * 5.0 + 0.8 * vnoise(vec2(a * 2.5 + seed, t * 2.0));
  float lock = vnoise(vec2(bend * 1.5, layer * 1.3 + seed)), fine = vnoise(vec2(bend * 7.0, layer * 2.2));
  float skirt = fract(layer);
  float h = z + 0.075 * lock + 0.03 * fine + 0.035 * (1.0 - skirt);
  take(o, shaggy, h, M_CLOTH, 1.0);
  if (shaggy > 0.0 && o.h == h) {
    o.edge = shaggy;
    // fios dourados e os vãos escuros entre as mechas, debaixo de cada camada
    if (fine < 0.24 && skirt < 0.55) o.tone = 0.62;
    else if (fine > 0.52) { o.mat = M_PAINT; o.tone = P_GOLD; }
  }
  // a estaca do meio
  stemSpan(o, q, vec2(0.0), vec2(0.015, 0.01), H - 0.1, H + 0.2, 0.034, 0.028, M_DARK, 0.6);
  // forcado encostado, do lado de quem olha: cabo no chão, dentes para cima
  if (roll(seed, 2.0) < 0.75) {
    float side = roll(seed, 3.0) < 0.5 ? -1.0 : 1.0;
    vec2 down = -normalize(L), right = vec2(down.y, -down.x) * side;
    vec2 foot = right * 0.66 + down * 0.88, head = right * 0.42 + down * 0.6;
    stemSpan(o, q, foot, head, 0.0, 0.86, 0.03, 0.026, M_WOOD, 0.9);
    stemSpan(o, q, head - right * 0.1, head + right * 0.1, 0.86, 0.86, 0.018, 0.018, M_IRON, 0.6);
    for (int i = 0; i < 3 + uNoUnroll; i++) {
      vec2 at = head + right * (float(i) - 1.0) * 0.1;
      stemSpan(o, q, at, at - down * 0.02, 0.86, 1.15, 0.018, 0.009, M_IRON, 0.6);
    }
  }
  return o;
}

// Fardo de feno: caixa de palha prensada em pé, de beiras gastas, com dois cordões que dão a volta. along = 0, comprido
// em x; 1, em y.
void baleAt(inout Hit o, vec2 q, vec2 c, float z0, bool turned, float seed) {
  vec2 hb = turned ? vec2(0.24, 0.45) : vec2(0.45, 0.24), g;
  vec2 rough = q + (vec2(vnoise(q * 42.0 + seed), vnoise(q * 42.0 - seed)) - 0.5) * 0.024;
  vec4 box = takeBox(o, rough, c, hb, z0, z0 + 0.42, M_CLOTH, 1.0, g);
  if (!won(o, box, M_CLOTH)) return;
  bool top = onFace(box, 0.0);
  float along = turned ? g.y : g.x, other = top ? (turned ? g.x : g.y) : box.y;
  // talhadas prensadas de través e os fios de palha, um a um
  float slab = vnoise(vec2(along * 17.0 + seed, other * 2.0)), fibre = vnoise(vec2(along * 11.0 + seed, other * 78.0 + 5.0 * vnoise(vec2(along * 5.0, other * 9.0) + seed)));
  float stray = vnoise(vec2(along * 34.0 + other * 30.0, along * 9.0 - other * 13.0) - seed);
  o.h += 0.02 * slab + 0.03 * fibre + 0.01 * stray + 0.05 * sqrt(clamp(box.z / 0.07, 0.0, 1.0));
  if (fibre < 0.17) o.tone = 0.64;
  else if (fibre * 0.7 + slab * 0.3 > 0.46) { o.mat = M_PAINT; o.tone = P_GOLD; }
  // cordões: afundam a palha e dão a volta (menos nas cabeceiras)
  float cord = abs(abs(along) - 0.22);
  if (!onFace(box, turned ? 2.0 : 1.0)) {
    o.h -= 0.045 * (1.0 - smoothstep(0.0, 0.06, cord));
    if (cord < 0.017) { o.mat = M_PAINT; o.tone = P_LEATHER; o.edge = 0.02; o.h += 0.02; }
  }
}
Hit hayBales(vec2 q, float seed) {
  Hit o = none();
  // dois no chão e, em dois de cada três, um atravessado em cima; às vezes o segundo está de lado
  bool stacked = roll(seed, 1.0) < 0.67, turned = !stacked && roll(seed, 2.0) < 0.6;
  // palha caída em volta: um tapete ralo e desfiado
  for (int i = 0; i < 9 + uNoUnroll; i++) {
    vec2 r = hash22(vec2(seed + float(i) * 2.3, float(i) + 9.0));
    float a = float(i) * 0.698 + r.x * 0.5;
    vec2 p = rotv(q - vec2(cos(a) * 0.5, sin(a) * 0.45 + 0.05), a + r.y);
    float fray = 0.1 * (vnoise(vec2(p.x * 7.0, p.y * 60.0) + seed) - 0.45);
    float tuft = sdEllipse(p, vec2(0.21, 0.075)) + fray;
    take(o, tuft, 0.03 + 0.05 * vnoise(vec2(p.x * 6.0, p.y * 70.0) + r), i % 2 == 0 ? M_CLOTH : M_PAINT, i % 2 == 0 ? 1.0 : P_GOLD);
  }
  baleAt(o, q, vec2(0.0, -0.25), 0.0, false, seed);
  baleAt(o, q, turned ? vec2(0.3, 0.47) : vec2(0.05, 0.25), 0.0, turned, seed + 7.0);
  if (stacked) baleAt(o, q, vec2(-0.05 + 0.12 * roll(seed, 3.0), 0.0), 0.42, true, seed + 13.0);
  return o;
}

// Cocho: caixa comprida de tábuas sobre dois cavaletes, aberta em cima; com água (o céu nela) ou com grão e feno.
Hit trough(vec2 q, float seed) {
  Hit o = none();
  const float LEN = 0.82, WID = 0.27, T = 0.035, Z0 = 0.14, Z1 = 0.46;
  bool water = roll(seed, 1.0) < 0.55;
  vec2 g;
  // cavaletes: dois pés abertos em cada ponta
  for (int i = 0; i < 4 + uNoUnroll; i++) {
    vec2 side = vec2(i % 2 == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0);
    stemSpan(o, q, side * vec2(LEN - 0.14, WID + 0.07), side * vec2(LEN - 0.14, WID - 0.02), 0.0, 0.4, 0.05, 0.04, M_DARK, 0.35);
  }
  // o que tem dentro
  vec2 at = q - uLeanVec * 0.37;
  float inner = min(LEN - abs(at.x), WID - abs(at.y));
  if (water) take(o, inner, 0.37, M_WATER, 0.5);
  else {
    float heap = 0.35 + 0.07 * vnoise(at * vec2(4.0, 6.0) + seed) + 0.035 * vnoise(at * 45.0 + seed);
    take(o, inner, heap, M_CLOTH, vnoise(at * 38.0 + seed) < 0.33 ? 0.7 : 1.0);
  }
  // as quatro paredes, cada uma de duas tábuas
  for (int i = 0; i < 4 + uNoUnroll; i++) {
    bool long_ = i < 2;
    float s = i % 2 == 0 ? -1.0 : 1.0;
    vec2 c = long_ ? vec2(0.0, s * WID) : vec2(s * LEN, 0.0);
    vec2 hb = long_ ? vec2(LEN + 0.07, T) : vec2(T, WID);
    vec4 box = takeBox(o, q, c, hb, Z0, Z1 + (long_ ? 0.0 : 0.03), M_WOOD, 0.45 + 0.3 * roll(seed, 10.0 + float(i)), g);
    if (!won(o, box, M_WOOD)) continue;
    if (!onFace(box, 0.0)) {
      // emenda entre as tábuas, um pouco torta, e a barriga de cada uma
      float seam = abs(box.y - 0.3 - 0.008 * sin(g.x * 9.0 + seed));
      o.edge = min(o.edge, seam * 0.5);
      o.h += 0.012 * sqrt(clamp(seam / 0.12, 0.0, 1.0));
      if (box.y < 0.3) o.tone = max(0.0, o.tone - 0.2);
      // pregos nas pontas
      if (long_ && length(vec2(abs(g.x) - (LEN - 0.01), abs(box.y - 0.3) - 0.075)) < 0.014) { o.mat = M_IRON; o.tone = 0.4; o.h += 0.01; }
    } else o.h += 0.012 * sqrt(clamp(box.z / T, 0.0, 1.0));
  }
  // travessas de ferro ou de madeira por cima, que seguram as paredes
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float x = (float(i) - 0.5) * 0.82;
    stemSpan(o, q, vec2(x, -WID - 0.03), vec2(x, WID + 0.03), Z1 + 0.01, Z1 + 0.01, 0.032, 0.032, M_DARK, 0.7);
  }
  return o;
}

// Espantalho: estaca em pé, braços numa travessa (que gira com o objeto), camisa velha remendada, mãos de palha, cabeça de
// saco com a cara costurada (sempre de frente para quem olha) e chapéu de palha de aba larga.
Hit scarecrow(vec2 q, float seed) {
  const float GROW = 1.1;
  q = q / GROW - uLeanVec * -0.12;
  Hit o = none();
  vec2 L = uLeanVec, up = normalize(L), right = vec2(-up.y, up.x);
  float shirt = pick4(roll(seed, 1.0), P_RED, P_BLUE, P_CLAY, P_BROWN);
  float tilt = (roll(seed, 2.0) - 0.5) * 0.14;
  // montinho e estaca
  takeRound(o, sdEllipse(q, vec2(0.17, 0.13)) + (vnoise(q * 22.0 + seed) - 0.5) * 0.04, 0.0, 0.07, 0.11, M_BARK, 0.3);
  stemSpan(o, q, vec2(0.0), vec2(0.0), 0.0, 1.3, 0.04, 0.036, M_DARK, 0.6);
  vec2 hand = vec2(0.5, 0.0);
  float zA = 1.03 + tilt, zB = 1.03 - tilt;
  // camisa: na tela, larga nos ombros e na barra, com a barra rasgada; z é a altura no plano do eixo
  float sx = dot(q, right), z = dot(q, up) / length(L);
  float flare = mix(0.225, 0.17, smoothstep(0.42, 0.85, z));
  float hem = 0.42 + 0.07 * abs(sin(sx * 21.0 + seed)) + 0.05 * vnoise(vec2(sx * 14.0, seed));
  float body = min(flare - abs(sx), min((z - hem) * 0.5, (1.14 - z - abs(sx) * 0.35) * 0.5));
  float folds = sin(sx * 36.0 + z * 5.0 + 2.0 * vnoise(vec2(sx * 6.0, z * 4.0) + seed));
  float hBody = 0.6 + 0.45 * z + 0.12 * sqrt(clamp(1.0 - sx * sx / (flare * flare), 0.0, 1.0)) + 0.016 * folds;
  take(o, body, hBody, M_PAINT, shirt);
  if (body > 0.0 && o.h == hBody) {
    // remendo quadrado com pontos, cinto de corda e a abertura do peito
    vec2 m = rotv(vec2(sx, z) - vec2(0.08, 0.66), 0.25);
    float patch_ = sdBox(m, vec2(0.065, 0.085));
    if (patch_ > 0.0) { o.tone = shirt == P_BLUE ? P_BROWN : P_ASH; o.edge = patch_; o.h += 0.012; }
    float rope = 0.022 - abs(z - 0.76 - 0.03 * sin(sx * 8.0));
    if (rope > 0.0) { o.mat = M_CLOTH; o.tone = fract(sx * 26.0 + z * 14.0) < 0.3 ? 0.3 : 0.85; o.h += 0.035; o.edge = rope; }
  }
  // mangas: caem um pouco da travessa, com dobras, e as mãos de palha
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float s = i == 0 ? -1.0 : 1.0, zHand = i == 0 ? zA : zB;
    vec2 cuff = hand * s;
    for (int j = 0; j < 7 + uNoUnroll; j++) {
      float fan = (float(j) - 3.0) * 0.27 + (hash12(vec2(seed + float(j), s)) - 0.5) * 0.2;
      vec2 straw = cuff * 0.86 + right * s * cos(fan) * 0.24;
      stemSpan(o, q, cuff * 0.8, straw, zHand, zHand - 0.05 + 0.34 * sin(fan), 0.021, 0.012, j % 2 == 0 ? M_PAINT : M_CLOTH, j % 2 == 0 ? P_GOLD : 0.92);
    }
    vec2 a = L * 1.03, ab = cuff * 0.8 + L * (zHand - 0.02) - a;
    float t = clamp(dot(q - a, ab) / dot(ab, ab), 0.0, 1.0);
    vec2 off = q - a - ab * t;
    // a manga pende: por baixo é mais larga e a barra é rasgada
    float hang = dot(off, up) < 0.0 ? 1.0 + 0.55 * t : 1.0;
    float crease = sin(t * 17.0 + dot(off, up) * 40.0 + seed);
    float w = (0.088 + 0.012 * vnoise(vec2(t * 9.0, seed + s))) * hang;
    float sleeve = min(w - length(off), (1.0 - dot(q - a, ab) / dot(ab, ab)) * length(ab) + 0.025 * sin(dot(off, up) * 60.0));
    takeRound(o, sleeve, mix(1.03, zHand, t) + 0.012 * crease, 0.09, w, M_PAINT, shirt);
  }
  // cabeça de saco
  vec2 p = q - L * 1.29;
  p = rotv(vec2(dot(p, right), dot(p, up)), tilt * 1.6);
  float head = sdEllipse(p, vec2(0.165, 0.175));
  float hHead = 1.27 + 0.13 * sqrt(clamp(head / 0.165, 0.0, 1.0));
  take(o, head, hHead, M_CLOTH, 0.86);
  if (head > 0.0 && o.h == hHead) {
    // olhos em X e a boca costurada
    vec2 e = vec2(abs(p.x) - 0.062, p.y - 0.005);
    float cross_ = max(sdSegment(e, vec2(-0.028), vec2(0.028), 0.0115), sdSegment(e, vec2(-0.028, 0.028), vec2(0.028, -0.028), 0.0115));
    float mouthY = p.y + 0.083 - 1.8 * p.x * p.x;
    float mouth = min(0.009 - abs(mouthY), 0.095 - abs(p.x));
    float stitch = min(min(0.027 - abs(mouthY), 0.09 - abs(p.x)), 0.007 - abs(fract(p.x * 22.0) - 0.5) / 22.0);
    if (max(cross_, max(mouth, stitch)) > 0.0) { o.mat = M_PAINT; o.tone = P_CHAR; o.h -= 0.02; }
  }
  // corda do pescoço
  float neck = min(0.024 - abs(p.y + 0.18), 0.1 - abs(p.x));
  take(o, neck, 1.33, M_CLOTH, fract(p.x * 30.0 + p.y * 16.0) < 0.35 ? 0.25 : 0.7);
  // chapéu de palha: aba larga caída e copa amassada com uma fita
  vec2 b = q - L * 1.5;
  b = rotv(vec2(dot(b, right), dot(b, up)), tilt * 2.4 + 0.1);
  float brim = sdEllipse(b, vec2(0.29, 0.092)) + (vnoise(b * 40.0 + seed) - 0.5) * 0.018;
  float hBrim = 1.47 + 0.03 * sqrt(clamp(brim / 0.1, 0.0, 1.0)) - 0.25 * b.x * b.x;
  take(o, brim, hBrim, M_CLOTH, 1.0);
  if (brim > 0.0 && o.h == hBrim && fract(length(b * vec2(1.0, 3.1)) * 13.0) < 0.3) { o.mat = M_PAINT; o.tone = P_GOLD; }
  vec2 k = b - vec2(0.0, 0.075);
  float crown = min(min(k.y + 0.085, 0.095 - k.y - 0.25 * abs(k.x + 0.02)), 0.135 - 0.28 * k.y - abs(k.x));
  float hCrown = 1.52 + 0.1 * sqrt(clamp(crown / 0.1, 0.0, 1.0)) + 0.3 * max(k.y, 0.0);
  take(o, crown, hCrown, M_CLOTH, 1.0);
  if (crown > 0.0 && o.h == hCrown && abs(k.y + 0.045 + k.x * k.x * 1.2) < 0.024) { o.mat = M_PAINT; o.tone = shirt == P_RED ? P_DARK : P_RED; }
  o.sd *= GROW; o.h *= GROW; o.edge *= GROW;
  return o;
}
`;

OBJETOS_FAZENDA.SHAPE_CALL = {
  wheat: "wheat(q, seed)", corn: "corn(q, seed)", vegetables: "vegetables(q, seed)", haystack: "haystack(q, seed)",
  hayBales: "hayBales(q, seed)", trough: "trough(q, seed)", scarecrow: "scarecrow(q, seed)",
};
