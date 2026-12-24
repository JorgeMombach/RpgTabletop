/**
 * Onde há queda d'água (B-79, docs/design/cachoeira.md): a regra pura da página de teste, sem tela. Aprovado o
 * desenho, ela vai para `shared/src/waterfall.ts` com testes, e o mapa, a planta do MCP e o resumo da IA usam a mesma.
 *
 * Há queda num ponto da beira de cima de uma escarpa quando a água pintada chega à beira por cima (REACH_ABOVE casas)
 * e continua embaixo, até passar o pé da face. Encosta suave não tem queda.
 */
import {
  chunkKey,
  decodeLayer,
  decodeReliefPoint,
  fineWaterTest,
  RELIEF_FACE,
  RELIEF_GROUND,
  TERRAIN_CHUNK_SIDE,
  TERRAIN_FINE,
  type ReliefChunks,
  type ReliefPoint,
  type TerrainChunks,
} from "@rpg/shared";

/** Casas de água exigidas acima da beira: a sobra de pincel de um lago num buraco não vira queda. */
const REACH_ABOVE = 1;
/** Casas de água exigidas depois do pé da face. */
const REACH_BELOW = 0.35;
/** Beira mais curta que isto (casas) não vira queda. */
const SHORTEST_LIP = 0.75;
/** Até onde (casas) vai o campo da queda: rio acima da beira e espuma depois do pé. */
const FIELD_ABOVE = 1.5;
const FIELD_BELOW = 5;
/** Pontos do campo por casa (o detalhe fino é do shader). */
const FIELD_PER_CELL = 8;

export interface LipPoint {
  /** Ponto da grade fina (4 por casa). */
  i: number;
  j: number;
  /** Para onde a água cai (unitário). */
  dx: number;
  dy: number;
  /** Níveis entre a beira e o chão embaixo. */
  drop: number;
}

/** Uma queda: os pontos da beira que se tocam. */
export interface Waterfall {
  lip: LipPoint[];
  /** Maior desnível, em níveis. */
  drop: number;
  /** Largura da beira, em casas. */
  width: number;
  /** Meio da beira, em casas. */
  col: number;
  row: number;
}

/** Leitor do relevo que decodifica cada pedaço uma vez só. */
function reliefReader(chunks: ReliefChunks): (i: number, j: number) => ReliefPoint {
  const cache = new Map<string, Uint8Array | null>();
  return (i, j) => {
    const cx = Math.floor(i / TERRAIN_CHUNK_SIDE);
    const cy = Math.floor(j / TERRAIN_CHUNK_SIDE);
    const key = chunkKey(cx, cy);
    let bytes = cache.get(key);
    if (bytes === undefined) {
      bytes = chunks[key] ? decodeLayer(chunks[key]) : null;
      cache.set(key, bytes);
    }
    return decodeReliefPoint(bytes ? bytes[(j - cy * TERRAIN_CHUNK_SIDE) * TERRAIN_CHUNK_SIDE + (i - cx * TERRAIN_CHUNK_SIDE)] : RELIEF_GROUND);
  };
}

/** As quedas da cena. */
export function findWaterfalls(terrain: TerrainChunks, relief: ReliefChunks): Waterfall[] {
  if (Object.keys(relief).length === 0) return [];
  const levelAt = reliefReader(relief);
  const isWater = fineWaterTest(terrain);
  const lips = new Map<string, LipPoint>();
  const above = Math.round(REACH_ABOVE * TERRAIN_FINE);
  const below = Math.round((RELIEF_FACE.cliff + REACH_BELOW) * TERRAIN_FINE);
  // só pedaços com relevo e os vizinhos (um buraco tem a beira do lado de fora)
  const keys = new Set<string>();
  for (const key of Object.keys(relief)) {
    const [cx, cy] = key.split(",").map(Number);
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) keys.add(chunkKey(cx + x, cy + y));
  }
  for (const key of keys) {
    if (!terrain[key]) continue;
    const [cx, cy] = key.split(",").map(Number);
    for (let j = cy * TERRAIN_CHUNK_SIDE; j < (cy + 1) * TERRAIN_CHUNK_SIDE; j++) {
      for (let i = cx * TERRAIN_CHUNK_SIDE; i < (cx + 1) * TERRAIN_CHUNK_SIDE; i++) {
        const point = levelAt(i, j);
        const edge =
          levelAt(i + 1, j).level < point.level || levelAt(i - 1, j).level < point.level || levelAt(i, j + 1).level < point.level || levelAt(i, j - 1).level < point.level;
        if (!edge || point.soft || !isWater(i, j)) continue;
        let sumX = 0;
        let sumY = 0;
        for (let y = -6; y <= 6; y++) {
          for (let x = -6; x <= 6; x++) {
            if (x * x + y * y > 36 || levelAt(i + x, j + y).level >= point.level) continue;
            sumX += x;
            sumY += y;
          }
        }
        const length = Math.hypot(sumX, sumY);
        if (length < 1) continue;
        const dx = sumX / length;
        const dy = sumY / length;
        const at = (step: number): [number, number] => [Math.round(i + dx * step), Math.round(j + dy * step)];
        let crosses = true;
        for (let step = 1; step <= above && crosses; step++) crosses = isWater(...at(-step)) && levelAt(...at(-step)).level >= point.level;
        for (let step = 1; step <= below && crosses; step++) crosses = isWater(...at(step));
        const drop = point.level - levelAt(...at(below)).level;
        if (crosses && drop > 0) lips.set(`${i},${j}`, { i, j, dx, dy, drop });
      }
    }
  }
  const falls: Waterfall[] = [];
  const seen = new Set<string>();
  for (const start of lips.keys()) {
    if (seen.has(start)) continue;
    seen.add(start);
    const queue = [start];
    const lip: LipPoint[] = [];
    while (queue.length > 0) {
      const point = lips.get(queue.pop() ?? "");
      if (!point) continue;
      lip.push(point);
      for (let y = -2; y <= 2; y++) {
        for (let x = -2; x <= 2; x++) {
          const next = `${point.i + x},${point.j + y}`;
          if (!lips.has(next) || seen.has(next)) continue;
          seen.add(next);
          queue.push(next);
        }
      }
    }
    const left = Math.min(...lip.map((point) => point.i));
    const right = Math.max(...lip.map((point) => point.i));
    const top = Math.min(...lip.map((point) => point.j));
    const bottom = Math.max(...lip.map((point) => point.j));
    const width = (Math.hypot(right - left, bottom - top) + 1) / TERRAIN_FINE;
    if (width < SHORTEST_LIP) continue;
    falls.push({ lip, width, drop: Math.max(...lip.map((point) => point.drop)), col: (left + right) / 2 / TERRAIN_FINE, row: (top + bottom) / 2 / TERRAIN_FINE });
  }
  return falls;
}

/**
 * O campo de uma queda para a placa (RGBA por ponto): distância até a beira em casas (negativa rio acima), força (0 a
 * 1), desnível e meia largura.
 */
export interface FallField {
  col: number;
  row: number;
  cols: number;
  rows: number;
  width: number;
  height: number;
  /** Direção média da queda (menor que 1 numa beira curva, 0 num anel). */
  flow: [number, number];
  data: Float32Array;
}

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export function fallField(fall: Waterfall): FallField {
  const { lip } = fall;
  const col = Math.floor(Math.min(...lip.map((point) => point.i)) / TERRAIN_FINE - FIELD_BELOW);
  const row = Math.floor(Math.min(...lip.map((point) => point.j)) / TERRAIN_FINE - FIELD_BELOW);
  const cols = Math.ceil(Math.max(...lip.map((point) => point.i)) / TERRAIN_FINE + FIELD_BELOW) - col;
  const rows = Math.ceil(Math.max(...lip.map((point) => point.j)) / TERRAIN_FINE + FIELD_BELOW) - row;
  const width = cols * FIELD_PER_CELL;
  const height = rows * FIELD_PER_CELL;
  const distances = new Float32Array(width * height);
  const strengths = new Float32Array(width * height);
  const data = new Float32Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const mapX = col + (x + 0.5) / FIELD_PER_CELL;
      const mapY = row + (y + 0.5) / FIELD_PER_CELL;
      let nearest = lip[0];
      let best = Infinity;
      for (const point of lip) {
        const distance = Math.hypot(mapX - point.i / TERRAIN_FINE, mapY - point.j / TERRAIN_FINE);
        if (distance < best) {
          best = distance;
          nearest = point;
        }
      }
      const forward = (mapX - nearest.i / TERRAIN_FINE) * nearest.dx + (mapY - nearest.j / TERRAIN_FINE) * nearest.dy;
      const facing = best > 0 ? Math.abs(forward) / best : 1;
      // perto da beira qualquer lado vale; longe, só o que está na frente (a espuma não dá a volta nas pontas)
      const ahead = Math.max(smoothstep(0.62, 0.94, facing), 1 - smoothstep(0.2, 0.5, best));
      const reach = forward < 0 ? 1 - smoothstep(FIELD_ABOVE * 0.6, FIELD_ABOVE, best) : 1 - smoothstep(FIELD_BELOW * 0.7, FIELD_BELOW * 0.95, best);
      const index = y * width + x;
      distances[index] = forward < 0 ? -best : best;
      strengths[index] = ahead * reach;
      data[index * 4 + 2] = nearest.drop;
      data[index * 4 + 3] = fall.width / 2;
    }
  }
  // tira os degraus da grade fina da beira (a direção da queda sai da inclinação deste campo)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let distance = 0;
      let strength = 0;
      let count = 0;
      for (let j = Math.max(0, y - 2); j <= Math.min(height - 1, y + 2); j++) {
        for (let i = Math.max(0, x - 2); i <= Math.min(width - 1, x + 2); i++) {
          distance += distances[j * width + i];
          strength += strengths[j * width + i];
          count++;
        }
      }
      data[(y * width + x) * 4] = distance / count;
      data[(y * width + x) * 4 + 1] = strength / count;
    }
  }
  const mean = (axis: "dx" | "dy") => lip.reduce((sum, point) => sum + point[axis], 0) / lip.length;
  return { col, row, cols, rows, width, height, flow: [mean("dx"), mean("dy")], data };
}
