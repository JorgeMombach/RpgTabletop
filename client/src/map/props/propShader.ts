import { PROP_KINDS, type PropKind } from "@rpg/shared";
import { NO_UNROLL } from "../ground/noUnroll";
import { HEIGHT_CODE } from "../ground/heightCode";
import { isUpright, PROP_EXTENT, SLOT_REACH, slotClassOf, UPRIGHT_KINDS, type UprightKind } from "./propLayout";
import { PROP_MATERIAL_GLSL, PROP_SHAPE_LIBRARY } from "./propShapes";
import { PROP_SHAPES_CITY } from "./propShapesCity";
import { PROP_SHAPES_DESERT } from "./propShapesDesert";
import { PROP_SHAPES_FARM } from "./propShapesFarm";
import { PROP_SHAPES_GATES } from "./propShapesGates";
import { PROP_SHAPE_HELPERS_2_18, PROP_SHAPES_LOT_A, PROP_SHAPES_LOT_B } from "./propShapesNew";
import { PROP_SHAPE_HELPERS_TAVERN, PROP_SHAPES_TAVERN_HALL, PROP_SHAPES_TAVERN_KITCHEN } from "./propShapesTavern";

/**
 * Objetos na placa de vídeo (docs/design/objetos.md), portados da página aprovada (`docs/design/objetos-teste.html`).
 *
 * - **Assar** (`propBakeFragment`): a forma de um tipo com uma semente, uma vez, num lugar do atlas. Duas texturas:
 *   forma (R = distância até a borda de fora, G = altura, B = distância até a borda da parte de cima, A = material e
 *   tom) e inclinação (RG = normal xy).
 * - **Desenhar** (`PROP_DRAW_VERTEX` / `PROP_DRAW_FRAGMENT`): um retângulo por objeto lê o atlas, aplica o vento,
 *   calcula o detalhe fino na hora (folhinhas, veio, agulhas, trama) e a luz relativa ao chão plano (a luz da cena,
 *   a sombra e as tochas vêm do mapa de luz por cima). Cor pré-multiplicada.
 */

/** Materiais dos seis primeiros tipos (o número vai nos 4 bits de cima do canal A; a lista toda em propShapes.ts). */
export const PROP_MATERIALS = { leaves: 0, needles: 1, stone: 3, wood: 4, darkWood: 5, iron: 6, cloth: 7 } as const;

/** Ruídos das formas e do desenho (dos objetos e do navio). */
export const PROP_NOISE = `
const float TAU = 6.2831853;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i), b = hash12(i + vec2(1.0, 0.0)), c = hash12(i + vec2(0.0, 1.0)), d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4 + uNoUnroll; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s / 0.9375; }
// x = distância ao centro mais perto, y = distância até a borda (aprox.), z = sorteio da célula; toCenter = vetor até o centro
vec3 voronoi(vec2 p, out vec2 toCenter) {
  vec2 n = floor(p), f = fract(p);
  float d1 = 8.0, d2 = 8.0; vec2 best = vec2(0.0), cell = vec2(0.0);
  for (int j = -1; j <= 1 + uNoUnroll; j++) for (int i = -1; i <= 1 + uNoUnroll; i++) {
    vec2 g = vec2(float(i), float(j)), r = g + hash22(n + g) - f;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; best = r; cell = n + g; } else if (d < d2) d2 = d;
  }
  toCenter = best;
  return vec3(sqrt(d1), sqrt(d2) - sqrt(d1), hash12(cell));
}
`;

/** As formas (coordenadas do objeto, tamanho 1, sem vento). `edge` = distância até a borda da parte de cima (1 = longe). */
const SHAPES = `
${PROP_MATERIAL_GLSL}
${PROP_SHAPE_LIBRARY}

// Copa (árvore e arbusto): lobos em volta do miolo e bolas de folha redondas sobrepostas, borda recortada em folhas.
Hit canopy(vec2 q, float seed, float scale, float top) {
  vec2 qs = q / scale;
  float sd = -1e3, h = 0.0, tone = 0.0;
  for (int i = 0; i < 8 + uNoUnroll; i++) {
    float fi = float(i);
    vec2 r2 = hash22(vec2(seed * 13.1, fi * 7.31));
    float ang = fi * TAU / 7.0 + r2.x * 0.7 + seed;
    vec2 c = i == 0 ? (r2 - 0.5) * 0.12 : vec2(cos(ang), sin(ang)) * (0.47 + 0.16 * r2.y);
    float rad = i == 0 ? 0.6 : 0.36 + 0.14 * r2.y;
    float d = length(qs - c);
    float t = clamp(d / rad, 0.0, 1.0);
    float hi = top * ((i == 0 ? 0.86 : 0.74 + 0.08 * r2.x) + 0.2 * (1.0 - t * t));
    sd = max(sd, rad - d);
    if (rad - d > -0.06 && hi > h) { h = hi; tone = r2.x; }
  }
  float best = -1e3, ballEdge = 1.0, ballTone = 0.0, ballSd = -1e3;
  for (int i = 0; i < 30 + uNoUnroll; i++) {
    float fi = float(i);
    vec2 r3 = hash22(vec2(seed * 5.7 + fi, fi * 3.3 + 1.0));
    float ang = r3.x * TAU, ring = sqrt(r3.y) * 0.8;
    vec2 c = vec2(cos(ang), sin(ang)) * ring;
    float rad = 0.16 + 0.09 * hash12(vec2(fi, seed));
    vec2 rel = qs - c;
    float d = length(rel);
    vec2 dir = rel / max(d, 1e-4);
    float leafy = (vnoise(dir * 5.0 + fi * 7.1) - 0.5) * 0.22 + (vnoise(dir * 16.0 + fi * 3.3) - 0.5) * 0.12;
    float s = rad * (1.0 + leafy) - d;
    ballSd = max(ballSd, s);
    float t = clamp(d / (rad * 1.08), 0.0, 1.0);
    float hb = 0.9 - ring * 0.25 + 0.12 * sqrt(1.0 - t * t) + 0.04 * hash12(vec2(seed, fi * 1.7));
    if (s > 0.0 && hb > best) { best = hb; ballEdge = s; ballTone = hash12(vec2(fi, seed * 3.0)); }
  }
  sd = max(sd - 0.12, ballSd) + (vnoise(qs * 26.0 + seed) - 0.5) * 0.025;
  if (best > 0.0) h = top * best;
  return Hit(sd * scale, h, ${PROP_MATERIALS.leaves}, tone * 0.3 + ballTone * 0.7, best > 0.0 ? ballEdge * scale : 1.0);
}

// Pinheiro de cima: andares de galhos em estrela, o de cima menor e mais alto.
Hit pine(vec2 q, float seed) {
  float r = length(q);
  vec2 dir = r > 0.0 ? q / r : vec2(1.0, 0.0);
  float a = atan(q.y, q.x);
  float sd = -1e3, h = 0.0, tier = 0.0, tierEdge = 1.0;
  for (int k = 0; k < 5 + uNoUnroll; k++) {
    float fk = float(k);
    float R = 1.1 * (1.0 - fk * 0.19);
    float n = 19.0 - fk * 3.0;
    float twist = hash12(vec2(seed, fk)) * TAU;
    float s = pow(abs(cos((a + twist) * n * 0.5)), 1.4);
    float jag = vnoise(dir * (7.0 + fk * 2.0) + vec2(fk * 3.7, seed));
    float fringe = vnoise(dir * 70.0 + vec2(fk * 11.0, seed));
    float edge = R * (0.78 + 0.22 * s) * (0.9 + 0.18 * jag) * (0.96 + 0.06 * fringe);
    float sdk = edge - r;
    float hk = 0.5 + fk * 0.42 + 0.34 * (1.0 - r / edge);
    sd = max(sd, sdk);
    if (sdk > -0.02 && hk > h) { h = hk; tier = fk; tierEdge = sdk; }
  }
  float needles = vnoise(dir * 40.0 + vec2(r * 3.0, seed));
  float fine = vnoise(dir * 110.0 + vec2(r * 10.0, seed * 2.0));
  h += (needles - 0.5) * 0.03;
  sd += (fine - 0.5) * 0.025;
  return Hit(sd, h, ${PROP_MATERIALS.needles}, tier / 5.0, tierEdge);
}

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
  return Hit(edge - r + (vnoise(q * 20.0 + seed) - 0.5) * 0.015, 0.04 + 0.7 * (1.0 - t * t) + facet * (0.4 + 0.6 * t), ${PROP_MATERIALS.stone}, v.z, crack);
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
    if (bung < 0.0) return Hit(sd, 0.94, ${PROP_MATERIALS.iron}, tone, -bung);
    return Hit(sd, 0.96, ${PROP_MATERIALS.wood}, hash12(vec2(seed, k)), min(edge, bung));
  }
  if (r < 0.31) return Hit(sd, 0.99, ${PROP_MATERIALS.darkWood}, tone, min(r - 0.285, 0.31 - r));
  if (r < 0.33) return Hit(sd, 0.975 - (r - 0.31) * 0.6, ${PROP_MATERIALS.iron}, tone, min(r - 0.31, 0.33 - r));
  float st = a / TAU * 18.0 + tone * 3.0, sf = fract(st);
  return Hit(sd, 0.96 - (r - 0.33) / (R - 0.33) * 0.4, ${PROP_MATERIALS.wood}, hash12(vec2(seed, floor(st))), min(min(sf, 1.0 - sf) * r * TAU / 18.0, r - 0.33));
}

// Carroça de cima: caixa de tábuas com guarda, rodas aparecendo dos lados, varais na frente e sacos de carga.
Hit cart(vec2 q, float seed) {
  Hit o = Hit(-1e3, 0.0, 0, 0.0, 1.0);
  for (int i = 0; i < 2 + uNoUnroll; i++) {
    float s = i == 0 ? -1.0 : 1.0;
    vec2 w = q - vec2(-0.05, s * 0.5);
    float t = clamp(w.x / 0.34, -1.0, 1.0);
    take(o, sdBox(w, vec2(0.34, 0.055)), 0.22 + 0.42 * sqrt(1.0 - t * t), abs(w.y) < 0.022 ? ${PROP_MATERIALS.iron} : ${PROP_MATERIALS.darkWood}, 0.3);
    take(o, sdSegment(q, vec2(0.72, s * 0.3), vec2(1.5, s * 0.2), 0.035), 0.42, ${PROP_MATERIALS.wood}, 0.6);
  }
  take(o, sdSegment(q, vec2(1.36, -0.22), vec2(1.36, 0.22), 0.03), 0.44, ${PROP_MATERIALS.wood}, 0.5);
  float sb = sdBox(q, vec2(0.75, 0.42));
  float k = floor((q.y + 0.42) / 0.12), fy = fract((q.y + 0.42) / 0.12);
  if (sb < 0.06) take(o, sb, 0.7, ${PROP_MATERIALS.darkWood}, 0.2);
  else {
    take(o, sb, 0.52, ${PROP_MATERIALS.wood}, hash12(vec2(seed, k)));
    // frestas entre as tábuas do fundo (só onde a caixa é a peça de cima)
    if (o.mat == ${PROP_MATERIALS.wood} && o.h == 0.52) o.edge = min(sb - 0.06, min(fy, 1.0 - fy) * 0.12);
  }
  for (int i = 0; i < 3 + uNoUnroll; i++) {
    float fi = float(i);
    vec2 c = vec2(-0.42 + fi * 0.3, (hash12(vec2(seed, fi)) - 0.5) * 0.36);
    float rad = 0.19 - fi * 0.015;
    vec2 d = q - c;
    float ang = atan(d.y, d.x);
    float dd = length(d) * (1.0 + 0.07 * sin(ang * 3.0 + fi));
    float t = clamp(dd / rad, 0.0, 1.0);
    take(o, rad - dd, 0.58 + 0.3 * (1.0 - t * t), ${PROP_MATERIALS.cloth}, hash12(vec2(seed, fi + 9.0)));
  }
  return o;
}
`;

/** A chamada da forma de cada tipo já desenhado na placa (os outros tipos chegam na Tarefa 6). */
const SHAPE_CALL: Partial<Record<PropKind, string>> = {
  tree: "canopy(q, seed, 1.0, 2.1)",
  bush: "canopy(q, seed, 0.52, 0.75)",
  pine: "pine(q, seed)",
  boulder: "boulder(q, seed)",
  barrel: "barrel(q, seed)",
  cart: "cart(q, seed)",
  flowers: "flowers(q, seed)",
  palm: "palm(q, seed)",
  tallGrass: "tallGrass(q, seed)",
  stones: "stones(q, seed)",
  rubble: "rubble(q, seed)",
  log: "logShape(q, seed)",
  stump: "stump(q, seed)",
  mushrooms: "mushrooms(q, seed)",
  crate: "crate(q, seed)",
  crates: "crates(q, seed)",
  planks: "planks(q, seed)",
  table: "tableShape(q, seed)",
  shelf: "shelf(q, seed)",
  bed: "bed(q, seed)",
  well: "well(q, seed)",
  pillar: "pillar(q, seed)",
  statue: "statue(q, seed)",
  altar: "altar(q, seed)",
  tent: "tent(q, seed)",
  sacks: "sacks(q, seed)",
  bones: "bones(q, seed)",
  // 2.18 (B-28), lote A (propShapesNew.ts)
  rowboat: "rowboat(q, seed)",
  sailboat: "sailboat(q, seed)",
  wreckage: "wreckage(q, seed)",
  skeleton: "skeleton(q, seed)",
  sword: "sword(q, seed)",
  axe: "axe(q, seed)",
  spear: "spear(q, seed)",
  shield: "shield(q, seed)",
  arrows: "arrows(q, seed)",
  blood: "blood(q, seed)",
  // 2.18 (B-28), lote B
  campfireOut: "campfireOut(q, seed)",
  cartTipped: "cartTipped(q, seed)",
  barrelBroken: "barrelBroken(q, seed)",
  crateBroken: "crateBroken(q, seed)",
  fence: "fence(q, seed)",
  signpost: "signpost(q, seed)",
  bedroll: "bedroll(q, seed)",
  shackles: "shackles(q, seed)",
  cage: "cage(q, seed)",
  coins: "coins(q, seed)",
  pottery: "pottery(q, seed)",
  tapestry: "tapestry(q, seed)",
  // 2.19 (B-49), mobília de taverna (propShapesTavern.ts)
  counter: "counter(q, seed)",
  bench: "bench(q, seed)",
  stool: "stool(q, seed)",
  longTable: "longTable(q, seed)",
  roundTable: "roundTable(q, seed)",
  bottleShelf: "bottleShelf(q, seed)",
  aleCask: "aleCask(q, seed)",
  fireplace: "fireplace(q, seed)",
  kitchenStove: "kitchenStove(q, seed)",
  kitchenTable: "kitchenTable(q, seed)",
  tableware: "tableware(q, seed)",
  // 2.20 (B-68), deserto (propShapesDesert.ts)
  cactus: "cactus(q, seed)",
  dryBush: "dryBush(q, seed)",
  carcass: "carcass(q, seed)",
  // 2.20 (B-68), fazenda (propShapesFarm.ts)
  wheat: "wheat(q, seed)",
  corn: "corn(q, seed)",
  vegetables: "vegetables(q, seed)",
  haystack: "haystack(q, seed)",
  hayBales: "hayBales(q, seed)",
  trough: "trough(q, seed)",
  scarecrow: "scarecrow(q, seed)",
  // 2.20 (B-68), portões da cidade (propShapesGates.ts)
  marketStall: "marketStall(q, seed)",
  banner: "banner(q, seed)",
  weaponRack: "weaponRack(q, seed)",
  ballista: "ballista(q, seed)",
  pillory: "pillory(q, seed)",
  // 2.20 (B-68), cidade (propShapesCity.ts)
  fountain: "fountain(q, seed)",
  clothesline: "clothesline(q, seed)",
};

/** Tipos de cada lote da 2.18: só os programas deles levam as formas novas (os de antes compilam como antes). */
const LOT_A: ReadonlySet<PropKind> = new Set<PropKind>(["rowboat", "sailboat", "wreckage", "skeleton", "sword", "axe", "spear", "shield", "arrows", "blood"]);
const LOT_B: ReadonlySet<PropKind> = new Set<PropKind>([
  "campfireOut",
  "cartTipped",
  "barrelBroken",
  "crateBroken",
  "fence",
  "signpost",
  "bedroll",
  "shackles",
  "cage",
  "coins",
  "pottery",
  "tapestry",
]);
/** Mobília de taverna (B-49): o salão e as paredes e cozinha (cada lote só nos programas dele). */
const LOT_HALL: ReadonlySet<PropKind> = new Set<PropKind>(["counter", "bench", "stool", "longTable", "roundTable", "tableware"]);
const LOT_KITCHEN: ReadonlySet<PropKind> = new Set<PropKind>(["bottleShelf", "aleCask", "fireplace", "kitchenStove", "kitchenTable"]);
/** Deserto (B-68). */
const LOT_DESERT: ReadonlySet<PropKind> = new Set<PropKind>(["cactus", "dryBush", "carcass"]);
/** Fazenda (B-68). */
const LOT_FARM: ReadonlySet<PropKind> = new Set<PropKind>(["wheat", "corn", "vegetables", "haystack", "hayBales", "trough", "scarecrow"]);
/** Portões da cidade (B-68). */
const LOT_GATES: ReadonlySet<PropKind> = new Set<PropKind>(["marketStall", "banner", "weaponRack", "ballista", "pillory"]);
/** Cidade (B-68). */
const LOT_CITY: ReadonlySet<PropKind> = new Set<PropKind>(["fountain", "clothesline"]);
function newShapes(kind: PropKind): string {
  if (LOT_CITY.has(kind)) return PROP_SHAPE_HELPERS_2_18 + PROP_SHAPE_HELPERS_TAVERN + PROP_SHAPES_CITY;
  if (LOT_GATES.has(kind)) return PROP_SHAPE_HELPERS_2_18 + PROP_SHAPE_HELPERS_TAVERN + PROP_SHAPES_GATES;
  if (LOT_FARM.has(kind)) return PROP_SHAPE_HELPERS_2_18 + PROP_SHAPE_HELPERS_TAVERN + PROP_SHAPES_FARM;
  if (LOT_DESERT.has(kind)) return PROP_SHAPE_HELPERS_2_18 + PROP_SHAPES_DESERT;
  if (LOT_A.has(kind)) return PROP_SHAPE_HELPERS_2_18 + PROP_SHAPES_LOT_A;
  if (LOT_B.has(kind)) return PROP_SHAPE_HELPERS_2_18 + PROP_SHAPES_LOT_B;
  if (LOT_HALL.has(kind)) return PROP_SHAPE_HELPERS_2_18 + PROP_SHAPE_HELPERS_TAVERN + PROP_SHAPES_TAVERN_HALL;
  if (LOT_KITCHEN.has(kind)) return PROP_SHAPE_HELPERS_2_18 + PROP_SHAPE_HELPERS_TAVERN + PROP_SHAPES_TAVERN_KITCHEN;
  return "";
}

/**
 * Objetos em pé, desenhados um pouco de lado (LEAN, propShapesNew.ts): a altura do mais alto (casas) e a de onde o "de
 * lado" começa (o barco com vela sobe do convés). O preparo acha, para cada ponto do chão, a altura da coluna que está
 * em pé nele (a sombra sai do pé, não de onde a ponta aparece); o giro entra no preparo (cada giro é um lugar no atlas).
 */
const STANDING: Record<UprightKind, { top: number; base: number }> = {
  sailboat: { top: 1.25, base: 0.4 },
  signpost: { top: 1.0, base: 0 },
  fence: { top: 0.8, base: 0 },
  cage: { top: 0.95, base: 0 },
  pottery: { top: 0.6, base: 0 },
  coins: { top: 0.35, base: 0 },
  // 2.19 (B-49): o mais alto conta a louça, as garrafas e a chaminé
  counter: { top: 1.25, base: 0 },
  bench: { top: 0.47, base: 0 },
  stool: { top: 0.74, base: 0 },
  longTable: { top: 0.98, base: 0 },
  roundTable: { top: 0.96, base: 0 },
  bottleShelf: { top: 1.72, base: 0 },
  aleCask: { top: 0.75, base: 0 },
  fireplace: { top: 1.85, base: 0 },
  kitchenStove: { top: 1.85, base: 0 },
  kitchenTable: { top: 1.55, base: 0 },
  // em cima do tampo (o do balcão é o mais alto); a subida é contada do chão, como nos móveis
  tableware: { top: 1.3, base: 0 },
  // 2.20 (B-68)
  cactus: { top: 1.85, base: 0 },
  carcass: { top: 0.85, base: 0 },
  wheat: { top: 1, base: 0 },
  corn: { top: 1.6, base: 0 },
  haystack: { top: 1.35, base: 0 },
  hayBales: { top: 0.95, base: 0 },
  trough: { top: 0.55, base: 0 },
  scarecrow: { top: 1.8, base: 0 },
  marketStall: { top: 1.45, base: 0 },
  banner: { top: 2.6, base: 0 },
  weaponRack: { top: 1.95, base: 0 },
  ballista: { top: 0.95, base: 0 },
  pillory: { top: 1.65, base: 0 },
  fountain: { top: 1.9, base: 0 },
  clothesline: { top: 1.65, base: 0 },
};
/** Alturas procuradas por ponto no preparo dos tipos em pé. */
const STANDING_STEPS = 16;
/** Teste de tipo em pé no GLSL (`uprightKind(kind)`). */
const UPRIGHT_GLSL = `bool uprightKind(int kind) { return ${UPRIGHT_KINDS.map((kind) => `kind == ${PROP_KINDS.indexOf(kind)}`).join(" || ")}; }`;

/** Os que boiam: sobre a água balançam e fazem espuma em volta (propPass decide se estão na água). */
export const FLOATING_KINDS: ReadonlySet<PropKind> = new Set<PropKind>(["rowboat", "sailboat", "wreckage"]);

/** Tipos que a placa já sabe desenhar. */
export const SHAPED_KINDS: ReadonlySet<PropKind> = new Set(PROP_KINDS.filter((kind) => SHAPE_CALL[kind] !== undefined));

/** O que cada desenho do preparo escreve (o `uOutput` do programa). */
export const BAKE_SHAPE = 0;
export const BAKE_SLOPE = 1;

/**
 * Programa que assa a forma de um tipo num lugar do atlas (triângulo da tela inteira, com o viewport no lugar).
 *
 * A forma é chamada num lugar só, dentro de um laço (B-28): cada chamada a mais copiava a forma inteira no programa e a
 * primeira abertura demorava. O laço lê o ponto, dois vizinhos (a inclinação) e, dentro da silhueta, 12 pontos em dois
 * anéis para o acabamento (B-28, `docs/design/objetos.md`, *Padrão de desenho*): a sombra de cantos (o que está mais
 * alto ao lado escurece o ponto; vai no canal B da inclinação) e o chanfro (perto da borda de cada parte a face vira
 * para fora, então a aresta do lado do sol acende). Custa só aqui, uma vez por objeto, nunca a cada quadro.
 *
 * Uma saída só, desenhada duas vezes: `uOutput` escolhe a textura (`BAKE_SHAPE` ou `BAKE_SLOPE`). Com as duas saídas
 * num desenho, o Direct3D montava o programa de novo no primeiro uso de cada tipo, com a tela parada (a causa do B-45,
 * em glKit.ts). A forma sai do primeiro ponto do laço, então o segundo desenho quase não custa.
 */
export function propBakeFragment(kind: PropKind): string {
  const call = SHAPE_CALL[kind] ?? "Hit(-1.0, 0.0, 0, 0.0, 1.0)";
  const standing = isUpright(kind) ? STANDING[kind] : undefined;
  // em pé: acabado o acabamento, o laço segue para a altura em pé (sem ele, para)
  const stop = standing ? "{ finishDone = true; continue; }" : "break;";
  const loop = 15 + (standing ? STANDING_STEPS : 0);
  const zOf = standing ? `${standing.top.toFixed(3)} * float(k - 15) / ${(STANDING_STEPS - 1).toFixed(1)}` : "0.0";
  return `#version 300 es
precision highp float;
${NO_UNROLL}
out vec4 outColor;
uniform int uOutput;     // 0 = forma, 1 = inclinação
uniform vec3 uSlot;      // canto (px do atlas) e lado do lugar
uniform float uReach;    // meia largura do lugar, em casas do objeto
uniform float uSeed;
${PROP_NOISE}
${SHAPES}
${newShapes(kind)}
Hit shapeAt(vec2 q) { float seed = uSeed; return ${call}; }
void main() {
  vec2 q = ((gl_FragCoord.xy - uSlot.xy) / uSlot.z * 2.0 - 1.0) * uReach;
  float step = uReach * 2.0 / uSlot.z;
  Hit o = none();
  float hx = 0.0, hy = 0.0, ex = 0.0, ey = 0.0, occlusion = 0.0, standing = 0.0;
  bool finishDone = false;
  for (int k = 0; k < ${loop} + uNoUnroll; k++) {
    if (finishDone && k < 15) continue;
    int ring = k - 3;
    float ringRadius = ring < 6 ? 0.045 : 0.12;
    float ringAngle = (float(ring % 6) + (ring < 6 ? 0.0 : 0.5)) / 6.0 * TAU;
    // em pé (k >= 15): o ponto da coluna deste pé na altura z aparece subindo na tela (uLeanVec), a partir da base
    float z = ${zOf};
    vec2 at = k >= 15 ? q + ${standing ? `uLeanVec * max(z - ${standing.base.toFixed(3)}, 0.0)` : "vec2(0.0)"} : k >= 3 ? q + vec2(cos(ringAngle), sin(ringAngle)) * ringRadius : q + (k == 1 ? vec2(step, 0.0) : k == 2 ? vec2(0.0, step) : vec2(0.0));
    Hit part = shapeAt(at);
    if (k >= 15) {
      // fora da silhueta não há pé (e o laço caro não roda no vazio em volta)
      if (o.sd <= 0.0) break;
      // achou o ponto dessa altura (um mais alto ali é outro ponto, com o pé em outro lugar)
      if (part.sd > 0.0 && abs(part.h - z) <= ${standing ? ((0.6 * standing.top) / (STANDING_STEPS - 1)).toFixed(4) : "0.0"}) standing = max(standing, part.h);
      continue;
    }
    if (k == 0) {
      o = part;
      // a forma só usa este ponto
      if (uOutput == ${BAKE_SHAPE}) break;
      // longe de tudo: só a distância importa
      if (o.sd < -0.3) ${stop}
    } else if (k == 1) { hx = part.h; ex = part.edge; }
    else if (k == 2) {
      hy = part.h; ey = part.edge;
      // fora da silhueta: sem acabamento (só a inclinação)
      if (o.sd <= 0.0) ${stop}
    } else {
      float rise = (part.sd > 0.0 ? part.h : 0.0) - o.h;
      occlusion += clamp(rise / ringRadius * 0.5, 0.0, 1.0) * (ring < 6 ? 1.0 : 0.6);
    }
  }
  if (uOutput == ${BAKE_SHAPE}) {
    outColor = vec4(clamp(0.5 + o.sd * 2.0, 0.0, 1.0), clamp(o.h / 4.0, 0.0, 1.0), clamp(o.edge * 4.0, 0.0, 1.0), (float(o.mat) * 16.0 + floor(clamp(o.tone, 0.0, 1.0) * 15.0 + 0.5)) / 255.0);
    return;
  }
  // degrau entre partes não vira parede (o contorno de dentro marca): a inclinação é limitada
  vec2 grad = vec2(hx - o.h, hy - o.h) / step;
  grad *= min(1.0, 2.5 / max(length(grad), 1e-4));
  vec2 slope = -grad;
  float ao = 1.0;
  if (o.sd > 0.0) {
    vec2 towardInside = vec2(ex - o.edge, ey - o.edge);
    float bevel = o.edge < 0.25 && length(towardInside) > 1e-6 ? 1.0 - smoothstep(0.0, max(0.03, 2.5 * step), o.edge) : 0.0;
    if (o.mat == M_PAINT) bevel *= paintInk(o.tone);
    slope += -normalize(towardInside + 1e-9) * 2.0 * bevel;
    ao = clamp(1.0 - 1.5 * clamp(occlusion / 9.6, 0.0, 1.0), 0.3, 1.0);
  }
  vec3 n = normalize(vec3(slope, 1.0));
  // A: nos em pé, a altura da coluna em pé neste ponto do chão (/ 4), para o mapa de alturas; nos outros, 1
  outColor = vec4(n.xy * 0.5 + 0.5, ao, ${standing ? "clamp(standing / 4.0, 0.0, 1.0)" : "1.0"});
}
`;
}

/**
 * Meia largura do lugar de cada tipo (na ordem de `PROP_KINDS`): na troca de resolução a forma velha e a nova saem no
 * mesmo desenho (B-46), então o alcance vem do tipo, não da resolução atual.
 */
const SLOT_REACH_GLSL = `const float SLOT_REACHES[${PROP_KINDS.length}] = float[${PROP_KINDS.length}](${PROP_KINDS.map((kind) => SLOT_REACH[slotClassOf(kind)].toFixed(7)).join(", ")});`;

/** Retângulo por objeto, instanciado: canto (atributo 0) e as 3 vec4 da `propRow` (atributos 1 a 3). */
export const PROP_DRAW_VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aPlace;   // col, row, tamanho, giro (rad)
layout(location = 2) in vec4 aKind;    // tipo, semente, base, 1 = transparente / 2 = boiando
layout(location = 3) in vec4 aSlot;    // camada, x, y, lado
uniform vec4 uMapGrid;
uniform vec3 uStage;
uniform vec2 uScreen;
uniform float uExtents[${PROP_KINDS.length}];
out vec2 vLocal;
out vec2 vWorld;
flat out vec4 vPlace;
flat out vec4 vKind;
flat out vec4 vSlot;
flat out float vReach;
${SLOT_REACH_GLSL}
void main() {
  float reach = uExtents[int(aKind.x + 0.5)];
  vec2 local = aCorner * reach;
  float c = cos(aPlace.w), s = sin(aPlace.w);
  vec2 world = aPlace.xy + mat2(c, s, -s, c) * local * aPlace.z;
  vec2 screen = (world * uMapGrid.z + uMapGrid.xy) * uStage.z + uStage.xy;
  gl_Position = vec4(screen.x / uScreen.x * 2.0 - 1.0, 1.0 - screen.y / uScreen.y * 2.0, 0.0, 1.0);
  vLocal = local;
  vWorld = world;
  vPlace = aPlace;
  vKind = aKind;
  vSlot = aSlot;
  vReach = SLOT_REACHES[int(aKind.x + 0.5)];
}
`;

/** Lista dos alcances por tipo (na ordem de `PROP_KINDS`), para o uniform `uExtents`. */
export const PROP_EXTENTS = new Float32Array(PROP_KINDS.map((kind) => PROP_EXTENT[kind]));

const KIND_INDEX = (kind: PropKind) => PROP_KINDS.indexOf(kind);

/** Vento nas plantas: quanto a leitura da forma anda (a copa inteira; no pinheiro e na palmeira, mais na ponta). */
const SWAY_AMOUNT: Partial<Record<PropKind, string>> = {
  tree: "0.07",
  bush: "0.04",
  pine: "0.1 * clamp(1.0 - length(q) / 1.2, 0.0, 1.0)",
  palm: "0.08 * clamp(length(q) / 1.2, 0.0, 1.0)",
  tallGrass: "0.12 * clamp(length(q) / 0.8, 0.0, 1.0)",
  flowers: "0.03",
  // a faixa inteira, pouco: as vizinhas se encostam e a emenda não pode abrir
  wheat: "0.035",
  corn: "0.035",
};

/** Plantas que balançam com o vento (o chão pede quadros com elas na cena). */
export const SWAYING_KINDS: ReadonlySet<PropKind> = new Set(PROP_KINDS.filter((kind) => SWAY_AMOUNT[kind] !== undefined));

const PLANT_SWAY = [...SWAYING_KINDS].map((kind) => `  if (kind == ${KIND_INDEX(kind)}) q -= sway * ${SWAY_AMOUNT[kind]};`).join("\n");

export const PROP_DRAW_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2DArray;
${NO_UNROLL}
in vec2 vLocal;
in vec2 vWorld;
flat in vec4 vPlace;
flat in vec4 vKind;
flat in vec4 vSlot;
flat in float vReach;   // meia largura do lugar no atlas (casas do objeto), igual em toda resolução
out vec4 outColor;
uniform vec4 uMapGrid;
uniform vec3 uStage;
uniform vec2 uScreen;
uniform vec2 uCanvas;
uniform sampler2DArray uShape, uSlope;
uniform float uAtlas;      // lado do atlas (px)
uniform sampler2D uLeaves, uStone, uDirt;
// detalhe de foto (propDetails.ts): RG = relevo, B = claro/escuro em volta de 0,5, A = ferrugem; uDetailOn 0 = ainda sem
uniform sampler2D uWoodLight, uWoodDark, uIronTex, uClayTex, uStrawTex;
uniform int uDetailOn;
uniform int uContact;       // 1 = desenha a sombra de contato (camada de baixo dos tokens)
uniform vec3 uLightDir;
uniform float uLightAmount, uAmbientLum, uSunLum;
uniform float uTime, uWind;
uniform vec2 uWindDir;
${PROP_NOISE}
${PROP_MATERIAL_GLSL}
const vec3 INK = vec3(0.03, 0.025, 0.02);
${UPRIGHT_GLSL}

/** Pixels do aparelho por casa do mapa. */
float devicePerCell() { return uMapGrid.z * uStage.z * (uCanvas.x / uScreen.x); }
/** Aquarela com o nível de detalhe pelo tamanho do pixel (leitura sem derivada: dentro de condicional não pode). */
vec3 art(sampler2D image, vec2 uv, float uvPerCell) {
  float texels = float(textureSize(image, 0).x) * uvPerCell / devicePerCell();
  return textureLod(image, uv, max(0.0, log2(max(texels, 1e-6)))).rgb;
}
/** Luz da face relativa ao chão plano (1 no plano), a mesma das paredes. */
float relativeShade(vec3 n) {
  float flatLit = max(uLightDir.z, 0.35);
  float flatLight = uAmbientLum + uSunLum * 0.8;
  float shade = (uAmbientLum + uSunLum * 0.8 * max(dot(n, uLightDir), 0.0) / flatLit) / max(flatLight, 0.001);
  return clamp(mix(1.0, shade, max(uLightAmount, 0.5)), 0.3, 1.6);
}
/** Ponto do atlas para a coordenada do objeto (dentro do lugar, com meio ponto de folga). */
vec3 atlasAt(vec2 q) {
  float reach = vReach;
  vec2 inside = clamp((q / reach * 0.5 + 0.5) * vSlot.w, vec2(0.5), vec2(vSlot.w - 0.5));
  return vec3((vSlot.yz + inside) / uAtlas, vSlot.x);
}
/** Vento: inclina para o lado do vento e oscila; a rajada atravessa o mapa (a conta do teste). */
vec2 swayAt(vec2 pos, float seed) {
  float ph = seed * 0.37 - dot(pos, uWindDir) * 0.35;
  float g = sin(uTime * 1.1 + ph) * 0.6 + sin(uTime * 2.3 + ph * 1.7) * 0.3 + sin(uTime * 4.1 + ph * 2.9) * 0.1;
  return uWindDir * uWind * (0.45 + 0.55 * g);
}

// Veio da madeira no espaço do objeto: 0 = em x (os tipos da 2.18), 1 = em y (as tábuas dos tipos de antes), 2 = barril
// (tampa em y, aduelas para fora), 3 = em pé (placa, cerca, gaiola: a madeira escura dos postes em y, as tábuas em x).
// A foto tem o veio em x; "trocado" = ler a foto com x e y trocados.
int grainMode(int kind) {
  if (kind == ${KIND_INDEX("barrel")}) return 2;
  if (kind == ${KIND_INDEX("signpost")} || kind == ${KIND_INDEX("fence")} || kind == ${KIND_INDEX("cage")}) return 3;
  return kind >= ${KIND_INDEX("rowboat")} ? 0 : 1;
}
bool grainSwapped(int kind, vec2 q, int mat) { int mode = grainMode(kind); return mode == 1 || (mode == 2 && length(q) < 0.285) || (mode == 3 && mat == M_DARK); }
vec2 grainCoord(int kind, vec2 q, int mat) {
  if (grainMode(kind) == 2 && length(q) >= 0.285) return vec2(length(q) * 3.0, atan(q.y, q.x) * 2.0);
  return grainSwapped(kind, q, mat) ? vec2(q.y, q.x) : q;
}
// Nível de detalhe da foto pelo tamanho do pixel (leitura sem derivada: dentro de condicional, o Direct3D lia as cinco
// fotos em todo ponto). uvPerLocal = quanto a coordenada da foto anda por casa do objeto.
float detailLod(float uvPerLocal) { return max(0.0, log2(max(float(textureSize(uWoodLight, 0).x) * uvPerLocal / (devicePerCell() * vPlace.z), 1e-6))); }
vec2 detailShift(float seed) { return vec2(hash12(vec2(seed, 41.0)), hash12(vec2(seed, 42.0))); }
// Detalhe de foto: xy = relevo no espaço do objeto, z = fator de claro/escuro (1 = sem mudança).
vec3 detailAt(int mat, int kind, float tone, vec2 q, float seed) {
  if (uDetailOn == 0) return vec3(0.0, 0.0, 1.0);
  vec2 shift = detailShift(seed);
  vec4 photo; float bump, contrast; bool swapped = false;
  if (mat == M_WOOD || mat == M_DARK) {
    vec2 woodUv = grainCoord(kind, q, mat) * vec2(0.9, 1.4) + shift;
    if (mat == M_WOOD) photo = textureLod(uWoodLight, woodUv, detailLod(1.4)); else photo = textureLod(uWoodDark, woodUv, detailLod(1.4));
    bump = grainMode(kind) == 2 && length(q) >= 0.285 ? 0.0 : 0.55; contrast = 1.1; swapped = grainSwapped(kind, q, mat);
  } else if (mat == M_IRON || (mat == M_PAINT && paintLevel(tone) == 12)) {
    photo = textureLod(uIronTex, q * 1.6 + shift, detailLod(1.6)); bump = 0.5; contrast = 0.8;
  } else if (mat == M_PAINT && paintLevel(tone) == 7) {
    photo = textureLod(uClayTex, q * 2.4 + shift, detailLod(2.4)); bump = 0.4; contrast = 1.2;
  } else if (mat == M_CLOTH && tone > 0.93) {
    float c = cos(seed), s = sin(seed);
    photo = textureLod(uStrawTex, vec2(c * q.x + s * q.y, -s * q.x + c * q.y) * 4.0 + shift, detailLod(4.0)); bump = 0.5; contrast = 0.8;
  } else return vec3(0.0, 0.0, 1.0);
  vec2 relief = (photo.rg * 2.0 - 1.0) * bump;
  if (swapped) relief = relief.yx;
  return vec3(relief, max(0.2, 1.0 + (photo.b * 2.0 - 1.0) * contrast));
}

vec3 albedo(int mat, int kind, float tone, vec2 q, vec2 world, float seed, vec3 n, float edge) {
  if (mat == ${PROP_MATERIALS.leaves}) {
    vec3 w = art(uLeaves, world * 0.22, 0.22);
    vec3 tint = mix(vec3(0.72, 0.92, 0.58), vec3(1.05, 1.0, 0.66), hash12(vec2(seed, 1.0)));
    float leaves = vnoise(q * 46.0 + seed) * 0.6 + vnoise(q * 95.0 - seed) * 0.4;
    vec3 c = w * tint * (0.78 + 0.36 * tone) * (0.8 + 0.4 * leaves);
    // a beira de cada bola escurece; a bola inteira clareia de leve quando o vento vira a folha
    c *= mix(0.55, 1.0, smoothstep(0.0, 0.07, edge));
    float flick = hash12(vec2(tone * 97.0 + seed, floor(uTime * 2.0 + tone * 31.0)));
    return c * (1.0 + (uWind > 0.0 && flick > 0.93 ? 0.16 : 0.0));
  }
  if (mat == ${PROP_MATERIALS.needles}) {
    float r = length(q);
    vec2 dir = r > 0.0 ? q / r : vec2(1.0, 0.0);
    float needles = vnoise(dir * 40.0 + vec2(r * 3.0, seed));
    float fine = vnoise(dir * 110.0 + vec2(r * 10.0, seed * 2.0));
    vec3 w = art(uLeaves, world * 0.3, 0.3);
    vec3 c = w * vec3(0.46, 0.7, 0.62) * (0.7 + 0.45 * (needles * 0.6 + fine * 0.4)) * (0.82 + 0.3 * tone);
    // pontas dos galhos mais claras, o fundo de cada andar mais escuro
    return c * mix(0.62, 1.18, clamp(1.0 - edge / 0.22, 0.0, 1.0));
  }
  if (mat == ${PROP_MATERIALS.stone}) {
    vec3 w = art(uStone, world * 0.35, 0.35);
    vec3 c = w * vec3(0.8, 0.77, 0.72) * (0.84 + 0.24 * tone) * (0.85 + 0.3 * fbm(q * 9.0 + seed));
    float moss = smoothstep(0.55, 0.7, fbm(q * 4.0 + seed)) * smoothstep(0.75, 0.95, n.z);
    return mix(c, art(uLeaves, world * 0.5, 0.5) * vec3(0.75, 0.9, 0.55), moss * 0.85);
  }
  if (mat == ${PROP_MATERIALS.wood} || mat == ${PROP_MATERIALS.darkWood}) {
    // o veio corre ao longo da tábua (grainCoord); com a foto, o veio desenhado fica só como variação larga
    vec2 grainUv = grainCoord(kind, q, mat);
    float grain = vnoise(vec2(grainUv.x * 3.0, grainUv.y * 70.0)) * 0.6 + vnoise(vec2(grainUv.x * 9.0, grainUv.y * 180.0)) * 0.4;
    if (uDetailOn == 1) grain = mix(0.5, grain, 0.35);
    vec3 base = mat == ${PROP_MATERIALS.wood} ? vec3(0.52, 0.36, 0.21) : vec3(0.36, 0.25, 0.15);
    vec3 w = art(uDirt, world * 0.6, 0.6);
    return base * (0.75 + 0.35 * tone) * (0.78 + 0.32 * grain) * (0.7 + 0.5 * w);
  }
  if (mat == M_IRON) {
    vec3 iron = vec3(0.24, 0.24, 0.26) * (0.85 + 0.3 * vnoise(q * 40.0));
    if (uDetailOn == 0) return iron;
    // ferrugem onde a foto é alaranjada (A = quanto o vermelho passa do azul)
    float rust = smoothstep(0.55, 0.8, textureLod(uIronTex, q * 1.6 + detailShift(seed), detailLod(1.6)).a);
    return mix(iron, vec3(0.42, 0.22, 0.11), rust * 0.75);
  }
  if (mat == M_CLOTH) {
    // palha (tom alto) com foto: sem a trama de tecido, a foto dá as fibras
    float weave = uDetailOn == 1 && tone > 0.93 ? 0.6 : abs(sin(q.x * 240.0)) * 0.5 + abs(sin(q.y * 240.0)) * 0.5;
    return mix(vec3(0.3, 0.24, 0.16), vec3(0.74, 0.64, 0.46), tone) * (0.85 + 0.15 * weave);
  }
  if (mat == M_GRASS) {
    float streak = vnoise(q * 30.0 + seed) * 0.6 + vnoise(q * 90.0) * 0.4;
    return art(uLeaves, world * 0.3, 0.3) * vec3(0.78, 1.0, 0.6) * (0.68 + 0.5 * tone) * (0.82 + 0.3 * streak);
  }
  if (mat == M_CUT) return art(uStone, world * 0.3, 0.3) * vec3(0.95, 0.92, 0.86) * (0.85 + 0.25 * tone) * (0.9 + 0.2 * fbm(q * 14.0 + seed));
  if (mat == M_BARK) {
    float streak = vnoise(vec2(q.x * 10.0, q.y * 55.0) + seed) * 0.65 + vnoise(q * 120.0) * 0.35;
    vec3 c = vec3(0.34, 0.23, 0.14) * (0.7 + 0.5 * streak) * (0.85 + 0.25 * tone);
    // madeira morta (tom acima de 0,9, o tronco caído): a casca acinzenta
    c = mix(c, vec3(0.42, 0.38, 0.33) * (0.7 + 0.5 * streak), smoothstep(0.9, 0.95, tone) * 0.65);
    float moss = smoothstep(0.6, 0.75, fbm(q * 5.0 + seed)) * smoothstep(0.8, 0.97, n.z);
    return mix(c, art(uLeaves, world * 0.5, 0.5) * vec3(0.75, 0.9, 0.55), moss * 0.8);
  }
  if (mat == M_RINGS) {
    float rings = 0.5 + 0.5 * sin(length(q) * 95.0 + vnoise(q * 6.0 + seed) * 5.0);
    return vec3(0.72, 0.56, 0.36) * (0.82 + 0.18 * rings) * (0.9 + 0.15 * vnoise(q * 50.0));
  }
  if (mat == M_BONE) {
    // osso velho: poros finos, manchas de terra, rachaduras finas e o de cima desbotado pelo sol
    vec3 c = vec3(0.86, 0.82, 0.7) * (0.82 + 0.22 * tone);
    c *= 0.84 + 0.2 * (vnoise(q * 140.0 + seed) * 0.5 + vnoise(q * 55.0 + seed) * 0.5);
    c = mix(c, c * vec3(0.62, 0.52, 0.38), smoothstep(0.45, 0.8, fbm(world * 1.7 + seed)) * 0.55);
    vec2 cell; vec3 v = voronoi(q * 9.0 + seed, cell);
    c *= 1.0 - (1.0 - smoothstep(0.0, 0.035, v.y)) * 0.35;
    return c * (0.85 + 0.2 * smoothstep(0.6, 1.0, n.z));
  }
  if (mat == M_BRICK) return vec3(0.6, 0.3, 0.2) * (0.78 + 0.35 * tone) * (0.85 + 0.25 * vnoise(q * 50.0 + seed));
  if (mat == M_WATER) {
    // tons altos (WATER_*, propShapesCity.ts): a espuma e a água clara do chafariz; os outros, a água escura do poço
    if (tone > 0.97) return vec3(0.96, 1.05, 1.06) * (0.86 + 0.2 * vnoise(q * 34.0 + seed));
    if (tone > 0.9) {
      float web = abs(fbm(q * 4.5 + seed) - fbm(q * 5.5 - seed));
      return mix(vec3(0.13, 0.33, 0.37), vec3(0.2, 0.45, 0.47), fbm(q * 2.2 + seed)) + vec3(0.2, 0.28, 0.27) * (1.0 - smoothstep(0.0, 0.035, web));
    }
    float ripple = vnoise(q * 16.0 + vec2(uTime * 0.25, uTime * 0.1)) * vnoise(q * 9.0 - vec2(uTime * 0.15, 0.0));
    float glint = smoothstep(0.42, 0.6, ripple);
    return vec3(0.04, 0.07, 0.09) + vec3(0.03, 0.06, 0.07) * (1.0 - length(q) * 2.0) + vec3(0.35, 0.45, 0.5) * glint * 0.35;
  }
  if (mat == M_FLAME) return vec3(1.0, 0.78, 0.35);
  return paintColor(tone, q, seed, edge);
}

void main() {
  int kind = int(vKind.x + 0.5);
  float seed = mod(vKind.y, 997.0) + 0.5;
  bool faded = abs(vKind.w - 1.0) < 0.5;
  bool floating = vKind.w > 1.5;
  vec2 q = vLocal;
  // vento só nas plantas: a copa inclina inteira; no pinheiro, o meio (a ponta) anda mais que as pontas dos galhos
  float c = cos(vPlace.w), s = sin(vPlace.w);
  vec2 sway = faded ? vec2(0.0) : mat2(c, -s, s, c) * swayAt(vPlace.xy, seed) / vPlace.z;
${PLANT_SWAY}
  // na água (B-28): gira um pouco e sobe e desce de lado, cada barco no seu ritmo (a conta da página de teste)
  if (floating) {
    float phase = seed * 0.7;
    float roll = sin(uTime * 0.9 + phase) * 0.03 + sin(uTime * 1.7 + phase * 1.3) * 0.012;
    q = mat2(cos(roll), -sin(roll), sin(roll), cos(roll)) * q;
    q += vec2(sin(uTime * 0.6 + phase) * 0.01, sin(uTime * 1.2 + phase) * 0.012);
  }
  vec3 at = atlasAt(q);
  vec4 shape = textureLod(uShape, at, 0.0);
  float perLocal = devicePerCell() * vPlace.z;
  float sd = (shape.r - 0.5) / 2.0;
  float px = sd * perLocal;
  if (px < -1.0) {
    if (floating) {
      // espuma: um anel em volta do que boia, mexendo com a água (mais forte que na página: a água do app tem
      // reflexos brancos e o anel fino sumia neles)
      float away = -sd;
      float foam = (1.0 - smoothstep(0.0, 0.1, away)) * (0.55 + 0.45 * sin(away * 90.0 - uTime * 2.5 + vnoise(q * 12.0) * 4.0));
      if (uContact == 0 || foam <= 0.01) discard;
      outColor = vec4(vec3(0.85, 0.9, 0.9) * foam * 0.65, foam * 0.65);
      return;
    }
    // sombra de contato no chão (B-28): escurece em volta do pé, mais forte junto das peças altas. Fora as copas
    // (por cima dos tokens) e o objeto meio transparente.
    if (uContact == 0 || faded || kind == ${KIND_INDEX("tree")} || kind == ${KIND_INDEX("pine")} || kind == ${KIND_INDEX("palm")}) discard;
    // em pé, só o que está perto do chão encosta nele (o alto aparece no ar)
    float near = uprightKind(kind) ? clamp(1.0 - shape.g * 4.0 * 2.5, 0.0, 1.0) : clamp(0.2 + shape.g * 4.0 * 1.2, 0.0, 1.0);
    float contact = (1.0 - smoothstep(0.0, 0.12, -sd)) * near * 0.55;
    if (contact <= 0.004) discard;
    outColor = vec4(0.0, 0.0, 0.0, contact);
    return;
  }
  // material e tom sem filtro (o filtro misturaria dois materiais na divisa); distância, altura e borda com filtro
  vec4 exact = texelFetch(uShape, ivec3(at.xy * uAtlas, int(at.z + 0.5)), 0);
  float edge = shape.b / 4.0;
  float packed = floor(exact.a * 255.0 + 0.5);
  int mat = int(floor(packed / 16.0));
  float tone = mod(packed, 16.0) / 15.0;
  vec4 slopeAo = textureLod(uSlope, at, 0.0);
  vec2 slope = slopeAo.rg * 2.0 - 1.0;
  vec3 detail = detailAt(mat, kind, tone, q, seed);
  // relevo da foto somado à inclinação assada (subida por casa, antes de girar o objeto)
  vec2 rise = slope / max(0.2, sqrt(max(0.0, 1.0 - dot(slope, slope)))) + detail.xy;
  vec3 n = normalize(vec3(mat2(c, s, -s, c) * rise, 1.0));
  vec3 color = albedo(mat, kind, tone, q, vWorld, seed, n, edge) * detail.z;
  // contorno: borda de fora e a da parte de cima, com largura fixa em pixels do aparelho (o sangue quase sem traço)
  float inkWidth = 1.15 * (uCanvas.x / uScreen.x);
  float outer = 1.0 - smoothstep(inkWidth * 0.55, inkWidth * 1.25, px);
  float inner = shape.b < 0.999 ? (1.0 - smoothstep(inkWidth * 0.4, inkWidth * 1.1, edge * perLocal)) * 0.55 : 0.0;
  float ink = max(outer, inner) * (mat == M_PAINT ? paintInk(tone) : 1.0);
  // plantação: hastes de 1 a 2 pixels de longe; com o traço inteiro o campo ficava preto, então ele entra ao aproximar
  if (kind == ${KIND_INDEX("wheat")} || kind == ${KIND_INDEX("corn")}) ink *= smoothstep(30.0, 110.0, perLocal);
  color = mix(color, color * 0.18 + INK, ink);
  // sombra de cantos assada (canal B da inclinação)
  color *= relativeShade(n) * mix(1.0, slopeAo.b, 0.75);
  // brilho: aço, ouro, cobre e sangue molhado devolvem o sol
  float gloss = mat == M_PAINT ? paintGloss(tone) : 0.0;
  if (gloss > 0.0) color += vec3(gloss * 0.9 * uSunLum * max(uLightAmount, 0.5)) * pow(max(dot(n, normalize(uLightDir + vec3(0.0, 0.0, 1.0))), 0.0), 40.0);
  float alpha = clamp(px + 0.5, 0.0, 1.0) * (faded ? 0.45 : 1.0);
  outColor = vec4(color * alpha, alpha);
}
`;

/**
 * Altura de cada objeto no mapa de alturas (docs/design/sombras.md): o mesmo retângulo do desenho, só dentro da
 * silhueta (com o vento das plantas), altura × tamanho / 4 no canal R, pela maior. No canal A, onde o objeto começa
 * (/ 4, pela menor): no chão, menos a copa (uCanopyBottom > 0), que começa acima das tochas baixas, fora o tronco. No
 * G, onde começa a copa daquele ponto, tronco incluído (/ 4, pela maior): a tocha abaixo dela ilumina o ponto como chão.
 */
export const PROP_HEIGHT_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2DArray;
${NO_UNROLL}
in vec2 vLocal;
flat in vec4 vPlace;
flat in vec4 vKind;
flat in vec4 vSlot;
flat in float vReach;   // meia largura do lugar no atlas (casas do objeto), igual em toda resolução
out vec4 outColor;
uniform sampler2DArray uShape, uSlope;
uniform float uAtlas;
uniform float uTime, uWind;
uniform vec2 uWindDir;
uniform float uCanopyBottom;
${HEIGHT_CODE}
${UPRIGHT_GLSL}
vec3 atlasAt(vec2 q) {
  float reach = vReach;
  vec2 inside = clamp((q / reach * 0.5 + 0.5) * vSlot.w, vec2(0.5), vec2(vSlot.w - 0.5));
  return vec3((vSlot.yz + inside) / uAtlas, vSlot.x);
}
vec2 swayAt(vec2 pos, float seed) {
  float ph = seed * 0.37 - dot(pos, uWindDir) * 0.35;
  float g = sin(uTime * 1.1 + ph) * 0.6 + sin(uTime * 2.3 + ph * 1.7) * 0.3 + sin(uTime * 4.1 + ph * 2.9) * 0.1;
  return uWindDir * uWind * (0.45 + 0.55 * g);
}
void main() {
  int kind = int(vKind.x + 0.5);
  vec2 q = vLocal;
  float c = cos(vPlace.w), s = sin(vPlace.w);
  vec2 sway = abs(vKind.w - 1.0) < 0.5 ? vec2(0.0) : mat2(c, -s, s, c) * swayAt(vPlace.xy, mod(vKind.y, 997.0) + 0.5) / vPlace.z;
${PLANT_SWAY}
  vec4 shape = textureLod(uShape, atlasAt(q), 0.0);
  if (shape.r < 0.5) discard;
  // alturas absolutas: a base é o chão do relevo embaixo do objeto (vKind.z); a forma guarda a altura em quartos de casa
  float base = vKind.z;
  // em pé: a altura da coluna que está em pé neste ponto (assada no A da inclinação), não a da ponta que aparece aqui
  float tall = (uprightKind(kind) ? textureLod(uSlope, atlasAt(q), 0.0).a : shape.g) * 4.0 * vPlace.z;
  bool canopy = uCanopyBottom > 0.0;
  float canopyStart = base + uCanopyBottom * max(vPlace.z, 1.0);
  outColor = vec4(encodeHeight(base + tall), canopy ? encodeHeight(canopyStart) : 0.0, 0.0, encodeHeight(canopy && length(vLocal) > 0.12 ? canopyStart : base));
}
`;
