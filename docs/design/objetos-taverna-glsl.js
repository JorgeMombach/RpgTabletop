// GLSL da mobília de taverna (B-49): lote do salão em SHAPES (balcão, banco, banqueta, mesa comprida e mesa redonda,
// com a louça em cima). Escrito no formato do app (client/src/map/props/propShapes.ts e propShader.ts: `Hit`, `take`,
// materiais M_*) e usando os ajudantes da 2.18 (objetos-2-18-glsl.js: takeRound, uprightBar, LEAN, tintas P_*), para
// passar sem reescrever.
//
// Toda a mobília é desenhada um pouco de lado (LEAN, como a cerca e a placa da 2.18): visto de cima, um balcão ou uma
// mesa é só um retângulo; de lado aparecem a frente de tábuas, as pernas e a louça em pé, que é o que faz ler sem o
// rótulo. Diferente da 2.18, as peças aqui são caixas e cilindros em pé calculados para qualquer giro (leanBox,
// leanCylinder): o ponto da tela é seguido para baixo ao longo da subida até achar a peça, então a face que aparece é
// sempre a que está virada para quem olha, com o objeto parado ou girado. A subida vem de uLeanVec (no app já existe;
// na página, o preparo passa a do giro de cada cópia).
window.OBJETOS_TAVERNA = {};

OBJETOS_TAVERNA.HELPERS = `
// Subida na tela de um ponto em pé, por unidade de altura, no espaço do objeto: parado, (0, -LEAN); girado, gira ao
// contrário do objeto (o objeto gira, a câmera não).
uniform vec2 uLeanVec;
vec2 leanVec() { return uLeanVec; }

// Caixa em pé vista um pouco de lado, de qualquer giro: pé com centro em c (no chão do objeto), meia largura hb, de z0 a
// z1. Devolve x = distância até o contorno na tela (> 0 dentro), y = altura do ponto visto, z = distância até a borda da
// face vista e w = a face (0 = tampo, 1 = lado em x, 2 = lado em y); em g, o ponto visto, no chão, relativo a c.
vec4 leanBox(vec2 q, vec2 c, vec2 hb, float z0, float z1, out vec2 g) {
  vec2 L = leanVec(), p = q - c;
  vec2 v0 = L * z0, v1 = L * z1;
  // contorno: o retângulo arrastado de L·z0 a L·z1 (os quatro lados e os dois ao longo da subida)
  float sd = min(min(hb.x + max(v0.x, v1.x) - p.x, p.x + hb.x - min(v0.x, v1.x)),
                 min(hb.y + max(v0.y, v1.y) - p.y, p.y + hb.y - min(v0.y, v1.y)));
  vec2 v = v1 - v0;
  if (dot(v, v) > 1e-8) {
    vec2 n = normalize(vec2(-v.y, v.x));
    sd = min(sd, hb.x * abs(n.x) + hb.y * abs(n.y) - abs(dot(p - (v0 + v1) * 0.5, n)));
  }
  // de que alturas o ponto da tela cai dentro da caixa (no chão, p - L·z): a mais alta é a que aparece
  float lo = z0, hi = z1, face = 0.0;
  if (abs(L.x) < 1e-5) { if (abs(p.x) > hb.x) lo = 1e3; }
  else {
    float a = (p.x - hb.x) / L.x, b = (p.x + hb.x) / L.x;
    lo = max(lo, min(a, b));
    if (max(a, b) < hi) { hi = max(a, b); face = 1.0; }
  }
  if (abs(L.y) < 1e-5) { if (abs(p.y) > hb.y) lo = 1e3; }
  else {
    float a = (p.y - hb.y) / L.y, b = (p.y + hb.y) / L.y;
    lo = max(lo, min(a, b));
    if (max(a, b) < hi) { hi = max(a, b); face = 2.0; }
  }
  float z = hi >= lo ? hi : z1;
  g = p - L * z;
  float faceEdge = face == 0.0 ? sdBox(p - v1, hb) : min(face == 1.0 ? hb.y - abs(g.y) : hb.x - abs(g.x), min(z1 - z, z - z0) * length(L));
  return vec4(sd, z, faceEdge, face);
}
// Cilindro em pé (raio r, de z0 a z1) com o pé em c: o mesmo que leanBox, com a face 2 = o lado redondo.
vec4 leanCylinder(vec2 q, vec2 c, float r, float z0, float z1, out vec2 g) {
  vec2 L = leanVec(), p = q - c;
  float sd = sdSegment(p, L * z0, L * z1, r);
  float l2 = dot(L, L), along = dot(p, L);
  float disc = along * along - l2 * (dot(p, p) - r * r);
  float zTop = disc > 0.0 ? (along + sqrt(disc)) / l2 : z1;
  float z = clamp(zTop, z0, z1);
  float face = zTop >= z1 ? 0.0 : 2.0;
  g = p - L * z;
  vec2 dir = L / sqrt(l2);
  float side = r - abs(p.x * dir.y - p.y * dir.x);
  float faceEdge = face == 0.0 ? r - length(p - L * z1) : min(side, min(z1 - z, z - z0) * sqrt(l2));
  return vec4(sd, z, faceEdge, face);
}
// As duas entram na forma: se a peça ficou por cima, a borda dela vira a borda da face vista (traço e chanfro nas
// arestas). Devolvem o leanBox/leanCylinder, para o detalhe de cada face.
vec4 takeBox(inout Hit o, vec2 q, vec2 c, vec2 hb, float z0, float z1, int mat, float tone, out vec2 g) {
  vec4 box = leanBox(q, c, hb, z0, z1, g);
  take(o, box.x, box.y, mat, tone);
  if (box.x > 0.0 && o.h == box.y && o.mat == mat) o.edge = min(box.x, box.z);
  return box;
}
vec4 takeCylinder(inout Hit o, vec2 q, vec2 c, float r, float z0, float z1, int mat, float tone, out vec2 g) {
  vec4 cyl = leanCylinder(q, c, r, z0, z1, g);
  take(o, cyl.x, cyl.y, mat, tone);
  if (cyl.x > 0.0 && o.h == cyl.y && o.mat == mat) o.edge = min(cyl.x, cyl.z);
  return cyl;
}
// Sorteio das escolhas de forma (pernas, tábuas, tampo redondo ou quadrado): o hash12 de sementes próximas sai
// parecido (três mesas seguidas davam todas quadradas); este mistura a semente antes.
float roll(float seed, float k) { return hash12(vec2(seed * 0.7131 + k * 13.17, seed * 0.193 - k * 5.31)); }
// A face vista (o w do leanBox/leanCylinder) com folga: a comparação exata (w == 2.0) falhou na placa do notebook
// (a boca da lareira sumia), mesmo com a face certa.
bool onFace(vec4 part, float face) { return abs(part.w - face) < 0.5; }
// A peça acabou de ficar por cima (para mexer no tom, na altura e no traço só dela).
bool won(Hit o, vec4 part, int mat) { return part.x > 0.0 && o.h == part.y && o.mat == mat; }
// Perna em pé, do pé (no chão, em foot) ao topo (no chão, em top; na altura z): pode ser aberta, como na banqueta.
void legAt(inout Hit o, vec2 q, vec2 foot, vec2 top, float z, float w, int mat, float tone) {
  uprightBar(o, q, foot, top + leanVec() * z, 0.0, z, w, mat, tone);
}
// Tábua de tampo vista de cima: o tom muda por tábua, a emenda vira traço e cada tábua é um pouco abaulada (a luz pega
// as emendas). across = posição de través (no chão), width = largura da tábua. Só no tampo (face 0) da peça que ganhou.
void plankTop(inout Hit o, vec4 part, int mat, float across, float width, float seed, float baseTone) {
  if (!won(o, part, mat) || !onFace(part, 0.0)) return;
  float u = across / width, k = floor(u), f = fract(u);
  float seam = min(f, 1.0 - f) * width;
  o.tone = clamp(baseTone + (hash12(vec2(k, seed)) - 0.5) * 0.35, 0.0, 1.0);
  o.edge = min(o.edge, seam);
  o.h += 0.008 * sqrt(clamp(seam / (width * 0.5), 0.0, 1.0));
}

// --- louça ---------------------------------------------------------------------------------------------------------

// Louça e restos sobre um tampo na altura zt, com o pé em g (no chão do objeto). pick escolhe a peça: < 0,26 caneca,
// < 0,46 prato com comida, < 0,58 jarra, < 0,7 garrafa, < 0,8 tigela, < 0,9 moedas, o resto dados.
// Cada peça é feita de partes num laço, com uma chamada só de cada ajudante: escrita com uma chamada por parte (em
// ramos), a louça levava de 4 a 9 s para compilar no Direct3D do notebook (a placa de referência).
void tablewareAt(inout Hit o, vec2 q, vec2 g, float zt, float pick, float seed) {
  vec2 L = leanVec(), at;
  // 0 caneca, 1 prato, 2 jarra, 3 garrafa, 4 tigela, 5 moedas, 6 dados
  int kind = pick < 0.26 ? 0 : pick < 0.46 ? 1 : pick < 0.58 ? 2 : pick < 0.7 ? 3 : pick < 0.8 ? 4 : pick < 0.9 ? 5 : 6;
  // caneca de barro, de estanho ou de madeira com aro; cerveja com espuma (às vezes vazia)
  float mugKind = hash12(vec2(seed, 61.0));
  float mugTone = mugKind < 0.4 ? P_CLAY : mugKind < 0.7 ? P_STEEL : P_BROWN;
  bool full = hash12(vec2(seed, 63.0)) < 0.75;
  // a asa (caneca e jarra) fica de um lado
  float side = hash12(vec2(seed, kind == 0 ? 62.0 : 67.0)) < 0.5 ? -1.0 : 1.0;
  // garrafa verde ou escura, com rolha; às vezes deitada
  float bottleTone = hash12(vec2(seed, 68.0)) < 0.6 ? P_GREEN : P_DARK;
  bool lying = kind == 3 && hash12(vec2(seed, 69.0)) < 0.3;
  for (int j = 0; j < 3 + uNoUnroll; j++) {
    // a parte j: cilindro (raio > 0) ou caixa (asa, dado), com o pé em c, de z0 a z1
    vec2 c = g, hb = vec2(0.0);
    float r = 0.0, z0 = zt, z1 = zt, tone = P_WHITE;
    int mat = M_PAINT;
    if (kind == 0) {
      if (j > 1) break;
      if (j == 0) { hb = vec2(0.018, 0.011); c = g + vec2(side * 0.062, 0.0); z0 = zt + 0.03; z1 = zt + 0.1; }
      else { r = 0.05; z1 = zt + 0.12; }
      tone = mugTone;
    } else if (kind == 1) {
      // prato de barro ou de madeira, com a borda levantada
      if (j > 0) break;
      r = 0.095; z1 = zt + 0.014; tone = hash12(vec2(seed, 64.0)) < 0.6 ? P_WHITE : P_BROWN;
    } else if (kind == 2) {
      // jarra de barro: asa, gargalo mais estreito com a boca escura e a barriga
      if (j == 0) { hb = vec2(0.016, 0.01); c = g + vec2(side * 0.07, 0.0); z0 = zt + 0.07; z1 = zt + 0.17; }
      else if (j == 1) { r = 0.04; z0 = zt + 0.15; z1 = zt + 0.205; }
      else { r = 0.064; z1 = zt + 0.15; }
      tone = P_CLAY;
    } else if (kind == 3) {
      // em pé: rolha, gargalo e corpo (deitada vai com as formas arredondadas, abaixo)
      if (lying) break;
      r = j == 0 ? 0.012 : j == 1 ? 0.014 : 0.032;
      z0 = zt + (j == 0 ? 0.2 : j == 1 ? 0.13 : 0.0);
      z1 = zt + (j == 0 ? 0.225 : j == 1 ? 0.205 : 0.14);
      tone = j == 0 ? P_BROWN : bottleTone;
    } else if (kind == 4) {
      // tigela de madeira com ensopado
      if (j > 0) break;
      r = 0.06; z1 = zt + 0.045; mat = M_WOOD; tone = 0.6;
    } else if (kind == 5) {
      // moedas: uma pilha baixa e duas soltas
      c = g + (j == 0 ? vec2(0.0) : (hash22(vec2(float(j), seed + 71.0)) - 0.5) * 0.13);
      r = 0.022; z1 = zt + (j == 0 ? 0.03 : 0.006); tone = P_GOLD;
    } else {
      // dois dados de osso, com os pontos
      if (j > 1) break;
      c = g + vec2(float(j) * 0.05 - 0.025, (hash12(vec2(seed, float(j) + 72.0)) - 0.5) * 0.04);
      hb = vec2(0.016); z1 = zt + 0.032; mat = M_BONE; tone = 0.9;
    }
    vec4 part = r > 0.0 ? leanCylinder(q, c, r, z0, z1, at) : leanBox(q, c, hb, z0, z1, at);
    take(o, part.x, part.y, mat, tone);
    if (!won(o, part, mat)) continue;
    o.edge = min(part.x, part.z);
    // o detalhe de cada peça, só na parte que ficou por cima
    float radius = length(at);
    if (kind == 0 && j == 1) {
      if (onFace(part, 0.0)) {
        if (radius < 0.039) {
          o.tone = full ? P_WHITE : P_DARK; o.h -= full ? 0.006 : 0.05; o.edge = 0.039 - radius;
          if (full) o.h += 0.004 * vnoise(at * 160.0 + seed);
        }
      } else if (mugKind >= 0.7) {
        // aros de ferro na caneca de madeira
        float band = min(abs(part.y - zt - 0.022), abs(part.y - zt - 0.098));
        if (band < 0.008) { o.mat = M_IRON; o.tone = 0.5; o.edge = min(o.edge, 0.008 - band); }
      }
    } else if (kind == 1) {
      if (onFace(part, 0.0) && radius < 0.072) { o.h -= 0.004; o.edge = min(o.edge, 0.072 - radius); }
    } else if (kind == 2) {
      if (j == 1 && onFace(part, 0.0) && radius < 0.028) { o.tone = P_DARK; o.h -= 0.03; o.edge = 0.028 - radius; }
    } else if (kind == 4) {
      if (onFace(part, 0.0) && radius < 0.047) {
        o.mat = M_PAINT; o.tone = P_LEATHER; o.h -= 0.01 - 0.006 * vnoise(at * 90.0 + seed); o.edge = 0.047 - radius;
      }
    } else if (kind == 5) {
      if (j == 0 && onFace(part, 2.0) && abs(fract((part.y - zt) / 0.006) - 0.5) > 0.35) o.edge = 0.0;
    } else if (kind == 6 && onFace(part, 0.0)) {
      float n = 1.0 + floor(hash12(vec2(seed, float(j) + 73.0)) * 6.0);
      vec2 f = at / 0.016;
      float pip = 1.0;
      if (mod(n, 2.0) == 1.0) pip = min(pip, length(f));
      if (n > 1.0) pip = min(pip, min(length(f - vec2(0.55)), length(f + vec2(0.55))));
      if (n > 3.0) pip = min(pip, min(length(f - vec2(0.55, -0.55)), length(f + vec2(0.55, -0.55))));
      if (n == 6.0) pip = min(pip, min(length(f - vec2(0.55, 0.0)), length(f + vec2(0.55, 0.0))));
      if (pip < 0.2) { o.mat = M_PAINT; o.tone = P_CHAR; o.edge = 0.0; }
    }
  }
  // as formas arredondadas, deitadas no tampo: a comida do prato (pão, coxa ou queijo) e a garrafa deitada
  if (kind != 1 && !lying) return;
  vec2 p = rotv(q - g - L * (zt + (lying ? 0.03 : 0.012)), hash12(vec2(seed, lying ? 70.0 : 65.0)) * TAU);
  float food = hash12(vec2(seed, 66.0));
  for (int j = 0; j < 2 + uNoUnroll; j++) {
    float sd, base, rise, width, tone;
    int mat = M_PAINT;
    if (lying) {
      sd = j == 0 ? sdSegment(p, vec2(-0.06, 0.0), vec2(0.03, 0.0), 0.03) : sdSegment(p, vec2(0.03, 0.0), vec2(0.085, 0.0), 0.012);
      base = j == 0 ? zt : zt + 0.02; rise = j == 0 ? 0.055 : 0.02; width = j == 0 ? 0.03 : 0.012; tone = bottleTone;
    } else if (food < 0.4) {
      if (j > 0) break;
      sd = sdEllipse(p, vec2(0.055, 0.034)); base = zt + 0.014; rise = 0.035; width = 0.03; tone = P_COPPER;
    } else if (food < 0.75) {
      // coxa e o osso
      sd = j == 0 ? sdEllipse(p - vec2(-0.015, 0.0), vec2(0.04, 0.03)) : sdSegment(p, vec2(0.01, 0.0), vec2(0.06, 0.008), 0.009);
      base = zt + (j == 0 ? 0.014 : 0.016); rise = j == 0 ? 0.03 : 0.01; width = j == 0 ? 0.025 : 0.009;
      mat = j == 0 ? M_PAINT : M_BONE; tone = j == 0 ? P_LEATHER : 0.8;
    } else {
      if (j > 0) break;
      sd = min(sdSegment(p, vec2(-0.04, -0.02), vec2(0.04, -0.02), 0.01), min(0.045 - length(p - vec2(-0.04, -0.02)), p.y + 0.03));
      base = zt + 0.014; rise = 0.025; width = 0.02; tone = P_YELLOW;
    }
    takeRound(o, sd, base, rise, width, mat, tone);
    // talhos do pão
    if (!lying && food < 0.4 && sd > 0.006 && o.tone == P_COPPER && abs(fract(p.x / 0.03) - 0.5) < 0.12) { o.tone = P_YELLOW; o.edge = 0.0; }
  }
}
`;

OBJETOS_TAVERNA.SHAPES = `
// --- salão ---------------------------------------------------------------------------------------------------------

// Balcão: um pedaço de uma casa, para emendar no comprimento que for (o gerador põe um ao lado do outro). A semente diz
// qual: resto 0 (por 3) = meio, 1 = ponta da esquerda (-x), 2 = ponta da direita (+x). Tampo grosso de madeira escura
// com a frente arredondada, gasto onde se apoiam os cotovelos e com marcas de caneca; frente de tábuas deitadas numa
// moldura (o montante fica na emenda de cada pedaço), rodapé recuado e o apoio de pé de cobre; na ponta, o montante do
// canto mais grosso. Por trás (girado), a prateleira de baixo do balcão. Em cima, de vez em quando, caneca, garrafa,
// jarra, moedas ou um pano.
Hit counter(vec2 q, float seed) {
  Hit o = none();
  float variant = mod(floor(seed), 3.0);
  float endSide = variant == 1.0 ? -1.0 : variant == 2.0 ? 1.0 : 0.0;
  const float TOP = 1.05, SLAB = 0.075, D = 0.27, JOIN = 0.502;
  // de onde a onde vai este pedaço (a ponta acaba um pouco antes da casa, com o montante do canto)
  float xa = endSide < 0.0 ? -0.44 : -JOIN, xb = endSide > 0.0 ? 0.44 : JOIN;
  vec2 mid = vec2((xa + xb) * 0.5, 0.0), half_ = vec2((xb - xa) * 0.5, D);
  vec2 at;
  // rodapé recuado, escuro
  takeBox(o, q, mid + vec2(0.0, -0.02), half_ - vec2(0.0, 0.03), 0.0, 0.09, M_DARK, 0.12, at);
  // corpo: tábuas deitadas na frente e atrás, montantes na emenda
  vec4 body = takeBox(o, q, mid, half_, 0.09, TOP - SLAB, M_WOOD, 0.5, at);
  if (won(o, body, M_WOOD) && onFace(body, 2.0)) {
    float z = body.y;
    bool back = at.y < 0.0;
    float x = at.x + mid.x;
    // montante: na emenda (x = ±0,5) e no meio da casa, mais fino
    float stile = min(JOIN - abs(x), abs(x)) - (abs(x) < 0.25 ? 0.022 : 0.045);
    float rail = min(z - 0.09, TOP - SLAB - z) - 0.06;
    if (back) {
      // por trás: a prateleira aberta de baixo do balcão, escura por dentro, com uma tábua no meio
      if (stile > 0.0 && rail > 0.0) {
        float shelf = abs(z - 0.5) - 0.025;
        if (shelf < 0.0) { o.mat = M_WOOD; o.tone = 0.55; o.edge = -shelf * LEAN; }
        else { o.mat = M_DARK; o.tone = 0.04; o.h -= 0.02; o.edge = min(stile, shelf * LEAN); }
      } else { o.mat = M_DARK; o.tone = 0.35; }
    } else if (stile > 0.0 && rail > 0.0) {
      // tábua deitada do painel (o tom muda por tábua e por pedaço)
      float board = (z - 0.09) / 0.105, k = floor(board), f = fract(board);
      o.tone = 0.35 + 0.35 * hash12(vec2(k, seed));
      o.edge = min(min(stile, rail * LEAN), min(f, 1.0 - f) * 0.105 * LEAN);
      // o painel fica um pouco para dentro da moldura
      o.h -= 0.012;
    } else {
      o.mat = M_DARK; o.tone = 0.3 + 0.15 * hash12(vec2(seed, 3.0));
      o.edge = min(o.edge, max(-stile, -rail * LEAN));
    }
  }
  // tampo: madeira escura, uma tábua grossa ao comprido, a frente arredondada
  vec4 slab = takeBox(o, q, mid + vec2(0.0, 0.035), half_ + vec2(endSide == 0.0 ? 0.0 : 0.04, 0.065), TOP - SLAB, TOP, M_WOOD, 0.3, at);
  plankTop(o, slab, M_WOOD, at.y + half_.y + 0.065, half_.y + 0.065, seed, 0.3);
  if (won(o, slab, M_WOOD)) {
    if (onFace(slab, 0.0)) {
      // cotovelos: mais claro e liso perto da frente; marcas de caneca (anéis escuros)
      float front = at.y + half_.y + 0.065;
      float worn = smoothstep(0.12, 0.0, half_.y * 2.0 + 0.13 - front);
      o.tone = clamp(o.tone + 0.3 * worn, 0.0, 1.0);
      for (int i = 0; i < 2 + uNoUnroll; i++) {
        vec2 c = vec2((hash12(vec2(seed, float(i) + 5.0)) - 0.5) * 0.8, (hash12(vec2(float(i), seed + 5.0)) - 0.5) * 0.3);
        float ring = abs(length(at + mid - vec2(0.0, 0.035) - c) - 0.04);
        if (ring < 0.006 && hash12(vec2(seed, float(i) + 6.0)) < 0.7) o.tone *= 0.55;
      }
      o.h += 0.01 * sqrt(clamp((half_.y + 0.065 - abs(at.y)) / 0.06, 0.0, 1.0));
    } else {
      o.tone = 0.2;
    }
  }
  // apoio de pé de cobre, na frente, com dois suportes
  float railA = endSide < 0.0 ? -0.36 : -JOIN, railB = endSide > 0.0 ? 0.36 : JOIN;
  vec4 footRail = takeBox(o, q, vec2((railA + railB) * 0.5, D + 0.085), vec2((railB - railA) * 0.5, 0.016), 0.135, 0.168, M_PAINT, P_COPPER, at);
  if (won(o, footRail, M_PAINT)) o.h += 0.008 * sqrt(clamp(o.edge / 0.014, 0.0, 1.0));
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float x = i == 0 ? -0.3 : 0.3;
    if (endSide * x > 0.0) x = endSide * 0.34;
    takeBox(o, q, vec2(x, D + 0.045), vec2(0.012, 0.045), 0.12, 0.16, M_IRON, 0.5, at);
  }
  // ponta: o montante do canto, mais grosso, com o topo à vista
  if (endSide != 0.0) {
    vec4 post = takeBox(o, q, vec2(endSide * 0.44, D - 0.03), vec2(0.055, 0.055), 0.0, TOP - SLAB, M_DARK, 0.42, at);
    if (won(o, post, M_DARK) && onFace(post, 2.0) && abs(post.y - 0.5) < 0.03) { o.tone = 0.2; o.edge = 0.0; }
  }
  // em cima: às vezes o pano de limpar (as canecas e garrafas são a louça, outro objeto, posta pelo gerador)
  if (roll(seed, 10.0) < 0.25) {
    vec2 p = rotv(q - vec2(mid.x - 0.2, 0.12) - leanVec() * (TOP + 0.01), hash12(vec2(seed, 11.0)) * TAU);
    float cloth = sdRound(p, vec2(0.09, 0.06), 0.03) + 0.01 * (vnoise(p * 30.0 + seed) - 0.5);
    float fold = 0.008 * sin(p.x * 70.0 + p.y * 30.0);
    takeRound(o, cloth, TOP + 0.012 + fold, 0.012, 0.03, M_CLOTH, 0.82);
  }
  return o;
}

// Banco comprido de taverna, para o lado da mesa comprida: assento de uma tábua larga ou de duas, pregado em dois
// cavaletes de tábua grossa (com uma travessa embaixo) ou em quatro pernas roliças abertas. Gasto no meio do assento,
// com os pregos à vista em cima de cada perna; às vezes uma tábua rachada.
Hit bench(vec2 q, float seed) {
  Hit o = none();
  float len = 0.72 + 0.12 * hash12(vec2(seed, 1.0));
  const float H = 0.45, T = 0.055, W = 0.14;
  bool trestle = roll(seed, 2.0) < 0.6;
  vec2 at;
  float legTone = 0.5 + 0.2 * hash12(vec2(seed, 3.0));
  if (trestle) {
    for (int i = 0; i < 2 + uNoUnroll; i++) {
      float x = (i == 0 ? -1.0 : 1.0) * (len - 0.15);
      // cavalete: tábua grossa atravessada, com o pé mais largo
      takeBox(o, q, vec2(x, 0.0), vec2(0.045, W - 0.008), 0.0, 0.06, M_DARK, legTone - 0.1, at);
      takeBox(o, q, vec2(x, 0.0), vec2(0.032, W - 0.03), 0.06, H - T, M_DARK, legTone, at);
    }
    takeBox(o, q, vec2(0.0), vec2(len - 0.15, 0.022), 0.1, 0.16, M_DARK, legTone + 0.1, at);
  } else {
    for (int i = 0; i < 4 + uNoUnroll; i++) {
      vec2 s = vec2(i % 2 == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0);
      vec2 top = s * vec2(len - 0.12, W - 0.05);
      legAt(o, q, top + s * vec2(0.05, 0.05), top, H - T, 0.024, M_DARK, legTone + 0.08 * float(i));
    }
  }
  // assento: uma tábua larga ou duas, gasto no meio
  bool two = roll(seed, 4.0) < 0.7;
  vec4 seat = takeBox(o, q, vec2(0.0), vec2(len, W), H - T, H, M_WOOD, 0.5, at);
  plankTop(o, seat, M_WOOD, at.y + W, two ? W : W * 2.0, seed, 0.5);
  if (won(o, seat, M_WOOD)) {
    if (onFace(seat, 0.0)) {
      o.tone = clamp(o.tone + 0.18 * smoothstep(len * 0.8, 0.0, abs(at.x)), 0.0, 1.0);
      // pregos em cima das pernas
      // dois pregos por tábua em cima de cada perna
      float nx = len - (trestle ? 0.15 : 0.12), ny = two ? W * 0.5 : 0.06;
      if (length(vec2(abs(at.x) - nx, abs(at.y) - ny)) < 0.011) { o.mat = M_IRON; o.tone = 0.5; o.h += 0.002; }
      // rachadura numa ponta
      if (hash12(vec2(seed, 5.0)) < 0.35) {
        float crack = abs(at.y - 0.03 - 0.02 * vnoise(vec2(at.x * 12.0, seed))) ;
        if (at.x > len - 0.35 && crack < 0.004) { o.tone = 0.0; o.edge = 0.0; }
      }
    } else {
      o.tone = 0.38;
    }
  }
  return o;
}

// Banqueta: alta (para o balcão) ou baixa (para a mesa redonda), pela semente: resto 0 (por 2) = alta, 1 = baixa.
// Assento redondo de tábuas ou quadrado, três ou quatro pernas roliças abertas e, na alta, um anel de travessas para o pé.
Hit stool(vec2 q, float seed) {
  Hit o = none();
  bool tall = mod(floor(seed), 2.0) == 0.0;
  float H = tall ? 0.72 : 0.46;
  float r = 0.15 + 0.03 * hash12(vec2(seed, 1.0));
  bool square = roll(seed, 2.0) < 0.3;
  int legs = square ? 4 : 3;
  float spin = square ? 0.785 : hash12(vec2(seed, 3.0)) * TAU;
  const float T = 0.05;
  vec2 at;
  for (int i = 0; i < 4 + uNoUnroll; i++) {
    if (i >= legs) break;
    float a = spin + float(i) / float(legs) * TAU;
    vec2 dir = vec2(cos(a), sin(a));
    vec2 foot = dir * r * 1.1, top = dir * r * 0.62;
    legAt(o, q, foot, top, H - T, 0.021, M_DARK, 0.3 + 0.1 * float(i));
    if (tall) {
      // travessa até a próxima perna, na altura do pé
      float b = spin + float(i + 1) / float(legs) * TAU;
      vec2 nextDir = vec2(cos(b), sin(b));
      float t = 0.24 / (H - T);
      vec2 here = mix(foot, top, t), there = mix(nextDir * r * 1.1, nextDir * r * 0.62, t);
      uprightBar(o, q, here + leanVec() * 0.24, there + leanVec() * 0.24, 0.24, 0.24, 0.013, M_DARK, 0.45);
    }
  }
  vec4 seat = square ? takeBox(o, q, vec2(0.0), vec2(r * 0.88), H - T, H, M_WOOD, 0.5, at)
                     : takeCylinder(o, q, vec2(0.0), r, H - T, H, M_WOOD, 0.5, at);
  plankTop(o, seat, M_WOOD, rotv(at, spin).y + r, r * 0.67, seed, 0.5);
  if (won(o, seat, M_WOOD)) {
    if (onFace(seat, 0.0)) {
      // gasto no meio (onde se senta) e um pouco fundo
      float rr = length(at) / r;
      o.tone = clamp(o.tone + 0.15 * (1.0 - rr), 0.0, 1.0);
      o.h -= 0.006 * (1.0 - rr * rr);
    } else o.tone = 0.35;
  }
  return o;
}

// Mesa comprida de taverna (2,4 casas): tampo de três tábuas ao comprido com travessas nas pontas, sobre quatro pernas com
// saia ou sobre dois cavaletes com travessa e cunhas. Gasta, com nó e marcas; em cima, a louça de quem está comendo
// (prato com comida e caneca na frente de cada lugar, jarra, garrafa, tigela, moedas, dados), dos dois lados.
Hit longTable(vec2 q, float seed) {
  Hit o = none();
  float len = 1.08 + 0.1 * hash12(vec2(seed, 1.0));
  const float D = 0.38, H = 0.76, T = 0.06;
  bool trestle = roll(seed, 2.0) < 0.45;
  float legTone = 0.5 + 0.2 * hash12(vec2(seed, 3.0));
  vec2 at;
  if (trestle) {
    float lx = len - 0.28;
    for (int i = 0; i < 2 + uNoUnroll; i++) {
      float x = i == 0 ? -lx : lx;
      takeBox(o, q, vec2(x, 0.0), vec2(0.075, D - 0.03), 0.0, 0.07, M_DARK, legTone - 0.1, at);
      takeBox(o, q, vec2(x, 0.0), vec2(0.045, D - 0.12), 0.07, H - T, M_DARK, legTone, at);
      // cunha atravessando o cavalete, segurando a travessa
      takeBox(o, q, vec2(x + (i == 0 ? -0.07 : 0.07), 0.0), vec2(0.018, 0.045), 0.2, 0.32, M_WOOD, 0.75, at);
    }
    takeBox(o, q, vec2(0.0), vec2(lx + 0.06, 0.03), 0.22, 0.3, M_DARK, legTone + 0.1, at);
  } else {
    for (int i = 0; i < 4 + uNoUnroll; i++) {
      vec2 s = vec2(i % 2 == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0);
      takeBox(o, q, s * vec2(len - 0.1, D - 0.08), vec2(0.042), 0.0, H - T, M_DARK, legTone + 0.05 * float(i), at);
    }
    vec4 apron = takeBox(o, q, vec2(0.0), vec2(len - 0.1, D - 0.08), H - T - 0.09, H - T, M_DARK, legTone + 0.12, at);
    if (won(o, apron, M_DARK) && !onFace(apron, 0.0)) o.edge = min(o.edge, 0.012);
  }
  // tampo: três tábuas ao comprido; travessas atravessadas nas pontas com cavilhas
  vec4 top = takeBox(o, q, vec2(0.0), vec2(len, D), H - T, H, M_WOOD, 0.5, at);
  if (won(o, top, M_WOOD)) {
    if (onFace(top, 0.0)) {
      float cap = len - abs(at.x);
      if (cap < 0.09) {
        o.tone = 0.35 + 0.2 * hash12(vec2(seed, at.x > 0.0 ? 4.0 : 5.0));
        o.edge = min(o.edge, cap);
        o.h += 0.006 * sqrt(clamp(min(cap, 0.09 - cap) / 0.045, 0.0, 1.0));
        for (int i = 0; i < 3 + uNoUnroll; i++) {
          float py = (float(i) - 1.0) * D * 0.66;
          if (length(vec2(cap - 0.045, at.y - py)) < 0.013) { o.mat = M_DARK; o.tone = 0.1; }
        }
      } else {
        plankTop(o, top, M_WOOD, at.y + D, D * 2.0 / 3.0, seed, 0.5);
        o.edge = min(o.edge, cap - 0.09);
        // nó numa tábua e marca de faca
        vec2 knot = vec2((hash12(vec2(seed, 6.0)) - 0.5) * len, (hash12(vec2(seed, 7.0)) - 0.5) * D);
        float kd = length((at - knot) * vec2(0.6, 1.0));
        if (kd < 0.03) o.tone *= 0.45 + 0.5 * smoothstep(0.0, 0.03, kd);
        float cut = sdSegment(at, knot + vec2(0.15, 0.06), knot + vec2(0.32, 0.03), 0.003);
        if (cut > 0.0 && hash12(vec2(seed, 8.0)) < 0.6) { o.tone *= 0.5; o.edge = 0.0; }
      }
    } else {
      o.tone = 0.38;
    }
  }
  // a louça é outro objeto (tableware), posto em cima pelo gerador
  return o;
}

// Mesa redonda (ou quadrada, uma vez em quatro): tampo de tábuas sobre um pé central com três ou quatro patas, ou sobre
// quatro pernas; louça de dois ou três lugares e alguma coisa no meio.
Hit roundTable(vec2 q, float seed) {
  Hit o = none();
  float r = 0.44 + 0.06 * hash12(vec2(seed, 1.0));
  const float H = 0.74, T = 0.055;
  bool square = roll(seed, 2.0) < 0.25;
  bool pedestal = !square && roll(seed, 3.0) < 0.6;
  float spin = hash12(vec2(seed, 4.0)) * TAU;
  float legTone = 0.5 + 0.2 * hash12(vec2(seed, 5.0));
  vec2 at;
  if (pedestal) {
    int feet = roll(seed, 6.0) < 0.5 ? 3 : 4;
    for (int i = 0; i < 4 + uNoUnroll; i++) {
      if (i >= feet) break;
      float a = spin + float(i) / float(feet) * TAU;
      vec2 dir = vec2(cos(a), sin(a));
      // pata: sai do pé central e desce até o chão, arredondada
      uprightBar(o, q, dir * 0.3 + leanVec() * 0.03, dir * 0.06 + leanVec() * 0.16, 0.03, 0.16, 0.035, M_DARK, legTone + 0.06 * float(i));
    }
    vec4 post = takeCylinder(o, q, vec2(0.0), 0.075, 0.0, H - T, M_DARK, legTone, at);
    if (won(o, post, M_DARK) && onFace(post, 2.0) && abs(post.y - 0.18) < 0.025) { o.tone = 0.15; o.edge = 0.0; }
  } else {
    for (int i = 0; i < 4 + uNoUnroll; i++) {
      vec2 s = rotv(vec2(i % 2 == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0) * r * (square ? 0.72 : 0.5), square ? 0.0 : spin);
      takeBox(o, q, s, vec2(0.04), 0.0, H - T, M_DARK, legTone + 0.05 * float(i), at);
    }
  }
  vec4 top = square ? takeBox(o, q, vec2(0.0), vec2(r * 0.9), H - T, H, M_WOOD, 0.5, at)
                    : takeCylinder(o, q, vec2(0.0), r, H - T, H, M_WOOD, 0.5, at);
  plankTop(o, top, M_WOOD, rotv(at, square ? 0.0 : spin).y + r, r * 0.5, seed, 0.5);
  if (won(o, top, M_WOOD)) {
    if (onFace(top, 0.0)) {
      // a borda gasta, mais clara; um anel de caneca
      float rim = square ? r * 0.9 - max(abs(at.x), abs(at.y)) : r - length(at);
      o.tone = clamp(o.tone + 0.15 * smoothstep(0.08, 0.0, rim), 0.0, 1.0);
      vec2 c = rotv(vec2(r * 0.4, 0.0), spin + 2.0);
      if (abs(length(at - c) - 0.04) < 0.005 && hash12(vec2(seed, 7.0)) < 0.6) o.tone *= 0.55;
    } else o.tone = 0.38;
  }
  // a louça é outro objeto (tableware), posto em cima pelo gerador
  return o;
}

// Louça (B-49): objeto à parte, posto em cima da mesa ou do balcão (o gerador põe com o mesmo giro e tamanho do móvel;
// desenhada depois dele, fica por cima). Dentro da forma da mesa a louça deixava cada mesa de 3 a 5 s para compilar no
// Direct3D do notebook; sozinha, é uma forma pequena. A semente diz o arranjo: 0 = mesa redonda (dois ou três lugares
// em volta e alguma coisa no meio), 1 = mesa comprida (lugares dos dois lados e coisas no meio), 2 = balcão (uma ou
// duas coisas: caneca, garrafa, jarra ou moedas).
Hit tableware(vec2 q, float seed) {
  Hit o = none();
  float variant = mod(floor(seed), 3.0);
  // as alturas dos tampos (roundTable, longTable e o balcão)
  float zt = variant == 0.0 ? 0.74 : variant == 1.0 ? 0.76 : 1.06;
  float spin = hash12(vec2(seed, 4.0)) * TAU;
  const float LEN = 1.13, D = 0.38;
  int places = variant == 0.0 ? 2 + int(roll(seed, 8.0) * 2.0) : variant == 1.0 ? 2 + int(roll(seed, 9.0) * 3.0) : 1 + int(roll(seed, 7.0) * 2.0);
  // um laço só, com uma chamada de tablewareAt (cada chamada é a função inteira para compilar)
  for (int i = 0; i < 10 + uNoUnroll; i++) {
    vec2 g;
    float pick, pieceSeed;
    if (variant == 2.0) {
      if (i >= places) break;
      float fi = float(i);
      g = vec2((fi - 0.5) * 0.4 * float(places - 1) + (hash12(vec2(seed, fi + 8.0)) - 0.5) * 0.15, 0.05 + (hash12(vec2(fi, seed + 8.0)) - 0.5) * 0.2);
      float choice = hash12(vec2(seed, fi + 9.0));
      pick = choice < 0.45 ? 0.1 : choice < 0.65 ? 0.62 : choice < 0.8 ? 0.5 : 0.85;
      pieceSeed = seed + fi * 13.0;
    } else if (i < 8) {
      // i par: o prato do lugar i/2; ímpar: a caneca do lado
      int place = i / 2;
      if (place >= places) continue;
      float fi = float(place);
      vec2 aside;
      if (variant == 0.0) {
        vec2 dir = rotv(vec2(1.0, 0.0), spin + fi / float(places) * TAU);
        g = dir * 0.28;
        aside = rotv(dir, 1.57) * 0.13;
      } else {
        float side = mod(fi, 2.0) == 0.0 ? 1.0 : -1.0;
        g = vec2(-LEN + 0.32 + (fi + 0.5 * hash12(vec2(seed, fi + 10.0))) * (2.0 * LEN - 0.64) / float(places), side * (D - 0.13));
        aside = vec2(0.13, -side * 0.04);
      }
      pick = 0.3;
      pieceSeed = seed + fi * 7.0;
      if (i % 2 == 1) {
        if (hash12(vec2(fi, seed + 11.0)) >= 0.78) continue;
        g += aside;
        pick = 0.1;
        pieceSeed = seed + fi * 11.0;
      }
    } else {
      // no meio: uma coisa na redonda (às vezes nenhuma), duas na comprida
      float fi = float(i - 8);
      if (variant == 0.0 && (i > 8 || hash12(vec2(seed, 10.0)) >= 0.7)) continue;
      g = variant == 0.0 ? rotv(vec2(0.06, 0.0), spin) : vec2((hash12(vec2(seed, fi + 12.0)) - 0.5) * LEN * 1.2, (hash12(vec2(fi, seed + 12.0)) - 0.5) * 0.12);
      pick = 0.46 + 0.54 * hash12(vec2(seed, fi + 13.0));
      pieceSeed = seed + fi * 17.0 + 3.0;
    }
    tablewareAt(o, q, g, zt, pick, pieceSeed);
  }
  return o;
}
`;

// --- paredes e cozinha ---------------------------------------------------------------------------------------------
// Tudo encostado na parede: o fundo fica em -y e a frente em +y (parado, a frente é a que aparece). Girado (encostado na
// parede do lado), aparece o lado, porque as peças são as mesmas caixas e cilindros em pé de qualquer giro.
OBJETOS_TAVERNA.SHAPES_B = `
// Cilindro deitado com o eixo em y (o barril no cavalete), eixo na altura zc e em x = 0: a altura do ponto visto no lado
// redondo (o mais alto do raio de visão; -1e3 se o raio não pega) e quanto o ponto passa para dentro do contorno.
vec2 caskSide(vec2 p, vec2 L, float zc, float r) {
  float A = L.x * L.x + 1.0, B = L.x * p.x + zc, C = p.x * p.x + zc * zc - r * r;
  float disc = B * B - A * C;
  return vec2(disc >= 0.0 ? (B + sqrt(disc)) / A : -1e3, r - abs(L.x * zc - p.x) / sqrt(A));
}
// Barril deitado (eixo em y), pé em c, meio comprimento hl, raio R na barriga, eixo na altura zc. Devolve (contorno, altura
// vista, borda, face: 0 = aduelas, 2 = tampo da frente, 3 = tampo de trás); em at, nas aduelas (ângulo em volta do eixo,
// posição ao comprido) e nos tampos o ponto no disco (de través, altura a partir do eixo).
vec4 leanCask(vec2 q, vec2 c, float hl, float R, float zc, out vec2 at) {
  vec2 L = leanVec(), p = q - c;
  // a barriga: o raio depende de onde ao comprido, que depende da altura achada (duas passadas bastam)
  vec2 side = caskSide(p, L, zc, R);
  float s = clamp((p.y - L.y * side.x) / hl, -1.0, 1.0);
  side = caskSide(p, L, zc, R * (0.86 + 0.14 * (1.0 - s * s)));
  float along = p.y - L.y * side.x;
  float z = -1e3, face = 0.0, edge = 0.0;
  float sd = min(side.y, hl - abs(along));
  if (side.x > -1e2 && abs(along) <= hl) {
    z = side.x; edge = sd;
    at = vec2(atan(p.x - L.x * z, z - zc), along);
  }
  float rEnd = R * 0.86;
  for (int k = 0; k < 2 + uNoUnroll; k++) {
    if (abs(L.y) < 1e-4) break;
    float se = k == 0 ? hl : -hl;
    float ze = (p.y - se) / L.y;
    vec2 disk = vec2(p.x - L.x * ze, ze - zc);
    float inEnd = rEnd - length(disk);
    sd = max(sd, inEnd);
    if (inEnd > 0.0 && ze > z) { z = ze; face = k == 0 ? 2.0 : 3.0; at = disk; edge = inEnd; }
  }
  return vec4(sd, z, edge, face);
}
// Pedra de alvenaria rústica numa face: pedras de tamanho parecido (Voronoi alongado), argamassa entre elas. Devolve
// (distância até a argamassa, tom da pedra, quanto a pedra estufa no meio). uv = posição na face (casas).
vec3 stoneCourse(vec2 uv, float seed) {
  vec2 toCenter;
  vec3 v = voronoi(uv * vec2(4.2, 6.5) + seed * 3.1, toCenter);
  float mortar = v.y / 6.5;
  return vec3(mortar, v.z, sqrt(clamp(mortar / 0.03, 0.0, 1.0)));
}
// Ponto numa face em pé de plano y = yPlane (os pendurados na bancada): devolve (x no chão, altura); de quina (girado
// 90°), fora.
vec2 onPlaneY(vec2 q, vec2 c, float yPlane) {
  vec2 L = leanVec(), p = q - c;
  if (abs(L.y) < 0.15) return vec2(1e3);
  float z = (p.y - yPlane) / L.y;
  return vec2(p.x - L.x * z, z);
}

// Prateleira de garrafas (atrás do balcão): fundo de tábuas em pé, dois montantes, quatro prateleiras e o tampo com
// moldura. Em cada prateleira, garrafas verdes e escuras de alturas diferentes, jarras de barro, canecas viradas e às
// vezes um queijo ou uma pilha de pratos; umas vagas vazias.
Hit bottleShelf(vec2 q, float seed) {
  Hit o = none();
  const float W = 0.8, D = 0.16, H = 1.7;
  vec2 L = leanVec(), at;
  vec4 back = takeBox(o, q, vec2(0.0, -D + 0.015), vec2(W - 0.04, 0.015), 0.0, H - 0.04, M_DARK, 0.3, at);
  if (won(o, back, M_DARK) && onFace(back, 2.0)) {
    float u = (at.x + W) / 0.16, f = fract(u);
    o.tone = 0.18 + 0.2 * hash12(vec2(floor(u), seed));
    o.edge = min(o.edge, min(f, 1.0 - f) * 0.16);
    // as costas (girada 180°, a subida vai para trás dela e é o que aparece): tábuas de madeira clara, não uma caixa preta
    if (leanVec().y > 0.0) { o.mat = M_WOOD; o.tone = 0.35 + 0.3 * hash12(vec2(floor(u), seed + 3.0)); }
  }
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    vec4 post = takeBox(o, q, vec2(i == 0 ? -W + 0.03 : W - 0.03, 0.0), vec2(0.03, D), 0.0, H - 0.04, M_DARK, 0.5, at);
    if (won(o, post, M_DARK) && onFace(post, 0.0)) { o.mat = M_RINGS; o.tone = 0.5; }
  }
  // tampo com moldura, um pouco mais largo
  vec4 crown = takeBox(o, q, vec2(0.0, 0.01), vec2(W + 0.03, D + 0.025), H - 0.04, H, M_DARK, 0.55, at);
  plankTop(o, crown, M_DARK, at.y + D + 0.025, (D + 0.025) * 2.0, seed, 0.55);
  for (int level = 0; level < 4 + uNoUnroll; level++) {
    float fl = float(level);
    float zb = 0.06 + fl * 0.4;
    vec4 board = takeBox(o, q, vec2(0.0), vec2(W - 0.06, D), zb, zb + 0.035, M_WOOD, 0.5, at);
    if (won(o, board, M_WOOD) && onFace(board, 2.0)) o.tone = 0.42;
    zb += 0.035;
    // as três vagas mais perto do ponto (na altura do meio das garrafas)
    vec2 g = q - L * (zb + 0.12);
    float slot = floor(g.x / 0.12 + 0.5);
    for (int k = -1; k < 2 + uNoUnroll; k++) {
      float sx = slot + float(k);
      if (abs(sx * 0.12) > W - 0.12) continue;
      float pick = hash12(vec2(sx + fl * 31.0, seed));
      if (pick < 0.12) continue;
      vec2 c = vec2(sx * 0.12 + (hash12(vec2(seed, sx + fl * 7.0)) - 0.5) * 0.03, (hash12(vec2(sx, seed + fl)) - 0.5) * 0.06);
      float tone = hash12(vec2(sx * 3.0 + fl, seed + 5.0)) < 0.6 ? P_GREEN : P_DARK;
      if (pick < 0.62) {
        // garrafa: corpo, ombro, gargalo e rolha (a altura muda)
        float tall = 0.17 + 0.08 * hash12(vec2(seed + fl, sx + 2.0));
        takeCylinder(o, q, c, 0.011, zb + tall + 0.06, zb + tall + 0.085, M_PAINT, P_BROWN, at);
        takeCylinder(o, q, c, 0.014, zb + tall - 0.02, zb + tall + 0.065, M_PAINT, tone, at);
        takeCylinder(o, q, c, 0.024, zb + tall - 0.05, zb + tall - 0.01, M_PAINT, tone, at);
        vec4 body = takeCylinder(o, q, c, 0.034, zb, zb + tall - 0.04, M_PAINT, tone, at);
        // rótulo de papel em algumas
        if (won(o, body, M_PAINT) && onFace(body, 2.0) && hash12(vec2(sx, fl + seed)) < 0.4 && abs(body.y - zb - tall * 0.45) < 0.035) o.tone = P_WHITE;
      } else if (pick < 0.78) {
        takeCylinder(o, q, c, 0.03, zb + 0.15, zb + 0.19, M_PAINT, P_CLAY, at);
        takeCylinder(o, q, c, 0.052, zb, zb + 0.16, M_PAINT, P_CLAY, at);
      } else if (pick < 0.92) {
        vec4 mug = takeCylinder(o, q, c, 0.045, zb, zb + 0.11, M_PAINT, hash12(vec2(sx, seed)) < 0.5 ? P_STEEL : P_CLAY, at);
        if (won(o, mug, M_PAINT) && onFace(mug, 2.0) && abs(mug.y - zb - 0.09) < 0.008) o.edge = 0.0;
      } else {
        // queijo (roda) ou pilha de pratos
        bool cheese = hash12(vec2(seed, sx + fl * 3.0)) < 0.5;
        vec4 wheel = takeCylinder(o, q, c, cheese ? 0.08 : 0.07, zb, zb + (cheese ? 0.07 : 0.05), M_PAINT, cheese ? P_YELLOW : P_WHITE, at);
        if (won(o, wheel, M_PAINT) && onFace(wheel, 2.0) && !cheese && abs(fract((wheel.y - zb) / 0.012) - 0.5) > 0.3) o.edge = 0.0;
      }
    }
  }
  return o;
}

// Barris de chope deitados num cavalete: dois ou três barris (o tampo de frente, com a torneira de cobre, a marca
// queimada e a conta de giz), sobre duas vigas com calços; aduelas e aros de ferro de lado. Uma caneca embaixo da
// torneira em alguns.
Hit aleCask(vec2 q, float seed) {
  Hit o = none();
  int count = roll(seed, 1.0) < 0.55 ? 2 : 3;
  const float R = 0.26, HL = 0.3, ZC = 0.44;
  float step_ = 0.58;
  float span = step_ * float(count - 1) * 0.5;
  vec2 at;
  // cavalete: duas vigas ao comprido de x, na frente e atrás
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    vec4 beam = takeBox(o, q, vec2(0.0, i == 0 ? -0.19 : 0.19), vec2(span + 0.3, 0.045), 0.0, 0.17, M_DARK, 0.45 + 0.1 * float(i), at);
    if (won(o, beam, M_DARK) && onFace(beam, 1.0)) { o.mat = M_RINGS; o.tone = 0.5; }
  }
  for (int i = 0; i < 3 + uNoUnroll; i++) {
    if (i >= count) break;
    float fi = float(i);
    vec2 c = vec2(-span + fi * step_, 0.0);
    vec4 cask = leanCask(q, c, HL, R, ZC, at);
    float tone = 0.35 + 0.35 * hash12(vec2(seed, fi + 2.0));
    take(o, cask.x, cask.y, M_WOOD, tone);
    if (cask.x > 0.0 && o.h == cask.y && o.mat == M_WOOD) {
      o.edge = min(cask.x, cask.z);
      if (onFace(cask, 0.0)) {
        // aduelas (o tom muda e a emenda vira traço) e quatro aros de ferro
        float stave = at.x / TAU * 18.0 + fi, f = fract(stave);
        o.tone = clamp(tone + (hash12(vec2(floor(stave), seed + fi)) - 0.5) * 0.3, 0.0, 1.0);
        o.edge = min(o.edge, min(f, 1.0 - f) * R * TAU / 18.0);
        float s = abs(at.y);
        float hoop = min(abs(s - (HL - 0.045)), abs(s - HL * 0.42));
        if (hoop < 0.022) { o.mat = M_IRON; o.tone = 0.5; o.edge = min(o.edge, 0.022 - hoop); o.h += 0.006; }
      } else {
        // tampo: tábuas em pé, o aro de ferro em volta, a marca queimada e a conta de giz
        vec2 d = at;
        float rim = R * 0.86 - length(d);
        float board = d.x / 0.085 + 0.5, f = fract(board);
        o.tone = 0.55 + 0.2 * hash12(vec2(floor(board), seed + fi));
        o.edge = min(o.edge, min(f, 1.0 - f) * 0.085);
        if (rim < 0.028) { o.mat = M_IRON; o.tone = 0.5; o.edge = min(cask.z, abs(rim - 0.028)); o.h += 0.008; }
        else if (onFace(cask, 2.0)) {
          float brand = abs(length(d - vec2(0.0, 0.07)) - 0.045);
          if (brand < 0.007 && hash12(vec2(seed, fi + 4.0)) < 0.7) { o.mat = M_PAINT; o.tone = P_CHAR; o.edge = 0.0; }
          vec2 tally = d - vec2(0.09, -0.02);
          float marks = abs(fract(tally.x / 0.02) - 0.5) * 0.02;
          if (abs(tally.y) < 0.03 && tally.x > 0.0 && tally.x < 0.02 * (2.0 + floor(hash12(vec2(fi, seed)) * 4.0)) && marks < 0.003) { o.mat = M_PAINT; o.tone = P_WHITE; o.edge = 0.0; }
        }
      }
    }
    // torneira de cobre embaixo do meio do tampo, com a manopla em cima
    takeBox(o, q, c + vec2(0.0, HL + 0.05), vec2(0.016, 0.05), ZC - 0.14, ZC - 0.105, M_PAINT, P_COPPER, at);
    takeBox(o, q, c + vec2(0.0, HL + 0.09), vec2(0.015, 0.015), ZC - 0.18, ZC - 0.1, M_PAINT, P_COPPER, at);
    takeBox(o, q, c + vec2(0.0, HL + 0.04), vec2(0.035, 0.008), ZC - 0.1, ZC - 0.065, M_PAINT, P_COPPER, at);
    // às vezes uma caneca de barro no chão, embaixo da torneira
    if (hash12(vec2(seed, fi + 5.0)) < 0.35) {
      vec4 mug = takeCylinder(o, q, c + vec2(0.0, HL + 0.09), 0.05, 0.0, 0.12, M_PAINT, P_CLAY, at);
      if (won(o, mug, M_PAINT) && onFace(mug, 0.0) && length(at) < 0.039) { o.tone = P_WHITE; o.h -= 0.006; o.edge = 0.039 - length(at); }
    }
  }
  return o;
}

// Lareira de pedra encostada na parede: corpo de alvenaria rústica com a boca em arco (a fuligem por dentro, a lenha e o
// fogo), as pedras do arco em leque com a chave no meio, a viga de madeira escura em cima (com uma jarra, uma caneca ou
// uma garrafa) e a chaminé subindo mais estreita; a laje do chão na frente.
Hit fireplace(vec2 q, float seed) {
  Hit o = none();
  const float W = 0.78, D = 0.27, H = 1.12;
  vec2 at;
  // laje da frente: duas ou três lajes grandes
  vec4 hearth = takeBox(o, q, vec2(0.0, D + 0.1), vec2(W + 0.04, 0.12), 0.0, 0.06, M_STONE, 0.6, at);
  if (won(o, hearth, M_STONE) && onFace(hearth, 0.0)) {
    float u = (at.x + W) / 0.55, f = fract(u);
    o.tone = 0.45 + 0.3 * hash12(vec2(floor(u), seed));
    o.edge = min(o.edge, min(f, 1.0 - f) * 0.55);
  }
  // chaminé
  vec2 atFlue, atBody;
  vec4 flue = takeBox(o, q, vec2(0.0, -0.06), vec2(W * 0.68, D - 0.06), H, 1.85, M_STONE, 0.5, atFlue);
  vec4 body = takeBox(o, q, vec2(0.0), vec2(W, D), 0.06, H, M_STONE, 0.5, atBody);
  bool onFlue = won(o, flue, M_STONE), onBody = won(o, body, M_STONE);
  if (onFlue || onBody) {
    // escolha com if: o ternário entre dois vec4 saiu com lixo na placa (a face vinha errada)
    vec4 part = body;
    at = atBody;
    if (onFlue) { part = flue; at = atFlue; }
    vec2 face = onFace(part, 0.0) ? at : onFace(part, 1.0) ? vec2(at.y, part.y) : vec2(at.x, part.y);
    vec3 stone = stoneCourse(face, seed + (onFlue ? 7.0 : 0.0));
    o.tone = 0.3 + 0.55 * stone.y;
    o.edge = min(o.edge, stone.x);
    o.h += 0.012 * stone.z;
    // boca em arco na frente do corpo
    if (onBody && onFace(part, 2.0) && at.y > 0.0) {
      float x = at.x, z = part.y;
      float spring = 0.44, half_ = 0.43;
      float arch = z < spring ? half_ - abs(x) : half_ - length(vec2(x, (z - spring) * 1.3));
      float inMouth = min(arch, z - 0.06);
      if (inMouth > 0.0) {
        // dentro: fuligem no fundo (acesa em volta do fogo), os cães de ferro, a lenha cruzada, as brasas e as línguas
        o.mat = M_PAINT; o.tone = P_DARK; o.h -= 0.15; o.edge = inMouth;
        float glow = length(vec2(x * 0.8, z - 0.2)) + 0.05 * vnoise(vec2(x, z) * 9.0 + seed);
        if (glow < 0.2) o.tone = P_COPPER;
        else if (glow < 0.3) o.tone = P_BROWN;
        for (int k = 0; k < 2 + uNoUnroll; k++) {
          float dogX = k == 0 ? -0.26 : 0.26;
          float dog = min(0.018 - abs(x - dogX), 0.2 - z);
          if (dog > 0.0) { o.mat = M_IRON; o.tone = 0.45; o.edge = dog; o.h += 0.04; }
        }
        float lean_ = roll(seed, 7.0) < 0.5 ? 1.0 : -1.0;
        float logA = 0.06 - length(vec2(x, z) - vec2(clamp(x, -0.3, 0.28), 0.11 + 0.05 * lean_ * (x + 0.01) / 0.29));
        float logB = 0.05 - length(vec2(x, z) - vec2(clamp(x, -0.24, 0.3), 0.2 - 0.06 * lean_ * (x - 0.03) / 0.27));
        float logs = max(logA, logB);
        if (logs > 0.0) {
          o.mat = M_BARK; o.tone = 0.5; o.edge = logs; o.h += 0.06 * sqrt(logs / 0.06);
          // a ponta cortada e as gretas acesas
          if (vnoise(vec2(x * 40.0, z * 18.0) + seed) > 0.7) { o.mat = M_PAINT; o.tone = P_COPPER; }
        }
        // três línguas de fogo (alturas e balanço pela semente) e as brasas embaixo
        for (int k = 0; k < 3 + uNoUnroll; k++) {
          float fk = float(k);
          float tall = 0.26 + 0.2 * hash12(vec2(seed, fk + 30.0)) + (k == 1 ? 0.1 : 0.0);
          float t = (z - 0.13) / tall;
          float sway = 0.04 * sin(t * 4.0 + seed + fk * 2.0) * t;
          float width = 0.085 * pow(max(1.0 - t, 0.0), 0.7) * (0.5 + t * 2.5 > 1.0 ? 1.0 : 0.5 + t * 2.5);
          float tongue = width - abs(x - (fk - 1.0) * 0.13 - sway);
          if (t > 0.0 && t < 1.0 && tongue > 0.0 && (logs < 0.0 || t > 0.35)) { o.mat = M_FLAME; o.tone = 0.5; o.edge = 1.0; o.h += 0.1; }
        }
        if (z < 0.1 && vnoise(vec2(x * 30.0, seed)) > 0.4 && o.mat == M_PAINT) { o.mat = vnoise(vec2(x * 55.0, z * 40.0 + seed)) > 0.6 ? M_FLAME : M_PAINT; o.tone = o.mat == M_FLAME ? 0.5 : P_COPPER; }
      } else if (inMouth > -0.08 && z > 0.06) {
        // pedras do arco em leque, a chave em cima
        float ang = atan(x, max(z - spring, 0.0) * 1.3);
        float voussoir = z < spring ? floor(z / 0.11) : floor(ang / 0.33);
        o.tone = 0.55 + 0.3 * hash12(vec2(voussoir, seed + 9.0));
        float seam = z < spring ? abs(fract(z / 0.11) - 0.5) * 0.11 : abs(fract(ang / 0.33) - 0.5) * 0.33 * 0.4;
        o.edge = min(-inMouth, min(0.08 + inMouth, seam));
        if (z > spring && abs(x) < 0.05) { o.tone = 0.9; o.h += 0.01; }
      }
      // fuligem subindo da boca
      if (inMouth <= 0.0 && abs(x) < 0.3 && z > spring && z < spring + 0.45 && o.mat == M_STONE) o.tone *= 0.55 + 0.45 * smoothstep(0.0, 0.45, z - spring - 0.1 + abs(x) * 0.5);
    }
  }
  // viga do console, de madeira escura, saindo um pouco na frente
  vec4 mantel = takeBox(o, q, vec2(0.0, 0.03), vec2(W + 0.06, D + 0.04), H - 0.02, H + 0.08, M_DARK, 0.5, at);
  plankTop(o, mantel, M_DARK, at.y + D + 0.04, (D + 0.04) * 2.0, seed, 0.5);
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float fi = float(i);
    if (roll(seed, fi + 4.0) < 0.3) continue;
    vec2 c = vec2((fi - 0.5) * 0.8 + (hash12(vec2(seed, fi + 5.0)) - 0.5) * 0.2, D - 0.04);
    // pote de barro ou garrafa (o pescoço é o mesmo cilindro, mais alto e fino), boca escura
    bool bottle = hash12(vec2(seed, fi + 6.0)) < 0.4;
    float r = bottle ? 0.034 : 0.06 + 0.015 * hash12(vec2(seed, fi + 7.0));
    vec4 pot = takeCylinder(o, q, c, r, H + 0.08, H + 0.08 + (bottle ? 0.2 : 0.11 + 0.05 * hash12(vec2(fi, seed + 7.0))), M_PAINT, bottle ? P_GREEN : P_CLAY, at);
    if (won(o, pot, M_PAINT) && onFace(pot, 0.0) && length(at) < r * 0.6) { o.tone = P_DARK; o.h -= 0.02; o.edge = r * 0.6 - length(at); }
  }
  return o;
}

// Fogão da cozinha: bloco de tijolo com a chapa de ferro em cima (duas bocas com os anéis), a portinhola de ferro do fogo
// na frente (brasa nas frestas), o cinzeiro embaixo e o cano de ferro subindo atrás; em cima, um caldeirão com ensopado e
// a concha, e uma frigideira de cobre ou de ferro.
Hit kitchenStove(vec2 q, float seed) {
  Hit o = none();
  const float W = 0.55, D = 0.32, H = 0.78;
  vec2 at;
  // cano
  vec4 pipe = takeCylinder(o, q, vec2(0.32, -D + 0.08), 0.055, H, 1.85, M_IRON, 0.5, at);
  if (won(o, pipe, M_IRON) && onFace(pipe, 2.0) && abs(pipe.y - 1.3) < 0.02) { o.edge = 0.0; o.h += 0.004; }
  vec4 body = takeBox(o, q, vec2(0.0), vec2(W, D), 0.0, H - 0.04, M_BRICK, 0.5, at);
  if (won(o, body, M_BRICK) && !onFace(body, 0.0)) {
    vec2 face = onFace(body, 1.0) ? vec2(at.y, body.y) : vec2(at.x, body.y);
    float row = floor(face.y / 0.075), fy = fract(face.y / 0.075);
    float u = (face.x + 2.0) / 0.19 + (mod(row, 2.0) == 0.0 ? 0.0 : 0.5), fx = fract(u);
    o.tone = 0.35 + 0.5 * hash12(vec2(floor(u), row + seed));
    o.edge = min(o.edge, min(min(fy, 1.0 - fy) * 0.075 * LEAN, min(fx, 1.0 - fx) * 0.19));
    o.h += 0.006 * sqrt(clamp(min(min(fy, 1.0 - fy) * 0.075, min(fx, 1.0 - fx) * 0.19) / 0.012, 0.0, 1.0));
    if (onFace(body, 2.0) && at.y > 0.0) {
      // portinhola do fogo, com as frestas acesas, e o cinzeiro escuro embaixo
      vec2 door = vec2(face.x, face.y - 0.27);
      float plate = min(0.15 - abs(door.x), 0.1 - abs(door.y));
      if (plate > 0.0) {
        o.mat = M_IRON; o.tone = 0.5; o.edge = plate; o.h += 0.015;
        if (abs(door.y) < 0.05 && abs(fract(door.x / 0.05) - 0.5) < 0.18 && abs(door.x) < 0.11) { o.mat = M_FLAME; o.tone = 0.5; o.edge = 1.0; }
        if (length(door - vec2(0.12, 0.0)) < 0.014) { o.mat = M_PAINT; o.tone = P_COPPER; }
      }
      float ash = min(0.12 - abs(face.x), 0.035 - abs(face.y - 0.07));
      if (ash > 0.0) { o.mat = M_PAINT; o.tone = P_DARK; o.h -= 0.05; o.edge = ash; }
    }
  }
  // chapa de ferro com as duas bocas
  vec4 top = takeBox(o, q, vec2(0.0), vec2(W + 0.02, D + 0.02), H - 0.04, H, M_IRON, 0.45, at);
  if (won(o, top, M_IRON) && onFace(top, 0.0)) {
    for (int i = 0; i < 2 + uNoUnroll; i++) {
      float r = length(at - vec2(i == 0 ? -0.24 : 0.22, 0.02));
      float ring = min(abs(r - 0.15), min(abs(r - 0.1), abs(r - 0.05)));
      if (r < 0.16) { o.tone = 0.3; o.edge = min(o.edge, ring); }
    }
  }
  // caldeirão na boca da esquerda: barriga, aba, ensopado e a concha
  vec4 rim = takeCylinder(o, q, vec2(-0.24, 0.02), 0.15, H + 0.16, H + 0.19, M_IRON, 0.55, at);
  if (won(o, rim, M_IRON) && onFace(rim, 0.0) && length(at) < 0.125) {
    o.mat = M_PAINT; o.tone = P_LEATHER; o.h -= 0.02 - 0.012 * vnoise(at * 60.0 + seed); o.edge = 0.125 - length(at);
    if (vnoise(at * 45.0 + seed) > 0.68) o.tone = P_COPPER;
  }
  vec4 pot = takeCylinder(o, q, vec2(-0.24, 0.02), 0.16, H, H + 0.16, M_IRON, 0.4, at);
  if (won(o, pot, M_IRON) && onFace(pot, 2.0)) o.h += 0.01 * (1.0 - abs(pot.y - H - 0.08) / 0.08);
  uprightBar(o, q, vec2(-0.2, 0.0) + leanVec() * (H + 0.16), vec2(-0.08, 0.14) + leanVec() * (H + 0.36), H + 0.16, H + 0.36, 0.012, M_PAINT, P_STEEL);
  // frigideira na boca da direita, com o cabo para o lado
  bool copper = roll(seed, 2.0) < 0.5;
  vec4 pan = takeCylinder(o, q, vec2(0.22, 0.02), 0.13, H, H + 0.04, M_PAINT, copper ? P_COPPER : P_DARK, at);
  if (won(o, pan, M_PAINT) && onFace(pan, 0.0) && length(at) < 0.11) { o.h -= 0.02; o.edge = 0.11 - length(at); }
  takeBox(o, q, vec2(0.45, 0.06), vec2(0.11, 0.016), H + 0.02, H + 0.045, M_DARK, 0.4, at);
  return o;
}

// Bancada de cozinha: mesa de tampo grosso (de cortar, com marcas de faca), prateleira embaixo com potes, e atrás um
// varal de dois postes com uma travessa, onde ficam penduradas frigideira, concha, panelinha e uma réstia de alho. Em
// cima: tábua de cortar com cutelo ou faca, repolho, cebolas, cenouras e uma tigela.
Hit kitchenTable(vec2 q, float seed) {
  Hit o = none();
  const float LEN = 0.85, D = 0.3, H = 0.8;
  vec2 at;
  // varal atrás: dois postes e a travessa
  for (int i = 0; i < 2 + uNoUnroll; i++) takeBox(o, q, vec2(i == 0 ? -LEN + 0.04 : LEN - 0.04, -D + 0.03), vec2(0.025), H, 1.55, M_DARK, 0.45, at);
  vec4 bar = takeBox(o, q, vec2(0.0, -D + 0.03), vec2(LEN, 0.018), 1.44, 1.48, M_DARK, 0.55, at);
  if (won(o, bar, M_DARK) && onFace(bar, 2.0) && abs(fract(at.x / 0.3 + 0.5) - 0.5) < 0.04) { o.mat = M_IRON; o.tone = 0.5; }
  // o que está pendurado, na frente da travessa
  vec2 hang = onPlaneY(q, vec2(0.0), -D + 0.06);
  hang.x /= 1.35; hang.y = 1.44 + (hang.y - 1.44) / 1.35;
  for (int i = 0; i < 5 + uNoUnroll; i++) {
    float fi = float(i);
    float hx = (-0.6 + fi * 0.3) / 1.35;
    vec2 r = vec2(hang.x - hx, (hang.y - 1.44) * LEAN);
    float kind = mod(fi + floor(roll(seed, 3.0) * 4.0), 4.0);
    if (roll(seed, fi + 10.0) < 0.15) continue;
    float lift = hang.y + 0.03;
    if (kind == 0.0) {
      // frigideira de cobre: o cabo até o gancho e o disco (visto de lado, achatado)
      takeRound(o, sdSegment(r, vec2(0.0), vec2(0.0, -0.1), 0.012), lift, 0.01, 0.012, M_PAINT, P_COPPER);
      vec2 d = (r - vec2(0.0, -0.17)) / vec2(1.0, LEAN);
      float disk = 0.1 - length(d);
      takeRound(o, disk * LEAN, lift, 0.02, 0.03, M_PAINT, P_COPPER);
      if (disk > 0.0 && disk < 0.015 && o.tone == P_COPPER) o.edge = 0.0;
    } else if (kind == 1.0) {
      // concha
      takeRound(o, sdSegment(r, vec2(0.0), vec2(0.0, -0.13), 0.009), lift, 0.008, 0.009, M_PAINT, P_STEEL);
      takeRound(o, (0.05 - length((r - vec2(0.0, -0.16)) / vec2(1.0, LEAN))) * LEAN, lift, 0.02, 0.025, M_PAINT, P_STEEL);
    } else if (kind == 2.0) {
      // panelinha de ferro pela alça
      takeRound(o, 0.006 - abs(length((r - vec2(0.0, -0.05)) / vec2(1.0, LEAN)) - 0.06) * LEAN, lift, 0.006, 0.006, M_IRON, 0.5);
      takeRound(o, sdBox(r - vec2(0.0, -0.14), vec2(0.08, 0.055)), lift, 0.025, 0.04, M_IRON, 0.45);
    } else {
      // réstia de alho: cabeças em fila no barbante
      for (int k = 0; k < 4 + uNoUnroll; k++) {
        vec2 bulb = r - vec2((mod(float(k), 2.0) - 0.5) * 0.03, -0.035 - float(k) * 0.04);
        takeRound(o, 0.028 - length(bulb / vec2(1.0, 0.8)), lift, 0.02, 0.025, M_PAINT, P_WHITE);
      }
    }
  }
  // pernas, prateleira de baixo com dois potes e o tampo grosso
  for (int i = 0; i < 4 + uNoUnroll; i++) {
    vec2 s = vec2(i % 2 == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0);
    takeBox(o, q, s * vec2(LEN - 0.06, D - 0.05), vec2(0.04), 0.0, H - 0.07, M_DARK, 0.5 + 0.05 * float(i), at);
  }
  vec4 shelf = takeBox(o, q, vec2(0.0), vec2(LEN - 0.06, D - 0.05), 0.12, 0.15, M_WOOD, 0.45, at);
  plankTop(o, shelf, M_WOOD, at.y + D, D * 0.66, seed + 3.0, 0.45);
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    vec2 c = vec2(i == 0 ? -0.4 : 0.35, 0.0);
    takeCylinder(o, q, c, 0.05, 0.3, 0.33, M_PAINT, P_CLAY, at);
    takeCylinder(o, q, c, 0.09, 0.15, 0.31, M_PAINT, P_CLAY, at);
  }
  vec4 top = takeBox(o, q, vec2(0.0), vec2(LEN, D), H - 0.07, H, M_WOOD, 0.55, at);
  plankTop(o, top, M_WOOD, at.x + LEN, 0.17, seed, 0.6);
  if (won(o, top, M_WOOD) && onFace(top, 0.0)) {
    for (int i = 0; i < 3 + uNoUnroll; i++) {
      vec2 a = (hash22(vec2(float(i), seed + 20.0)) - 0.5) * vec2(LEN * 1.4, D * 1.2);
      float cut = sdSegment(at, a, a + rotv(vec2(0.14, 0.0), hash12(vec2(seed, float(i) + 21.0)) * 3.0), 0.0025);
      if (cut > 0.0) { o.tone *= 0.6; o.edge = 0.0; }
    }
  }
  // tábua de cortar com o cutelo ou a faca
  vec2 boardAt = vec2(-0.25, 0.05);
  vec4 board = takeBox(o, q, boardAt, vec2(0.17, 0.11), H, H + 0.025, M_WOOD, 0.85, at);
  vec2 bladeAt = boardAt + vec2(0.02, -0.01);
  bool cleaver = roll(seed, 4.0) < 0.5;
  takeBox(o, q, bladeAt, cleaver ? vec2(0.06, 0.04) : vec2(0.08, 0.012), H + 0.025, H + 0.033, M_PAINT, P_STEEL, at);
  takeBox(o, q, bladeAt + vec2(cleaver ? 0.11 : 0.13, 0.0), vec2(0.05, 0.012), H + 0.025, H + 0.042, M_DARK, 0.3, at);
  // legumes: repolho, cebolas, cenouras
  vec2 c = vec2(0.18, 0.0) + leanVec() * H;
  // tigela de madeira com ensopado
  vec4 bowl = takeCylinder(o, q, vec2(0.66, -0.12), 0.06, H, H + 0.045, M_WOOD, 0.6, at);
  if (won(o, bowl, M_WOOD) && onFace(bowl, 0.0) && length(at) < 0.047) {
    o.mat = M_PAINT; o.tone = P_LEATHER; o.h -= 0.01 - 0.006 * vnoise(at * 90.0 + seed); o.edge = 0.047 - length(at);
  }
  vec2 cab = q - c - vec2(0.05, -0.05) - leanVec() * 0.08;
  float leaf = 0.11 - length(cab) + 0.008 * sin(atan(cab.y, cab.x) * 7.0);
  takeRound(o, leaf, H, 0.15, 0.1, M_PAINT, P_GREEN);
  if (leaf > 0.0 && o.tone == P_GREEN && abs(fract(length(cab) / 0.03 + atan(cab.y, cab.x) * 0.3) - 0.5) < 0.1) o.edge = 0.0;
  for (int i = 0; i < 3 + uNoUnroll; i++) {
    vec2 onion = q - c - vec2(0.22 + float(i) * 0.075, 0.07 - float(i) * 0.035) - leanVec() * 0.04;
    takeRound(o, 0.042 - length(onion), H, 0.065, 0.04, M_PAINT, P_COPPER);
  }
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    vec2 a = c + vec2(-0.02 + float(i) * 0.065, 0.13), b = a + vec2(0.19, 0.04);
    takeRound(o, sdSegment(q, a + leanVec() * 0.025, b + leanVec() * 0.02, 0.022), H, 0.025, 0.022, M_PAINT, P_COPPER);
    takeRound(o, sdSegment(q, b + leanVec() * 0.02, b + vec2(0.06, 0.015) + leanVec() * 0.02, 0.013), H, 0.03, 0.013, M_PAINT, P_GREEN);
  }
  return o;
}
`;

OBJETOS_TAVERNA.SHAPE_CALL = {
  counter: "counter(q, seed)", bench: "bench(q, seed)", stool: "stool(q, seed)", longTable: "longTable(q, seed)",
  roundTable: "roundTable(q, seed)", tableware: "tableware(q, seed)",
  bottleShelf: "bottleShelf(q, seed)", aleCask: "aleCask(q, seed)", fireplace: "fireplace(q, seed)",
  kitchenStove: "kitchenStove(q, seed)", kitchenTable: "kitchenTable(q, seed)",
};
// lote de cada tipo (cada programa leva só as formas do lote dele)
OBJETOS_TAVERNA.KITCHEN = new Set(["bottleShelf", "aleCask", "fireplace", "kitchenStove", "kitchenTable"]);
