// GLSL da escuna (B-37, docs/design/navio.md), no formato do app (`Hit`, `take`, materiais M_*), para passar sem
// reescrever. São duas peças assadas à parte: o casco com o convés (`schoonerHull`), que faz papel de chão, e a
// mastreação (`schoonerRig`), que passa por cima. Medidas em casas, proa em +x, centro do casco em (0, 0). Com três
// fileiras, as retrancas, a gaiuta e as escotilhas ficam na do meio e as duas dos lados correm livres; com duas, a
// linha y = 0 cai numa linha do grid e as retrancas passam entre as fileiras.
//
// Dois tamanhos com a mesma forma: a escuna (14 casas, três fileiras) e a pequena (8 casas, duas). `uHalf` = meio
// comprimento do casco, `uBeam` = meia boca. As peças do convés têm a mesma escala nos dois; muda onde ficam e quantas são.
window.NAVIO = {};

// Por tamanho: meio comprimento, meia boca, fileiras e a caixa assada (centro e meia medida em x, a mesma nas duas peças).
NAVIO.SIZES = {
  14: { half: 7, beam: 1.8, rows: 3, centerX: 0.85, reachX: 8.75 },
  8: { half: 4, beam: 1.3, rows: 2, centerX: 0.35, reachX: 5.35 },
};
NAVIO.MARGIN = 0.42;

// Costado e cinta, no preparo e no desenho: o desenho traça a cinta pela distância até a borda (suave), porque o ponto
// assado dá degrau numa faixa clara e fina.
NAVIO.TRIM = `
uniform float uHalf;
const float STRAKE = 0.035;  // largura visível da cinta
float bySize(float small, float large) { return uHalf > 5.0 ? large : small; }
float mastX(int k) { return k == 0 ? bySize(1.5, 2.5) : bySize(-1.0, -1.5); }  // 0 = traquete (proa), 1 = grande
float flareAt(float x) { float toBow = clamp((x / uHalf - 0.1) / 0.9, 0.0, 1.0); return 0.075 + 0.1 * toBow * toBow; }
float liveryAt(float seed) { float dye = hash12(vec2(seed, 3.0)); return dye < 0.34 ? P_RED : dye < 0.67 ? P_WHITE : P_BLUE; }
`;

NAVIO.COMMON = NAVIO.TRIM + `
uniform float uBeam;
const float DECK_Z = 0.42, RAIL_Z = 0.64;

// Meia largura do casco em x: popa larga cortada reta, boca maior a meia-nau, proa que fecha em ponta.
float shipHalf(float x) {
  float t = clamp((x / uHalf + 1.0) * 0.5, 0.0, 1.0);
  float transom = bySize(0.76, 0.87), aft = transom + (1.0 - transom) * smoothstep(0.0, 0.42, t);
  float f = clamp((t - 0.5) / 0.5, 0.0, 1.0);
  return uBeam * aft * pow(max(1.0 - pow(f, 2.4), 0.0), 0.82);
}
float shipSd(vec2 p) {
  float w = shipHalf(p.x), k = (shipHalf(p.x + 0.02) - shipHalf(p.x - 0.02)) / 0.04;
  float side = (w - abs(p.y)) / sqrt(1.0 + min(k * k, 9.0));
  // espelho de popa um pouco arqueado para trás
  return min(min(side, p.x + uHalf - 0.16 * p.y * p.y / (uBeam * uBeam)), (uHalf - p.x) * 0.9);
}
// Corda fina: a altura só decide quem passa por cima.
void rope(inout Hit o, vec2 q, vec2 a, vec2 b, float z, float w) { takeRound(o, sdSegment(q, a, b, w), z, 0.012, w, M_CLOTH, 0.3); }
// Rolo de cabo no convés: voltas em espiral, com o vão no meio.
void coil(inout Hit o, vec2 q, vec2 c, float r, float z) {
  vec2 p = q - c;
  float d = length(p), turn = d / 0.032 - atan(p.y, p.x) / TAU;
  float ring = min(r - d, d - r * 0.28);
  take(o, ring, z + 0.035 + 0.012 * abs(sin(turn * 3.14159)), M_CLOTH, 0.62);
  if (ring > 0.0 && o.mat == M_CLOTH) o.edge = min(o.edge, min(fract(turn), 1.0 - fract(turn)) * 0.032);
}
`;

NAVIO.HULL = `
Hit schoonerHull(vec2 q, float seed) {
  Hit o = none();
  float outer = shipSd(q);
  float ay = abs(q.y), sy = q.y < 0.0 ? -1.0 : 1.0, stern = q.x + uHalf;

  // leme e roda de proa, para fora do casco
  takeRound(o, min(0.045 - ay, min(0.1 - stern, stern + 0.3)), 0.16, 0.05, 0.045, M_DARK, 0.35);
  take(o, min(0.02 - abs(abs(stern + 0.1) - 0.08), 0.06 - ay), 0.23, M_IRON, 0.5);
  takeRound(o, min(0.05 - ay, min(q.x - uHalf + 0.3, uHalf + 0.13 - q.x)), 0.5, 0.05, 0.05, M_DARK, 0.5);
  // antes da distância longe do casco: nada mais sai mais de 0,3 para fora
  if (outer < -0.32) { o.sd = max(o.sd, outer); return o; }

  // costado: tábuas escuras descendo até a água, mais aberto na proa; a cinta pintada logo abaixo da borda
  float flare = flareAt(q.x);
  float down = clamp(outer / flare, 0.0, 1.0);
  take(o, min(outer, flare + 0.03 - outer), 0.1 + 0.36 * down, M_DARK, 0.25 + 0.3 * hash12(vec2(floor(down * 3.0), seed)));
  if (outer > 0.0 && o.mat == M_DARK) o.edge = min(o.edge, abs(fract(down * 3.0 + 0.5) - 0.5) * flare / 3.0 + 0.004);
  float strake = outer - flare;
  take(o, min(strake, 0.06 - strake), 0.5 + 0.05 * clamp(strake / 0.04, 0.0, 1.0), M_PAINT, liveryAt(seed));

  // borda (talabardão): tábua larga e arredondada em volta, emendada a cada 1,3 casa
  float cap = min(strake - STRAKE, 0.115 - (strake - STRAKE));
  float capRun = stern / 1.3 + (sy > 0.0 ? 0.35 : 0.0);
  takeRound(o, cap, RAIL_Z - 0.025, 0.03, 0.04, M_WOOD, 0.4 + 0.35 * hash12(vec2(floor(capRun), seed + sy)));
  if (cap > 0.0 && o.mat == M_WOOD) o.edge = min(o.edge, min(fract(capRun), 1.0 - fract(capRun)) * 1.3);

  // convés
  float inner = strake - 0.15;
  float camber = 0.035 * (1.0 - clamp(ay / uBeam, 0.0, 1.0));
  if (inner > 0.0) {
    // tábuas ao comprido, com emendas desencontradas, um pouco abauladas; as da borda acompanham o casco
    float row = floor(q.y / 0.125), across = fract(q.y / 0.125);
    float run = q.x / 1.75 + hash12(vec2(row, seed)) * 7.0, along = fract(run);
    float id = hash12(vec2(row * 3.1, floor(run) + seed));
    float seam = min(min(across, 1.0 - across) * 0.125, min(along, 1.0 - along) * 1.75);
    float worn = fbm(q * 1.3 + seed) - 0.5;
    take(o, inner, DECK_Z + camber + 0.011 * sqrt(clamp(seam / 0.03, 0.0, 1.0)) + 0.004 * id, M_WOOD, clamp(0.62 + 0.36 * (id - 0.5) + 0.35 * worn, 0.0, 1.0));
    o.edge = min(o.edge, seam);
    // cavilhas nas pontas das tábuas e uma no meio
    vec2 peg = vec2(min(min(along, 1.0 - along) * 1.75 - 0.05, abs(along - 0.5) * 1.75), (across - 0.5) * 0.125);
    float pin = 0.012 - length(vec2(abs(peg.x), abs(peg.y) - 0.026));
    if (pin > 0.0) { o.mat = M_DARK; o.tone = 0.1; }
    // trincaniz: a tábua escura que corre junto da amurada
    takeRound(o, min(inner, 0.085 - inner), DECK_Z + 0.025, 0.025, 0.04, M_DARK, 0.75);
    // cabeços da amurada: os pés das cavernas por dentro, a cada 0,45
    float stanchion = min(0.032 - abs(mod(stern, 0.45) - 0.225), 0.05 - inner);
    if (stern > 0.25 && q.x < uHalf * 0.8) takeRound(o, min(stanchion, inner), 0.53, 0.04, 0.03, M_DARK, 0.55);

    // --- entre os mastros: escotilha com grade; na escuna grande, mais uma, menor, atrás do mastro grande ---
    {
      bool second = uHalf > 5.0 && q.x < mastX(1);
      vec2 p = q - vec2(second ? -2.6 : bySize(0.3, 1.3), 0.0);
      float box = sdRound(p, second ? vec2(0.37, 0.37) : vec2(0.5, 0.42), 0.03);
      takeRound(o, box, DECK_Z + 0.08, 0.05, 0.05, M_DARK, 0.7);
      vec2 g = (p + 5.0) / 0.105;
      vec2 cell = abs(fract(g) - 0.5);
      float hole = 0.29 - max(cell.x, cell.y), inside = box - 0.085;
      if (inside > 0.0) {
        o.mat = M_WOOD; o.tone = 0.35 + 0.2 * hash12(floor(g)); o.h = DECK_Z + 0.1; o.edge = min(inside, abs(hole) * 0.105);
        if (hole > 0.0) { o.mat = M_PAINT; o.tone = P_CHAR; o.h = DECK_Z - 0.12; }
      }
    }
    // --- gaiuta: a entrada da cabine, com tampa de correr e claraboia de vidro ---
    {
      vec2 p = q - vec2(bySize(-2.05, -4.3), 0.0), wall = vec2(bySize(0.46, 0.85), bySize(0.36, 0.47));
      float box = sdRound(p, wall, 0.03);
      takeRound(o, box, 0.66, 0.05, 0.05, M_DARK, 0.6);
      float roof = box - 0.05;
      if (roof > 0.0) {
        float slat = (p.y + 1.0) / 0.1;
        o.mat = M_WOOD; o.tone = 0.3 + 0.3 * hash12(vec2(floor(slat), seed)); o.h = 0.74 + 0.05 * (1.0 - ay / wall.y); o.edge = min(roof, min(fract(slat), 1.0 - fract(slat)) * 0.1);
      }
      for (int k = 0; k < 2 + uNoUnroll; k++) {
        // claraboia: três vidros de cada lado na pequena, seis na grande
        float wide = bySize(0.2, 0.4);
        vec2 g = p - vec2(bySize(0.16, 0.32), (k == 0 ? -1.0 : 1.0) * bySize(0.17, 0.23));
        float frame = sdRound(g, vec2(wide, bySize(0.11, 0.13)), 0.015);
        takeRound(o, frame, 0.79, 0.03, 0.03, M_DARK, 0.9);
        float pane = min(frame - 0.028, abs(mod(g.x + wide, 0.1334) - 0.0667) * -1.0 + 0.055);
        if (frame > 0.028) { o.edge = min(frame - 0.028, abs(pane)); if (pane > 0.0) { o.mat = M_PAINT; o.tone = P_STEEL; o.h = 0.77; } }
      }
      takeRound(o, sdRound(p + vec2(bySize(0.25, 0.5), 0.0), vec2(bySize(0.13, 0.2), bySize(0.24, 0.3)), 0.02), 0.83, 0.03, 0.05, M_DARK, 0.85);
      take(o, 0.016 - abs(length(p + vec2(bySize(0.33, 0.62), 0.0)) - 0.03), 0.88, M_IRON, 0.5);
    }
    // --- popa: caixa do leme e a roda, inclinada para quem olha ---
    {
      vec2 p = q - vec2(bySize(-3.35, -6.1), 0.0);
      takeRound(o, sdRound(p + vec2(0.13, 0.0), vec2(0.17, 0.13), 0.02), 0.66, 0.06, 0.09, M_DARK, 0.8);
      vec2 r = vec2((p.x - 0.12) / 0.55, p.y);
      float d = length(r), a = atan(r.y, r.x) / TAU * 8.0;
      float spoke = min(0.016 - abs(fract(a + 0.5) - 0.5) * d * TAU / 8.0, 0.4 - d);
      takeRound(o, spoke, 0.93 - r.x * 0.3, 0.02, 0.016, M_WOOD, 0.9);
      takeRound(o, 0.03 - abs(d - 0.3), 0.94 - r.x * 0.3, 0.03, 0.03, M_WOOD, 0.65);
      takeRound(o, 0.055 - d, 0.97, 0.04, 0.05, M_PAINT, P_GOLD);
    }
    // --- proa: molinete da âncora, com o cabo de ferro indo aos escovéns ---
    {
      vec2 p = q - vec2(bySize(2.42, 4.55), 0.0);
      float reach = bySize(0.44, 0.6), body = min(0.1 - abs(p.x), reach - ay);
      take(o, body, 0.6 + 0.1 * sqrt(clamp(1.0 - p.x * p.x / 0.01, 0.0, 1.0)), M_WOOD, 0.35 + 0.25 * hash12(vec2(floor(p.x / 0.05), 4.0)));
      if (body > 0.0 && o.mat == M_WOOD) o.edge = min(o.edge, abs(fract(p.x / 0.05) - 0.5) * 0.05 + 0.004);
      take(o, min(0.112 - abs(p.x), 0.02 - abs(ay - 0.17)), 0.72, M_IRON, 0.5);
      takeRound(o, sdRound(vec2(p.x, ay - reach - 0.03), vec2(0.15, 0.05), 0.02), 0.72, 0.05, 0.05, M_DARK, 0.75);
      vec2 a = vec2(bySize(2.5, 4.63), 0.3), b = vec2(bySize(3.24, 5.85), bySize(0.24, 0.26));
      vec2 c = rotv(vec2(q.x, ay) - a, atan(b.y - a.y, b.x - a.x));
      float link = c.x / 0.062, odd = mod(floor(link), 2.0);
      vec2 l = vec2((fract(link) - 0.5) * 0.062, c.y);
      float chain = odd > 0.5 ? 0.012 - abs(l.y) : 0.011 - abs(length(l * vec2(0.62, 1.0)) - 0.02);
      take(o, min(chain, min(c.x, length(b - a) - c.x)), DECK_Z + 0.075, M_IRON, 0.5);
      take(o, 0.045 - length(vec2(q.x, ay) - b), DECK_Z + 0.07, M_IRON, 0.4);
    }
    // carlingas: o anel de cunhas onde cada mastro entra no convés
    for (int k = 0; k < 2 + uNoUnroll; k++) {
      vec2 p = (q - vec2(mastX(k), 0.0)) / bySize(1.0, 1.2);
      float wedge = fract(atan(p.y, p.x) / TAU * 10.0);
      takeRound(o, 0.225 - length(p), DECK_Z + 0.05, 0.06, 0.06, M_DARK, 0.45 + 0.4 * hash12(vec2(floor(atan(p.y, p.x) / TAU * 10.0), 2.0)));
      if (length(p) < 0.225 && o.mat == M_DARK) o.edge = min(o.edge, min(wedge, 1.0 - wedge) * 0.12);
    }
  }
  // mesas das enxárcias (fora da borda), malaguetas na borda e cabos enrolados, junto de cada mastro, dos dois lados
  for (int k = 0; k < 2 + uNoUnroll; k++) {
    float spread = bySize(0.47, 0.62), x = q.x - mastX(k) + bySize(0.32, 0.47);
    float wide = shipHalf(q.x);
    vec2 shelf = vec2(x, ay - wide - 0.035);
    takeRound(o, sdRound(shelf, vec2(spread, 0.075), 0.02), 0.5, 0.03, 0.03, M_DARK, 0.65);
    float slot = mod(x + spread - 0.02, 0.3) - 0.15;
    if (abs(x) < spread - 0.02) takeRound(o, 0.036 - length(vec2(slot, shelf.y - 0.01)), 0.56, 0.05, 0.036, M_WOOD, 0.3);
    float pinSlot = mod(x + 0.375, 0.15) - 0.075;
    if (abs(x) < 0.375) takeRound(o, 0.021 - length(vec2(pinSlot, strake - 0.09)), 0.7, 0.03, 0.02, M_WOOD, 0.95);
    float side = sy > 0.0 ? 0.0 : 1.0;
    coil(o, vec2(q.x, ay), vec2(mastX(k) - 0.52 + 0.4 * hash12(vec2(seed, side + float(k) * 2.0)), wide - 0.38), 0.115, DECK_Z);
  }
  // âncora presa na amura (uma na pequena, uma de cada lado na grande): haste ao longo da borda, cepo de madeira, braços
  {
    float bowX = bySize(2.75, 5.2);
    vec2 r = rotv(vec2(q.x, bySize(q.y, ay)) - vec2(bowX, shipHalf(bowX) + 0.02), atan(shipHalf(bowX + 0.2) - shipHalf(bowX - 0.2), 0.4));
    takeRound(o, sdSegment(r, vec2(-0.36, 0.0), vec2(0.3, 0.0), 0.027), 0.72, 0.03, 0.027, M_IRON, 0.5);
    takeRound(o, sdSegment(r, vec2(0.24, -0.17), vec2(0.24, 0.17), 0.034), 0.74, 0.035, 0.034, M_WOOD, 0.45);
    float arc = min(0.028 - abs(length(r - vec2(-0.14, 0.0)) - 0.23), -0.2 - r.x);
    takeRound(o, arc, 0.72, 0.03, 0.028, M_IRON, 0.5);
    vec2 fluke = vec2(r.x + 0.21, abs(r.y) - 0.205);
    takeRound(o, sdRound(rotv(fluke, 0.6), vec2(0.06, 0.04), 0.01), 0.75, 0.02, 0.03, M_IRON, 0.5);
    take(o, 0.012 - abs(length(r - vec2(0.35, 0.0)) - 0.04), 0.74, M_IRON, 0.5);
  }
  // duas lanternas de popa, nos cantos da borda
  {
    vec2 p = vec2(stern - 0.17, ay - shipHalf(0.2 - uHalf) + 0.2);
    float hex_ = 0.105 - max(abs(p.y) * 0.866 + abs(p.x) * 0.5, abs(p.x));
    takeRound(o, hex_, 0.86, 0.09, 0.1, M_PAINT, P_GOLD);
    if (hex_ > 0.0 && o.mat == M_PAINT) o.edge = min(o.edge, abs(fract(atan(p.y, p.x) / TAU * 6.0) - 0.5) * 0.12);
    takeRound(o, 0.028 - length(p), 0.99, 0.03, 0.028, M_IRON, 0.5);
  }
  // a distância guardada é a do casco inteiro, não a de cada faixa: a cinta é traçada por ela
  o.sd = max(o.sd, outer);
  return o;
}
`;

NAVIO.RIG = `
// Vela recolhida em cima da retranca: pano embolado, apertado por amarras a cada 0,36 casa, com dobras ao comprido.
void furled(inout Hit o, vec2 q, float from, float to, float r, float z, float seed) {
  float len = from - to, t = clamp((from - q.x) / len, 0.0, 1.0);
  float tie = abs(fract((from - q.x) / 0.36) - 0.5) * 0.36;  // 0 = no meio do gomo; 0,18 = na amarra
  float pinch = smoothstep(0.18, 0.07, tie);
  float bulge = r * (1.0 - 0.42 * t) * (0.72 + 0.28 * pinch) * (0.93 + 0.16 * vnoise(vec2(q.x * 6.0, seed)));
  float mid = 0.018 * sin(q.x * 5.0 + seed);
  float sd = min(bulge - abs(q.y - mid), min(from - q.x, q.x - to));
  float v = (q.y - mid) / max(bulge, 0.01);
  // dobras: cristas ao comprido que se juntam na amarra
  float fold = sin(v * 8.0 + 2.2 * vnoise(vec2(q.x * 4.0, v * 2.0 + seed)) + q.x * 1.5);
  take(o, sd, z + bulge * 0.95 * sqrt(max(1.0 - v * v, 0.0)) + 0.016 * fold * (0.4 + 0.6 * pinch), M_CLOTH, 0.84 + 0.05 * fold);
  if (sd > 0.0 && o.mat == M_CLOTH) o.edge = min(o.edge, 0.02 + 0.03 * (1.0 + fold));
  float lash = min(0.017 - (0.18 - tie), bulge + 0.012 - abs(q.y - mid));
  if (t > 0.02 && t < 0.98) take(o, lash, z + bulge * sqrt(max(1.0 - v * v * 0.9, 0.0)) + 0.03, M_CLOTH, 0.25);
}
// Enxárcias de um bordo: três cabos (quatro na grande) do alto do mastro à mesa, com os degraus (enfrechates) entre eles.
void shrouds(inout Hit o, vec2 q, float at) {
  float reach = shipHalf(at - 0.3) + 0.035, last = bySize(-0.62, -0.92), rungs = bySize(9.0, 12.0);
  vec2 p = vec2(q.x - at, abs(q.y));
  float t = clamp(p.y / reach, 0.0, 1.0), z = mix(1.02, 0.7, t);
  for (int k = 0; k < 4 + uNoUnroll; k++) {
    float foot = last + 0.3 * float(k);
    if (foot > 0.0) break;
    rope(o, p, vec2(-0.02, 0.1), vec2(foot, reach), z, 0.011);
  }
  float low = mix(-0.02, last, t), high = mix(-0.02, -0.02, t);
  float step_ = 0.0065 - abs(fract(t * rungs) - 0.5) * reach / rungs;
  takeRound(o, min(step_, min(min(p.x - low, high - p.x), min(p.y - reach * 0.3, reach - p.y))), z - 0.01, 0.008, 0.0065, M_CLOTH, 0.4);
}
void mast(inout Hit o, vec2 q, float r) {
  float d = length(q);
  // vaus: a cruzeta no alto, onde as enxárcias se prendem
  takeRound(o, sdRound(vec2(q.x, abs(q.y)), vec2(0.03, bySize(0.36, 0.46)), 0.015), 1.5, 0.03, 0.03, M_DARK, 0.75);
  takeRound(o, sdRound(vec2(abs(q.x) - 0.1, q.y), vec2(0.026, 0.2), 0.012), 1.47, 0.03, 0.026, M_DARK, 0.6);
  takeRound(o, r - d, 1.62, 0.12, r, M_WOOD, 0.55);
  take(o, min(r - d, d - r * 0.78), 1.7, M_IRON, 0.5);
  // mastaréu e a borla dourada na ponta
  takeRound(o, r * 0.56 - d, 1.86, 0.08, r * 0.5, M_WOOD, 0.95);
  takeRound(o, r * 0.3 - d, 1.98, 0.05, r * 0.3, M_PAINT, P_GOLD);
}
Hit schoonerRig(vec2 q, float seed) {
  Hit o = none();
  // gurupés: a verga da proa, com as cintas de ferro, a bujarrona recolhida e os cabos que a seguram dos lados
  float heel = uHalf - 1.05, tip = bySize(5.45, 9.4), thick = bySize(1.0, 1.25);
  float spritTaper = clamp((q.x - heel) / (tip - heel), 0.0, 1.0);
  takeRound(o, min(mix(0.085, 0.042, spritTaper) * thick - abs(q.y), min(q.x - heel, tip - q.x)), 0.76, 0.07, 0.07, M_WOOD, 0.55);
  float band = min(mix(0.092, 0.05, spritTaper) * thick - abs(q.y), 0.022 - min(abs(q.x - heel - 0.25), min(abs(q.x - uHalf - 0.2), abs(q.x - tip + 0.12))));
  takeRound(o, band, 0.84, 0.02, 0.02, M_IRON, 0.5);
  furled(o, q, tip - 0.3, uHalf - bySize(0.25, -0.35), 0.075 * thick, 0.85, seed + 3.0);
  rope(o, vec2(q.x, abs(q.y)), vec2(tip - 0.12, 0.03), vec2(uHalf - 0.65, shipHalf(uHalf - 0.65) - 0.05), 0.66, 0.011);
  // estais: do mastro do traquete ao gurupés
  rope(o, vec2(q.x, abs(q.y)), vec2(mastX(0) + 0.05, 0.03), vec2(tip - 0.15, 0.012), 0.99, 0.01);
  shrouds(o, q, mastX(0));
  shrouds(o, q, mastX(1));
  // retrancas com a vela recolhida e a carangueja deitada por cima, um pouco de lado
  for (int k = 0; k < 2 + uNoUnroll; k++) {
    float from = mastX(k) - 0.1, to = k == 0 ? bySize(-0.62, -1.02) : -uHalf - 0.5;
    float w = (k == 0 ? 0.125 : 0.15) * bySize(1.0, 1.2);
    takeRound(o, sdSegment(q, vec2(from, 0.0), vec2(to, 0.0), 0.045 * thick), 0.98, 0.04, 0.045, M_WOOD, 0.5);
    furled(o, q, from - 0.1, to + 0.22, w, 1.0, seed + float(k) * 5.0);
    takeRound(o, sdSegment(q, vec2(from, 0.055), vec2(mix(from, to, 0.72), 0.045), 0.03), 1.15, 0.04, 0.03, M_WOOD, 0.75);
    takeRound(o, min(0.05 - abs(q.y), 0.02 - abs(q.x - to - 0.06)), 1.03, 0.02, 0.02, M_IRON, 0.5);
  }
  // escotas: da ponta da retranca grande aos dois lados da popa
  rope(o, vec2(q.x, abs(q.y)), vec2(-uHalf - 0.3, 0.03), vec2(0.28 - uHalf, shipHalf(0.28 - uHalf) - 0.17), 0.9, 0.011);
  mast(o, q - vec2(mastX(0), 0.0), 0.12 * thick);
  mast(o, q - vec2(mastX(1), 0.0), 0.135 * thick);
  // flâmula no alto do mastro grande, na cor sorteada
  {
    vec2 p = rotv(q - vec2(mastX(1), 0.0), -2.45);
    float wave = 0.03 * sin(p.x * 13.0 + seed);
    float half_ = 0.085 * (1.0 - 0.55 * p.x / 0.8);
    float tail = 0.8 - p.x - 0.16 * (1.0 - clamp(abs(p.y - wave) / 0.04, 0.0, 1.0));
    float dye = hash12(vec2(seed, 11.0));
    take(o, min(half_ - abs(p.y - wave), min(p.x - 0.03, tail)), 1.8 + 0.035 * sin(p.x * 13.0 + seed), M_PAINT, dye < 0.4 ? P_RED : dye < 0.7 ? P_BLUE : P_YELLOW);
  }
  return o;
}
`;

NAVIO.SHAPE_CALL = { hull: "schoonerHull(q, seed)", rig: "schoonerRig(q, seed)" };
