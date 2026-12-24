import { decodeReliefPoint, RELIEF_FACE, RELIEF_GROUND, type ReliefChunks, type ReliefPoint } from "./relief";
import { chunkKey, decodeLayer, TERRAIN_CHUNK_SIDE, TERRAIN_FINE, type TerrainChunks } from "./terrain";
import { fieldScale, fineWaterTest } from "./water";

/**
 * Cachoeira (B-79, docs/design/cachoeira.md): onde a água pintada cai e o campo que a placa usa para desenhar. Conta
 * pura, sem tela: o mapa, a planta do MCP e o resumo da IA usam a mesma regra.
 *
 * Há queda num ponto da beira de cima de uma escarpa quando a água chega à beira por cima (REACH_ABOVE casas) e
 * continua embaixo, até passar o pé da face. Encosta suave não tem queda; quem diz se a borda é suave é o lado de
 * cima, como no desenho da rocha (`reliefFields`). A correnteza não entra na conta.
 */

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
/** Maior lado do campo, em pontos: uma beira enorme perde detalhe em vez de estourar a memória. */
export const FALL_FIELD_MAX_SIDE = 1024;
/** Até quantas casas da ponta da queda a lateral é medida (mais para dentro, vale este teto). */
const SIDE_REACH = 1.5;
/** Até quantas casas além da beira contada a queda acompanha a água de cima. */
const WET_REACH = 0.8;
/** Quanto a direção da queda toda pesa na da ponta (numa quina, a água não se abre em leque). */
const END_FLOW = 3;
/** Quanto (casas) a espuma do pé pode passar das pontas da queda. */
const FOAM_SPREAD = 1.6;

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
  /** A beira do penhasco em volta, com a da queda dentro: é dela que se mede a face, como na rocha. */
  rim: LipPoint[];
  /** A beira da queda mais o pouco de beira molhada dos lados: a água de cima cai até a margem. */
  wet: LipPoint[];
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

/** O ponto é beira de cima de uma escarpa? Se for, o nível e para onde ela desce. */
function cliffEdge(levelAt: (i: number, j: number) => ReliefPoint, i: number, j: number): { level: number; dx: number; dy: number } | null {
  const { level, soft } = levelAt(i, j);
  const isEdge = levelAt(i + 1, j).level < level || levelAt(i - 1, j).level < level || levelAt(i, j + 1).level < level || levelAt(i, j - 1).level < level;
  if (!isEdge || soft) return null;
  let sumX = 0;
  let sumY = 0;
  for (let y = -6; y <= 6; y++) {
    for (let x = -6; x <= 6; x++) {
      if (x * x + y * y > 36 || levelAt(i + x, j + y).level >= level) continue;
      sumX += x;
      sumY += y;
    }
  }
  const length = Math.hypot(sumX, sumY);
  return length < 1 ? null : { level, dx: sumX / length, dy: sumY / length };
}

/** A beira do penhasco que continua a da queda para os lados, no mesmo nível, até `reach` pontos. */
function rimAround(levelAt: (i: number, j: number) => ReliefPoint, lip: LipPoint[], reach: number): LipPoint[] {
  const rim = [...lip];
  const seen = new Set(lip.map((point) => `${point.i},${point.j}`));
  const left = Math.min(...lip.map((point) => point.i)) - reach;
  const right = Math.max(...lip.map((point) => point.i)) + reach;
  const top = Math.min(...lip.map((point) => point.j)) - reach;
  const bottom = Math.max(...lip.map((point) => point.j)) + reach;
  // a lista cresce enquanto é percorrida
  for (const point of rim) {
    const { level } = levelAt(point.i, point.j);
    for (let y = -1; y <= 1; y++) {
      for (let x = -1; x <= 1; x++) {
        const i = point.i + x;
        const j = point.j + y;
        const key = `${i},${j}`;
        if (seen.has(key) || i < left || i > right || j < top || j > bottom) continue;
        seen.add(key);
        const edge = cliffEdge(levelAt, i, j);
        if (edge && edge.level === level) rim.push({ i, j, dx: edge.dx, dy: edge.dy, drop: point.drop });
      }
    }
  }
  return rim;
}

/** Ponta da queda, em casas, com o lado de fora (unitário, atravessado à direção em que a água cai). */
interface LipEnd {
  x: number;
  y: number;
  outX: number;
  outY: number;
}

/** As pontas da beira: onde todos os vizinhos ficam de um lado só (um anel não tem ponta). */
function lipEnds(lip: LipPoint[], flow: [number, number]): LipEnd[] {
  const ends: LipEnd[] = [];
  for (const point of lip) {
    const near = lip.filter((other) => Math.hypot(other.i - point.i, other.j - point.j) <= TERRAIN_FINE);
    const dx = near.reduce((sum, other) => sum + other.dx, 0) / near.length + flow[0] * END_FLOW;
    const dy = near.reduce((sum, other) => sum + other.dy, 0) / near.length + flow[1] * END_FLOW;
    const length = Math.hypot(dx, dy);
    if (length < 0.1) continue;
    for (const turn of [1, -1]) {
      const outX = (-dy / length) * turn;
      const outY = (dx / length) * turn;
      if (near.some((other) => (other.i - point.i) * outX + (other.j - point.j) * outY > 0.01)) continue;
      const end = { x: point.i / TERRAIN_FINE, y: point.j / TERRAIN_FINE, outX, outY };
      if (!ends.some((other) => Math.hypot(other.x - end.x, other.y - end.y) < 1 && other.outX * outX + other.outY * outY > 0)) ends.push(end);
    }
  }
  return ends;
}

/** As quedas da cena. */
export function findWaterfalls(terrain: TerrainChunks, relief: ReliefChunks): Waterfall[] {
  if (Object.keys(relief).length === 0) return [];
  const levelAt = reliefReader(relief);
  const isWater = fineWaterTest(terrain);
  const lips = new Map<string, LipPoint>();
  const reach = Math.ceil(FIELD_BELOW * TERRAIN_FINE);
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
        if (!isWater(i, j)) continue;
        const edge = cliffEdge(levelAt, i, j);
        if (!edge) continue;
        const { level, dx, dy } = edge;
        const at = (step: number): [number, number] => [Math.round(i + dx * step), Math.round(j + dy * step)];
        let crosses = true;
        for (let step = 1; step <= above && crosses; step++) crosses = isWater(...at(-step)) && levelAt(...at(-step)).level >= level;
        for (let step = 1; step <= below && crosses; step++) crosses = isWater(...at(step));
        const drop = level - levelAt(...at(below)).level;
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
    const rim = rimAround(levelAt, lip, reach);
    const wet = rim.filter(
      (point) => isWater(point.i, point.j) && lip.some((lipPoint) => Math.hypot(point.i - lipPoint.i, point.j - lipPoint.j) <= WET_REACH * TERRAIN_FINE),
    );
    falls.push({
      lip,
      rim,
      wet,
      width,
      drop: Math.max(...lip.map((point) => point.drop)),
      col: (left + right) / 2 / TERRAIN_FINE,
      row: (top + bottom) / 2 / TERRAIN_FINE,
    });
  }
  return falls;
}

/**
 * O campo de uma queda para a placa (RGBA por ponto): distância até a beira em casas (negativa rio acima), força (0 a
 * 1), desnível e distância até a ponta da queda (positiva para dentro, no máximo SIDE_REACH).
 */
export interface FallField {
  col: number;
  row: number;
  cols: number;
  rows: number;
  width: number;
  height: number;
  /** Meia largura da beira, em casas. */
  halfWidth: number;
  /** Direção média da queda (menor que 1 numa beira curva, 0 num anel). */
  flow: [number, number];
  data: Float32Array;
}

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** O campo da queda. */
export function fallField(fall: Waterfall): FallField {
  const { lip, rim, wet } = fall;
  const mean = (axis: "dx" | "dy") => lip.reduce((sum, point) => sum + point[axis], 0) / lip.length;
  const flow: [number, number] = [mean("dx"), mean("dy")];
  const ends = lipEnds(wet, flow);
  const col = Math.floor(Math.min(...lip.map((point) => point.i)) / TERRAIN_FINE - FIELD_BELOW);
  const row = Math.floor(Math.min(...lip.map((point) => point.j)) / TERRAIN_FINE - FIELD_BELOW);
  const cols = Math.ceil(Math.max(...lip.map((point) => point.i)) / TERRAIN_FINE + FIELD_BELOW) - col;
  const rows = Math.ceil(Math.max(...lip.map((point) => point.j)) / TERRAIN_FINE + FIELD_BELOW) - row;
  const perCell = fieldScale({ col, row, cols, rows }, FIELD_PER_CELL, FALL_FIELD_MAX_SIDE);
  const width = Math.floor(cols * perCell);
  const height = Math.floor(rows * perCell);
  const cellX = (x: number) => col + ((x + 0.5) * cols) / width;
  const cellY = (y: number) => row + ((y + 0.5) * rows) / height;
  const distances = new Float32Array(width * height);
  const strengths = new Float32Array(width * height);
  const sides = new Float32Array(width * height);
  const data = new Float32Array(width * height * 4);
  // O ponto da beira mais perto de cada ponto do campo, até FIELD_BELOW casas (-1 = nenhum). Cada ponto da beira marca
  // só a vizinhança dele: o tempo não cresce com o tamanho da beira vezes o do campo.
  const nearestIn = (points: LipPoint[]) => {
    const index = new Int32Array(width * height).fill(-1);
    const squared = new Float32Array(width * height).fill(FIELD_BELOW * FIELD_BELOW);
    points.forEach((point, order) => {
      const pointX = point.i / TERRAIN_FINE;
      const pointY = point.j / TERRAIN_FINE;
      const top = Math.max(0, Math.floor((pointY - FIELD_BELOW - row) * perCell));
      const bottom = Math.min(height - 1, Math.ceil((pointY + FIELD_BELOW - row) * perCell));
      const left = Math.max(0, Math.floor((pointX - FIELD_BELOW - col) * perCell));
      const right = Math.min(width - 1, Math.ceil((pointX + FIELD_BELOW - col) * perCell));
      for (let y = top; y <= bottom; y++) {
        const awayY = cellY(y) - pointY;
        for (let x = left; x <= right; x++) {
          const awayX = cellX(x) - pointX;
          const away = awayX * awayX + awayY * awayY;
          const at = y * width + x;
          if (away >= squared[at]) continue;
          squared[at] = away;
          index[at] = order;
        }
      }
    });
    return { index, squared };
  };
  const nearRim = nearestIn(rim);
  const nearWet = nearestIn(wet);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      distances[index] = FIELD_BELOW;
      sides[index] = -FOAM_SPREAD;
      // longe da queda: força zero, não se desenha
      if (nearRim.index[index] < 0 || nearWet.index[index] < 0) continue;
      const edge = rim[nearRim.index[index]];
      const source = wet[nearWet.index[index]];
      const mapX = cellX(x);
      const mapY = cellY(y);
      const edgeDistance = Math.sqrt(nearRim.squared[index]);
      const sourceX = source.i / TERRAIN_FINE;
      const sourceY = source.j / TERRAIN_FINE;
      let side = SIDE_REACH;
      for (const end of ends) {
        if (Math.hypot(sourceX - end.x, sourceY - end.y) < SIDE_REACH) side = Math.min(side, (end.x - mapX) * end.outX + (end.y - mapY) * end.outY);
      }
      const forward = (mapX - edge.i / TERRAIN_FINE) * edge.dx + (mapY - edge.j / TERRAIN_FINE) * edge.dy;
      const reach =
        forward < 0
          ? 1 - smoothstep(FIELD_ABOVE * 0.6, FIELD_ABOVE, edgeDistance)
          : 1 - smoothstep(FIELD_BELOW * 0.7, FIELD_BELOW * 0.95, Math.sqrt(nearWet.squared[index]));
      distances[index] = forward < 0 ? -edgeDistance : edgeDistance;
      strengths[index] = reach * smoothstep(-FOAM_SPREAD, -FOAM_SPREAD * 0.5, side);
      sides[index] = side;
      data[index * 4 + 2] = source.drop;
    }
  }
  // tira os degraus da grade fina da beira (a direção da queda sai da inclinação deste campo)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let distance = 0;
      let strength = 0;
      let side = 0;
      let count = 0;
      for (let j = Math.max(0, y - 2); j <= Math.min(height - 1, y + 2); j++) {
        for (let i = Math.max(0, x - 2); i <= Math.min(width - 1, x + 2); i++) {
          distance += distances[j * width + i];
          strength += strengths[j * width + i];
          side += sides[j * width + i];
          count++;
        }
      }
      data[(y * width + x) * 4] = distance / count;
      data[(y * width + x) * 4 + 1] = strength / count;
      data[(y * width + x) * 4 + 3] = side / count;
    }
  }
  return { col, row, cols, rows, width, height, halfWidth: fall.width / 2, flow, data };
}
