// Desenho do mundo (B-36, docs/design/mundo.md), nos três estilos da página de teste. Em duas partes:
// 1. o chão (mar, costa, cores, relevo, papel) num shader WebGL2, por pixel: nítido em qualquer zoom;
// 2. os traços (rios, montanhas, árvores, cidades, nomes, marcadores) em Canvas 2D, na mesma visão.
// Os dois só redesenham quando a visão ou o mundo mudam: parado, o mapa não custa nada por quadro.
(function (root) {
  "use strict";
  const { COLS, ROWS, BIOME, createNoise, createRandom } = root.MUNDO;

  const STYLES = ["relevo", "ilustrado", "pergaminho"];
  const SERIF = '"Cinzel", "Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif';

  /** Cores de cada estilo. `biomes` na ordem de `BIOMES`: mar, gelo, tundra, taiga, floresta, campo, savana, deserto, selva, pântano. */
  const PALETTES = {
    relevo: {
      biomes: ["#5d7a52", "#e9eef0", "#8f927a", "#4c6349", "#4a6b38", "#7f9450", "#b0a05c", "#d6b87c", "#2f5f34", "#566b4a"],
      river: "#2f6d8c", riverEdge: "rgba(20,38,40,.42)",
      ink: "#fbf5e6", halo: "rgba(14,20,24,.78)", seaInk: "#cfe6ee", seaHalo: "rgba(8,30,48,.6)", town: "#fbf5e6", townInk: "#1d1712", roof: "#b5533c",
    },
    ilustrado: {
      biomes: ["#b9bf8a", "#eef2f1", "#c9c6ab", "#9fb391", "#a3b877", "#c3c884", "#dccb8d", "#ecd29a", "#86a869", "#a3ad87"],
      river: "#4d8fa6", riverEdge: "rgba(48,60,58,.55)",
      ink: "#33261a", halo: "rgba(246,236,208,.82)", seaInk: "#1f4a5c", seaHalo: "rgba(190,220,220,.55)", town: "#fff6dc", townInk: "#33261a", roof: "#b5533c",
      rock: "#b8a68c", rockShade: "#6f5f55", snow: "#fbfbf6", stroke: "#3d2f24",
      trees: { taiga: ["#5d7d62", "#3d5a49"], forest: ["#7d9a4c", "#55733a"], jungle: ["#4f8a4a", "#2f6238"], swamp: ["#86935f", "#5f6e49"] },
    },
    pergaminho: {
      biomes: ["#e2cb9c", "#eee0bf", "#e4d0a6", "#dcc797", "#dcc695", "#e2cc9b", "#e4cc98", "#e8cf98", "#d6c08d", "#d8c493"],
      river: "#6b4d31", riverEdge: "rgba(107,77,49,0)",
      ink: "#3b2716", halo: "rgba(233,214,170,.85)", seaInk: "#5c4129", seaHalo: "rgba(222,200,152,.7)", town: "#ead7ab", townInk: "#3b2716", roof: "#a9845a",
      rock: "#e6d2a4", rockShade: "#b99a6c", snow: "#efe0bb", stroke: "#4a3220",
      trees: { taiga: ["#d3bc88", "#a98c5e"], forest: ["#d8c18d", "#b09465"], jungle: ["#cfb780", "#a18353"], swamp: ["#d6c08d", "#ad9264"] },
    },
  };

  const hexToRgb = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

  // --- 1. o chão, por pixel

  const VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uOrigin;      // canto de cima, à esquerda, em pontos do mundo
uniform float uScale;      // pixels da tela por ponto do mundo
uniform vec2 uCanvas;
uniform vec2 uWorld;
uniform float uSeed;
uniform int uStyle;        // 0 relevo, 1 ilustrado, 2 pergaminho
uniform sampler2D uShape;  // distância à costa (+ terra), altura, montanha, mata
uniform sampler2D uTint;   // cor do bioma, já no estilo
uniform sampler2D uClimate; // temperatura, umidade
out vec4 outColor;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
const mat2 TURN = mat2(0.8, 0.6, -0.6, 0.8);
// Oitava menor que um pixel vira chuvisco: some aos poucos conforme o zoom afasta.
float fbm(vec2 p, int octaves, float frequency) {
  float total = 0.0, weight = 0.0, amplitude = 0.5;
  p *= frequency;
  for (int i = 0; i < octaves; i++) {
    float seen = clamp(uScale / frequency - 0.7, 0.0, 1.0);
    total += mix(0.5, noise(p + uSeed), seen) * amplitude;
    weight += amplitude;
    amplitude *= 0.52;
    p = TURN * p * 2.03 + 7.1;
    frequency *= 2.03;
  }
  return total / weight;
}
// Ruído de inclinação: ao contrário do de valor, não desenha blocos nas cristas.
float slopeNoise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(hash2(i) * 2.0 - 1.0, f), b = dot(hash2(i + vec2(1, 0)) * 2.0 - 1.0, f - vec2(1, 0));
  float c = dot(hash2(i + vec2(0, 1)) * 2.0 - 1.0, f - vec2(0, 1)), d = dot(hash2(i + vec2(1, 1)) * 2.0 - 1.0, f - vec2(1, 1));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
// Serra: cristas que se ramificam. Cada oitava só aparece onde a anterior já é crista, então o vale fica liso.
float mountainRidges(vec2 p) {
  float total = 0.0, amplitude = 0.6, before = 1.0, frequency = 0.085;
  p = (p + uSeed) * frequency;
  for (int i = 0; i < 5; i++) {
    float seen = clamp(uScale / frequency / 3.0 - 0.7, 0.0, 1.0);
    float crest = 1.0 - min(1.0, abs(slopeNoise(p)) * 2.3);
    crest *= crest;
    total += crest * amplitude * before * seen;
    before = clamp(crest * 1.5, 0.0, 1.0);
    amplitude *= 0.5;
    p = TURN * p * 2.07 + 11.3;
    frequency *= 2.07;
  }
  return total;
}
// Bicúbica (B-spline) com quatro leituras lineares: sem ela o relevo mostra a grade ao aproximar.
vec4 smoothTexture(sampler2D image, vec2 p) {
  vec2 at = p - 0.5, i = floor(at), f = at - i;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0;
  vec2 w3 = f * f * f / 6.0;
  vec2 w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 a = (i - 0.5 + w1 / g0) / uWorld, b = (i + 1.5 + w3 / g1) / uWorld;
  return g0.y * (g0.x * texture(image, vec2(a.x, a.y)) + g1.x * texture(image, vec2(b.x, a.y)))
       + g1.y * (g0.x * texture(image, vec2(a.x, b.y)) + g1.x * texture(image, vec2(b.x, b.y)));
}
// Células arredondadas: copas da mata vistas de cima (altura da copa mais perto).
float canopy(vec2 p) {
  vec2 i = floor(p);
  float best = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = i + vec2(x, y);
    vec2 r = hash2(c + uSeed);
    float d = length(p - c - r) / (0.62 + 0.3 * r.x);
    best = max(best, (1.0 - d * d) * (0.75 + 0.25 * r.y));
  }
  return best;
}

float coastAt(vec2 p, vec4 shape) {
  // O recorte fino da costa, que a grade não guarda.
  return shape.r + (fbm(p, 4, 0.42) - 0.5) * 2.4;
}

// Altura para a luz do estilo de relevo: a da grade, com cristas nas serras, ondulação nas colinas e copas na mata.
float reliefHeight(vec2 p) {
  vec4 shape = smoothTexture(uShape, p);
  float land = smoothstep(-0.2, 1.6, shape.r);
  vec2 bent = p + (vec2(noise(p * 0.21 + 3.0), noise(p * 0.21 + 41.0)) - 0.5) * 1.8;
  float ridge = shape.b > 0.01 ? mountainRidges(bent) * smoothstep(0.01, 0.12, shape.b) : 0.0;
  float rough = fbm(p, 4, 0.33);
  float height = shape.g * 9.0 + shape.b * ridge * 11.0 + (rough - 0.5) * (0.9 + shape.g * 1.6);
  float trees = shape.a * (1.0 - smoothstep(0.35, 0.6, shape.g));
  if (trees > 0.02) {
    float seen = clamp(uScale / 1.1 - 0.8, 0.0, 1.0);
    height += canopy(p * 1.05) * 0.62 * trees * seen;
  }
  return height * land;
}

vec3 reliefStyle(vec2 p) {
  vec4 shape = smoothTexture(uShape, p);
  vec4 climate = smoothTexture(uClimate, p);
  float coast = coastAt(p, shape);
  float line = 1.0 / uScale;

  // mar: fundo com relevo próprio, plataforma clara junto à costa
  float shelf = -coast + (fbm(p, 4, 0.06) - 0.5) * 16.0;
  float bed = fbm(p, 5, 0.035);
  float bedLit = (fbm(p, 4, 0.028) - fbm(p + vec2(-2.2, -2.2), 4, 0.028)) * 2.6;
  vec3 sea = mix(vec3(0.16, 0.42, 0.52), vec3(0.085, 0.25, 0.36), smoothstep(1.0, 24.0, shelf));
  sea = mix(sea, vec3(0.05, 0.15, 0.245), smoothstep(18.0, 92.0, shelf + (bed - 0.5) * 60.0));
  sea *= 1.0 + bedLit * smoothstep(4.0, 30.0, -coast);
  sea = mix(sea, vec3(0.33, 0.62, 0.64), (1.0 - smoothstep(0.0, 5.5, -coast + (fbm(p, 3, 0.3) - 0.5) * 4.0)) * 0.72);
  sea += (fbm(p * vec2(1.0, 2.3), 3, 0.9) - 0.5) * 0.03;
  sea = mix(sea, vec3(0.86, 0.93, 0.9), (1.0 - smoothstep(0.12, 0.5 + line, abs(coast + 0.62 + (noise(p * 0.9) - 0.5) * 0.7))) * 0.4);
  float ice = 1.0 - smoothstep(0.1, 0.19, climate.r + (fbm(p, 4, 0.12) - 0.5) * 0.1);
  sea = mix(sea, vec3(0.72, 0.82, 0.86), ice * (1.0 - smoothstep(3.0, 13.0, -coast + (fbm(p, 4, 0.25) - 0.5) * 14.0)) * 0.7);
  // sombra curta da terra no mar
  float shade = smoothTexture(uShape, p - vec2(1.5, 1.5)).r;
  sea *= 1.0 - 0.28 * smoothstep(-0.6, 1.2, shade);

  // terra
  float step1 = max(0.55, line * 1.2);
  float h = reliefHeight(p);
  vec2 slope = vec2(reliefHeight(p + vec2(step1, 0)) - h, reliefHeight(p + vec2(0, step1)) - h) / step1;
  vec3 normal = normalize(vec3(-slope * 0.46, 1.0));
  float lit = dot(normal, normalize(vec3(-0.62, -0.62, 0.62)));
  vec2 bent = p + (vec2(fbm(p, 4, 0.2), fbm(p + 57.0, 4, 0.2)) - 0.5) * 11.0;
  vec3 land = smoothTexture(uTint, bent).rgb;
  float mottled = fbm(p, 5, 0.12);
  land *= 0.82 + 0.36 * mottled;
  land = mix(land, land * vec3(1.12, 1.03, 0.84), smoothstep(0.5, 0.7, fbm(p + 90.0, 4, 0.07)) * 0.6);
  float trees = shape.a * (1.0 - smoothstep(0.35, 0.6, shape.g));
  land *= 1.0 - 0.16 * trees;
  float high = shape.g + (fbm(p, 4, 0.3) - 0.5) * 0.22;
  vec3 rock = mix(vec3(0.42, 0.37, 0.32), vec3(0.6, 0.55, 0.49), fbm(p + 13.0, 4, 0.4));
  rock = mix(rock, rock * vec3(1.16, 0.95, 0.78), smoothstep(0.55, 0.85, climate.r));
  land = mix(land, rock, smoothstep(0.3, 0.52, high) * 0.92);
  float snowLine = mix(0.4, 1.12, smoothstep(0.1, 0.72, climate.r));
  float snow = smoothstep(snowLine, snowLine + 0.12, high + (normal.z - 0.8) * 0.4);
  land = mix(land, vec3(0.86, 0.89, 0.93), snow * 0.9);
  float beach = (1.0 - smoothstep(0.5, 1.7, coast + (noise(p * 0.5) - 0.5) * 1.2)) * smoothstep(0.24, 0.42, climate.r) * (1.0 - smoothstep(0.1, 0.3, shape.b));
  land = mix(land, vec3(0.85, 0.77, 0.58), beach * 0.85);
  float light = clamp((lit - 0.62) * 1.05, -0.5, 0.36);
  light *= 1.0 - 0.45 * snow;
  land *= 1.0 + light;
  land += max(light, 0.0) * vec3(0.05, 0.035, 0.0);
  land = mix(land, land * vec3(0.8, 0.88, 1.12), max(-light, 0.0));
  land = mix(vec3(0.17, 0.15, 0.11), land, smoothstep(-0.05, 0.42 + line * 0.6, coast) * 0.65 + 0.35);

  return mix(sea, land, smoothstep(-line * 0.6, line * 0.6, coast));
}

// Papel: fibras, manchas de idade e o vinco das dobras.
vec3 paper(vec2 p, vec3 base, float age) {
  float stain = fbm(p, 5, 0.014);
  float fiber = fbm(p * vec2(1.0, 3.4), 3, 0.9) + fbm(p * vec2(2.7, 1.0) + 31.0, 3, 0.8);
  base *= 1.0 + (stain - 0.5) * 0.34 * age + (fiber - 1.0) * 0.1;
  base = mix(base, base * vec3(0.86, 0.74, 0.56), smoothstep(0.58, 0.76, fbm(p + 200.0, 5, 0.022)) * 0.5 * age);
  float grain = hash(floor(p * 5.0)) - 0.5;
  base *= 1.0 + grain * 0.035 * clamp(uScale / 5.0, 0.0, 1.0);
  for (int i = 1; i < 4; i++) {
    float fold = p.x - uWorld.x * float(i) / 4.0 + (noise(vec2(p.y * 0.05, float(i))) - 0.5) * 1.6;
    base *= 1.0 - 0.13 * age * exp(-fold * fold * 1.8) + 0.07 * age * exp(-(fold - 1.3) * (fold - 1.3) * 1.2);
  }
  float fold = p.y - uWorld.y * 0.5 + (noise(vec2(p.x * 0.05, 9.0)) - 0.5) * 1.6;
  base *= 1.0 - 0.13 * age * exp(-fold * fold * 1.8) + 0.07 * age * exp(-(fold - 1.3) * (fold - 1.3) * 1.2);
  vec2 rim = min(p, uWorld - p);
  float edge = min(rim.x, rim.y) + (fbm(p, 5, 0.05) - 0.5) * 26.0;
  return mix(base, base * vec3(0.66, 0.5, 0.34), (1.0 - smoothstep(-6.0, 26.0, edge)) * 0.75 * age);
}

// Linha à mão: some e engrossa um pouco ao longo do traço.
// A pena é da folha, não do zoom: de perto, a linha para de engrossar em uns 4 pixels.
float penLine(float distance, float width, vec2 p) {
  float w = clamp(width * (0.72 + 0.56 * noise(p * 0.55)), 0.62 / uScale, (1.5 + noise(p * 0.55)) / uScale);
  return 1.0 - smoothstep(w - 0.5 / uScale, w + 0.7 / uScale, abs(distance));
}

vec3 drawnStyle(vec2 p, bool colored) {
  vec4 shape = smoothTexture(uShape, p);
  vec4 climate = smoothTexture(uClimate, p);
  float coast = coastAt(p, shape);
  float line = 1.0 / uScale;
  vec3 ink = colored ? vec3(0.22, 0.17, 0.13) : vec3(0.27, 0.17, 0.095);

  vec2 bent = p + (vec2(fbm(p, 4, 0.16), fbm(p + 57.0, 4, 0.16)) - 0.5) * 13.0;
  vec3 land = smoothTexture(uTint, bent).rgb;
  // aguada: a tinta junta na borda das manchas
  float wash = fbm(p, 5, 0.05);
  land *= 0.93 + 0.14 * wash;
  land = mix(land, land * (colored ? vec3(0.8, 0.82, 0.72) : vec3(0.86, 0.79, 0.67)), (1.0 - smoothstep(0.0, 9.0, coast + (wash - 0.5) * 7.0)) * 0.55);
  float hill = smoothTexture(uShape, p + vec2(1.4, 1.4)).g - smoothTexture(uShape, p - vec2(1.4, 1.4)).g;
  land *= 1.0 - clamp(hill * (colored ? 1.5 : 1.0), -0.12, 0.22);

  vec3 sea = colored ? mix(vec3(0.6, 0.77, 0.75), vec3(0.42, 0.63, 0.68), smoothstep(2.0, 62.0, -coast + (wash - 0.5) * 50.0)) : vec3(0.845, 0.755, 0.575);
  if (colored) {
    sea *= 0.93 + 0.14 * fbm(p + 20.0, 5, 0.03);
    sea = mix(sea, vec3(0.75, 0.87, 0.82), (1.0 - smoothstep(0.0, 8.0, -coast)) * 0.55);
  } else {
    sea = mix(sea, sea * vec3(0.8, 0.73, 0.61), (1.0 - smoothstep(0.0, 15.0, -coast + (wash - 0.5) * 7.0)) * 0.75);
  }
  // linhas que acompanham a costa, cada vez mais fracas
  float away = -shape.r + (fbm(p, 3, 0.12) - 0.5) * 1.8;
  float gap = 1.0;
  float ringAt = 2.3;
  for (int i = 0; i < 4; i++) {
    float broken = smoothstep(0.24 + float(i) * 0.08, 0.4 + float(i) * 0.08, noise(p * 0.13 + float(i) * 13.0));
    sea = mix(sea, colored ? vec3(0.16, 0.36, 0.42) : ink, penLine(away - ringAt, 0.13, p) * broken * (0.5 - float(i) * 0.1));
    gap += 0.75;
    ringAt += 1.6 + gap;
  }
  // ondinhas soltas em alto-mar
  vec2 cell = floor(p / vec2(17.0, 11.0));
  vec2 pick = hash2(cell + uSeed);
  vec2 local = p - (cell + 0.25 + 0.5 * pick) * vec2(17.0, 11.0);
  if (pick.x > 0.52 && shape.r < -19.0 && abs(local.x) < 3.3) {
    float curve = local.y - 0.55 * abs(sin(local.x * 0.95 + 1.57)) ;
    sea = mix(sea, colored ? vec3(0.16, 0.36, 0.42) : ink, penLine(curve, 0.1, p) * 0.42 * (1.0 - smoothstep(2.2, 3.3, abs(local.x))));
  }

  vec3 color = mix(sea, land, smoothstep(-line * 0.6, line * 0.6, coast));
  color = mix(color, ink, penLine(coast, 0.3, p) * 0.92);
  // sombra do traço para o lado do mar
  color = mix(color, ink, (1.0 - smoothstep(0.0, 1.5, -coast)) * step(coast, 0.0) * 0.22);
  return paper(p, color, colored ? 0.45 : 1.0);
}

void main() {
  vec2 p = uOrigin + vec2(gl_FragCoord.x, uCanvas.y - gl_FragCoord.y) / uScale;
  if (p.x < 0.0 || p.y < 0.0 || p.x > uWorld.x || p.y > uWorld.y) { outColor = vec4(0.055, 0.048, 0.042, 1.0); return; }
  vec3 color = uStyle == 0 ? reliefStyle(p) : drawnStyle(p, uStyle == 1);
  color += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  outColor = vec4(color, 1.0);
}`;

  function createGround(canvas) {
    const gl = canvas.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL 2 indisponível");
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(gl.getAttribLocation(program, "aPos"), 2, gl.FLOAT, false, 0, 0);
    const uniform = (name) => gl.getUniformLocation(program, name);
    const textures = ["uShape", "uTint", "uClimate"].map((name, unit) => {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
      gl.uniform1i(uniform(name), unit);
      return texture;
    });
    const upload = (unit, format, layout, type, data) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, format, COLS, ROWS, 0, layout, type, data);
    };
    gl.uniform2f(uniform("uWorld"), COLS, ROWS);
    return {
      gl,
      setWorld(world, style) {
        const count = COLS * ROWS;
        const shape = new Float32Array(count * 4);
        const climate = new Float32Array(count * 4);
        const tint = new Uint8Array(count * 4);
        const colors = PALETTES[style].biomes.map(hexToRgb);
        const landTint = spreadLand(world);
        for (let i = 0; i < count; i++) {
          const biome = world.biome[i];
          shape[i * 4] = world.coast[i];
          shape[i * 4 + 1] = world.elevation[i];
          shape[i * 4 + 2] = world.mountain[i];
          shape[i * 4 + 3] = biome === BIOME.forest || biome === BIOME.taiga || biome === BIOME.jungle ? 1 : biome === BIOME.swamp ? 0.6 : 0;
          climate[i * 4] = world.temperature[i];
          climate[i * 4 + 1] = world.moisture[i];
          const color = colors[landTint[i]];
          tint[i * 4] = color[0];
          tint[i * 4 + 1] = color[1];
          tint[i * 4 + 2] = color[2];
          tint[i * 4 + 3] = 255;
        }
        upload(0, gl.RGBA16F, gl.RGBA, gl.FLOAT, shape);
        upload(1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, tint);
        upload(2, gl.RGBA16F, gl.RGBA, gl.FLOAT, climate);
        gl.uniform1i(uniform("uStyle"), STYLES.indexOf(style));
        gl.uniform1f(uniform("uSeed"), world.options.seed % 97);
      },
      draw(view) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(uniform("uOrigin"), view.x, view.y);
        gl.uniform1f(uniform("uScale"), view.scale);
        gl.uniform2f(uniform("uCanvas"), canvas.width, canvas.height);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  }

  /** O bioma de cada ponto, com o da terra vizinha entrando uns pontos no mar: a cor da costa não puxa a do mar. */
  function spreadLand(world) {
    const spread = Uint8Array.from(world.biome);
    for (let pass = 0; pass < 7; pass++) {
      const before = Uint8Array.from(spread);
      for (let i = COLS; i < COLS * (ROWS - 1); i++) if (before[i] === BIOME.sea) spread[i] = before[i - 1] || before[i + 1] || before[i - COLS] || before[i + COLS];
    }
    return spread;
  }

  // --- 2. os traços

  /** Onde ficam montanhas, árvores e marcas de terreno: uma vez por mundo, na ordem de cima para baixo (a de baixo cobre). */
  function placeGlyphs(world) {
    const random = createRandom(world.options.seed ^ 0x2545f491);
    const patch = createNoise(world.options.seed + 1313);
    const glyphs = [];
    const at = (x, y) => Math.max(0, Math.min(ROWS - 1, Math.floor(y))) * COLS + Math.max(0, Math.min(COLS - 1, Math.floor(x)));
    const nearTown = (x, y, reach) => world.towns.some((town) => Math.abs(town.x - x) < reach && Math.abs(town.y - y) < reach);
    const peaks = [];
    for (let y = 4; y < ROWS; y += 3.4) {
      for (let x = 4; x < COLS; x += 4.4) {
        const px = x + random.between(-2, 2);
        const py = y + random.between(-1.6, 1.6);
        const spot = at(px, py);
        const amount = world.mountain[spot];
        const chance = random.next();
        if (amount < 0.2 || world.coast[spot] < 3 || world.riverNear[spot] < 1.6 || nearTown(px, py, 6)) continue;
        const size = amount < 0.4 ? random.between(3, 4.4) : random.between(5, 7) + amount * 6;
        if (chance > (amount < 0.4 ? 0.4 : 0.8)) continue;
        if (peaks.some((peak) => Math.abs(peak.x - px) < (peak.size + size) * 0.42 && Math.abs(peak.y - py) < (peak.size + size) * 0.2)) continue;
        const peak = { kind: amount < 0.4 ? "hill" : "peak", x: px, y: py + size * 0.35, size, seed: random.int(1, 1e9), cold: world.temperature[spot] < 0.42 || amount > 0.8 };
        peaks.push(peak);
        glyphs.push(peak);
      }
    }
    const kinds = { [BIOME.taiga]: "taiga", [BIOME.forest]: "forest", [BIOME.jungle]: "jungle", [BIOME.swamp]: "swamp" };
    for (let y = 2; y < ROWS; y += 2.3) {
      for (let x = 2; x < COLS; x += 2.7) {
        const px = x + random.between(-1.1, 1.1);
        const py = y + random.between(-0.9, 0.9);
        const spot = at(px, py);
        const biome = world.biome[spot];
        const chance = random.next();
        const seed = random.int(1, 1e9);
        if (biome === BIOME.sea || world.coast[spot] < 2 || world.riverNear[spot] < 2.6 || world.mountain[spot] > 0.2 || nearTown(px, py, 5)) continue;
        const kind = kinds[biome];
        // Mata em manchas: cheia no miolo, com clareiras.
        const dense = patch(px * 0.09, py * 0.09) * 0.6 + patch(px * 0.22 + 50, py * 0.22) * 0.4;
        if (kind) {
          if (chance < (biome === BIOME.swamp ? 0.3 : dense > 0.42 ? 0.9 : 0.1)) glyphs.push({ kind, x: px, y: py, size: random.between(1.7, 2.4), seed });
        } else if (biome === BIOME.desert) {
          if (chance < 0.075) glyphs.push({ kind: "dune", x: px, y: py, size: random.between(2.6, 4.6), seed });
        } else if (chance < (biome === BIOME.savanna ? 0.035 : 0.03)) glyphs.push({ kind: "tuft", x: px, y: py, size: random.between(1, 1.6), seed });
      }
    }
    return glyphs.sort((a, b) => a.y - b.y);
  }

  /** Sorteio curto por símbolo, para o mesmo monte sair igual em todo zoom. */
  function wobble(seed) {
    let state = seed;
    return () => {
      state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
      return state / 0x7fffffff;
    };
  }

  function drawPeak(context, glyph, palette, colored) {
    const next = wobble(glyph.seed);
    const { x, y, size } = glyph;
    const half = size * (0.62 + next() * 0.16);
    const height = size * (0.95 + next() * 0.35);
    const lean = (next() - 0.5) * size * 0.22;
    const top = { x: x + lean, y: y - height };
    const slope = (toX) => {
      const points = [];
      for (let k = 1; k <= 4; k++) {
        const t = k / 4;
        points.push([top.x + (toX - top.x) * (t * 0.82 + t * t * 0.18) + (next() - 0.5) * size * 0.09, top.y + height * t + (k < 4 ? (next() - 0.5) * size * 0.09 : 0)]);
      }
      return points;
    };
    const left = slope(x - half);
    const right = slope(x + half);
    // A crista desce do cume torta, até perto do pé: separa a face com luz da face na sombra.
    const spine = [];
    for (let k = 1; k <= 4; k++) spine.push([top.x + size * (k % 2 ? 0.1 : -0.03) + (next() - 0.4) * size * 0.1 * k * 0.6, top.y + height * k * 0.235]);
    const trace = (points) => points.forEach(([px, py]) => context.lineTo(px, py));
    const fade = (color) => {
      const gradient = context.createLinearGradient(0, y - height * 0.45, 0, y);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, color + "00");
      return gradient;
    };
    context.beginPath();
    context.moveTo(top.x, top.y);
    trace(left);
    trace([...right].reverse());
    context.closePath();
    context.fillStyle = fade(palette.rock);
    context.fill();
    context.beginPath();
    context.moveTo(top.x, top.y);
    trace(right);
    trace([...spine].reverse());
    context.closePath();
    context.fillStyle = fade(palette.rockShade);
    context.globalAlpha = colored ? 0.85 : 0.6;
    context.fill();
    context.globalAlpha = 1;
    if (colored && glyph.cold) {
      context.beginPath();
      context.moveTo(top.x, top.y);
      context.lineTo(left[0][0], left[0][1]);
      context.lineTo(left[1][0] + size * 0.05, left[1][1] - size * 0.08);
      context.lineTo(top.x - size * 0.12, top.y + height * 0.33);
      context.lineTo(top.x - size * 0.01, top.y + height * 0.46);
      context.lineTo(spine[1][0], spine[1][1] - size * 0.1);
      context.lineTo(right[0][0] + size * 0.03, right[0][1] + size * 0.08);
      context.lineTo(right[0][0], right[0][1]);
      context.closePath();
      context.fillStyle = palette.snow;
      context.fill();
    }
    context.strokeStyle = palette.stroke;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = Math.max(0.24, size * 0.042);
    context.beginPath();
    context.moveTo(...left[3]);
    trace([...left].reverse().slice(1));
    context.lineTo(top.x, top.y);
    trace(right);
    context.stroke();
    context.lineWidth = Math.max(0.15, size * 0.024);
    context.beginPath();
    context.moveTo(top.x, top.y);
    trace(spine);
    context.stroke();
    // hachuras, só dentro da face da sombra
    context.save();
    context.beginPath();
    context.moveTo(top.x, top.y);
    trace(right);
    trace([...spine].reverse());
    context.clip();
    context.beginPath();
    const lines = colored ? 3 : 6;
    for (let k = 1; k <= lines; k++) {
      const t = k / (lines + 1);
      const from = spine[Math.min(3, Math.floor(t * 4))];
      const startX = from[0] + size * 0.05;
      const startY = top.y + height * (0.14 + t * 0.62);
      context.moveTo(startX, startY);
      context.lineTo(startX + size * (0.1 + t * 0.2), startY + size * (0.16 + t * 0.1));
    }
    context.stroke();
    context.restore();
  }

  function drawHill(context, glyph, palette) {
    const next = wobble(glyph.seed);
    const { x, y, size } = glyph;
    const height = size * (0.42 + next() * 0.16);
    context.beginPath();
    context.moveTo(x - size * 0.62, y);
    context.bezierCurveTo(x - size * 0.4, y - height * 1.2, x + size * 0.15, y - height * 1.5, x + size * 0.62, y);
    const gradient = context.createLinearGradient(0, y - height, 0, y);
    gradient.addColorStop(0, palette.rock);
    gradient.addColorStop(1, palette.rock + "00");
    context.fillStyle = gradient;
    context.fill();
    context.strokeStyle = palette.stroke;
    context.lineWidth = 0.17;
    context.stroke();
    context.beginPath();
    for (let k = 0; k < 3; k++) {
      const startX = x + size * (0.12 + k * 0.13);
      const startY = y - height * (0.82 - k * 0.17);
      context.moveTo(startX, startY);
      context.lineTo(startX + size * 0.07, startY + height * 0.34);
    }
    context.lineWidth = 0.12;
    context.stroke();
  }

  function drawTree(context, glyph, palette) {
    const next = wobble(glyph.seed);
    const { x, y, size, kind } = glyph;
    const [light, dark] = palette.trees[kind];
    context.strokeStyle = palette.stroke;
    context.lineWidth = 0.13;
    context.lineJoin = "round";
    if (kind === "taiga") {
      const height = size * (1.25 + next() * 0.4);
      const half = size * 0.4;
      context.beginPath();
      context.moveTo(x, y - height);
      context.lineTo(x + half * 0.6, y - height * 0.5);
      context.lineTo(x + half * 0.36, y - height * 0.5);
      context.lineTo(x + half, y);
      context.lineTo(x - half, y);
      context.lineTo(x - half * 0.36, y - height * 0.5);
      context.lineTo(x - half * 0.6, y - height * 0.5);
      context.closePath();
      context.fillStyle = light;
      context.fill();
      context.stroke();
      context.beginPath();
      context.moveTo(x, y - height);
      context.lineTo(x + half * 0.6, y - height * 0.5);
      context.lineTo(x + half * 0.36, y - height * 0.5);
      context.lineTo(x + half, y);
      context.lineTo(x + half * 0.1, y);
      context.closePath();
      context.fillStyle = dark;
      context.fill();
      return;
    }
    // copa em três gomos, com a sombra embaixo à direita
    const radius = size * (0.42 + next() * 0.1);
    const lift = y - radius * 1.25;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x, y - radius * 0.6);
    context.stroke();
    const crown = (grow) => {
      context.beginPath();
      context.arc(x - radius * 0.55, lift + radius * 0.2, radius * 0.66 * grow, 0, 7);
      context.arc(x + radius * 0.55, lift + radius * 0.22, radius * 0.62 * grow, 0, 7);
      context.arc(x + (next() - 0.5) * radius * 0.2, lift - radius * 0.3, radius * 0.72 * grow, 0, 7);
    };
    crown(1.14);
    context.fillStyle = palette.stroke;
    context.fill();
    crown(0.94);
    context.fillStyle = light;
    context.fill();
    context.beginPath();
    context.arc(x + radius * 0.42, lift + radius * 0.3, radius * 0.52, -0.9, 2.5);
    context.fillStyle = dark;
    context.fill();
  }

  function drawMark(context, glyph, palette) {
    const { x, y, size, kind } = glyph;
    context.strokeStyle = palette.stroke;
    context.lineCap = "round";
    context.beginPath();
    if (kind === "dune") {
      context.lineWidth = 0.14;
      context.moveTo(x - size * 0.6, y);
      context.quadraticCurveTo(x - size * 0.15, y - size * 0.42, x + size * 0.1, y - size * 0.3);
      context.quadraticCurveTo(x + size * 0.3, y - size * 0.1, x + size * 0.6, y);
      context.moveTo(x + size * 0.1, y - size * 0.3);
      context.quadraticCurveTo(x, y - size * 0.1, x + size * 0.12, y);
    } else {
      context.lineWidth = 0.12;
      for (const turn of [-0.45, 0, 0.45]) {
        context.moveTo(x + turn * size * 0.4, y);
        context.lineTo(x + turn * size, y - size * (0.7 - Math.abs(turn) * 0.4));
      }
    }
    context.globalAlpha = 0.6;
    context.stroke();
    context.globalAlpha = 1;
  }

  /**
   * Rio como fita: a largura cresce com a água que ele junta, da nascente (em ponta) à foz. Quando chega ao mar, os
   * últimos pontos ficam à parte, para a cor se desfazer na água. Devolve `{ body, end, mouth }`.
   */
  function riverRibbon(river, grow) {
    const { points } = river;
    const sides = points.map((point, i) => {
      const before = points[Math.max(0, i - 1)];
      const after = points[Math.min(points.length - 1, i + 1)];
      const dx = after.x - before.x;
      const dy = after.y - before.y;
      const length = Math.sqrt(dx * dx + dy * dy) || 1;
      const start = Math.min(1, i / 14);
      const half = (0.16 + 0.0062 * Math.sqrt(point.flow)) * (0.12 + 0.88 * start) + grow * (0.3 + 0.7 * start);
      return { half, left: [point.x - (dy / length) * half, point.y + (dx / length) * half], right: [point.x + (dy / length) * half, point.y - (dx / length) * half] };
    });
    const strip = (from, to) => {
      const path = new Path2D();
      path.moveTo(...sides[from].left);
      for (let i = from; i <= to; i++) path.lineTo(...sides[i].left);
      for (let i = to; i >= from; i--) path.lineTo(...sides[i].right);
      path.closePath();
      return path;
    };
    const last = points.length - 1;
    const split = river.mouth ? Math.max(1, last - 6) : last;
    // ponta redonda onde o rio encontra o outro
    const end = new Path2D();
    end.arc(points[split].x, points[split].y, sides[split].half, 0, 7);
    return { body: strip(0, split), end, mouth: river.mouth ? { path: strip(split, last), from: points[split], to: points[last] } : null };
  }

  function fillRiver(context, ribbon, color, clear) {
    context.fillStyle = color;
    context.fill(ribbon.body);
    context.fill(ribbon.end);
    if (!ribbon.mouth) return;
    const { path, from, to } = ribbon.mouth;
    const gradient = context.createLinearGradient(from.x, from.y, to.x, to.y);
    gradient.addColorStop(0.35, color);
    gradient.addColorStop(0.95, clear);
    context.fillStyle = gradient;
    context.fill(path);
  }

  /** Cidade: muralha com torres (grande), casario (média) ou um ponto (vila). */
  function drawTown(context, town, palette, unit) {
    const s = unit * (town.size === 2 ? 1.15 : town.size === 1 ? 0.95 : 0.75);
    const { x, y } = town;
    context.lineWidth = unit * 0.11;
    context.lineJoin = "round";
    context.strokeStyle = palette.townInk;
    const shape = (fill, points) => {
      context.beginPath();
      points.forEach(([px, py], index) => context[index ? "lineTo" : "moveTo"](x + px * s, y + py * s));
      context.closePath();
      context.fillStyle = fill;
      context.fill();
      context.stroke();
    };
    const box = (left, right, top, bottom = 0) => shape(palette.town, [[left, bottom], [left, top], [right, top], [right, bottom]]);
    const roof = (left, right, base, top) => shape(palette.roof, [[left - 0.08, base], [(left + right) / 2, top], [right + 0.08, base]]);
    if (town.size === 0) {
      context.beginPath();
      context.arc(x, y, s * 0.4, 0, 7);
      context.fillStyle = palette.town;
      context.fill();
      context.stroke();
      return;
    }
    if (town.size === 2) {
      box(-0.24, 0.24, -1.3);
      roof(-0.24, 0.24, -1.3, -1.95);
      box(-0.72, 0.72, -0.62);
      for (const side of [-1, 1]) {
        box(side * 0.78 - 0.2, side * 0.78 + 0.2, -0.92);
        roof(side * 0.78 - 0.2, side * 0.78 + 0.2, -0.92, -1.42);
      }
    } else {
      box(-0.78, -0.12, -0.42);
      roof(-0.78, -0.12, -0.42, -0.86);
      box(0.06, 0.74, -0.52);
      roof(0.06, 0.74, -0.52, -1.02);
    }
    context.beginPath();
    const door = town.size === 2 ? 0 : 0.4;
    context.rect(x + (door - 0.11) * s, y - s * 0.34, s * 0.22, s * 0.34);
    context.fillStyle = palette.townInk;
    context.fill();
  }

  const ICONS = {
    battle: (c) => {
      for (const side of [-1, 1]) {
        c.moveTo(-0.36 * side, 0.34);
        c.lineTo(0.36 * side, -0.38);
        c.moveTo(-0.38 * side, 0.08);
        c.lineTo(-0.1 * side, 0.36);
      }
    },
    cave: (c) => {
      c.moveTo(-0.42, 0.34);
      c.lineTo(-0.3, -0.1);
      c.lineTo(0, -0.38);
      c.lineTo(0.32, -0.08);
      c.lineTo(0.42, 0.34);
      c.moveTo(-0.16, 0.34);
      c.quadraticCurveTo(0, -0.16, 0.16, 0.34);
    },
    tavern: (c) => {
      c.rect(-0.3, -0.22, 0.42, 0.56);
      c.moveTo(0.12, -0.1);
      c.quadraticCurveTo(0.42, -0.08, 0.36, 0.1);
      c.quadraticCurveTo(0.32, 0.24, 0.12, 0.2);
      c.moveTo(-0.3, -0.24);
      c.quadraticCurveTo(-0.1, -0.44, 0.12, -0.24);
    },
    ship: (c) => {
      c.moveTo(-0.4, 0.14);
      c.lineTo(0.4, 0.14);
      c.lineTo(0.24, 0.36);
      c.lineTo(-0.26, 0.36);
      c.closePath();
      c.moveTo(-0.02, 0.14);
      c.lineTo(-0.02, -0.42);
      c.lineTo(0.3, 0);
      c.lineTo(-0.02, 0);
    },
  };

  /** Marcador que leva à cena: gota de bronze com o desenho; tracejado quando só o mestre vê. */
  function drawPin(context, pin, unit, picked) {
    const s = unit;
    context.save();
    context.translate(pin.x, pin.y);
    context.beginPath();
    context.ellipse(0, 0, s * 0.4, s * 0.15, 0, 0, 7);
    context.fillStyle = "rgba(0,0,0,.35)";
    context.fill();
    context.translate(0, -s * 1.42);
    context.beginPath();
    context.moveTo(0, s * 1.4);
    context.bezierCurveTo(-s * 0.2, s * 0.95, -s * 0.8, s * 0.62, -s * 0.8, 0);
    context.arc(0, 0, s * 0.8, Math.PI, 0);
    context.bezierCurveTo(s * 0.8, s * 0.62, s * 0.2, s * 0.95, 0, s * 1.4);
    const metal = context.createLinearGradient(-s * 0.6, -s * 0.8, s * 0.5, s);
    metal.addColorStop(0, "#e6c78f");
    metal.addColorStop(0.5, "#a9844f");
    metal.addColorStop(1, "#6d5130");
    context.fillStyle = metal;
    context.fill();
    context.lineWidth = s * (picked ? 0.16 : 0.1);
    context.strokeStyle = picked ? "#fff1cf" : "#1c1420";
    context.stroke();
    context.beginPath();
    context.arc(0, 0, s * 0.58, 0, 7);
    context.fillStyle = "#1f1b25";
    context.fill();
    if (!pin.shared) {
      context.setLineDash([s * 0.2, s * 0.14]);
      context.lineWidth = s * 0.08;
      context.strokeStyle = "#d8b47a";
      context.stroke();
      context.setLineDash([]);
    }
    context.scale(s * 0.86, s * 0.86);
    context.beginPath();
    ICONS[pin.icon](context);
    context.lineWidth = 0.1;
    context.lineCap = context.lineJoin = "round";
    context.strokeStyle = "#ece4d4";
    context.stroke();
    context.restore();
  }

  // --- nomes

  /** Letra por letra ao longo de uma linha (pontos na tela); devolve as letras ou `null` se não couber. */
  function letterAlong(context, text, line, spacing) {
    const widths = [...text].map((letter) => context.measureText(letter).width + spacing);
    const total = widths.reduce((sum, width) => sum + width, 0) - spacing;
    const steps = [0];
    for (let i = 1; i < line.length; i++) steps.push(steps[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const length = steps[steps.length - 1];
    if (total > length) return null;
    const pointAt = (distance) => {
      let i = 1;
      while (i < steps.length - 1 && steps[i] < distance) i++;
      const t = (distance - steps[i - 1]) / (steps[i] - steps[i - 1] || 1);
      return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t];
    };
    let along = (length - total) / 2;
    return [...text].map((letter, index) => {
      const width = widths[index] - spacing;
      const a = pointAt(along);
      const b = pointAt(along + width);
      along += widths[index];
      return { letter, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    });
  }

  /** A linha da serra bem lisa (média larga), para o nome não tremer com cada curva dela. */
  function gentle(path, toScreen) {
    const points = path.map(toScreen);
    const reach = Math.max(3, Math.floor(points.length / 3));
    return points.map((_, index) => {
      let x = 0;
      let y = 0;
      let count = 0;
      const window = Math.min(reach, index, points.length - 1 - index);
      for (let k = index - window; k <= index + window; k++) {
        x += points[k][0];
        y += points[k][1];
        count++;
      }
      return [x / count, y / count];
    });
  }

  /** Se dá para ler um nome ao longo da linha: nenhum trecho muito em pé, e curva pequena de ponta a ponta. */
  function readable(line) {
    let least = 9;
    let most = -9;
    for (let i = 4; i < line.length; i++) {
      const angle = Math.atan2(line[i][1] - line[i - 4][1], line[i][0] - line[i - 4][0]);
      least = Math.min(least, angle);
      most = Math.max(most, angle);
    }
    return least > -0.95 && most < 0.95 && most - least < 0.85;
  }

  function drawLabels(context, world, view, palette, dpr, options) {
    const toScreen = ({ x, y }) => [(x - view.x) * view.scale, (y - view.y) * view.scale];
    const zoom = view.scale / dpr;
    const taken = [];
    const fits = (box) => {
      if (taken.some((other) => box[0] < other[2] && box[2] > other[0] && box[1] < other[3] && box[3] > other[1])) return false;
      taken.push(box);
      return true;
    };
    if (options.pins) for (const pin of world.pins) if (options.gm || pin.shared) {
      const [x, y] = toScreen(pin);
      taken.push([x - 13 * dpr, y - 36 * dpr, x + 13 * dpr, y + 3 * dpr]);
    }
    const write = (letters, size, color, halo) => {
      context.lineJoin = "round";
      for (const pass of ["halo", "ink"]) {
        for (const { letter, x, y, angle } of letters) {
          context.setTransform(Math.cos(angle), Math.sin(angle), -Math.sin(angle), Math.cos(angle), x, y);
          if (pass === "halo") {
            context.lineWidth = size * 0.3;
            context.strokeStyle = halo;
            context.strokeText(letter, 0, 0);
          } else {
            context.fillStyle = color;
            context.fillText(letter, 0, 0);
          }
        }
      }
      context.setTransform(1, 0, 0, 1, 0, 0);
    };
    context.textAlign = "center";
    context.textBaseline = "middle";
    const grow = Math.max(0.62, Math.min(1.5, Math.sqrt(zoom / 2.6)));
    /** Nome de mar só em cima da água: numa enseada estreita ele espera o zoom. */
    const overWater = (letters) => letters.every(({ x, y }) => {
      const column = Math.floor(x / view.scale + view.x);
      const row = Math.floor(y / view.scale + view.y);
      return column < 0 || row < 0 || column >= COLS || row >= ROWS || world.coast[row * COLS + column] < -2;
    });
    const tryLine = (label, font, size, line, spacing, color, halo, wet = false) => {
      context.font = font;
      const letters = letterAlong(context, label, line, spacing);
      if (!letters || (wet && !overWater(letters))) return false;
      const xs = letters.map((letter) => letter.x);
      const ys = letters.map((letter) => letter.y);
      if (!fits([Math.min(...xs) - size * 0.5, Math.min(...ys) - size * 0.55, Math.max(...xs) + size * 0.5, Math.max(...ys) + size * 0.55])) return false;
      write(letters, size, color, halo);
      return true;
    };
    /** Arco raso com o meio em (x, y). */
    const arc = ([x, y], half, sag) => Array.from({ length: 25 }, (_, k) => [x + half * (k / 12 - 1), y + sag * ((k / 12 - 1) * (k / 12 - 1) - 0.4)]);
    const order = { land: 0, sea: 1, town: 2, range: 3, region: 4, isle: 5 };
    const all = [...world.labels, ...world.towns.map((town) => ({ ...town, kind: "town" }))].sort((a, b) => order[a.kind] - order[b.kind]);
    for (const label of all) {
      const spot = toScreen(label);
      if (label.kind === "land") {
        const size = Math.round((label.area > 16000 ? 34 : 25) * grow * dpr);
        for (const lift of [0, -26, 26, -48, 48]) if (tryLine(label.text.toUpperCase(), `700 ${size}px ${SERIF}`, size, arc([spot[0], spot[1] + lift * dpr * grow], size * 9, 0), size * 0.42, palette.ink, palette.halo)) break;
      } else if (label.kind === "sea") {
        const size = Math.round((label.room > 40 ? 23 : 18) * grow * dpr);
        tryLine(label.text, `italic 400 ${size}px ${SERIF}`, size, arc(spot, size * 8.4, size * 0.9), size * 0.24, palette.seaInk, palette.seaHalo, true);
      } else if (label.kind === "range") {
        const size = Math.round(15 * grow * dpr);
        const line = gentle(label.path, toScreen);
        if (!readable(line) || !tryLine(label.text, `600 ${size}px ${SERIF}`, size, line, size * 0.2, palette.ink, palette.halo)) tryLine(label.text, `600 ${size}px ${SERIF}`, size, arc(spot, size * 9, 0), size * 0.06, palette.ink, palette.halo);
      } else if (label.kind === "region") {
        const size = Math.round(14 * grow * dpr);
        tryLine(label.text, `italic 600 ${size}px ${SERIF}`, size, arc(spot, size * 9, size * 0.4), size * 0.1, palette.ink, palette.halo);
      } else if (label.kind === "isle") {
        const size = Math.round(12.5 * grow * dpr);
        tryLine(label.text, `italic 400 ${size}px ${SERIF}`, size, arc(spot, size * 9, 0), size * 0.04, palette.seaInk, palette.seaHalo);
      } else {
        const size = Math.round([12.5, 13.5, 16][label.size] * grow * dpr);
        for (const [dx, dy] of [[0, 1], [0, -2.1]]) if (tryLine(label.text, `${label.size === 2 ? 700 : 600} ${size}px ${SERIF}`, size, arc([spot[0] + dx, spot[1] + dy * size], size * 6, 0), size * 0.03, palette.ink, palette.halo)) break;
      }
    }
  }

  /** Os traços de uma visão inteira. `options`: `{ style, names, pins, gm, picked }`. */
  function drawOverlay(context, world, view, dpr, options) {
    const { width, height } = context.canvas;
    const palette = PALETTES[options.style];
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, width, height);
    const toWorld = () => context.setTransform(view.scale, 0, 0, view.scale, -view.x * view.scale, -view.y * view.scale);
    toWorld();
    context.save();
    context.beginPath();
    context.rect(0, 0, COLS, ROWS);
    context.clip();
    for (const river of world.rivers) {
      river.edge ??= riverRibbon(river, 0.2);
      river.water ??= riverRibbon(river, 0);
      fillRiver(context, river.edge, palette.riverEdge, palette.riverEdge.replace(/[\d.]+\)$/, "0)"));
    }
    for (const river of world.rivers) fillRiver(context, river.water, palette.river, palette.river + "00");
    if (options.style !== "relevo") {
      const colored = options.style === "ilustrado";
      const seen = { left: view.x - 14, right: view.x + width / view.scale + 14, top: view.y - 4, bottom: view.y + height / view.scale + 20 };
      world.glyphs ??= placeGlyphs(world);
      for (const glyph of world.glyphs) {
        if (glyph.x < seen.left || glyph.x > seen.right || glyph.y < seen.top || glyph.y > seen.bottom) continue;
        if (glyph.kind === "peak") drawPeak(context, glyph, palette, colored);
        else if (glyph.kind === "hill") drawHill(context, glyph, palette);
        else if (glyph.kind === "dune" || glyph.kind === "tuft") drawMark(context, glyph, palette);
        else drawTree(context, glyph, palette);
      }
    }
    // Cidade tem tamanho de símbolo: de 11 a 24 pixels, quase sem seguir o zoom.
    const townUnit = (Math.max(11, Math.min(24, (view.scale / dpr) * 3.9)) * dpr) / view.scale;
    for (const town of world.towns) drawTown(context, town, palette, townUnit);
    context.restore();
    if (options.names) {
      context.setTransform(1, 0, 0, 1, 0, 0);
      drawLabels(context, world, view, palette, dpr, options);
    }
    if (options.pins) {
      toWorld();
      for (const pin of world.pins) if (options.gm || pin.shared) drawPin(context, pin, (12.5 * dpr) / view.scale, pin === options.picked);
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
  }

  root.MUNDO_DESENHO = { STYLES, createGround, drawOverlay };
})(globalThis);
