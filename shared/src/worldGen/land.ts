import type { Random } from "../sceneGen/random";
import { between, clamp, findGroups, noiseLayer, smooth, WORLD_COLS, WORLD_POINTS, WORLD_ROWS, type Point } from "./field";
import type { WorldAmount, WorldGenOptions, WorldShape } from "./options";

/** Um círculo do contorno: cada continente é um punhado deles, encostados, para não sair redondo. */
interface Lobe extends Point {
  continent: number;
  radius: number;
}

/** Centros longe uns dos outros: de 24 sorteados, fica o mais afastado dos que já existem. */
function spreadCenters(random: Random, count: number, marginX: number, marginY: number): Point[] {
  const centers: Point[] = [];
  for (let index = 0; index < count; index++) {
    let best: Point = { x: WORLD_COLS / 2, y: WORLD_ROWS / 2 };
    let bestDistance = -1;
    for (let attempt = 0; attempt < 24; attempt++) {
      const x = between(random, marginX, WORLD_COLS - marginX);
      const y = between(random, marginY, WORLD_ROWS - marginY);
      let nearest = 1e9;
      for (const center of centers) nearest = Math.min(nearest, (x - center.x) * (x - center.x) + (y - center.y) * (y - center.y) * 1.6);
      if (nearest > bestDistance) {
        bestDistance = nearest;
        best = { x, y };
      }
    }
    centers.push(best);
  }
  return centers;
}

/** Terras em volta de um mar: os cantos de um octógono (sem seno nem cosseno), com um deles aberto. */
const RING: readonly (readonly [number, number])[] = [
  [1, 0],
  [0.7, 0.72],
  [0, 1],
  [-0.7, 0.72],
  [-1, 0],
  [-0.7, -0.72],
  [0, -1],
  [0.7, -0.72],
];

function placeLobes(random: Random, shape: WorldShape): Lobe[] {
  const lobes: Lobe[] = [];
  const grow = (continent: number, center: Point, radius: number, count: number, spread: number) => {
    const own: Lobe[] = [{ continent, ...center, radius }];
    for (let index = 0; index < count; index++) {
      const base = random.pick(own);
      own.push({
        continent,
        x: clamp(base.x + between(random, -1, 1) * spread, 60, WORLD_COLS - 60),
        y: clamp(base.y + between(random, -1, 1) * spread * 0.85, 50, WORLD_ROWS - 50),
        radius: radius * between(random, 0.5, 0.85),
      });
    }
    lobes.push(...own);
  };
  if (shape === "single") {
    grow(0, { x: WORLD_COLS * between(random, 0.42, 0.58), y: WORLD_ROWS * between(random, 0.42, 0.58) }, 150, 6, 130);
    spreadCenters(random, 4, 60, 50).forEach((center, index) => grow(index + 1, center, 26, 1, 24));
  } else if (shape === "archipelago") {
    spreadCenters(random, random.int(13, 17), 60, 50).forEach((center, index) => grow(index, center, between(random, 30, 62), 2, 46));
  } else if (shape === "inland") {
    const gap = random.int(0, RING.length - 1);
    RING.forEach(([directionX, directionY], index) => {
      if (index === gap) return;
      const x = WORLD_COLS / 2 + directionX * 205 + between(random, -18, 18);
      const y = WORLD_ROWS / 2 + directionY * 125 + between(random, -12, 12);
      lobes.push({ continent: 0, x, y, radius: between(random, 72, 100) });
    });
  } else {
    const count = random.int(3, 4);
    spreadCenters(random, count, 120, 95).forEach((center, index) => grow(index, center, between(random, 76, 112), 4, 78));
    spreadCenters(random, 3, 70, 60).forEach((center, index) => grow(count + index, center, 24, 1, 22));
  }
  return lobes;
}

/** Quanto do mapa é terra: o nível do mar sai do próprio mundo, então a mesma opção dá a mesma parcela em toda semente. */
export const LAND_SHARE: Record<WorldShape, Record<WorldAmount, number>> = {
  continents: { low: 0.46, normal: 0.37, high: 0.27 },
  single: { low: 0.46, normal: 0.36, high: 0.26 },
  archipelago: { low: 0.33, normal: 0.24, high: 0.16 },
  inland: { low: 0.54, normal: 0.45, high: 0.34 },
};

/** Valor acima do qual fica a parcela `share` dos pontos: conta por faixas em vez de ordenar os 256 mil. */
function levelAbove(field: Float32Array, share: number): number {
  const bins = 65536;
  let lowest = field[0];
  let highest = field[0];
  for (const value of field) {
    if (value < lowest) lowest = value;
    if (value > highest) highest = value;
  }
  const step = (highest - lowest) / bins || 1;
  const counts = new Int32Array(bins);
  for (const value of field) counts[Math.min(bins - 1, Math.floor((value - lowest) / step))]++;
  let above = 0;
  let bin = bins - 1;
  while (bin > 0 && above + counts[bin] < field.length * share) above += counts[bin--];
  return lowest + bin * step;
}

/** Tira a poeira: ilhota de poucos pontos vira mar, e poça de mar dentro da terra vira terra. */
function dropSpecks(land: Uint8Array) {
  const { groupOf, groups } = findGroups(land, () => true);
  for (let at = 0; at < WORLD_POINTS; at++) {
    const group = groups[groupOf[at]];
    if (group.value === 1 && group.area < 26) land[at] = 0;
    if (group.value === 0 && !group.touchesEdge && group.area < 220) land[at] = 1;
  }
}

/** Onde é terra (1) e onde é mar (0). */
export function shapeLand(random: Random, { seed, shape, sea }: WorldGenOptions): Uint8Array {
  const lobes = placeLobes(random, shape);
  const warpX = noiseLayer(seed + 101, { octaves: 3, scale: 0.011 });
  const warpY = noiseLayer(seed + 101, { octaves: 3, scale: 0.011, shiftX: 900, shiftY: -700 });
  const rough = noiseLayer(seed + 202, { octaves: 6, scale: 0.021 });
  const inlets = noiseLayer(seed + 212, { octaves: 3, scale: 0.024 });
  const field = new Float32Array(WORLD_POINTS);
  // os círculos em listas de números: é a conta mais repetida do gerador (cada ponto olha todos)
  const lobeX = Float64Array.from(lobes, (lobe) => lobe.x);
  const lobeY = Float64Array.from(lobes, (lobe) => lobe.y);
  const lobeScale = Float64Array.from(lobes, (lobe) => 1 / (lobe.radius * lobe.radius));
  const lobeContinent = Int32Array.from(lobes, (lobe) => lobe.continent);
  /** O quadrado da distância ao círculo mais perto de cada continente, em raios. */
  const nearest = new Float64Array(lobes.reduce((most, lobe) => Math.max(most, lobe.continent + 1), 0));
  for (let y = 0; y < WORLD_ROWS; y++) {
    for (let x = 0; x < WORLD_COLS; x++) {
      const at = y * WORLD_COLS + x;
      const bentX = x + (warpX[at] - 0.5) * 120;
      const bentY = y + (warpY[at] - 0.5) * 120;
      nearest.fill(9);
      for (let index = 0; index < lobeX.length; index++) {
        const alongX = bentX - lobeX[index];
        const alongY = bentY - lobeY[index];
        const reach = (alongX * alongX + alongY * alongY) * lobeScale[index];
        if (reach < nearest[lobeContinent[index]]) nearest[lobeContinent[index]] = reach;
      }
      let first = -2;
      let second = -2;
      for (let continent = 0; continent < nearest.length; continent++) {
        const value = 1 - Math.sqrt(nearest[continent]);
        if (value > first) {
          second = first;
          first = value;
        } else if (value > second) second = value;
      }
      // onde dois continentes disputam o ponto, abre-se um estreito
      const strait = 0.7 * (1 - smooth(0, 0.32, first - second)) * smooth(-0.9, 0, second);
      // a borda do mapa afasta a terra, em distâncias que variam: com uma faixa igual, a costa saía reta ao longo dela
      const edge = Math.min(x, y, WORLD_COLS - 1 - x, WORLD_ROWS - 1 - y);
      const border = 1.5 * (1 - smooth(8, 62, edge + (inlets[at] - 0.5) * 95)) + 3 * (1 - smooth(3, 16, edge));
      field[at] = Math.max(first, -1.2) - strait - border + (rough[at] - 0.5) * 1.75;
    }
  }
  const level = levelAbove(field, LAND_SHARE[shape][sea]);
  const land = new Uint8Array(WORLD_POINTS);
  for (let at = 0; at < WORLD_POINTS; at++) land[at] = field[at] > level ? 1 : 0;
  dropSpecks(land);
  return land;
}
