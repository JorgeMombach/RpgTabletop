/**
 * Cachoeira (B-79, docs/design/cachoeira.md): o shader do passo da queda (`fallPass.ts`); a página de teste usa o mesmo.
 * Desenha por cima do relevo e por baixo de navios, pontes e escadas, só no retângulo de cada queda. A luz da cena, a
 * noite e as tochas vêm depois, no passo da luz, como em todo o chão.
 */
export const FALL_VERTEX = `#version 300 es
in vec2 aCorner;
uniform vec4 uRectCells;
uniform vec4 uMapGrid;
uniform vec3 uStage;
uniform vec2 uScreen;
out vec2 vCell;
void main() {
  vCell = uRectCells.xy + aCorner * uRectCells.zw;
  vec2 screen = (uMapGrid.xy + vCell * uMapGrid.z) * uStage.z + uStage.xy;
  vec2 clip = screen / uScreen * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`;

export const FALL_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vCell;
out vec4 outColor;
uniform sampler2D uFall;        // distância até a beira (casas), força, desnível, distância até a ponta da queda
uniform sampler2D uBakedData;   // da água: distância da margem no azul (tamanho da tela)
uniform sampler2D uNoise;       // 256 × 256, sorteio por ponto
uniform vec4 uRectCells;
uniform vec2 uCanvas;
uniform float uCellDevice;      // px do aparelho por casa
uniform float uTime;
uniform vec3 uLightDir;
uniform vec2 uFlow;             // para onde a queda vai, no conjunto (média da beira)
uniform float uIndoor;
uniform float uHalfWidth;       // meia largura da beira, em casas
uniform float uWhite;           // quanto a água embranquece
uniform float uMist;            // névoa do pé

const float FACE = 1.15;        // casas da face da escarpa (RELIEF_FACE.cliff)

float hashCell(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float relNoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(hashCell(i), hashCell(i + vec2(1, 0)), u.x), mix(hashCell(i + vec2(0, 1)), hashCell(i + vec2(1, 1)), u.x), u.y); }
// Ruído em três eixos com uma leitura só: a textura guarda no verde a fatia seguinte do vermelho. O calculado (oito
// sorteios por leitura) custava de 5 a 35 ms por quadro na placa integrada.
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 pair = textureLod(uNoise, (i.xy + vec2(37.0, 239.0) * i.z + f.xy + 0.5) / 256.0, 0.0).rg;
  return mix(pair.x, pair.y, f.z);
}
// Cena fechada: a água engole a luz e fica quase preta (como no waterShader); só a parte branca continua clara.
vec3 deepWater(vec3 color) { return mix(color, color * vec3(0.16, 0.13, 0.13), uIndoor); }
vec4 fallAt(vec2 c) { return texture(uFall, (c - uRectCells.xy) / uRectCells.zw); }

void main() {
  vec2 c = vCell;
  vec4 plain = fallAt(c);
  float w = (texture(uBakedData, gl_FragCoord.xy / uCanvas).b * 136.0 - 8.0) / 48.0;   // casas para dentro da água
  // longe da queda, ou em terra seca longe da névoa do pé: nada a desenhar (é quase todo o retângulo)
  bool dry = w < -0.16;
  if (plain.g < 0.005 || (dry && (plain.r < 0.2 || plain.r > 3.6))) { outColor = vec4(0.0); return; }
  // a mesma borda irregular da escarpa (reliefShader): a queda cola no recorte da rocha
  vec2 q = c + (vec2(relNoise(c * 2.2), relNoise(c * 2.2 + 17.0)) - 0.5) * 0.36;
  vec4 field = fallAt(q);
  float d = field.r;
  float strength = field.g;
  if (strength < 0.01) { outColor = vec4(0.0); return; }
  // Para onde a água cai e de onde ela saiu na beira, sem a borda irregular: constante ao longo da queda, então os fios
  // descem retos em qualquer beira (com a borda irregular eles se torciam como mármore).
  const float E = 0.3;
  float straight = plain.r;
  vec2 grad = vec2(fallAt(c + vec2(E, 0.0)).r - fallAt(c - vec2(E, 0.0)).r, fallAt(c + vec2(0.0, E)).r - fallAt(c - vec2(0.0, E)).r);
  vec2 dir = grad / max(length(grad), 1e-3);
  vec2 lip = c - dir * straight;
  float px = 1.0 / uCellDevice;
  float fall = clamp(d / FACE, 0.0, 1.0);
  float drop = field.b;
  float power = clamp(0.55 + 0.25 * drop + 0.18 * min(uHalfWidth, 2.5), 0.6, 1.7);
  // tempo de queda desde a beira: a água acelera, e os fios se esticam para baixo
  float travel = d > 0.0 ? sqrt(d + 0.05) * 1.9 : 0.425 + d * 1.6;

  vec4 result = vec4(0.0);
  // até a margem da água ou a ponta da queda, o que vier antes: no mar há água de sobra dos lados, e só a ponta segura
  float side = min(w, field.a);
  float fineShown = smoothstep(0.045, 0.015, px);
  if (!dry && d > -1.4 && d < FACE + 0.15) {
  // fios: colunas paradas (a rocha de baixo manda), fios médios e fios finos descendo
  float column = noise3(vec3(lip * 2.6, 1.0));
  // (os fios balançam de leve; o ruído fino quebra a borda deles)
  vec2 sway = lip + vec2(-dir.y, dir.x) * (noise3(vec3(c * 3.0, uTime * 0.6)) - 0.5) * 0.09;
  float strand = noise3(vec3(sway * 9.0, travel * 2.2 - uTime * 2.6));
  float thin = noise3(vec3(sway * 23.0, travel * 4.2 - uTime * 4.6));
  float hair = noise3(vec3(sway * 55.0, travel * 8.0 - uTime * 8.0));
  float threads = strand * 0.36 + thin * 0.36 + mix(0.5, hair, fineShown) * 0.28;

  // ---- a face
  float face = smoothstep(-0.07, 0.02, d) * (1.0 - smoothstep(FACE - 0.04, FACE + 0.14, d));
  float white = smoothstep(0.62 - 0.34 * fall * uWhite, 0.86 - 0.3 * fall * uWhite, threads * 0.92 + column * 0.2);
  vec3 body = mix(vec3(0.1, 0.33, 0.37), vec3(0.3, 0.57, 0.6), threads);
  body = deepWater(body);
  body = mix(body, vec3(0.62, 0.8, 0.81), smoothstep(0.35, 1.0, fall) * 0.55 * uWhite);
  vec3 falling = mix(body, vec3(0.94, 0.98, 0.97), white);
  // volume: cada coluna é arredondada e pega a luz da cena de um lado
  vec2 across = vec2(-dir.y, dir.x);
  float bulge = noise3(vec3((lip + across * 0.05) * 5.0, 4.0)) - noise3(vec3((lip - across * 0.05) * 5.0, 4.0));
  float relief = (threads - 0.5) * 0.35;
  float facing = dot(normalize(vec3(dir * 0.9 - across * bulge * 2.4, 0.8)), uLightDir) / max(uLightDir.z, 0.35);
  falling *= clamp(0.72 + 0.3 * facing + relief, 0.45, 1.25);
  // beira: a água lisa se dobra (sombra fina logo abaixo da quebra) e brilha na dobra
  falling *= 1.0 - 0.3 * (1.0 - smoothstep(0.03, 0.22, abs(d - 0.12)));
  falling += vec3(0.3, 0.34, 0.33) * (1.0 - smoothstep(0.0, max(0.035, px * 1.5), abs(d - 0.005))) * smoothstep(0.3, 0.6, strand);
  // laterais desfiadas: a largura muda ao longo da queda, cada fio acaba num lugar, e a rocha aparece molhada entre eles
  float fray = 0.03 + noise3(vec3(c * 2.0, 21.0)) * 0.16 + noise3(vec3(c * 6.0, 22.0)) * 0.08 + (thin - 0.4) * 0.16;
  float inner = side - max(fray, 0.0) * smoothstep(-0.05, 0.5, d);
  float cover = face * smoothstep(0.0, 0.16, inner);
  // a água fina da lateral bate na pedra e branqueia; por baixo dela, uma sombra encosta a queda na rocha
  falling = mix(falling, vec3(0.93, 0.97, 0.96), smoothstep(0.3, 0.06, inner) * smoothstep(0.35, 0.6, strand) * smoothstep(0.05, 0.4, d) * 0.7);
  result = vec4(falling, 1.0) * cover;
  result.a = max(result.a, face * smoothstep(-0.22, 0.08, inner) * 0.3);

  // ---- rio acima da beira: a água estica e corre para a quebra
  float above = smoothstep(-1.4, -0.1, d) * (1.0 - smoothstep(-0.07, 0.02, d));
  if (above > 0.0) {
    float pull = noise3(vec3(sway * 10.0, straight * 1.5 - uTime * 1.6)) * 0.55 + noise3(vec3(sway * 26.0, straight * 2.6 - uTime * 2.6)) * 0.45;
    vec3 smoothWater = mix(vec3(0.06, 0.25, 0.29), vec3(0.42, 0.66, 0.67), smoothstep(0.35, 0.8, pull));
    smoothWater = deepWater(smoothWater);
    float amount = above * smoothstep(0.02, 0.25, side) * 0.62;
    result += vec4(smoothWater, 1.0) * amount * (1.0 - result.a);
  }
  }

  // ---- espuma do pé: ferve na batida e se abre rio abaixo
  float beyond = d - FACE + 0.1;
  if (!dry && beyond > -0.1) {
    float reach = 0.75 + 1.25 * power;
    float t = clamp(beyond / reach, 0.0, 1.0);
    // anda toda para o mesmo lado: não se torce com o tempo nem desenha arcos nas pontas da beira
    vec3 out1 = vec3(c - uFlow * uTime * 0.5, uTime * 0.12);
    float boil = noise3(out1 * 3.4) * 0.4 + noise3(out1 * 8.0 + 5.0) * 0.34 + mix(0.5, noise3(out1 * 21.0 + 11.0), fineShown) * 0.26;
    // cheia na batida, rasgada e fina no fim: o ruído miúdo come a borda (sem mancha lisa)
    float speck = mix(0.5, noise3(vec3(c * 38.0, uTime * 1.4)), fineShown) * 0.6 + noise3(vec3(c * 17.0, uTime * 0.9 + 3.0)) * 0.4;
    float cut = mix(0.12, 0.74, pow(t, 0.6));
    float foam = smoothstep(cut, cut + mix(0.2, 0.12, t), boil + (speck - 0.5) * mix(0.15, 0.4, t)) * (1.0 - smoothstep(0.75, 1.0, t));
    // para os lados a espuma passa um pouco das pontas, cada vez mais rala
    float spread = field.a + 0.25 + 0.5 * min(beyond, 1.5) + (boil - 0.5) * 1.2;
    float inside = smoothstep(0.0, 0.35, spread) * smoothstep(0.0, 0.12, w) * smoothstep(-0.1, 0.05, beyond);
    // volume: os gomos da espuma sobem e descem; entre eles a água aparece esverdeada
    float lump = boil * 0.6 + speck * 0.4;
    vec3 foamColor = mix(mix(vec3(0.42, 0.65, 0.67), vec3(0.2, 0.27, 0.27), uIndoor), vec3(0.82, 0.91, 0.9), smoothstep(0.3, 0.52, lump));
    foamColor = mix(foamColor, vec3(0.98, 1.0, 0.99), smoothstep(0.5, 0.68, lump));
    float foamAlpha = foam * inside * 0.95;
    result = vec4(foamColor, 1.0) * foamAlpha + result * (1.0 - foamAlpha);
    // ondas que saem da batida
    float ring = sin(beyond * 11.0 - uTime * 3.2 + noise3(vec3(c * 2.2, uTime * 0.2)) * 7.0);
    float rings = smoothstep(0.72, 1.0, ring) * inside * smoothstep(0.15, 0.5, t) * (1.0 - smoothstep(reach * 0.8, reach * 1.6, beyond)) * smoothstep(0.45, 0.65, noise3(vec3(c * 3.0, uTime * 0.4))) * 0.14;
    result += vec4(vec3(0.75, 0.88, 0.87), 1.0) * rings * (1.0 - result.a);
  }

  // ---- névoa de água no pé, por cima de tudo (passa um pouco para as margens)
  float hazeZone = smoothstep(FACE - 0.75, FACE - 0.05, d) * (1.0 - smoothstep(FACE + 0.15, FACE + 0.7 + 0.8 * power, d));
  if (hazeZone > 0.0) {
  float haze = noise3(vec3((c - uFlow * uTime * 0.25) * 1.6, uTime * 0.2)) * 0.6 + noise3(vec3((c - uFlow * uTime * 0.3) * 3.6, uTime * 0.3)) * 0.4;
  float mist = hazeZone * smoothstep(0.25, 0.8, haze) * smoothstep(-1.0, 0.3, field.a) * mix(0.35, 1.0, smoothstep(-0.16, 0.2, w)) * uMist * 0.75;
  result = vec4(vec3(0.9, 0.95, 0.95), 1.0) * mist + result * (1.0 - mist);
  }

  result.rgb *= mix(1.0, 0.72, uIndoor);
  outColor = result * smoothstep(0.02, 0.5, strength);
}`;
