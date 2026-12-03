// GLSL do terreno da página terreno-hd-teste.html (B-19). "Hoje" é a cópia de client/src/map/ground/terrainShader.ts;
// "Novo" é o desenho proposto, escrito para passar ao app sem reescrever (mesmo `screenCell`, mesmas texturas de
// pesos, um passo por terreno na ordem de TERRAINS, cor pré-multiplicada).
//
// O que o Novo muda:
// 1. Mistura por altura: cada terreno disputa o ponto com o melhor terreno de baixo (peso + "altura" do terreno +
//    tufos/pedras), em vez de só ficar transparente pelo próprio peso. A grama e as pedras avançam em tufos sobre a
//    areia; a areia entra nas juntas das lajes. Sem a faixa escura de hoje.
// 2. Sombra de contato: quem é mais alto faz sombra no mais baixo, para o lado contrário do sol (mais longa no
//    entardecer), e um escurecido curto encostado nele, mesmo sem sol.
// 3. Escala grande: manchas de ~20 casas (grama secando, terra avermelhada, musgo na pedra) e a aquarela lida duas
//    vezes (girada e em outro tamanho), misturadas por ruído: some a repetição de 8 casas.
// 4. Luz: relevo fino mais forte e o fundo das frestas mais escuro.
// 5. Perto da água (textura uWet): areia e terra molhadas (mais escuras, com brilho), a linha da maré na areia, a
//    grama mais verde.
// 6. Qualidade: Leve (sem relevo, sem sombra, uma leitura da aquarela), Automática (tudo), Nítida (+ grão
//    microscópico, brilhos de cristal na areia/pedra/neve que mudam com a luz, detalhe até ~1 pixel).
window.TERRENO_HD = (() => {
  const TERRAINS = ["grass", "grassDry", "dirt", "dirtDark", "stone", "stoneLight", "sand", "water", "waterDark", "packedEarth", "snow", "sea"];
  const WATER = new Set(["water", "waterDark", "sea"]);
  const NO_UNROLL = "uniform int uNoUnroll;";

  const VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const SCREEN = `
uniform vec4 uMapGrid;   // offsetX, offsetY, cellPx do mapa e 0
uniform vec3 uStage;     // x, y e escala do palco (mapa -> tela)
uniform vec2 uScreen;    // tela (px CSS)
uniform vec2 uCanvas;    // canvas (px do aparelho)
vec2 screenCell() {
  vec2 screen = vec2(gl_FragCoord.x, uCanvas.y - gl_FragCoord.y) * (uScreen / uCanvas);
  return ((screen - uStage.xy) / uStage.z - uMapGrid.xy) / uMapGrid.z;
}
`;

  // O COMMON do app; única diferença: o detalhe some entre uDetailFade.x e .y pixels (app: 0,35 e 0,8).
  const COMMON = `#version 300 es
precision highp float;
${NO_UNROLL}
precision highp int;
out vec4 outColor;
uniform sampler2D uWeights;   // a textura de pesos com a camada deste terreno
uniform sampler2D uWatercolor;
uniform vec2 uWeightsOrigin;  // ponto fino do primeiro texel (com a borda de um texel vazio)
uniform vec2 uWeightsSize;    // tamanho das texturas de pesos (texels)
uniform float uWaterDraft;    // 1 = passada do pincel: a aquarela da água aparece
uniform vec3 uLightDir;       // de onde vem a luz (unitário; z = altura)
uniform float uLightAmount, uAmbientLum, uSunLum;
uniform vec2 uDetailFade;
${SCREEN}

uint intBits(int v) { return v >= 0 ? uint(v) : ~uint(-(v + 1)); }
float cornerHash(int x, int y) {
  uint h = intBits(x) * 374761393u + intBits(y) * 668265263u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  return float(h ^ (h >> 16u)) / 4294967296.0;
}
float cornerNoise(vec2 p) {
  vec2 cellStart = floor(p);
  vec2 f = p - cellStart;
  vec2 u = f * f * (3.0 - 2.0 * f);
  int xi = int(cellStart.x), yi = int(cellStart.y);
  float a = cornerHash(xi, yi), b = cornerHash(xi + 1, yi), c = cornerHash(xi, yi + 1), d = cornerHash(xi + 1, yi + 1);
  return a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y;
}
float edgeNoise(vec2 p) {
  float sum = 0.0, amplitude = 0.5, frequency = 1.82;
  for (int octave = 0; octave < 4 + uNoUnroll; octave++) {
    sum += amplitude * cornerNoise(p * frequency);
    frequency *= 2.03;
    amplitude *= 0.5;
  }
  return sum - 0.5;
}
float edgeSmooth(float value) {
  float t = clamp((value - 0.32) / (0.6 - 0.32), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
float hash(vec2 p) {
  highp uvec2 q = floatBitsToUint(p);
  highp uint h = (q.x * 1597334677u) ^ (q.y * 3812015801u);
  h ^= h >> 16u; h *= 2246822519u; h ^= h >> 13u; h *= 3266489917u; h ^= h >> 16u;
  return float(h) * (1.0 / 4294967296.0);
}
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + vec2(31.7, 17.3))); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4 + uNoUnroll; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
float pixelCells() { return (uScreen.x / uCanvas.x) / (uStage.z * uMapGrid.z); }
float detail(float perCell) { return 1.0 - smoothstep(uDetailFade.x, uDetailFade.y, pixelCells() * perCell); }
float fineNoise(vec2 c, float perCell) { return mix(0.5, noise(c * perCell), detail(perCell)); }
float speck(vec2 c, float scale, float chance, float seed) { vec2 g = c * scale + seed; vec2 id = floor(g); vec2 at = 0.5 + (hash2(id) - 0.5) * 0.6; return (hash(id + seed) > chance ? 1.0 - smoothstep(0.18, 0.32, length(fract(g) - at)) : 0.0) * detail(scale); }
vec4 voronoi(vec2 p) {
  vec2 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0; vec2 id = vec2(0);
  for (int y = -1; y <= 1 + uNoUnroll; y++) for (int x = -1; x <= 1 + uNoUnroll; x++) { vec2 o = vec2(x, y), r = o + hash2(i + o) - f; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; id = i + o; } else if (d < d2) d2 = d; }
  return vec4(id, sqrt(d1), sqrt(d2) - sqrt(d1));
}
float relativeShade(vec3 n) {
  float flatLit = max(uLightDir.z, 0.35);
  float flatLight = uAmbientLum + uSunLum * 0.8;
  float shade = (uAmbientLum + uSunLum * 0.8 * max(dot(n, uLightDir), 0.0) / flatLit) / max(flatLight, 0.001);
  return clamp(mix(1.0, shade, uLightAmount), 0.5, 1.5);
}
`;

  const GRASS = `
vec3 grassBlades(vec2 c, float density, int count) {
  float px = pixelCells();
  vec2 i = floor(c * 8.0);
  vec3 best = vec3(0.0);
  for (int y = -1; y <= 1 + uNoUnroll; y++) for (int x = -1; x <= 1 + uNoUnroll; x++) {
    vec2 cell = i + vec2(x, y);
    if (hash(cell + 11.0) > density) continue;
    vec2 base = (cell + hash2(cell)) / 8.0;
    float a0 = noise(base * 0.6) * 6.283;
    for (int k = 0; k < 5 + uNoUnroll; k++) {
      if (k >= count) break;
      float fk = float(k);
      float a = a0 + (hash(cell + fk * 7.0) - 0.5) * 1.6;
      float len = 0.06 + 0.08 * hash(cell + fk + 5.0);
      vec2 d = vec2(cos(a), sin(a));
      vec2 rel = c - base;
      float along = clamp(dot(rel, d) / len, 0.0, 1.0);
      float dist = length(rel - d * along * len);
      float width = 0.011 * (1.0 - along * 0.9);
      float cover = 1.0 - smoothstep(width - px * 0.5, width + px * 0.5, dist);
      float order = hash(cell + fk * 13.0);
      if (cover > 0.02 && (best.x < 0.02 || order > best.z)) best = vec3(max(cover, best.x), along, order);
    }
  }
  return best;
}
vec3 grassColor(vec2 c, vec3 w, float density, int count) {
  vec3 blade = grassBlades(c, density, count);
  vec3 mat = w * (0.74 + 0.14 * noise(c * 20.0)) * (0.92 + 0.12 * fineNoise(c, 90.0));
  vec3 leaf = w * (0.88 + 0.28 * blade.y) * (0.88 + 0.26 * blade.z);
  leaf = mix(leaf, w * vec3(1.3, 1.32, 0.8), smoothstep(0.7, 1.0, blade.y) * 0.25 * step(0.5, blade.z));
  vec3 col = mix(mix(mat, w * 1.02, 0.45), mix(mat, leaf, blade.x), detail(45.0));
  return col * (0.9 + 0.2 * fbm(c * 0.7));
}
`;

  const SAND_COLOR = "vec3(0.86, 0.74, 0.52) * (0.92 + 0.1 * (dot(w, vec3(0.333)) - 0.5))";

  // A arte de cada terreno, igual à do app (cópia de LAYER_ART).
  const LAYER_ART = {
    grass: { grass: true, height: `return fbm(c * 3.0) * 0.025;`, color: `
    vec3 col = grassColor(c, w, 0.95, 5);
    vec2 f = fract(c * 6.0) - 0.5; float pick = hash(floor(c * 6.0));
    if (pick > 0.985 && length(f) < 0.1 && detail(30.0) > 0.5) col = mix(col, pick > 0.993 ? vec3(0.95, 0.9, 0.6) : vec3(0.92, 0.92, 0.95), 0.8);
    return col;` },
    grassDry: { grass: true, height: `
    float bare = smoothstep(0.42, 0.3, fbm(c * 1.6 + 4.0));
    return mix(fbm(c * 3.0) * 0.02, (fbm(c * 12.0) - 0.5) * 0.01, bare);`, color: `
    float bare = smoothstep(0.42, 0.3, fbm(c * 1.6 + 4.0));
    vec3 col = grassColor(c, w, 0.75 - bare * 0.6, 4);
    vec3 soil = vec3(0.55, 0.43, 0.3) * (0.85 + 0.25 * fbm(c * 14.0)) * (0.94 + 0.12 * fineNoise(c, 55.0));
    return mix(col, soil, bare * 0.75);` },
    dirt: { height: `
    vec4 v = voronoi(c * 7.0); float r = 0.2 + 0.15 * hash(v.xy + 1.0);
    float pebble = hash(v.xy) > 0.86 ? sqrt(max(0.0, 1.0 - pow(v.z / r, 2.0))) : 0.0; pebble *= detail(30.0);
    float crack = (1.0 - smoothstep(0.0, 0.04, voronoi(c * 1.4 + 9.0).w)) * detail(25.0);
    return pebble * 0.035 + (fbm(c * 10.0) - 0.5) * 0.016 - crack * 0.012 * smoothstep(0.5, 0.7, fbm(c * 0.9));`, color: `
    vec4 v = voronoi(c * 7.0); float r = 0.2 + 0.15 * hash(v.xy + 1.0);
    float pebble = hash(v.xy) > 0.86 ? smoothstep(r, r * 0.8, v.z) * 0.8 : 0.0; pebble *= detail(30.0);
    vec3 col = w * (0.84 + 0.3 * fbm(c * 9.0));
    col *= 0.94 + 0.12 * fineNoise(c, 55.0);
    vec3 stone = mix(w * 1.2, vec3(0.5, 0.45, 0.4), 0.3 + 0.25 * hash(v.xy + 7.0)) * (0.9 + 0.2 * fineNoise(c, 60.0));
    col = mix(col, stone, pebble);
    float crack = (1.0 - smoothstep(0.0, 0.04, voronoi(c * 1.4 + 9.0).w)) * detail(25.0);
    col *= 1.0 - crack * 0.35 * smoothstep(0.5, 0.7, fbm(c * 0.9));
    return col;` },
    dirtDark: { height: `
    float clod = fbm(c * 6.0);
    vec4 v = voronoi(c * 5.0); float r = 0.16 + 0.1 * hash(v.xy + 1.0);
    float pebble = hash(v.xy) > 0.86 ? sqrt(max(0.0, 1.0 - pow(v.z / r, 2.0))) : 0.0; pebble *= detail(30.0);
    return clod * 0.03 + pebble * 0.03 + (fineNoise(c, 30.0) - 0.5) * 0.006;`, color: `
    float clod = fbm(c * 6.0);
    vec4 v = voronoi(c * 5.0); float r = 0.16 + 0.1 * hash(v.xy + 1.0);
    float pebble = hash(v.xy) > 0.86 ? smoothstep(r, r * 0.8, v.z) : 0.0; pebble *= detail(30.0);
    vec3 col = w * (0.78 + 0.4 * clod);
    col *= 0.93 + 0.14 * fineNoise(c, 50.0);
    col = mix(col, vec3(0.3, 0.38, 0.2), smoothstep(0.62, 0.75, fbm(c * 1.2 + 2.0)) * 0.35);
    col = mix(col, vec3(0.42, 0.38, 0.33) * (0.9 + 0.2 * fineNoise(c, 60.0)), pebble);
    return col;` },
    stone: { height: `
    vec4 v = voronoi(c * 1.1);
    float slab = smoothstep(0.02, 0.07, v.w);
    vec2 tilt = (hash2(v.xy) - 0.5) * 0.04;
    vec2 inSlab = c * 1.1 - (v.xy + hash2(v.xy));
    return slab * (0.05 + dot(inSlab, tilt)) + (fbm(c * 8.0) - 0.5) * 0.01 * slab;`, color: `
    vec4 v = voronoi(c * 1.1);
    float slab = smoothstep(0.02, 0.07, v.w);
    vec3 col = w * (0.82 + 0.3 * hash(v.xy));
    col *= 0.86 + 0.28 * fbm(c * 12.0);
    col = mix(col, col * 1.18, (1.0 - smoothstep(0.07, 0.16, v.w)) * slab * 0.6);
    col = mix(col, col * 1.35, step(0.96, hash(floor(c * 48.0))) * 0.6 * detail(48.0));
    vec3 gap = vec3(0.3, 0.27, 0.22) * (0.8 + 0.3 * fineNoise(c, 40.0));
    gap = mix(gap, vec3(0.28, 0.36, 0.18), smoothstep(0.55, 0.7, fbm(c * 3.0)) * 0.6);
    return mix(gap, col, slab);` },
    stoneLight: { height: `
    vec4 v = voronoi(c * 2.6);
    float dome = smoothstep(0.0, 0.28, v.w);
    return 0.045 * sqrt(dome) + (fbm(c * 14.0) - 0.5) * 0.006 * dome;`, color: `
    vec4 v = voronoi(c * 2.6);
    float dome = smoothstep(0.0, 0.28, v.w);
    vec3 col = w * (0.78 + 0.38 * hash(v.xy)) * mix(vec3(1.0), vec3(1.05, 1.0, 0.92), hash(v.xy + 3.0));
    col *= 0.88 + 0.24 * fbm(c * 16.0);
    vec3 gap = vec3(0.42, 0.37, 0.29) * (0.8 + 0.3 * fineNoise(c, 50.0));
    return mix(gap, col, smoothstep(0.0, 0.08, v.w));` },
    sand: { height: `
    vec2 dir = normalize(vec2(1.0, 0.35 + (noise(c * 0.12) - 0.5) * 0.5));
    float phase = dot(c, dir) * 12.0 + noise(c * 0.5) * 2.0;
    return pow(0.5 + 0.5 * sin(phase), 2.2) * 0.012 + (fineNoise(c, 70.0) - 0.5) * 0.002;`, color: `
    vec3 col = ${SAND_COLOR} * (0.93 + 0.1 * fbm(c * 2.0));
    col *= 0.96 + 0.06 * fineNoise(c, 80.0);
    col = mix(col, col * 0.62, speck(c, 90.0, 0.97, 0.0));
    col = mix(col, col * 1.18, speck(c, 90.0, 0.98, 5.0));
    return col;` },
    packedEarth: { height: `
    float crack = (1.0 - smoothstep(0.0, 0.035, voronoi(c * 1.8 + 5.0).w)) * smoothstep(0.55, 0.7, fbm(c * 0.7)) * detail(25.0);
    vec4 v = voronoi(c * 6.0);
    float pebble = hash(v.xy) > 0.9 ? sqrt(max(0.0, 1.0 - pow(v.z / 0.2, 2.0))) : 0.0; pebble *= detail(30.0);
    return fbm(c * 3.0) * 0.012 + pebble * 0.02 - crack * 0.01;`, color: `
    vec3 col = mix(vec3(0.62, 0.5, 0.35), vec3(0.74, 0.62, 0.45), fbm(c * 0.9 + 3.0));
    col *= 0.93 + 0.1 * fbm(c * 6.0);
    col *= 0.96 + 0.06 * fineNoise(c, 55.0);
    float crack = (1.0 - smoothstep(0.0, 0.035, voronoi(c * 1.8 + 5.0).w)) * smoothstep(0.55, 0.7, fbm(c * 0.7)) * detail(25.0);
    col *= 1.0 - crack * 0.22;
    vec4 v = voronoi(c * 6.0);
    float pebble = hash(v.xy) > 0.9 ? smoothstep(0.22, 0.16, v.z) : 0.0; pebble *= detail(30.0);
    return mix(col, vec3(0.55, 0.5, 0.45) * (0.9 + 0.2 * fineNoise(c, 70.0)), pebble * 0.7);` },
    snow: { height: `
    float drift = fbm(c * 0.8) * 0.7 + fbm(c * 2.4) * 0.3;
    return drift * 0.16 + (fineNoise(c, 50.0) - 0.5) * 0.003;`, color: `
    float drift = fbm(c * 0.8) * 0.7 + fbm(c * 2.4) * 0.3;
    vec2 toSun = vec2(-0.55, -0.65) * 0.08;
    float ahead = fbm((c + toSun) * 0.8) * 0.7 + fbm((c + toSun) * 2.4) * 0.3;
    float facing = clamp((drift - ahead) * 9.0, -1.0, 1.0);
    vec3 col = mix(vec3(0.84, 0.88, 0.95), vec3(0.97, 0.98, 1.0), drift);
    col = facing < 0.0 ? mix(col, col * vec3(0.74, 0.82, 0.96), -facing) : mix(col, vec3(1.0), facing * 0.35);
    col *= 0.97 + 0.04 * fineNoise(c, 50.0);
    return mix(col, vec3(1.0), speck(c, 30.0, 0.985, 2.0) * 0.6);` },
    water: { height: `return 0.0;`, color: `return w;` },
    waterDark: { height: `return 0.0;`, color: `return w;` },
    sea: { height: `return 0.0;`, color: `return w;` },
  };

  /** "Hoje": o programa da camada do app, sem mudança. */
  function todayFragment(terrain) {
    const index = TERRAINS.indexOf(terrain);
    const art = LAYER_ART[terrain];
    const water = WATER.has(terrain);
    return `${COMMON}${art.grass ? GRASS : ""}
float layerHeight(vec2 c) { ${art.height} }
vec3 layerColor(vec2 c, vec3 w) { ${art.color} }
void main() {
  vec2 c = screenCell();
  vec2 uv = (c * 4.0 - uWeightsOrigin + 0.5) / uWeightsSize;
  float value = texture(uWeights, uv).${"rgba"[index % 4]}${water ? " * uWaterDraft" : ""};
  if (value <= 0.32 - 0.15) discard;
  float alpha = edgeSmooth(value + edgeNoise(c) * 0.3);
  if (alpha <= 0.0) discard;
  float px = pixelCells();
  vec3 w = textureLod(uWatercolor, c / 8.0, max(0.0, log2(max(float(textureSize(uWatercolor, 0).x) / 8.0 * px, 1e-6)))).rgb;
  float e = 0.5 * px;
  float h = 0.0, hx = 0.0, hy = 0.0;
  for (int i = 0; i < 3 + uNoUnroll; i++) {
    float height = layerHeight(c + (i == 1 ? vec2(e, 0.0) : i == 2 ? vec2(0.0, e) : vec2(0.0)));
    if (i == 0) h = height; else if (i == 1) hx = height; else hy = height;
  }
  vec3 n = normalize(vec3(-(hx - h) / e, -(hy - h) / e, 1.0));
  vec3 texel = layerColor(c, w) * relativeShade(n);
  float shade = 1.0 - 0.32 * min(1.0, alpha * (1.0 - alpha) * 4.0);
  outColor = vec4(texel * shade * alpha, alpha);
}`;
  }

  // ---------------------------------------------------------------- Novo
  /**
   * Por terreno: H = altura fina máxima (casas, para a altura relativa 0..1); stature = "altura" na disputa da borda
   * (grama e pedra ganham da areia em tufos); soft = largura da transição (areia macia, laje dura); porous = quanto
   * escurece molhado; tint = mancha de escala grande; glint = brilho de cristal (Nítida); cavity = fundo das frestas;
   * relief = força do relevo fino na luz (1,8 se não diz; areia e neve 1, como hoje: a ondulação já é forte).
   */
  const NEW_PARAMS = {
    grass: { H: 0.025, stature: 0.7, soft: 0.06, porous: 0.35, tint: "vec3(1.12, 1.04, 0.72)", glint: 0.0, cavity: 0.18 },
    grassDry: { H: 0.02, stature: 0.55, soft: 0.07, porous: 0.35, tint: "vec3(0.86, 1.02, 0.8)", glint: 0.0, cavity: 0.15 },
    dirt: { H: 0.04, stature: 0.25, soft: 0.06, porous: 0.8, tint: "vec3(1.08, 1.04, 0.95)", glint: 0.15, cavity: 0.2 },
    dirtDark: { H: 0.06, stature: 0.3, soft: 0.07, porous: 0.6, tint: "vec3(0.86, 0.96, 0.8)", glint: 0.0, cavity: 0.22 },
    stone: { H: 0.055, stature: 0.8, soft: 0.04, porous: 0.25, tint: "vec3(0.9, 1.0, 0.86)", glint: 0.5, cavity: 0.25 },
    stoneLight: { H: 0.048, stature: 0.6, soft: 0.05, porous: 0.3, tint: "vec3(1.05, 1.0, 0.9)", glint: 0.4, cavity: 0.25 },
    sand: { relief: 1.0, H: 0.013, stature: 0.1, soft: 0.07, porous: 1.0, tint: "vec3(1.06, 1.05, 1.0)", glint: 0.6, cavity: 0.08 },
    water: { H: 1, stature: 0, soft: 0.1, porous: 0, tint: "vec3(1.0)", glint: 0, cavity: 0 },
    waterDark: { H: 1, stature: 0, soft: 0.1, porous: 0, tint: "vec3(1.0)", glint: 0, cavity: 0 },
    packedEarth: { H: 0.022, stature: 0.15, soft: 0.06, porous: 0.7, tint: "vec3(1.08, 0.95, 0.85)", glint: 0.1, cavity: 0.15 },
    snow: { relief: 1.0, H: 0.16, stature: 0.9, soft: 0.1, porous: 0.0, tint: "vec3(0.92, 0.95, 1.03)", glint: 1.0, cavity: 0.1 },
    sea: { H: 1, stature: 0, soft: 0.1, porous: 0, tint: "vec3(1.0)", glint: 0, cavity: 0 },
  };
  const f = (n) => (Number.isInteger(n) ? n.toFixed(1) : String(n));
  const STATURES = `const float STATURE[12] = float[12](${TERRAINS.map((t) => f(NEW_PARAMS[t].stature)).join(", ")});`;

  // Areia do Novo: a arte de hoje mais a linha da maré (algas e conchas a ~1,5 casa da água).
  const NEW_SAND_EXTRA = `
    float tide = 1.0 - smoothstep(0.0, 0.035, abs(gWetRaw + (noise(c * 1.3) - 0.5) * 0.1 - 0.42));
    float weed = tide * smoothstep(0.45, 0.75, noise(c * 12.0 + 4.0)) * smoothstep(0.3, 0.5, noise(c * 1.7)) * detail(16.0);
    col = mix(col, vec3(0.3, 0.3, 0.17) * (0.8 + 0.4 * fineNoise(c, 40.0)), weed * 0.4);
    float shell = speck(c, 9.0, 0.985, 7.0) * smoothstep(0.2, 0.42, gWetRaw);
    col = mix(col, vec3(0.95, 0.9, 0.84), shell * 0.8);`;

  const NEW_COMMON = `
uniform sampler2D uW0, uW1, uW2;   // pesos dos 12 terrenos (ordem de TERRAINS): a disputa com os de baixo
uniform sampler2D uWet;            // perto da água: 1 na beira, 0 a partir de 4 casas
uniform float uQuality;            // 0 Leve, 1 Automática, 2 Nítida
${STATURES}
float gWetRaw = 0.0;
float weightAt(int k, vec4 a, vec4 b, vec4 d) { return k < 4 ? a[k] : (k < 8 ? b[k - 4] : d[k - 8]); }
vec2 weightsUv(vec2 c) { return (c * 4.0 - uWeightsOrigin + 0.5) / uWeightsSize; }
/**
 * A disputa da borda: x = placar deste terreno menos o do melhor terreno de baixo (> 0 este ganha; 9 se não há
 * ninguém embaixo), y = a "altura" desse de baixo, z = a pintura total (para a borda com o vazio, como hoje).
 * Placar = peso + altura (a do próprio desenho para este; tufos sorteados para os de baixo) + a borda irregular.
 */
vec3 contest(vec2 c, float ownLift) {
  vec2 uv = weightsUv(c);
  vec4 a = texture(uW0, uv), b = texture(uW1, uv), d = texture(uW2, uv);
  float own = weightAt(LAYER, a, b, d);
  float total = dot(a, vec4(1.0)) + dot(b, vec4(1.0)) + dot(d, vec4(1.0));
  float edge = edgeNoise(c);
  float ragged = edge * 0.15 + (noise(c * 0.33 + 5.0) - 0.5) * 0.08;
  // A altura só deixa a borda irregular (tufos e pedras para os dois lados), sem empurrá-la: centrada no zero, uma
  // trilha fina de terra no meio da grama não se quebra.
  float best = -9.0, stature = 0.0;
  for (int k = 0; k < LAYER + uNoUnroll; k++) {
    if (k == 7 || k == 8 || k == 11) continue;   // água: quem desenha é o passo da água
    float v = weightAt(k, a, b, d);
    if (v < 0.02) continue;
    float s = v + 0.3 * STATURE[k] * (noise(c * 2.3 + float(k) * 13.1) - 0.5);
    if (s > best) { best = s; stature = STATURE[k]; }
  }
  // (+0,1: na dúvida ganha o de cima, como hoje, em que ele aparece a partir de ~0,46 de peso; trilha fina não some)
  float diff = best < -1.0 ? 9.0 : own + 0.1 + 0.3 * STATURE[LAYER] * (ownLift - 0.5) + ragged - (best - ragged);
  return vec3(diff, stature, total + edge * 0.3);
}
// Brilho de cristal: facetas sorteadas que acendem quando viradas para o sol (muda com a luz).
float glint(vec2 c, vec3 halfway) {
  vec2 g = c * 24.0; vec2 id = floor(g);
  vec2 at = 0.5 + (hash2(id + 3.1) - 0.5) * 0.6;
  float spot = 1.0 - smoothstep(0.08, 0.22, length(fract(g) - at));
  vec3 facet = normalize(vec3((hash2(id + 9.0) - 0.5) * 1.4, 1.0));
  return spot * smoothstep(0.975, 0.995, dot(facet, halfway)) * 1.6 * detail(24.0);
}
// Ruído de escala grande, só duas oitavas (as manchas não precisam de detalhe; mais barato que o fbm).
float broadNoise(vec2 p) { return noise(p) * 0.65 + noise(p * 2.03 + 1.7) * 0.35; }
float microGrit(vec2 c) { return (noise(c * 150.0) - 0.5) * 0.0015 * detail(150.0); }
`;

  /** "Novo": o programa da camada proposto. */
  function newFragment(terrain) {
    const index = TERRAINS.indexOf(terrain);
    const water = WATER.has(terrain);
    if (water) return todayFragment(terrain);
    const art = LAYER_ART[terrain];
    const p = NEW_PARAMS[terrain];
    const ownSampler = `uW${Math.floor(index / 4)}`;
    const channel = "rgba"[index % 4];
    const color = terrain === "sand" ? art.color.replace(/return col;\s*$/, `${NEW_SAND_EXTRA}\n    return col;`) : art.color;
    return `${COMMON.replace("precision highp int;", `precision highp int;\n#define LAYER ${index}\n#define RELIEF ${f(p.relief ?? 1.8)}`)}${NEW_COMMON}${art.grass ? GRASS : ""}
float layerHeight(vec2 c) { ${art.height} }
vec3 layerColor(vec2 c, vec3 w) { ${color} }
void main() {
  vec2 c = screenCell();
  vec2 uv = weightsUv(c);
  float px = pixelCells();
  // Para onde fica o sol, em casas por unidade de altura (sombra mais longa com o sol baixo).
  vec2 toSun = normalize(uLightDir.xy + vec2(1e-5)) / max(uLightDir.z, 0.25);
  vec2 reach = toSun * 0.22;
  float ownHere = texture(${ownSampler}, uv).${channel};
  float ownNear = max(ownHere, texture(${ownSampler}, weightsUv(c + reach)).${channel});
  if (ownNear < 0.12) discard;   // embaixo de 0,12 o de cima sempre ganha (peso 0,88)

  // A disputa com os de baixo, primeiro com a altura máxima deste (a conta é linear na altura): se nem assim ganha
  // nem faz sombra, sai antes de desenhar a arte.
  vec3 here = contest(c, 1.0);
  float band = max(${f(p.soft)}, px * 0.8);
  float taller = STATURE[LAYER] - here.y;   // > 0: este é mais alto que o de baixo
  bool shadows = uQuality > 0.5 && abs(taller) > 0.05;
  if (here.x < -band && !(shadows && taller > 0.0 && here.x > -0.8)) discard;

  // Relevo fino (Leve: plano; Nítida: com o grão microscópico).
  float e = 0.5 * px;
  float h = 0.0, hx = 0.0, hy = 0.0;
  for (int i = 0; i < 3 + uNoUnroll; i++) {
    if (i > 0 && uQuality < 0.5) break;
    vec2 at = c + (i == 1 ? vec2(e, 0.0) : i == 2 ? vec2(0.0, e) : vec2(0.0));
    float height = layerHeight(at) + (uQuality > 1.5 ? microGrit(at) : 0.0);
    if (i == 0) h = height; else if (i == 1) hx = height; else hy = height;
  }
  vec3 n = uQuality < 0.5 ? vec3(0.0, 0.0, 1.0) : normalize(vec3(-(hx - h) / e * RELIEF, -(hy - h) / e * RELIEF, 1.0));
  float lift = clamp(h / ${f(p.H)}, 0.0, 1.0);

  // A borda com a altura de verdade deste ponto, e com o vazio.
  float liftDrop = 0.3 * STATURE[LAYER] * (1.0 - lift);
  here.x -= liftDrop;
  float alpha = edgeSmooth(here.z) * smoothstep(-band, band, here.x);
  float sunShare = uLightAmount * uSunLum * 0.8 / max(uAmbientLum + uSunLum * 0.8, 0.001);
  float castOut = 0.0, castIn = 0.0;
  // sombra só perto da borda (longe dela, a disputa no ponto do lado do sol dá o mesmo resultado)
  if (shadows && abs(here.x) < 0.8) {
    vec3 there = contest(c + reach * abs(taller), 1.0);
    there.x -= liftDrop;
    if (taller > 0.0) castOut = smoothstep(-band, band, there.x) * edgeSmooth(there.z) * taller * 0.7 * sunShare;
    else castIn = smoothstep(band, -band, there.x) * -taller * 0.7 * sunShare;
  }
  // Contato, mesmo sem sol: o mais baixo escurece encostado no mais alto.
  float contact = taller < 0.0 ? (1.0 - smoothstep(0.0, 0.3, here.x)) * -taller * 0.35 : 0.0;
  if (alpha <= 0.002 && castOut <= 0.002) discard;

  // Aquarela: duas leituras (girada e em outro tamanho) misturadas por ruído grande, contra a repetição de 8 casas.
  float size = float(textureSize(uWatercolor, 0).x);
  vec3 w = textureLod(uWatercolor, c / 8.0, max(0.0, log2(max(size / 8.0 * px, 1e-6)))).rgb;
  if (uQuality > 0.5) {
    vec2 turned = mat2(0.8, -0.6, 0.6, 0.8) * c / 11.3 + vec2(0.37, 0.61);
    vec3 w2 = textureLod(uWatercolor, turned, max(0.0, log2(max(size / 11.3 * px, 1e-6)))).rgb;
    w = mix(w, w2, smoothstep(0.35, 0.65, broadNoise(c * 0.08 + 3.0)));
  }
  gWetRaw = texture(uWet, uv).r;
  vec3 col = layerColor(c, w);
  // Manchas de escala grande (~20 casas).
  col *= mix(0.88, 1.1, broadNoise(c * 0.045 + ${f(index * 3.7)}));
  col = mix(col, col * ${p.tint}, smoothstep(0.45, 0.7, broadNoise(c * 0.11 + ${f(index * 5.3 + 7)})) * 0.7);
  // Molhado perto da água: mais escuro e um pouco frio.
  // (molhado até ~2 casas da água, mais forte encostado; a maré deixa a linha de algas logo acima)
  float wet = smoothstep(0.45, 0.95, gWetRaw + (broadNoise(c * 0.6) - 0.5) * 0.12);
  float soak = wet * ${f(p.porous)};
  col = mix(col, col * vec3(0.58, 0.61, 0.63), soak);
  ${p.porous > 0 && terrain.startsWith("grass") ? "col = mix(col, col * vec3(0.82, 1.02, 0.84), wet * 0.6);" : ""}
  // Fundo das frestas mais escuro; a luz do relevo.
  col *= 1.0 - ${f(p.cavity)} * (1.0 - lift);
  col *= relativeShade(n);
  vec3 halfway = normalize(uLightDir + vec3(0.0, 0.0, 1.0));
  if (uQuality > 0.5) col += vec3(1.0, 0.97, 0.9) * pow(max(dot(n, halfway), 0.0), 30.0) * soak * 0.3 * sunShare;
  ${p.glint > 0 ? `if (uQuality > 1.5) col += vec3(1.0, 0.96, 0.88) * glint(c, halfway) * ${f(p.glint)} * sunShare * (1.0 + soak);` : ""}
  col *= 1.0 - min(0.6, castIn + contact);
  outColor = vec4(col * alpha, alpha + (1.0 - alpha) * castOut);
}`;
  }

  return { TERRAINS, VERTEX, SCREEN, NO_UNROLL, todayFragment, newFragment };
})();
