// GLSL dos telhados (casas vistas de cima, sem dentro) e do calçamento de pedra (B-68, docs/design/gerador.md). Usado por
// telhados-teste.html e escrito para passar ao app sem reescrever.
//
// Telhado: a casa é uma união de até quatro alas retangulares, cada uma com a sua cumeeira. A altura do ponto é a da ala
// mais alta ali, e as calhas entre duas alas saem sozinhas desse máximo. A mesma conta de altura serve para a luz, para a
// sombra no chão e para a sombra da chaminé no telhado.
// As alas de lado param na cumeeira da principal (senão a ponta aparece na água de trás).
window.TELHADOS = {};

// Modelos: medidas em casas (largura × altura do lote; o beiral fica dentro dele) e as alas:
// [centro x, centro y, meia largura, meia altura, cumeeira (0 = ao longo de x, 1 = de y), ponta (0 = empena reta, 1 = quatro
// águas), pé-direito], do centro do lote. `chimneys`: centros. `dormers`: [x, y, lado para onde a janela olha (0 = baixo,
// 1 = cima)].
TELHADOS.MODELS = {
  casebre: { label: "Casebre", size: [4, 3], wings: [[0, 0, 1.85, 1.35, 0, 0, 0.9]], chimneys: [], dormers: [] },
  casa: { label: "Casa", size: [6, 4], wings: [[0, 0, 2.85, 1.85, 0, 0, 1.1]], chimneys: [[1.7, -0.45]], dormers: [] },
  estreita: { label: "Casa estreita", size: [3, 5], wings: [[0, 0, 1.4, 2.4, 1, 0, 1.4]], chimneys: [[0.45, -1.3]], dormers: [] },
  sobrado: { label: "Sobrado", size: [6, 6], wings: [[0, 0, 2.8, 2.8, 0, 1, 1.7]], chimneys: [[-1.5, -0.6], [1.6, 0.7]], dormers: [[0.0, 1.75, 0]] },
  emL: { label: "Casa em L", size: [7, 6], wings: [[0, -1.4, 3.35, 1.5, 0, 0, 1.2], [1.95, 0.75, 1.4, 2.15, 1, 0, 1.2]], chimneys: [[-1.9, -1.0]], dormers: [] },
  estalagem: { label: "Estalagem", size: [10, 6], wings: [[0, -0.7, 4.85, 2.1, 0, 0, 1.6], [-2.7, 1.075, 1.6, 1.775, 1, 0, 1.6], [2.9, 1.075, 1.6, 1.775, 1, 0, 1.6]], chimneys: [[-4.1, -1.1], [0.2, -1.1]], dormers: [[-0.55, 0.35, 0], [0.75, 0.35, 0]] },
};
TELHADOS.MAX_WINGS = 3;

// Coberturas: 0 = telha de barro, 1 = palha, 2 = ardósia, 3 = tabuinha de madeira.
TELHADOS.COVERS = ["Telha de barro", "Palha", "Ardósia", "Tabuinha"];

TELHADOS.HEIGHT = `
uniform vec4 uWingBox[3];    // centro e meias medidas
uniform vec4 uWingRoof[3];   // cumeeira (0 = x, 1 = y), ponta (1 = quatro águas), pé-direito, 0
uniform int uWings;
uniform vec4 uChimneys[2];   // centro, meia medida, 1 se existe
uniform vec4 uDormers[2];    // centro, lado (+1 = olha para baixo), 1 se existe
uniform int uCover;
uniform float uHouseSeed;
const float CHIMNEY_TOP = 0.55;
float pitchOf() { return uCover == 1 ? 0.95 : uCover == 2 ? 0.85 : 0.66; }

// O ponto no telhado: distância até a borda (+ dentro), altura, para onde a água desce, distância até a beira de baixo
// (down), posição ao longo da beira (along), distância até a cumeeira ou rincão (ridge) e a peça (0 = água, 1 = chaminé,
// 2 = água de uma lucarna, 3 = frente da lucarna).
struct Roof { float sd; float h; vec2 fall; float down; float along; float ridge; int part; float rake; float valley; };

void wingAt(vec2 q, int i, inout Roof roof) {
  vec4 box = uWingBox[i], shape = uWingRoof[i];
  vec2 d = q - box.xy;
  float sd = min(box.z - abs(d.x), box.w - abs(d.y));
  bool alongY = shape.x > 0.5;
  float across = alongY ? d.x : d.y, along = alongY ? d.y : d.x;
  float halfAcross = alongY ? box.z : box.w, halfAlong = alongY ? box.w : box.z;
  float side = halfAcross - abs(across), end = halfAlong - abs(along);
  bool hip = shape.y > 0.5 && end < side;
  float run = hip ? end : side;
  // palha: beiral gordo e cumeeira arredondada
  float bulge = uCover == 1 ? 0.1 * (1.0 - exp(-max(run, 0.0) * 7.0)) - 0.12 * exp(-pow((halfAcross - run) * 3.2, 2.0)) : 0.0;
  float h = shape.z + run * pitchOf() + bulge;
  if (sd > 0.0) {
    if (roof.h > -0.5) roof.valley = min(roof.valley, abs(h - roof.h));
    if (h > roof.h) {
      roof.h = h;
      vec2 acrossDir = alongY ? vec2(1.0, 0.0) : vec2(0.0, 1.0), alongDir = alongY ? vec2(0.0, 1.0) : vec2(1.0, 0.0);
      roof.fall = hip ? alongDir * sign(along) : acrossDir * sign(across);
      roof.down = run;
      roof.along = hip ? across : along;
      roof.ridge = min(hip ? 9.0 : abs(across), shape.y > 0.5 ? abs(end - side) * 0.7071 : 9.0);
      roof.rake = shape.y > 0.5 ? 9.0 : end;
      roof.part = 0;
    }
  }
  roof.sd = max(roof.sd, sd);
}
Roof roofAt(vec2 q) {
  Roof roof = Roof(-9.0, -1.0, vec2(0.0), 0.0, 0.0, 9.0, 0, 9.0, 9.0);
  for (int i = 0; i < 3 + uNoUnroll; i++) if (i < uWings) wingAt(q, i, roof);
  // lucarna: um telhadinho de duas águas que sai da água da casa
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    vec2 d = q - uDormers[i].xy;
    float forward = d.y * uDormers[i].z;
    float side = 0.42 - abs(d.x);
    float h = uWingRoof[0].z + 1.0 + side * 0.9;
    if (uDormers[i].w > 0.5 && side > 0.0 && forward < 0.42 && forward > -0.95 && h > roof.h) {
    roof.valley = min(roof.valley, h - roof.h);
    roof.h = h; roof.fall = vec2(sign(d.x), 0.0); roof.down = side; roof.along = d.y; roof.ridge = abs(d.x); roof.rake = 0.42 - forward;
    roof.part = 2;
    }
  }
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    vec2 d = abs(q - uChimneys[i].xy);
    float side = uChimneys[i].z - max(d.x, d.y);
    if (uChimneys[i].w > 0.5 && side > 0.0) { roof.part = 1; roof.down = side; roof.h = uWingRoof[0].z + 1.35 + CHIMNEY_TOP * uWingRoof[0].z * 0.4; roof.ridge = 9.0; roof.rake = 9.0; roof.valley = 9.0; }
  }
  return roof;
}
`;

// Cor e relevo fino de cada cobertura. `u` ao longo da beira, `v` para cima da água (0 na beira), em casas.
TELHADOS.SURFACE = `
uniform sampler2D uRoofClay, uRoofStraw, uRoofWood, uRoofStone;  // fotos do app: RG relevo, B claro/escuro (a pedra, cor)
uniform vec3 uTint;          // tom da casa
// Uma fiada de peças: (posição na peça 0-1, na fiada 0-1, sorteio da peça, distância até a junta)
vec4 course(float u, float v, float width, float height, float jitter) {
  float row = floor(v / height);
  float shift = (mod(row, 2.0) * 0.5 + (hash12(vec2(row, 5.0)) - 0.5) * jitter) * width;
  float col = floor((u + shift) / width);
  float x = fract((u + shift) / width), y = fract(v / height);
  return vec4(x, y, hash12(vec2(col, row) + uHouseSeed), min(min(x, 1.0 - x) * width, y * height));
}
// Altura fina (casas) da cobertura
float coverHeight(float u, float v) {
  if (uCover == 0) {
    // capa e bica: gomos ao longo da água, cada telha subindo por cima da de baixo
    float wave = abs(sin(u * 3.14159 / 0.17));
    float y = fract(v / 0.3 + 0.12 * step(0.5, fract(u / 0.34)));
    return 0.045 * sqrt(wave) + 0.03 * (1.0 - y);
  }
  if (uCover == 1) {
    // palha: feixes que descem a água, em camadas
    float layer = fract(v / 0.62 + (vnoise(vec2(u * 5.0, 2.0)) - 0.5) * 0.16);
    return 0.05 * (1.0 - layer) + 0.03 * vnoise(vec2(u * 26.0, v * 2.2)) + 0.04 * vnoise(vec2(u * 2.2, v * 1.6));
  }
  vec4 piece = uCover == 2 ? course(u, v, 0.26, 0.19, 0.25) : course(u, v, 0.2, 0.3, 0.9);
  // cada placa desce um pouco inclinada e umas ficam mais soltas
  float lift = 0.032 * (1.0 - piece.y) + 0.016 * piece.z;
  return lift * smoothstep(0.0, 0.012, min(piece.x, 1.0 - piece.x) * 0.22);
}
vec3 coverColor(float u, float v, vec2 q) {
  float age = fbm(q * 0.9 + uHouseSeed * 3.1);
  vec3 col;
  if (uCover == 0) {
    float col0 = floor(u / 0.17), y = fract(v / 0.3 + 0.12 * step(0.5, fract(u / 0.34))), row = floor(v / 0.3 + 0.12 * step(0.5, fract(u / 0.34)));
    float pick = hash12(vec2(col0, row) + uHouseSeed);
    col = mix(vec3(0.5, 0.25, 0.17), vec3(0.66, 0.4, 0.28), pick);
    col = mix(col, vec3(0.36, 0.2, 0.16), step(0.88, pick) * 0.7);
    float wave = abs(sin(u * 3.14159 / 0.17));
    col *= mix(0.5, 1.0, smoothstep(0.0, 0.55, wave));             // a bica entre dois gomos
    col *= mix(0.62, 1.0, smoothstep(0.0, 0.16, y));               // sombra da telha de cima
    col *= 0.62 + 0.76 * texture(uRoofClay, vec2(u, v) * 0.7).b;
  } else if (uCover == 1) {
    float layer = fract(v / 0.62 + (vnoise(vec2(u * 5.0, 2.0)) - 0.5) * 0.16);
    float strand = vnoise(vec2(u * 60.0, v * 3.0 + 7.0));
    col = mix(vec3(0.38, 0.31, 0.2), vec3(0.66, 0.56, 0.38), strand * 0.65 + 0.35 * vnoise(vec2(u * 7.0, v * 1.4)));
    col *= mix(0.6, 1.0, smoothstep(0.0, 0.2, layer));
    col *= 0.6 + 0.8 * texture(uRoofStraw, vec2(u, v) * 0.55).b;
  } else {
    bool slate = uCover == 2;
    vec4 piece = slate ? course(u, v, 0.26, 0.19, 0.25) : course(u, v, 0.2, 0.3, 0.9);
    vec3 dark = slate ? vec3(0.285, 0.305, 0.335) : vec3(0.35, 0.27, 0.19), pale = slate ? vec3(0.46, 0.48, 0.51) : vec3(0.58, 0.47, 0.34);
    col = mix(dark, pale, piece.z);
    if (slate) col = mix(col, vec3(0.42, 0.36, 0.42), step(0.86, piece.z) * 0.6);
    col *= mix(0.5, 1.0, smoothstep(0.0, 0.03, min(piece.x, 1.0 - piece.x) * 0.22)) * mix(0.55, 1.0, smoothstep(0.0, 0.18, piece.y));
    col *= slate ? 0.6 + 0.75 * texture(uRoofStone, vec2(u, v) * 0.35 + piece.z).g : 0.6 + 0.8 * texture(uRoofWood, vec2(v, u) * 0.6 + piece.z).b;
  }
  // palha velha: remendos mais escuros ou mais novos, de feixe em feixe
  if (uCover == 1) col *= 0.72 + 0.5 * vnoise(vec2(u * 1.6 + uHouseSeed, floor(v / 0.62) * 1.7));
  // tempo: sujeira que escorre, musgo na água de cima (que pega menos sol) e na beira
  col *= uTint * (0.8 + 0.36 * age);
  col *= 0.86 + 0.26 * vnoise(vec2(u * 3.4, v * 0.5 + 9.0));
  // musgo e líquen em manchas, mais perto da beira, onde a água para
  float moss = smoothstep(0.5, 0.72, fbm(q * 1.5 + uHouseSeed * 1.7) + 0.16 * (1.0 - smoothstep(0.0, 1.1, v)));
  col = mix(col, vec3(0.33, 0.36, 0.2) * (0.7 + 0.6 * fbm(q * 11.0)), moss * (uCover == 2 ? 0.2 : 0.32));
  return col;
}
`;

// Calçamento: `STREET` 0 = pedra redonda de rio, 1 = paralelepípedo em fiadas, 2 = pedra irregular grande. Devolve a pedra
// mais perto: x = distância até a junta (+ dentro), y = sorteio da pedra, zw = centro dela (casas). A rua termina na pedra
// inteira: só entram as que têm o centro dentro dela, e a beira sai irregular como numa rua de verdade.
TELHADOS.STREET = `
int streetKind = 1;  // o material do ponto (na página, muda por faixa; no app, vem do piso)
vec4 stoneCell(vec2 q, float density, float jitter) {
  vec2 p = q * density, n = floor(p), f = fract(p);
  float d1 = 9.0; vec2 toBest = vec2(0.0), best = vec2(0.0);
  for (int j = -1; j <= 1 + uNoUnroll; j++) for (int i = -1; i <= 1 + uNoUnroll; i++) {
    vec2 g = vec2(float(i), float(j)), r = g + 0.5 + (hash22(n + g) - 0.5) * jitter - f;
    float d = dot(r, r);
    if (d < d1) { d1 = d; toBest = r; best = n + g; }
  }
  float edge = 9.0;
  for (int j = -2; j <= 2 + uNoUnroll; j++) for (int i = -2; i <= 2 + uNoUnroll; i++) {
    vec2 g = vec2(float(i), float(j)), r = g + 0.5 + (hash22(n + g) - 0.5) * jitter - f;
    if (dot(r - toBest, r - toBest) > 1e-4) edge = min(edge, dot(0.5 * (toBest + r), normalize(r - toBest)));
  }
  return vec4(edge / density, hash12(best + 0.5), (p + toBest) / density);
}
vec4 streetStone(vec2 q) {
  if (streetKind == 0) return stoneCell(q, 4.4, 0.62);
  if (streetKind == 2) return stoneCell(q, 2.1, 0.85);
  // paralelepípedo: fiadas de altura um pouco variada, pedras de comprimento variado, tudo levemente torto
  q += (vec2(vnoise(q * 1.3), vnoise(q * 1.3 + 8.0)) - 0.5) * 0.1;
  float H = 0.235, row = floor(q.y / H), y = fract(q.y / H);
  float W = 0.33, shift = hash12(vec2(row, 3.0)) * W, x = (q.x + shift) / W, col = floor(x);
  float left = col + (hash12(vec2(col, row)) - 0.5) * 0.42, right = col + 1.0 + (hash12(vec2(col + 1.0, row)) - 0.5) * 0.42;
  if (x < left) { right = left; col -= 1.0; left = col + (hash12(vec2(col, row)) - 0.5) * 0.42; }
  else if (x > right) { left = right; col += 1.0; right = col + 1.0 + (hash12(vec2(col + 1.0, row)) - 0.5) * 0.42; }
  vec2 size = vec2((right - left) * W, H), at = vec2((x - left) * W, y * H), corner = abs(at - size * 0.5) - size * 0.5 + 0.05;
  float edge = 0.05 - (length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0));
  return vec4(edge, hash12(vec2(col, row) + 4.0), (left + right) * 0.5 * W - shift, (row + 0.5) * H);
}
float streetGap() { return streetKind == 2 ? 0.028 : 0.018; }
float streetHeight(vec2 q) {
  vec4 stone = streetStone(q);
  float inside = stone.x - streetGap(), round_ = streetKind == 0 ? 0.1 : streetKind == 1 ? 0.045 : 0.06;
  float dome = sqrt(clamp(inside / round_, 0.0, 1.0) * (2.0 - clamp(inside / round_, 0.0, 1.0)));
  vec2 tilt = (hash22(stone.zw * 7.0) - 0.5) * (streetKind == 2 ? 0.12 : 0.2);
  return dome * (streetKind == 0 ? 0.06 : 0.04) + step(0.0, inside) * dot(q - stone.zw, tilt) + (fbm(q * 13.0) - 0.5) * 0.012;
}
// Cor da pedra; soil = o chão nas juntas
vec3 streetColor(vec2 q, vec4 stone, vec3 soil, sampler2D photo) {
  float pick = stone.y, gap = streetGap();
  vec3 col = mix(vec3(0.43, 0.42, 0.41), vec3(0.64, 0.61, 0.56), pick);
  col = mix(col, vec3(0.55, 0.47, 0.38), step(0.8, fract(pick * 7.0)) * 0.55);  // umas puxando para o ocre
  col = mix(col, vec3(0.36, 0.39, 0.44), step(0.82, fract(pick * 13.0)) * 0.5);  // e outras para o azulado
  col *= 0.62 + 0.72 * texture(photo, q * 0.34 + pick * 3.0).g;
  col *= 0.86 + 0.26 * fbm(q * 6.0 + pick * 9.0);
  // junta: terra escura, com musgo e capim onde pouca gente pisa
  float moss = smoothstep(0.52, 0.72, fbm(q * 0.55 + 40.0));
  vec3 joint = mix(soil * 0.52, vec3(0.2, 0.26, 0.11), moss * 0.75);
  col = mix(col, col * vec3(0.75, 0.86, 0.6), moss * 0.35 * (1.0 - smoothstep(gap, gap + 0.07, stone.x)));
  return mix(joint, col, smoothstep(gap * 0.4, gap + 0.012, stone.x));
}
`;

// Acabamento do telhado: cumeeira, beira das empenas e do beiral, chaminé.
TELHADOS.FINISH = `
float capWidth() { return uCover == 1 ? 0.24 : uCover == 0 ? 0.095 : 0.08; }
// Quanto falta até a borda, já com o recorte da beira de cada cobertura
float trimmed(Roof roof) {
  float u = roof.along, eave = roof.down;
  if (uCover == 0) eave -= 0.03 * (1.0 - abs(sin(u * 3.14159 / 0.17)));
  else if (uCover == 1) eave -= 0.09 * vnoise(vec2(u * 9.0, uHouseSeed)) + 0.03 * vnoise(vec2(u * 34.0, 3.0));
  else eave -= 0.035 * hash12(vec2(floor(u / 0.22), uHouseSeed));
  float side = roof.rake - (uCover == 1 ? 0.07 * vnoise(vec2(roof.down * 9.0, uHouseSeed)) : 0.0);
  // na calha entre duas alas a beira não é borda: só recorta onde o ponto está mesmo perto do contorno
  float cut = roof.part != 0 ? 1.0 : min(min(eave, side), 1.0);
  if (roof.part == 0 && roof.sd > 0.15) cut = 1.0;
  return roof.sd > 0.0 ? cut : -1.0;
}
// Capa: 1 no meio da cumeeira ou da beira da empena, 0 fora dela
float capAt(Roof roof) {
  float width = capWidth();
  // a palha tem a capa recortada em ondas
  if (uCover == 1) width -= 0.05 * abs(sin(roof.along * 5.2));
  float ridge = 1.0 - roof.ridge / width;
  float rake = uCover == 1 ? 0.0 : 1.0 - abs(roof.rake - 0.055) / 0.06;
  return clamp(max(ridge, rake), 0.0, 1.0);
}
bool onRake(Roof roof) { return uCover != 1 && roof.rake < 0.115 && roof.ridge > capWidth(); }
float finished(Roof roof, vec2 q) {
  if (roof.part == 1) return roof.h + 0.02 * vnoise(q * 30.0);
  float cap = capAt(roof), run = onRake(roof) ? roof.down : roof.along;
  float lift = sqrt(cap * (2.0 - cap)) * (uCover == 1 ? 0.07 : 0.05);
  if (uCover == 0 && cap > 0.0) lift += 0.02 * fract(run / 0.3);
  return roof.h + (cap > 0.0 ? lift + (uCover == 1 ? coverHeight(roof.along * 1.3, roof.down) * 0.4 : 0.02) : coverHeight(roof.along, roof.down));
}
vec3 finishedColor(Roof roof, vec2 q, float cut) {
  if (roof.part == 1) {
    // chaminé: boca escura com fuligem em volta, corpo de tijolo com a fiada de cima mais clara
    float border = roof.down;
    vec2 at = q * vec2(7.0, 7.0);
    float brick = hash12(floor(at) + uHouseSeed);
    vec3 col = mix(vec3(0.42, 0.23, 0.17), vec3(0.62, 0.38, 0.28), brick) * (0.7 + 0.6 * texture(uRoofClay, q * 0.9).b);
    vec2 joint = min(fract(at), 1.0 - fract(at));
    col = mix(vec3(0.5, 0.46, 0.4), col, smoothstep(0.03, 0.12, min(joint.x, joint.y)));
    col *= mix(1.0, 0.45, smoothstep(0.06, 0.13, border));
    col = mix(col, vec3(0.03, 0.025, 0.02), smoothstep(0.125, 0.14, border));
    return mix(vec3(0.05), col, smoothstep(0.0, 0.018, border));
  }
  vec3 col = coverColor(roof.along, roof.down, q);
  float cap = capAt(roof);
  if (cap <= 0.0) {
    // a sombra da capa e, na beira de baixo, o fim da cobertura mais escuro
    float near = min(roof.ridge - capWidth(), uCover == 1 ? 9.0 : roof.rake - 0.115);
    return col * mix(0.68, 1.0, smoothstep(0.0, 0.07, near)) * mix(0.74, 1.0, smoothstep(0.0, 0.16, roof.down));
  }
  float run = onRake(roof) ? roof.down : roof.along;
  float edge = mix(0.45, 1.0, smoothstep(0.0, 0.3, cap));
  if (uCover == 0) {
    float joint = fract(run / 0.3);
    vec3 clay = mix(vec3(0.53, 0.29, 0.19), vec3(0.68, 0.43, 0.3), hash12(vec2(floor(run / 0.3), uHouseSeed)));
    return clay * uTint * (0.62 + 0.76 * texture(uRoofClay, q * 0.8).b) * edge * mix(0.55, 1.0, smoothstep(0.0, 0.12, joint));
  }
  if (uCover == 1) {
    // capa de palha amarrada com varas cruzadas
    vec3 straw = mix(vec3(0.44, 0.35, 0.22), vec3(0.7, 0.59, 0.39), vnoise(vec2(roof.along * 40.0, roof.ridge * 6.0)));
    float zig = abs(fract(roof.along / 0.42) - 0.5) * 2.0, rod = abs(roof.ridge - zig * 0.15);
    straw *= mix(0.45, 1.0, smoothstep(0.008, 0.024, rod)) * mix(0.55, 1.0, smoothstep(0.004, 0.018, abs(roof.ridge - 0.17)));
    return straw * uTint * (0.6 + 0.8 * texture(uRoofStraw, q * 0.6).b) * edge;
  }
  if (uCover == 2 && !onRake(roof)) return vec3(0.47, 0.49, 0.51) * (0.85 + 0.25 * fbm(q * 8.0)) * edge * mix(0.6, 1.0, smoothstep(0.0, 0.03, fract(run / 0.9)));
  return vec3(0.42, 0.31, 0.21) * (0.6 + 0.8 * texture(uRoofWood, vec2(run, cap * 0.1) * 0.8).b) * edge * mix(0.5, 1.0, smoothstep(0.0, 0.02, fract(run / 1.3)));
}
`;
