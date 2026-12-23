// GLSL do galeão (B-37, docs/design/navio.md), no formato do app e no mesmo esquema da escuna (navio-glsl.js): casco com
// os conveses (`galleonHull`) e mastreação (`galleonRig`), assados à parte. Medidas em casas, proa em +x, centro do casco
// em (0, 0). Cinco fileiras: a do meio (y = 0) leva mastros, escotilha e cabrestante; as duas de fora, canhões e escadas.
//
// Precisa de navio-glsl.js antes: reaproveita `rope`, `coil`, `furled` e `liveryAt`. O que é só do galeão começa por g.
// `uHalf` = meio comprimento do casco. As peças dos castelos andam com as pontas; o convés do meio é que estica.
window.GALEAO = {};

// Por comprimento: a caixa assada de cada peça (centro e meia medida, em casas). São caixas diferentes, porque as vergas
// passam da borda e o gurupés passa da proa.
GALEAO.SIZES = Object.fromEntries(
  [20, 22, 24].map((length) => {
    const half = length / 2;
    return [
      length,
      {
        half,
        beam: 3,
        rows: 5,
        hull: { center: [-0.1, 0], reach: [half + 0.8, 3.5] },
        rig: { center: [1.15, 0], reach: [half + 2.75, 3.95] },
      },
    ];
  }),
);

// Alturas dos conveses, contorno e cinta: no preparo e no desenho.
GALEAO.TRIM = `
const float G_WAIST = 0.6, G_CASTLE = 1.15, G_POOP = 1.65;  // convés do meio, castelos e tombadilho
const float G_RAIL = 0.27;      // borda acima do convés dela
const float G_STRAKE = 0.05;    // faixa pintada logo abaixo da borda
const float G_FLARE = 0.2;      // costado à mostra: o casco é mais largo embaixo
float gShift() { return uHalf - 11.0; }
// Limites dos conveses, de popa a proa, sempre em linha do grid.
float gPoopEdge() { return -7.0 - gShift(); }
float gQuarterEdge() { return -3.0 - gShift(); }
float gForeEdge() { return 5.0 + gShift(); }
float gBow() { return 9.4 + gShift(); }
float gDeck(float x) { return x < gPoopEdge() ? G_POOP : x < gQuarterEdge() || x > gForeEdge() ? G_CASTLE : G_WAIST; }
// Traquete (proa), grande e mezena (popa): sempre no meio de uma casa.
float gMastX(int k) { return k == 0 ? 6.5 + gShift() : k == 1 ? 0.5 : -4.5 - gShift(); }
// Altura do piso num ponto, com a rampa das escadas (a mesma conta serve para apoiar tokens e objetos).
float gLevel(vec2 p) {
  float ay = abs(p.y), aft = p.x - gQuarterEdge(), fore = gForeEdge() - p.x, poop = p.x - gPoopEdge();
  if (abs(ay - 2.0) < 0.38 && aft > 0.0 && aft < 1.02) return mix(G_CASTLE, G_WAIST, aft);
  if (abs(ay - 2.0) < 0.38 && fore > 0.0 && fore < 1.02) return mix(G_CASTLE, G_WAIST, fore);
  if (abs(ay - 1.5) < 0.38 && poop > 0.0 && poop < 1.02) return mix(G_POOP, G_CASTLE, poop);
  return gDeck(p.x);
}
// Balaústre mais perto (> 0 dentro): a = casas além da quina do castelo, para o lado de baixo.
float gBaluster(float a, float y) {
  float at = abs(fract(y / 0.13 + 0.5) - 0.5) * 0.13;
  return min(0.036 - at + 0.012 * cos((a + 0.08) * 40.0), min(a + 0.17, -a));
}
// Meia largura: popa mais estreita, boca cheia no meio e proa redonda (o beque, em ponta, é outra peça).
float gHalf(float x) {
  float aft = mix(0.8, 1.0, smoothstep(-uHalf, -uHalf + 8.0, x));
  float f = clamp((x - 2.0 - gShift()) / 7.4, 0.0, 1.0);
  return 3.0 * aft * pow(max(1.0 - f * f * f, 0.0), 0.6);
}
float gSd(vec2 p) {
  float w = gHalf(p.x), k = (gHalf(p.x + 0.02) - gHalf(p.x - 0.02)) / 0.04;
  float side = (w - abs(p.y)) / sqrt(1.0 + min(k * k, 9.0));
  return min(min(side, p.x + uHalf - 0.02 * p.y * p.y), (gBow() - p.x) * 0.95);
}
// Canhões do convés do meio: um a cada duas casas, no meio da casa. Devolve a distância em x até o mais perto.
float gGun(float x) {
  float first = -1.5 - gShift(), last = 2.5 + gShift();
  return x - clamp(first + 2.0 * floor((x - first) / 2.0 + 0.5), first, last);
}
`;

// O casco é assado em duas metades, cada uma com um programa só com as peças dela: num programa só, a compilação levava
// mais de 5 s (o combinado no projeto é até 3). PART 1 = popa, 2 = do convés do meio à proa. A divisa fica no castelo de
// popa, onde só há convés, costado e o que as duas metades têm em comum.
GALEAO.hullPart = (part) => `#define PART ${part}\n${GALEAO.HULL}`;
GALEAO.hullSplit = (half) => 7.6 - half;

GALEAO.HULL = `
// Anteparo de um castelo: a parede entre os dois conveses, vista de cima como uma faixa inclinada, com porta e janelas, e
// a balaustrada em cima. dir = para que lado (em x) fica o convés de baixo; stairs = meio da escada em |y|.
void gBulkhead(inout Hit o, vec2 q, float edge, float dir, float top, float low, float stairs, float half_, float seed) {
  float ay = abs(q.y), a = (q.x - edge) * dir, room = half_ - ay;
  float face = min(min(a, 0.3 - a), room);
  if (face > 0.0) {
    float down = a / 0.3, z = mix(top - 0.04, low + 0.08, down);
    float panel = abs(fract(q.y / 0.25 + 0.5) - 0.5) * 0.25;
    take(o, face, z, M_DARK, 0.45 + 0.4 * hash12(vec2(floor(q.y / 0.25 + 0.5), seed)));
    if (o.mat == M_DARK) o.edge = min(o.edge, panel);
    // porta da cabine no meio e uma janela de cada lado, com moldura dourada
    float door = min(0.28 - ay, 0.285 - a), pane = min(0.17 - abs(ay - 0.84), 0.095 - abs(a - 0.155));
    if (door > 0.0) { o.mat = M_WOOD; o.tone = 0.1; o.edge = min(door, abs(q.y)); }
    if (pane > 0.0) { o.mat = M_PAINT; o.tone = P_STEEL; o.edge = min(pane, abs(abs(ay - 0.84) - 0.0)); }
    float jamb = max(0.022 - abs(pane), 0.022 - abs(door));
    if (jamb > 0.0) { o.mat = M_PAINT; o.tone = P_GOLD; o.h += 0.02; o.edge = jamb; }
  }
  // balaustrada: balaústres claros entre a moldura dourada do pé e o corrimão, aberta onde chega a escada
  float gap = abs(ay - stairs) - 0.4, open = min(gap, room);
  take(o, min(min(a + 0.17, 0.01 - a), open), top + 0.05, M_DARK, 0.1);
  takeRound(o, min(gBaluster(a, q.y), open), top + 0.12, 0.05, 0.035, M_PAINT, P_WHITE);
  takeRound(o, min(0.03 - abs(a - 0.012), room), top + 0.1, 0.04, 0.03, M_PAINT, P_GOLD);
  takeRound(o, min(0.055 - abs(a + 0.2), open), top + 0.24, 0.05, 0.05, M_WOOD, 0.9);
  takeRound(o, 0.085 - max(abs(a + 0.13), abs(gap - 0.02)), top + 0.3, 0.07, 0.075, M_DARK, 0.95);
  takeRound(o, 0.05 - length(vec2(a + 0.13, gap - 0.02)), top + 0.38, 0.06, 0.05, M_PAINT, P_GOLD);
}
// Escada de um convés ao outro: cinco degraus fundos, banzos e corrimão. Ocupa uma casa do convés de baixo.
void gStairs(inout Hit o, vec2 q, float edge, float dir, float top, float low, float middle, float seed) {
  float a = (q.x - edge) * dir, b = abs(q.y) - middle;
  float box = min(min(a, 1.02 - a), 0.38 - abs(b));
  float rung = a / 0.204, id = floor(rung), f = fract(rung);
  float z = mix(top, low, (id + 1.0) / 6.0);
  if (box > 0.0) {
    // pisada clara e gasta no meio, mais clara a cada degrau; o espelho do degrau de cima fica escuro, junto dela
    float worn = 0.2 * (1.0 - smoothstep(0.05, 0.3, abs(b)));
    take(o, box, z - 0.05 * smoothstep(0.72, 1.0, f), M_WOOD, clamp(0.85 - 0.12 * id + worn + 0.15 * (hash12(vec2(id, seed + edge)) - 0.5), 0.0, 1.0));
    o.edge = 0.2;
    if (f < 0.13) { o.mat = M_DARK; o.tone = 0.0; }
  }
  float side = min(min(a + 0.05, 1.08 - a), 0.045 - abs(abs(b) - 0.4));
  takeRound(o, side, mix(top, low, clamp(a, 0.0, 1.0)) + 0.12, 0.05, 0.045, M_DARK, 0.75);
  takeRound(o, 0.065 - max(abs(a - 1.04), abs(abs(b) - 0.4)), low + 0.32, 0.06, 0.065, M_DARK, 0.95);
}
// Grade quadriculada (escotilha e beque): devolve a distância até o furo mais perto (> 0 no furo).
float gGrate(vec2 p) { vec2 cell = abs(fract((p + 20.0) / 0.12) - 0.5); return (0.31 - max(cell.x, cell.y)) * 0.12; }

Hit galleonHull(vec2 q, float seed) {
  Hit o = none();
  float s = gShift(), ay = abs(q.y), sy = q.y < 0.0 ? -1.0 : 1.0;
  float outer = gSd(q), stern = q.x + uHalf, livery = liveryAt(seed);

#if PART != 1
  // --- beque: a ponta da proa, com o piso de grade, os braços curvos e a figura dourada ---
  {
    float a = q.x - 8.7 - s, t = clamp(a / 2.35, 0.0, 1.0), w = mix(1.02, 0.13, pow(t, 0.8));
    float beak = min((w - ay) * 0.92, min(a + 0.3, 2.35 - a));
    take(o, beak, 0.36, M_DARK, 0.5);
    float inside = beak - 0.09;
    if (inside > 0.0 && a < 1.75) {
      float hole = gGrate(q);
      o.mat = M_WOOD; o.tone = 0.4 + 0.25 * hash12(floor((q + 20.0) / 0.12)); o.h = 0.4; o.edge = min(inside, abs(hole));
      if (hole > 0.0) { o.mat = M_PAINT; o.tone = P_CHAR; o.h = 0.2; }
    }
    takeRound(o, min(0.05 - abs(beak - 0.05), a + 0.3), 0.5, 0.06, 0.05, M_WOOD, 0.75);
    takeRound(o, min(0.022 - abs(beak - 0.015), a + 0.3), 0.46, 0.05, 0.022, M_PAINT, livery);
    takeRound(o, min(min(0.075 - ay, a), 2.2 - a), 0.5, 0.06, 0.07, M_DARK, 0.7);
    // figura de proa: um leão deitado, com juba, corpo e patas
    vec2 lion = vec2(a - 2.32, ay);
    takeRound(o, sdEllipse(lion, vec2(0.3, 0.13)), 0.56, 0.16, 0.12, M_PAINT, P_GOLD);
    float mane = 0.15 + 0.014 * sin(atan(q.y, lion.x - 0.22) * 9.0) - length(lion - vec2(0.22, 0.0));
    takeRound(o, mane, 0.66, 0.12, 0.12, M_PAINT, P_COPPER);
    takeRound(o, 0.085 - length(lion - vec2(0.29, 0.0)), 0.8, 0.08, 0.085, M_PAINT, P_GOLD);
    for (int k = 0; k < 7 + uNoUnroll; k++) {
      // sete penas finas em leque, sobrepostas, a de dentro mais comprida e por baixo
      float n = float(k);
      vec2 plume = rotv(lion - vec2(0.02, 0.1), 3.0 - 0.115 * n);
      float len = 0.42 - 0.038 * n, blade = 0.042 * sqrt(clamp(1.0 - plume.x / (len * 2.0), 0.0, 1.0)) - abs(plume.y + 0.12 * plume.x * plume.x);
      takeRound(o, min(blade, min(plume.x, len * 2.0 - plume.x)), 0.6 + 0.03 * n, 0.035, 0.03, M_PAINT, P_GOLD);
    }
  }
#endif
#if PART != 2
  // --- popa: leme, galeria envidraçada em degraus e três lanternas grandes ---
  if (stern < 0.6) {
    float wide = gHalf(-uHalf) - 0.12;
    takeRound(o, min(0.06 - ay, min(stern + 0.76, 0.2 - stern)), 0.16, 0.05, 0.06, M_DARK, 0.35);
    float back = -stern, gallery = min(min(back + 0.2, 0.5 - back + 0.06 * cos(q.y * 1.1)), wide + 0.05 - ay);
    if (gallery > 0.0) {
      float slope = clamp(back / 0.52, 0.0, 1.0);
      take(o, gallery, mix(1.62, 0.7, slope), M_DARK, 0.55);
      o.edge = min(gallery, abs(back - 0.1));
      // vidraças altas, cada uma com a travessa no meio, entre molduras douradas
      float pane = abs(fract(q.y / 0.4 + 0.5) - 0.5) * 0.4, glass = min(0.125 - abs(back - 0.29), 0.145 - pane);
      if (abs(glass + 0.012) < 0.016 && back > 0.1) { o.mat = M_PAINT; o.tone = P_GOLD; o.h += 0.03; o.edge = 0.02; }
      if (glass > 0.0) { o.mat = M_PAINT; o.tone = P_STEEL; o.h -= 0.04; o.edge = min(glass, min(abs(pane - 0.0), abs(back - 0.33))); }
      float ledge = 0.034 - min(abs(back - 0.06), abs(back - 0.49 - 0.06 * cos(q.y * 1.1)));
      takeRound(o, min(ledge, gallery + 0.03), mix(1.72, 0.85, slope), 0.05, 0.034, M_PAINT, P_GOLD);
    }
    {
      // torrinhas: telhado em gomos, com o florão na ponta
      vec2 p = vec2(back - 0.2, ay - wide);
      float d = length(p), gore = abs(fract(atan(p.y, p.x) / TAU * 10.0) - 0.5) / 10.0 * TAU * d;
      takeRound(o, 0.4 - d, 1.2, 0.05, 0.04, M_PAINT, P_GOLD);
      take(o, 0.36 - d, 1.85 - 1.5 * d, M_PAINT, livery);
      if (d < 0.36 && o.tone == livery) o.edge = min(o.edge, gore);
      takeRound(o, 0.07 - d, 1.9, 0.1, 0.07, M_PAINT, P_GOLD);
    }
    for (int k = 0; k < 2 + uNoUnroll; k++) {
      vec2 p = vec2(back - 0.22, ay - (k == 0 ? 0.0 : 1.2));
      float big = k == 0 ? 0.2 : 0.16, hex_ = big - max(abs(p.y) * 0.866 + abs(p.x) * 0.5, abs(p.x));
      takeRound(o, 0.03 + sdBox(vec2(p.x + 0.16, p.y), vec2(0.17, 0.0)), 1.95, 0.03, 0.03, M_IRON, 0.5);
      takeRound(o, hex_, 2.05, 0.14, big, M_PAINT, P_GOLD);
      if (hex_ > 0.0 && o.h > 2.04) {
        o.edge = min(o.edge, abs(fract(atan(p.y, p.x) / TAU * 6.0) - 0.5) * length(p));
        if (hex_ > 0.035 && hex_ < big * 0.55) o.tone = P_YELLOW;
      }
      takeRound(o, 0.045 - length(p), 2.24, 0.05, 0.045, M_PAINT, P_COPPER);
    }
  }
#endif
  // longe do casco: só a âncora e o turco, na proa, saem mais de 0,3
  if (outer < (q.x > 5.5 + s ? -0.75 : -0.32)) { o.sd = max(o.sd, outer); return o; }

  // --- costado: do convés à água, com duas cintas grossas, portinholas e a boca dos canhões de baixo ---
  float deck = gDeck(q.x), rail = deck + G_RAIL, castle = deck > G_WAIST + 0.1 ? 1.0 : 0.0;
  float down = clamp(outer / G_FLARE, 0.0, 1.0), strake = outer - G_FLARE;
  take(o, min(outer, G_FLARE + 0.03 - outer), mix(0.1, rail - 0.12, down), M_DARK, 0.2 + 0.3 * hash12(vec2(floor(down * 4.0), seed)));
  if (outer > 0.0 && o.mat == M_DARK) o.edge = min(o.edge, abs(fract(down * 4.0 + 0.5) - 0.5) * G_FLARE / 4.0 + 0.004);
  // castelos: a parte de cima do costado pintada, com losangos dourados
  if (castle > 0.5 && down > 0.52 && strake < 0.0) {
    o.mat = M_PAINT; o.tone = livery; o.edge = min((down - 0.52) * G_FLARE, 0.2);
    float gem = 0.042 - (abs(fract(q.x / 0.5) - 0.5) * 0.5 * 0.45 + abs(down - 0.76) * G_FLARE);
    if (gem > 0.0) { o.tone = P_GOLD; o.h += 0.03; o.edge = gem; }
  }
  takeRound(o, 0.021 - abs(outer - 0.085), mix(0.1, rail - 0.12, 0.42) + 0.04, 0.05, 0.021, M_DARK, 0.75);
  if (q.x > -9.6 - s && q.x < 6.6 + s) {
    float port = abs(fract(q.x) - 0.5);  // meio das casas
    float lid = min(0.17 - port, min(outer + 0.035, 0.05 - outer));
    takeRound(o, lid, 0.46, 0.05, 0.03, M_PAINT, P_RED);
    float muzzle = 0.068 - port, reach = min(outer + 0.23, 0.06 - outer);
    takeRound(o, min(muzzle, reach), 0.53, 0.09, 0.068, M_IRON, 0.5);
    takeRound(o, min(muzzle + 0.017, 0.03 - abs(outer + 0.205)), 0.56, 0.08, 0.05, M_IRON, 0.5);
    if (port < 0.035 && outer < -0.212 && o.mat == M_IRON) { o.mat = M_PAINT; o.tone = P_CHAR; }
  }
  take(o, min(strake, 0.08 - strake), rail - 0.1 + 0.05 * clamp(strake / 0.05, 0.0, 1.0), M_PAINT, livery);

  // borda: tábua larga, com um rasgo em cada portinhola do convés do meio
  float gun = castle > 0.5 ? 1.0 : gGun(q.x), notch = castle > 0.5 ? 1.0 : abs(gun) - 0.17;
  float past = strake - G_STRAKE, cap = min(past, 0.13 - past), capRun = stern / 1.4 + (sy > 0.0 ? 0.35 : 0.0);
  takeRound(o, min(cap, notch), rail - 0.025, 0.035, 0.045, M_WOOD, 0.4 + 0.35 * hash12(vec2(floor(capRun), seed + sy)));
  if (cap > 0.0 && notch > 0.0 && o.mat == M_WOOD) o.edge = min(o.edge, min(fract(capRun), 1.0 - fract(capRun)) * 1.4);

  // --- conveses ---
  float inner = strake - 0.18;
  if (inner > 0.0) {
    float row = floor(q.y / 0.125), across = fract(q.y / 0.125);
    float run = q.x / 1.9 + hash12(vec2(row, seed + deck)) * 7.0, along = fract(run);
    float id = hash12(vec2(row * 3.1, floor(run) + seed + deck * 7.0));
    float seam = min(min(across, 1.0 - across) * 0.125, min(along, 1.0 - along) * 1.9);
    float worn = fbm(q * 1.1 + seed) - 0.5;
    float camber = 0.035 * (1.0 - clamp(ay / 3.0, 0.0, 1.0));
    take(o, inner, deck + camber + 0.011 * sqrt(clamp(seam / 0.03, 0.0, 1.0)) + 0.004 * id, M_WOOD, clamp(0.62 + 0.36 * (id - 0.5) + 0.4 * worn, 0.0, 1.0));
    o.edge = min(o.edge, seam);
    vec2 peg = vec2(min(min(along, 1.0 - along) * 1.9 - 0.05, abs(along - 0.5) * 1.9), (across - 0.5) * 0.125);
    if (length(vec2(abs(peg.x), abs(peg.y) - 0.026)) < 0.012) { o.mat = M_DARK; o.tone = 0.1; }
    takeRound(o, min(inner, 0.1 - inner), deck + 0.025, 0.03, 0.045, M_DARK, 0.75);
    float stanchion = min(0.036 - abs(mod(stern, 0.5) - 0.25), 0.06 - inner);
    if (abs(q.x) < uHalf - 3.2) takeRound(o, min(stanchion, min(inner, notch)), deck + 0.13, 0.05, 0.03, M_DARK, 0.55);

#if PART != 1
    // --- convés do meio: escotilha com grade e cabrestante ---
    {
      vec2 p = q - vec2(3.0, 0.0);
      float box = sdRound(p, vec2(0.8, 0.44), 0.03), inside = box - 0.09;
      takeRound(o, box, G_WAIST + 0.09, 0.05, 0.05, M_DARK, 0.7);
      if (inside > 0.0) {
        float hole = gGrate(p + 0.06);
        o.mat = M_WOOD; o.tone = 0.35 + 0.2 * hash12(floor((p + 20.06) / 0.12)); o.h = G_WAIST + 0.1; o.edge = min(inside, abs(hole));
        if (hole > 0.0) { o.mat = M_PAINT; o.tone = P_CHAR; o.h = G_WAIST - 0.12; }
      }
      p = q + vec2(1.5, 0.0);
      float d = length(p), a = atan(p.y, p.x) / TAU * 6.0 + 0.25, spin = abs(fract(a) - 0.5) / 6.0 * TAU * d;
      takeRound(o, 0.36 - d, G_WAIST + 0.06, 0.04, 0.05, M_DARK, 0.5);
      takeRound(o, min(0.038 - (0.5 * TAU / 6.0 * d - spin), min(0.62 - d, d - 0.1)), G_WAIST + 0.4, 0.04, 0.038, M_WOOD, 0.85);
      takeRound(o, 0.25 - d, G_WAIST + 0.42, 0.08, 0.1, M_DARK, 0.9);
      if (d < 0.25 && o.h > G_WAIST + 0.4) o.edge = min(o.edge, abs(fract(a * 2.0) - 0.5) / 12.0 * TAU * d);
      take(o, min(0.2 - d, d - 0.165), G_WAIST + 0.52, M_IRON, 0.5);
      takeRound(o, 0.07 - d, G_WAIST + 0.5, 0.07, 0.07, M_PAINT, P_GOLD);
    }
#endif
#if PART != 2
    // --- castelo de popa: a roda do leme, encostada no tombadilho, e a gaiuta de vidro lá em cima ---
    {
      vec2 p = q - vec2(-6.3 - s, 0.0);
      takeRound(o, sdRound(p + vec2(0.2, 0.0), vec2(0.18, 0.15), 0.02), G_CASTLE + 0.24, 0.06, 0.09, M_DARK, 0.8);
      vec2 r = vec2((p.x - 0.1) / 0.55, p.y);
      float d = length(r), a = atan(r.y, r.x) / TAU * 8.0;
      takeRound(o, min(0.018 - abs(fract(a + 0.5) - 0.5) * d * TAU / 8.0, 0.5 - d), G_CASTLE + 0.5 - r.x * 0.3, 0.02, 0.018, M_WOOD, 0.9);
      takeRound(o, 0.034 - abs(d - 0.38), G_CASTLE + 0.52 - r.x * 0.3, 0.03, 0.034, M_WOOD, 0.65);
      takeRound(o, 0.065 - d, G_CASTLE + 0.55, 0.04, 0.05, M_PAINT, P_GOLD);
      p = q - vec2(-9.0 - s, 0.0);
      float box = sdRound(p, vec2(0.62, 0.42), 0.04), roof = box - 0.06;
      takeRound(o, box, G_POOP + 0.22, 0.05, 0.05, M_DARK, 0.65);
      if (roof > 0.0) {
        // duas águas de vidro com a cumeeira no meio
        vec2 g = vec2(abs(fract(p.x / 0.22 + 0.5) - 0.5) * 0.22, abs(ay - 0.18));
        float pane = min(min(0.085 - g.x, 0.13 - g.y), roof - 0.015);
        o.mat = M_DARK; o.tone = 0.9; o.h = G_POOP + 0.42 - 0.35 * ay; o.edge = min(roof, abs(pane));
        if (pane > 0.0) { o.mat = M_PAINT; o.tone = P_STEEL; o.h -= 0.02; }
      }
    }
#endif
#if PART != 1
    // --- castelo de proa: abitas (dois postes com travessa) ---
    {
      vec2 p = q - vec2(8.0 + s, 0.0);
      takeRound(o, sdRound(p, vec2(0.07, 0.55), 0.02), G_CASTLE + 0.2, 0.05, 0.05, M_WOOD, 0.5);
      takeRound(o, sdRound(vec2(p.x, ay - 0.36), vec2(0.1, 0.09), 0.02), G_CASTLE + 0.28, 0.07, 0.09, M_DARK, 0.8);
    }
#endif
    // pés dos mastros: o anel de cunhas
    for (int k = 0; k < 3 + uNoUnroll; k++) {
      vec2 p = (q - vec2(gMastX(k), 0.0)) / (k == 1 ? 1.5 : 1.3);
      float spin = atan(p.y, p.x) / TAU * 12.0, wedge = fract(spin), z = k == 1 ? G_WAIST : G_CASTLE;
      takeRound(o, 0.225 - length(p), z + 0.05, 0.07, 0.06, M_DARK, 0.45 + 0.4 * hash12(vec2(floor(spin), 2.0)));
      if (length(p) < 0.225 && o.mat == M_DARK) o.edge = min(o.edge, min(wedge, 1.0 - wedge) * 0.12);
    }
    // anteparo e escadas do castelo mais perto. Uma chamada só, com os valores escolhidos antes: o compilador copia a
    // função inteira a cada chamada, e com três a compilação passava de 7 s.
    {
      bool fore = q.x > 1.0, poop = q.x < gPoopEdge() + 1.4;
      float edge = fore ? gForeEdge() : poop ? gPoopEdge() : gQuarterEdge(), dir = fore ? -1.0 : 1.0;
      float top = poop ? G_POOP : G_CASTLE, low = poop ? G_CASTLE : G_WAIST, stairs = poop ? 1.5 : 2.0;
      gBulkhead(o, q, edge, dir, top, low, stairs, inner + ay, seed + (fore ? 2.0 : poop ? 4.0 : 0.0));
      gStairs(o, q, edge, dir, top, low, stairs, seed);
    }
  }

#if PART != 1
  // --- canhões do convés do meio: carreta com rodas, cano saindo pela portinhola e o cabo que segura o recuo ---
  if (castle < 0.5) {
    float wide = gHalf(q.x), bore = clamp((ay - 1.72) / 1.45, 0.0, 1.0), ab = abs(gun);
    vec2 p = vec2(ab, ay);
    takeRound(o, 0.085 - length(p - vec2(0.2, 1.88)), G_WAIST + 0.12, 0.05, 0.05, M_DARK, 0.95);
    takeRound(o, 0.095 - length(p - vec2(0.2, 2.32)), G_WAIST + 0.12, 0.05, 0.05, M_DARK, 0.95);
    float bed = sdRound(p - vec2(0.0, 2.08), vec2(mix(0.17, 0.135, clamp((ay - 1.75) / 0.7, 0.0, 1.0)), 0.36), 0.02);
    takeRound(o, bed, G_WAIST + 0.17 + 0.04 * step(ay, 2.05), 0.05, 0.04, M_WOOD, 0.3);
    if (bed > 0.0 && o.mat == M_WOOD) o.edge = min(o.edge, abs(ay - 2.05));
    // cano: afina da culatra à boca, com anéis e o botão atrás
    float r = mix(0.115, 0.078, bore), tip = wide + 0.2, barrel = min(r - ab, min(ay - 1.74, tip - ay));
    takeRound(o, barrel, G_WAIST + 0.32, 0.12, r, M_IRON, 0.5);
    float ring = 0.02 - min(min(abs(ay - 1.78), abs(ay - 2.12)), min(abs(ay - 2.5), abs(ay - tip + 0.03)));
    takeRound(o, min(ring, r + 0.022 - ab), G_WAIST + 0.38, 0.12, r + 0.02, M_IRON, 0.5);
    takeRound(o, 0.045 - length(p - vec2(0.0, 1.7)), G_WAIST + 0.34, 0.06, 0.045, M_IRON, 0.5);
    takeRound(o, 0.035 - length(p - vec2(0.0, 1.86)), G_WAIST + 0.46, 0.02, 0.03, M_PAINT, P_GOLD);
    if (barrel > 0.0 && ay > tip - 0.018) { o.mat = M_PAINT; o.tone = P_CHAR; }
    if (ab < 0.6) {
      rope(o, p, vec2(0.0, 1.71), vec2(0.27, 1.95), G_WAIST + 0.2, 0.018);
      rope(o, p, vec2(0.27, 1.95), vec2(0.42, wide - 0.45), G_WAIST + 0.16, 0.018);
    }
    // balas na prateleira da amurada, entre um canhão e outro
    float slot = mod(q.x, 0.15) - 0.075, shelf = ay - (wide - 0.5);
    if (ab > 0.55 && ab < 1.0 && q.x > gQuarterEdge() + 1.2 && q.x < gForeEdge() - 1.2) {
      takeRound(o, 0.075 - abs(shelf), G_WAIST + 0.07, 0.03, 0.03, M_DARK, 0.8);
      takeRound(o, 0.06 - length(vec2(slot, shelf)), G_WAIST + 0.12, 0.08, 0.06, M_IRON, 0.5);
    }
  }

#endif
  // --- junto de cada mastro: mesa das enxárcias, com os moitões, malaguetas na borda e um cabo enrolado ---
  for (int k = 0; k < 3 + uNoUnroll; k++) {
    float at = gMastX(k), z = gDeck(at) + G_RAIL, x = q.x - at + 0.75, spread = k == 1 ? 0.85 : 0.7;
    float wide = gHalf(q.x);
    takeRound(o, sdRound(vec2(x, ay - wide - 0.02), vec2(spread, 0.1), 0.02), z - 0.12, 0.04, 0.03, M_DARK, 0.75);
    float slot = mod(x + spread, 0.34) - 0.17;
    if (abs(x) < spread - 0.03) takeRound(o, 0.045 - length(vec2(slot, ay - wide - 0.02)), z - 0.05, 0.06, 0.045, M_WOOD, 0.3);
    float pin = mod(x + 0.45, 0.15) - 0.075;
    if (abs(x) < 0.45 && (k != 1 || notch > 0.03)) takeRound(o, 0.022 - length(vec2(pin, strake - 0.115)), z + 0.03, 0.03, 0.02, M_WOOD, 0.95);
    if (k != 1) coil(o, vec2(q.x, ay), vec2(at - 0.55 + 0.4 * hash12(vec2(seed, sy + float(k) * 3.0)), wide - 0.62), 0.14, z - G_RAIL);
  }
#if PART != 1
  // --- turcos e âncoras na proa: a âncora pendurada por fora da borda ---
  {
    float at = 7.35 + s, w = gHalf(at), turn_ = atan(gHalf(at + 0.2) - gHalf(at - 0.2), 0.4);
    vec2 r = rotv(vec2(q.x, ay) - vec2(at, w - 0.02), turn_);
    takeRound(o, sdRound(r - vec2(0.62, 0.02), vec2(0.075, 0.42), 0.02), G_CASTLE + 0.33, 0.07, 0.07, M_DARK, 0.9);
    takeRound(o, sdRound(r - vec2(0.62, 0.42), vec2(0.095, 0.05), 0.02), G_CASTLE + 0.38, 0.06, 0.05, M_PAINT, P_GOLD);
    r -= vec2(-0.02, 0.16);
    takeRound(o, sdSegment(r, vec2(-0.6, 0.0), vec2(0.42, 0.0), 0.04), G_CASTLE + 0.1, 0.05, 0.04, M_IRON, 0.5);
    takeRound(o, sdSegment(r, vec2(0.36, -0.16), vec2(0.36, 0.2), 0.05), G_CASTLE + 0.18, 0.05, 0.05, M_WOOD, 0.45);
    float arc = min(0.042 - abs(length(r - vec2(-0.23, 0.0)) - 0.36), -0.33 - r.x);
    takeRound(o, arc, G_CASTLE + 0.1, 0.05, 0.042, M_IRON, 0.5);
    vec2 fluke = vec2(r.x + 0.35, abs(r.y) - 0.32);
    takeRound(o, sdRound(rotv(fluke, 0.6), vec2(0.095, 0.065), 0.01), G_CASTLE + 0.14, 0.03, 0.04, M_IRON, 0.5);
    take(o, 0.018 - abs(length(r - vec2(0.5, 0.0)) - 0.06), G_CASTLE + 0.14, M_IRON, 0.5);
  }
#endif
  o.sd = max(o.sd, outer);
  return o;
}
`;

GALEAO.RIG = `
// Vela redonda recolhida: como a da escuna (furled), mas a barriga afina em curva e fecha na ponta. O lado do mastro é 0.
void gFurl(inout Hit o, vec2 p, float reach, float r, float z, float seed) {
  float t = clamp(p.x / reach, 0.0, 1.0), tie = abs(fract(p.x / 0.36 + 0.25) - 0.5) * 0.36;
  float pinch = smoothstep(0.18, 0.07, tie);
  float bulge = r * (0.25 + 0.75 * sqrt(max(1.0 - pow(t, 2.2), 0.0))) * (0.74 + 0.26 * pinch) * (0.93 + 0.16 * vnoise(vec2(p.x * 6.0, seed)));
  float mid = 0.016 * sin(p.x * 5.0 + seed), sd = min(bulge - abs(p.y - mid), reach - p.x), v = (p.y - mid) / max(bulge, 0.01);
  float fold = sin(v * 8.0 + 2.2 * vnoise(vec2(p.x * 4.0, v * 2.0 + seed)) + p.x * 1.5);
  take(o, sd, z + bulge * 0.95 * sqrt(max(1.0 - v * v, 0.0)) + 0.016 * fold * (0.4 + 0.6 * pinch), M_CLOTH, 0.84 + 0.05 * fold);
  if (sd > 0.0 && o.mat == M_CLOTH) o.edge = min(o.edge, 0.02 + 0.03 * (1.0 + fold));
  float lash = min(0.017 - (0.18 - tie), min(bulge + 0.012 - abs(p.y - mid), reach - p.x));
  take(o, lash, z + bulge * sqrt(max(1.0 - v * v * 0.9, 0.0)) + 0.03, M_CLOTH, 0.25);
}
// Verga atravessada com a vela redonda recolhida: o pano mais cheio no meio e afinando para os lais (as pontas).
void gYard(inout Hit o, vec2 q, float at, float reach, float r, float z, float seed) {
  vec2 p = vec2(-abs(q.y), q.x - at);
  takeRound(o, sdSegment(p, vec2(0.0, 0.0), vec2(-reach, 0.0), mix(0.085, 0.045, clamp(-p.x / reach, 0.0, 1.0))), z, 0.06, 0.06, M_WOOD, 0.5);
  gFurl(o, vec2(-p.x, p.y + 0.05), reach - 0.24, r, z + 0.03, seed);
  takeRound(o, min(0.066 - abs(p.y), 0.022 - abs(p.x + reach - 0.1)), z + 0.05, 0.02, 0.02, M_IRON, 0.5);
}
// Enxárcias dos dois bordos: cinco cabos do cesto à mesa, com os degraus de corda entre eles.
void gShrouds(inout Hit o, vec2 q, float at, float top, float foot_, float spread) {
  float reach = gHalf(at - 0.7) + 0.02;
  vec2 p = vec2(q.x - at, abs(q.y));
  if (p.x > 0.15 || p.x < -spread - 0.2) return;
  float t = clamp((p.y - 0.3) / (reach - 0.3), 0.0, 1.0), z = mix(top, foot_, t);
  for (int k = 0; k < 5 + uNoUnroll; k++) rope(o, p, vec2(-0.05 - 0.03 * float(k), 0.32), vec2(-0.08 - (spread - 0.08) * float(k) / 4.0, reach), z, 0.013);
  float low = mix(-0.17, -spread, t), high = mix(-0.05, -0.08, t), rungs = floor(reach / 0.19);
  float step_ = 0.0075 - abs(fract(t * rungs) - 0.5) * (reach - 0.3) / rungs;
  takeRound(o, min(step_, min(min(p.x - low, high - p.x), min(p.y - 0.75, reach - p.y))), z - 0.01, 0.008, 0.0075, M_CLOTH, 0.4);
}
// Mastro visto de cima, com o cesto da gávea (a plataforma redonda) e os mastaréus.
void gMast(inout Hit o, vec2 q, float r, float basket, float z) {
  float d = length(q), a = atan(q.y, q.x) / TAU * 14.0;
  takeRound(o, basket - d, z, 0.02, 0.05, M_WOOD, 0.35 + 0.35 * hash12(vec2(floor(a), 3.0)));
  if (basket - d > 0.0 && o.mat == M_WOOD) o.edge = min(o.edge, abs(fract(a) - 0.5) / 14.0 * TAU * d + 0.003);
  takeRound(o, 0.04 - abs(d - basket + 0.03), z + 0.12, 0.05, 0.04, M_DARK, 0.8);
  takeRound(o, 0.016 - abs(d - basket - 0.012), z + 0.06, 0.03, 0.016, M_PAINT, P_GOLD);
  takeRound(o, r - d, z + 0.3, 0.12, r, M_WOOD, 0.55);
  take(o, min(r - d, d - r * 0.78), z + 0.4, M_IRON, 0.5);
  takeRound(o, r * 0.6 - d, z + 0.72, 0.1, r * 0.55, M_WOOD, 0.95);
  takeRound(o, r * 0.32 - d, z + 0.95, 0.06, r * 0.32, M_PAINT, P_GOLD);
}
// Bandeira ao vento a partir do mastro: comprimento, meia altura e rabo de andorinha.
void gFlag(inout Hit o, vec2 q, float len, float half_, float z, float tone, float cross_, float seed) {
  vec2 p = rotv(q, -2.5);
  float wave = 0.045 * sin(p.x * 6.5 + seed) * min(p.x * 2.0, 1.0), v = p.y - wave;
  float w = half_ * (1.0 - 0.18 * p.x / len);
  float tail = len - p.x - 0.22 * len * (1.0 - clamp(abs(v) / (w * 0.8), 0.0, 1.0));
  float sd = min(w - abs(v), min(p.x - 0.03, tail)), h = z + 0.05 * sin(p.x * 6.5 + seed + 0.8) + 0.012 * sin(p.x * 17.0 + v * 9.0);
  take(o, sd, h, M_PAINT, tone);
  float mark = 0.16 * half_ + 0.02 - min(abs(v), abs(p.x - len * 0.36));
  if (cross_ > 0.5 && sd > 0.0 && mark > 0.0 && o.h == h) { o.tone = P_GOLD; o.edge = min(sd, mark); }
}
Hit galleonRig(vec2 q, float seed) {
  Hit o = none();
  float s = gShift();
  // gurupés: a verga grossa da proa, com a vergazinha da cevadeira atravessada
  float heel = 7.9 + s, tip = uHalf + 3.3, t = clamp((q.x - heel) / (tip - heel), 0.0, 1.0);
  float thick = mix(0.14, 0.07, t), zs = mix(1.4, 1.75, t);
  takeRound(o, min(thick - abs(q.y), min(q.x - heel, tip - q.x)), zs, 0.09, 0.1, M_WOOD, 0.55);
  float band = 0.024 - abs(fract((q.x - heel) / 0.95) - 0.6) * 0.95;
  takeRound(o, min(band, min(thick + 0.012 - abs(q.y), min(q.x - heel, tip - q.x))), zs + 0.09, 0.02, 0.02, M_IRON, 0.5);
  rope(o, vec2(q.x, abs(q.y)), vec2(tip - 0.15, 0.05), vec2(8.3 + s, gHalf(8.3 + s) - 0.1), 1.45, 0.014);

  // as peças que se repetem têm uma chamada só (no laço, ou para o mastro mais perto): cada chamada a mais é uma cópia
  // inteira da função na compilação
  int near = q.x > 3.4 + 0.5 * s ? 0 : q.x > -2.8 - 0.5 * s ? 1 : 2;
  gShrouds(o, q, gMastX(near), near == 0 ? 2.5 : 2.6, near == 1 ? 0.8 : 1.35, near == 1 ? 1.55 : 1.35);
  // estais: de mastro a mastro e do traquete ao gurupés
  rope(o, q, vec2(gMastX(0) + 0.1, 0.0), vec2(tip - 0.3, 0.0), 2.05, 0.014);
  rope(o, vec2(q.x, abs(q.y)), vec2(gMastX(1) + 0.1, 0.05), vec2(gMastX(0) - 0.2, 0.05), 2.3, 0.014);
  rope(o, q, vec2(gMastX(2) + 0.1, 0.0), vec2(gMastX(1) - 0.2, 0.0), 2.3, 0.014);
  // braços: das pontas das vergas para trás
  rope(o, vec2(q.x, abs(q.y)), vec2(gMastX(1) + 0.3, 3.6), vec2(gQuarterEdge() - 0.8, gHalf(gQuarterEdge() - 0.8) - 0.25), 1.9, 0.011);
  rope(o, vec2(q.x, abs(q.y)), vec2(gMastX(0) + 0.3, 2.95), vec2(gMastX(1) + 0.3, 0.3), 2.2, 0.011);

  // vergas grandes, por cima delas as da gávea, menores, e a cevadeira no gurupés
  for (int k = 0; k < 5 + uNoUnroll; k++) {
    float at = k == 4 ? uHalf + 1.9 : gMastX(k % 2) + 0.34;
    float reach = k == 0 ? 3.1 : k == 1 ? 3.75 : k == 2 ? 1.9 : k == 3 ? 2.3 : 1.35;
    float r = k == 0 ? 0.17 : k == 1 ? 0.2 : k == 2 ? 0.1 : k == 3 ? 0.115 : 0.1;
    if (abs(q.x - at) < 0.8) gYard(o, q, at, reach, r, k < 2 ? 2.25 : k == 4 ? 1.85 : 3.02, seed + 2.0 * float(k));
  }
  gMast(o, q - vec2(gMastX(near), 0.0), near == 0 ? 0.15 : near == 1 ? 0.17 : 0.125, near == 0 ? 0.43 : near == 1 ? 0.5 : 0.34, 2.6);
  // mezena: a vela latina, presa numa verga comprida quase ao longo do navio
  {
    vec2 p = rotv(q - vec2(gMastX(2) + 0.02, 0.17), 0.46);
    takeRound(o, sdSegment(p, vec2(2.35, 0.0), vec2(-3.1, 0.0), 0.06), 2.38, 0.06, 0.06, M_WOOD, 0.5);
    float ahead = step(0.0, p.x);
    gFurl(o, vec2(abs(p.x), p.y - 0.05), mix(2.9, 2.15, ahead), 0.17, 2.4, seed + 12.0);
  }
  float dye = hash12(vec2(seed, 11.0)), flag = dye < 0.4 ? P_RED : dye < 0.7 ? P_BLUE : P_GREEN;
  // flâmulas dos dois mastros da frente e o pavilhão da popa
  takeRound(o, 0.05 - length(q - vec2(-uHalf + 0.35, 0.0)), 2.9, 0.1, 0.05, M_PAINT, P_GOLD);
  for (int k = 0; k < 3 + uNoUnroll; k++) {
    vec2 p = q - vec2(k == 2 ? -uHalf + 0.35 : gMastX(k), 0.0);
    gFlag(o, p, k == 0 ? 1.1 : k == 1 ? 1.5 : 1.75, k == 0 ? 0.11 : k == 1 ? 0.13 : 0.46, k == 2 ? 2.75 : 3.68, flag, k == 2 ? 1.0 : 0.0, seed + 3.0 * float(k));
  }
  return o;
}
`;

GALEAO.SHAPE_CALL = { hull: "galleonHull(q, seed)", rig: "galleonRig(q, seed)" };
