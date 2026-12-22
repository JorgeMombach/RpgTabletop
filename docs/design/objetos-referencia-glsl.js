// Formas de objetos que já estão no app (cópia de client/src/map/props/propShader.ts e propShapes.ts em 2026-12-13),
// para a linha de Referência da página de teste dos objetos da 2.18: os novos são comparados com o padrão de hoje.
// Gerado por docs/design/objetos-referencia-gerar.cjs; se o app mudar, gerar de novo em vez de editar à mão.
window.OBJETOS_REFERENCIA = {};
OBJETOS_REFERENCIA.SHAPES = `
float dome(float sd, float r) { return sqrt(clamp(sd / r, 0.0, 1.0)); }

// Pedregulho: contorno irregular, facetas planas (luz por faceta) e algumas rachaduras.
Hit boulder(vec2 q, float seed) {
  float r = length(q);
  vec2 dir = r > 0.0 ? q / r : vec2(1.0, 0.0);
  float edge = 0.62 * (1.0 + 0.5 * (fbm(dir * 1.3 + seed * 5.0) - 0.5));
  float t = clamp(r / edge, 0.0, 1.0);
  vec2 tc; vec3 v = voronoi(q * 4.2 + seed * 7.0, tc);
  vec2 g = (hash22(vec2(v.z * 91.0, seed)) - 0.5) * 0.9;
  float facet = dot(-tc, g) * 0.03;
  float crack = step(0.72, fract(v.z * 7.0)) > 0.5 ? v.y / 4.2 : 1.0;
  return Hit(edge - r + (vnoise(q * 20.0 + seed) - 0.5) * 0.015, 0.04 + 0.7 * (1.0 - t * t) + facet * (0.4 + 0.6 * t), M_STONE, v.z, crack);
}

// Barril de cima: tampa de tábuas, borda das aduelas, aro de ferro, aduelas abaulando para fora.
Hit barrel(vec2 q, float seed) {
  float r = length(q), R = 0.36;
  float a = atan(q.y, q.x);
  float tone = hash12(vec2(seed, 3.0));
  float sd = R - r + (vnoise(vec2(a * 3.0, seed)) - 0.5) * 0.008;
  if (r < 0.285) {
    float pw = 0.143, x = q.x + 0.29, k = floor(x / pw), fx = fract(x / pw);
    float edge = min(min(fx, 1.0 - fx) * pw, 0.285 - r);
    float bung = length(q - vec2(0.1, 0.05)) - 0.03;
    if (bung < 0.0) return Hit(sd, 0.94, M_IRON, tone, -bung);
    return Hit(sd, 0.96, M_WOOD, hash12(vec2(seed, k)), min(edge, bung));
  }
  if (r < 0.31) return Hit(sd, 0.99, M_DARK, tone, min(r - 0.285, 0.31 - r));
  if (r < 0.33) return Hit(sd, 0.975 - (r - 0.31) * 0.6, M_IRON, tone, min(r - 0.31, 0.33 - r));
  float st = a / TAU * 18.0 + tone * 3.0, sf = fract(st);
  return Hit(sd, 0.96 - (r - 0.33) / (R - 0.33) * 0.4, M_WOOD, hash12(vec2(seed, floor(st))), min(min(sf, 1.0 - sf) * r * TAU / 18.0, r - 0.33));
}

// Carroça de cima: caixa de tábuas com guarda, rodas aparecendo dos lados, varais na frente e sacos de carga.
Hit cart(vec2 q, float seed) {
  Hit o = Hit(-1e3, 0.0, 0, 0.0, 1.0);
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float s = i == 0 ? -1.0 : 1.0;
    vec2 w = q - vec2(-0.05, s * 0.5);
    float t = clamp(w.x / 0.34, -1.0, 1.0);
    take(o, sdBox(w, vec2(0.34, 0.055)), 0.22 + 0.42 * sqrt(1.0 - t * t), abs(w.y) < 0.022 ? M_IRON : M_DARK, 0.3);
    take(o, sdSegment(q, vec2(0.72, s * 0.3), vec2(1.5, s * 0.2), 0.035), 0.42, M_WOOD, 0.6);
  }
  take(o, sdSegment(q, vec2(1.36, -0.22), vec2(1.36, 0.22), 0.03), 0.44, M_WOOD, 0.5);
  float sb = sdBox(q, vec2(0.75, 0.42));
  float k = floor((q.y + 0.42) / 0.12), fy = fract((q.y + 0.42) / 0.12);
  if (sb < 0.06) take(o, sb, 0.7, M_DARK, 0.2);
  else {
    take(o, sb, 0.52, M_WOOD, hash12(vec2(seed, k)));
    // frestas entre as tábuas do fundo (só onde a caixa é a peça de cima)
    if (o.mat == M_WOOD && o.h == 0.52) o.edge = min(sb - 0.06, min(fy, 1.0 - fy) * 0.12);
  }
  for (int i = 0; i < 3 + uNoUnroll; i++) {
    float fi = float(i);
    vec2 c = vec2(-0.42 + fi * 0.3, (hash12(vec2(seed, fi)) - 0.5) * 0.36);
    float rad = 0.19 - fi * 0.015;
    vec2 d = q - c;
    float ang = atan(d.y, d.x);
    float dd = length(d) * (1.0 + 0.07 * sin(ang * 3.0 + fi));
    float t = clamp(dd / rad, 0.0, 1.0);
    take(o, rad - dd, 0.58 + 0.3 * (1.0 - t * t), M_CLOTH, hash12(vec2(seed, fi + 9.0)));
  }
  return o;
}

Hit crates(vec2 q, float seed) {
  Hit o = none();
  float s = 0.62;
  int base = 2 + int(hash12(vec2(seed, 1.0)) * 2.0);
  vec2 spots[3] = vec2[3](vec2(-s * 0.52, s * 0.3), vec2(s * 0.52, s * 0.3), vec2(0.0, -s * 0.55));
  for (int i = 0; i < 3 + uNoUnroll; i++) {
    if (i >= base) break;
    float fi = float(i);
    vec2 c = spots[i] + (hash22(vec2(seed, fi)) - 0.5) * s * 0.1;
    takeHit(o, crateBox(rotv(q - c, (hash12(vec2(fi, seed)) - 0.5) * 0.3), s, seed + fi, 0.0));
  }
  vec2 c = (hash22(vec2(seed, 7.0)) - 0.5) * vec2(0.3, 0.2) * s;
  takeHit(o, crateBox(rotv(q - c, (hash12(vec2(seed, 8.0)) - 0.5) * 0.5), s * 0.92, seed + 5.0, 0.62));
  return o;
}

// Tronco caído (2.16): madeira morta (casca acinzentada, tom acima de 0,9) com sulcos fundos que pegam luz e sombra, afina
// e curva de leve, nós em relevo, tocos de galho, uma ponta cortada (anéis) e a outra quebrada em farpas.
Hit logShape(vec2 q, float seed) {
  Hit o = none();
  float len = 1.6 + hash12(vec2(seed, 1.0)) * 0.5, rad0 = 0.21 + hash12(vec2(seed, 2.0)) * 0.06;
  float half_ = len * 0.5;
  float wood = 0.92 + 0.08 * hash12(vec2(seed, 6.0));
  // curva leve no comprimento
  float bow = (hash12(vec2(seed, 3.0)) - 0.5) * 0.16;
  float u = clamp(q.x / half_, -1.0, 1.0);
  vec2 p = vec2(q.x, q.y - bow * (1.0 - u * u));
  float rad = rad0 * (1.0 - 0.14 * (u * 0.5 + 0.5));
  // tocos de galho (antes do corpo, por baixo dele), afinando para fora
  int stubs = 1 + int(hash12(vec2(seed, 4.0)) * 2.0);
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    if (i >= stubs) break;
    float fi = float(i);
    float x = (hash12(vec2(seed, fi + 5.0)) - 0.5) * len * 0.6;
    float side = hash12(vec2(seed, fi + 6.0)) < 0.5 ? -1.0 : 1.0;
    vec2 a = vec2(x, side * rad * 0.5), b = vec2(x + rad * (0.5 + 0.4 * fi), side * rad * 1.8);
    float t = clamp(dot(p - a, b - a) / dot(b - a, b - a), 0.0, 1.0);
    float stub = sdSegment(p, a, b, rad * (0.24 - 0.1 * t));
    take(o, stub, 0.08 + 0.16 * sqrt(clamp(stub / (rad * 0.2), 0.0, 1.0)) * (1.0 - 0.5 * t), M_BARK, wood);
  }
  // ponta quebrada (esquerda): farpas em dentes irregulares
  float teeth = abs(fract(p.y / rad * 2.2 + 0.9 * vnoise(vec2(p.y * 6.0, seed)) + hash12(vec2(seed, 8.0))) - 0.5) * 2.0;
  float broken = -half_ + 0.03 + 0.13 * teeth * (0.2 + 0.8 * vnoise(vec2(p.y * 7.0, seed + 3.0)));
  float body = min(rad - abs(p.y), min(p.x - broken, half_ - p.x));
  float bulge = sqrt(max(rad * rad - p.y * p.y, 0.0));
  float cutAt = half_ - rad * 0.3;
  if (p.x > cutAt) {
    take(o, body, bulge * 0.96 + 0.02, M_RINGS, 0.5);
    if (o.mat == M_RINGS) o.edge = min(o.edge, p.x - cutAt);
    return o;
  }
  if (p.x < broken + 0.07) {
    // farpas claras da madeira por dentro, cada uma com a sua altura
    take(o, body, bulge * 0.9 + 0.03 * teeth, M_CUT, 0.55 + 0.3 * teeth);
    return o;
  }
  // sulcos da casca: cristas no comprimento que seguem a volta do tronco, tremidas
  float around = asin(clamp(p.y / rad, -1.0, 1.0));
  float ridges = vnoise(vec2(p.x * 2.4, around * 7.0 + seed)) * 0.6 + vnoise(vec2(p.x * 6.0, around * 16.0 + seed * 2.0)) * 0.4;
  float groove = smoothstep(0.3, 0.7, ridges);
  take(o, body, bulge + 0.02 + 0.035 * groove * (bulge / rad), M_BARK, wood);
  if (body <= 0.0 || o.mat != M_BARK) return o;
  // nós: calombos ovais de casca mais escura
  for (int i = 0; i < 3 + uNoUnroll; i++) {
    float fi = float(i);
    vec2 k = vec2((hash12(vec2(seed, fi + 20.0)) - 0.5) * len * 0.7, (hash12(vec2(seed, fi + 21.0)) - 0.5) * rad);
    float knot = sdEllipse(p - k, vec2(0.055, 0.035));
    if (knot > 0.0) { o.tone = 0.45; o.h += 0.03 * sqrt(clamp(knot / 0.03, 0.0, 1.0)); o.edge = knot; }
  }
  return o;
}

Hit stump(vec2 q, float seed) {
  Hit o = none();
  float rad = 0.24 + hash12(vec2(seed, 1.0)) * 0.06;
  int roots = 3 + int(hash12(vec2(seed, 2.0)) * 3.0);
  for (int i = 0; i < 5 + uNoUnroll; i++) {
    if (i >= roots) break;
    float fi = float(i);
    float a = fi / float(roots) * TAU + hash12(vec2(seed, fi)) * 0.6;
    float L = rad * (1.3 + hash12(vec2(fi, seed)) * 0.35);
    vec2 a0 = vec2(cos(a), sin(a)) * rad * 0.7, a1 = vec2(cos(a + 0.35), sin(a + 0.35)) * L;
    float t = clamp(dot(q - a0, a1 - a0) / dot(a1 - a0, a1 - a0), 0.0, 1.0);
    take(o, rad * (0.34 - 0.24 * t) - length(q - a0 - (a1 - a0) * t), 0.14 * (1.0 - t) + 0.02, M_BARK, 0.4);
  }
  float r = length(q);
  take(o, rad - r, 0.34, r > rad - 0.035 ? M_BARK : M_RINGS, 0.5);
  if (o.mat == M_RINGS) o.edge = rad - 0.035 - r;
  return o;
}

Hit well(vec2 q, float seed) {
  Hit o = none();
  float r = length(q), a = atan(q.y, q.x);
  float spin = hash12(vec2(seed, 1.0));
  float u = a / TAU * 11.0 + spin, k = floor(u), f = fract(u);
  take(o, min(r - 0.4, 0.62 - r), 0.42 + 0.04 * hash12(vec2(k, seed)), M_STONE, hash12(vec2(seed, k)));
  if (o.mat == M_STONE) o.edge = min(o.edge, min(f, 1.0 - f) * r * TAU / 11.0);
  take(o, 0.405 - r, 0.08, M_WATER, 0.5);
  take(o, sdBox(q, vec2(0.75, 0.045)), 0.95, M_DARK, 0.4);
  for (int i = 0; i < 2 + uNoUnroll; i++) take(o, sdBox(q - vec2(i == 0 ? -0.68 : 0.68, 0.0), vec2(0.07)), 1.0, M_DARK, 0.6);
  if (hash12(vec2(seed, 2.0)) < 0.6) {
    vec2 c = vec2(0.17, -0.2);
    take(o, 0.1 - length(q - c), 0.3, M_WOOD, 0.5);
    if (length(q - c) < 0.075 && o.h == 0.3) { o.mat = M_WATER; o.edge = 0.075 - length(q - c); }
  }
  return o;
}

Hit statue(vec2 q, float seed) {
  Hit o = none();
  float pedestal = sdRound(q, vec2(0.4), 0.08);
  take(o, pedestal, 0.5, M_CUT, 0.1);
  if (pedestal > 0.0) o.edge = min(pedestal, abs(sdRound(q, vec2(0.31), 0.05)));
  float type = floor(hash12(vec2(seed, 1.0)) * 3.0);
  if (type < 0.5) {
    float shoulders = sdEllipse(q, vec2(0.33, 0.17));
    take(o, shoulders, 1.5 + 0.12 * dome(shoulders, 0.17), M_CUT, 0.9);
    for (int i = 0; i < 2 + uNoUnroll; i++) { float arm = sdSegment(q, vec2(i == 0 ? -0.26 : 0.26, 0.0), vec2(i == 0 ? -0.08 : 0.08, 0.16), 0.06); take(o, arm, 1.55 + 0.08 * dome(arm, 0.06), M_CUT, 0.85); }
    float helm = 0.12 - length(q - vec2(0.0, -0.02));
    take(o, helm, 1.75 + 0.15 * dome(helm, 0.12), M_CUT, 1.0);
    take(o, sdSegment(q, vec2(0.0, 0.16), vec2(0.0, 0.42), 0.035), 1.62, M_CUT, 0.7);
    take(o, sdSegment(q, vec2(-0.1, 0.17), vec2(0.1, 0.17), 0.025), 1.64, M_CUT, 0.7);
  } else if (type < 1.5) {
    float robe = sdEllipse(q - vec2(0.0, 0.04), vec2(0.28, 0.22));
    take(o, robe, 1.45 + 0.2 * dome(robe, 0.22), M_CUT, 0.85);
    float hood = 0.13 - length(q - vec2(0.0, -0.04));
    take(o, hood, 1.7 + 0.15 * dome(hood, 0.13), M_CUT, 1.0);
    take(o, sdSegment(q, vec2(0.22, -0.3), vec2(0.26, 0.38), 0.025), 1.7, M_CUT, 0.45);
    take(o, 0.04 - length(q - vec2(0.22, -0.3)), 1.95, M_CUT, 0.85);
  } else {
    for (int i = 0; i < 2 + uNoUnroll; i++) {
      vec2 p = vec2(i == 0 ? -q.x : q.x, q.y);
      float u = p.x - 0.1, t = clamp(u / 0.6, 0.0, 1.0);
      float wing = (u > 0.0 && u < 0.6) ? 0.22 * sin(3.14159 * min(t * 1.2, 1.0)) - abs(p.y + 0.05 + 0.12 * t) - 0.03 * abs(fract(u * 14.0) * 2.0 - 1.0) : -1.0;
      take(o, wing, 1.5 - 0.3 * t + 0.08 * dome(wing, 0.08), M_CUT, 0.8 + 0.2 * t);
    }
    float body = sdEllipse(q, vec2(0.15, 0.12));
    take(o, body, 1.6 + 0.12 * dome(body, 0.12), M_CUT, 0.9);
    float head = 0.09 - length(q - vec2(0.0, -0.05));
    take(o, head, 1.8 + 0.12 * dome(head, 0.09), M_CUT, 1.0);
  }
  return o;
}

Hit tent(vec2 q, float seed) {
  Hit o = none();
  float L = 0.85, W = 0.6;
  for (int i = 0; i < 4 + uNoUnroll; i++) {
    vec2 corner = vec2(i % 2 == 0 ? -L : L, i < 2 ? -W : W), stake = corner * 1.3;
    take(o, sdSegment(q, corner, stake, 0.008), 0.05, M_CLOTH, 0.1);
    take(o, 0.03 - length(q - stake), 0.08, M_WOOD, 0.5);
  }
  float body = sdBox(q, vec2(L, W));
  // lona até 0,92: acima de 0,93 o tecido é palha (foto de detalhe)
  take(o, body, 0.95 - abs(q.y) / W * 0.75, M_CLOTH, 0.85 + 0.07 * hash12(vec2(seed, 1.0)));
  if (o.mat == M_CLOTH && body > 0.0) {
    o.edge = min(body, abs(q.y));
    float into = q.x - (L - 0.3);
    if (into > 0.0 && abs(q.y) < 0.24 * into / 0.3) { o.mat = M_DARK; o.tone = 0.0; o.h = 0.4; o.edge = min(body, 0.24 * into / 0.3 - abs(q.y)); }
  }
  return o;
}

Hit tableShape(vec2 q, float seed) {
  Hit o = none();
  float w = 1.2 + hash12(vec2(seed, 1.0)) * 0.3, d = 0.72 + hash12(vec2(seed, 2.0)) * 0.12;
  float top = sdRound(q, vec2(w, d) * 0.5, 0.05);
  float row = floor((q.y + d * 0.5) / (d / 4.0)), fy = fract((q.y + d * 0.5) / (d / 4.0));
  take(o, top, 0.75, M_WOOD, hash12(vec2(seed, row + 3.0)));
  if (top > 0.0) o.edge = min(top, min(fy, 1.0 - fy) * d / 4.0);
  int items = int(hash12(vec2(seed, 4.0)) * 3.0);
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    if (i >= items) break;
    float fi = float(i);
    vec2 c = vec2((hash12(vec2(seed, fi + 5.0)) - 0.5) * w * 0.6, (hash12(vec2(fi, seed + 5.0)) - 0.5) * d * 0.5);
    float pick = hash12(vec2(seed, fi + 9.0)), dist = length(q - c);
    if (pick < 0.4) { take(o, 0.14 - dist, 0.77, M_PAINT, 0.0); if (dist < 0.095 && o.h == 0.77) o.edge = min(o.edge, 0.095 - dist); }
    else if (pick < 0.75) { take(o, 0.08 - dist, 0.85, M_DARK, 0.6); if (dist < 0.055 && o.h == 0.85) { o.h = 0.8; o.tone = 0.0; o.edge = 0.055 - dist; } }
    else { take(o, 0.045 - dist, 0.88, M_PAINT, 0.0); take(o, 0.018 - dist, 0.9, M_FLAME, 0.5); }
  }
  return o;
}

Hit shelf(vec2 q, float seed) {
  Hit o = none();
  float L = 0.85, W = 0.22;
  float frame = sdBox(q, vec2(L, W));
  take(o, frame, 1.6, M_DARK, 0.4);
  if (frame > 0.04) {
    float cells = 4.0, u = (q.x + L) / (2.0 * L) * cells, fu = fract(u);
    float divider = min(fu, 1.0 - fu) * 2.0 * L / cells;
    if (divider < 0.02) o.edge = min(o.edge, divider);
    else {
      float bw = 0.055 + 0.03 * hash12(vec2(floor(u), seed));
      float bu = (q.x + L) / bw, bk = floor(bu), bf = fract(bu);
      if (hash12(vec2(bk, seed * 1.7)) > 0.15) { o.mat = M_PAINT; o.tone = floor(hash12(vec2(bk, seed)) * 6.0) / 7.0; o.h = 1.55; o.edge = min(min(bf, 1.0 - bf) * bw, min(frame - 0.04, divider - 0.02)); }
      else { o.h = 1.4; o.mat = M_DARK; o.tone = 0.0; o.edge = min(frame - 0.04, divider - 0.02); }
    }
  }
  return o;
}
`;
OBJETOS_REFERENCIA.SHAPE_CALL = {
  boulder: "boulder(q, seed)", barrel: "barrel(q, seed)", cart: "cart(q, seed)", crates: "crates(q, seed)",
  log: "logShape(q, seed)", stump: "stump(q, seed)", well: "well(q, seed)", statue: "statue(q, seed)", tent: "tent(q, seed)",
  table: "tableShape(q, seed)", shelf: "shelf(q, seed)",
};
