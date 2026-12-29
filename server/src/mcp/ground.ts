import {
  chunkKey,
  decodeFloorPoint,
  decodeLayer,
  decodeReliefPoint,
  findWaterfalls,
  FLOOR_MATERIALS,
  RELIEF_GROUND,
  TERRAIN_CHUNK_CELLS,
  TERRAIN_CHUNK_SIDE,
  TERRAIN_FINE,
  TERRAINS,
  type StoreyContent,
  type Waterfall,
} from "@rpg/shared";

/** Área em casas inteiras. */
export interface CellArea {
  col: number;
  row: number;
  cols: number;
  rows: number;
}

/**
 * O chão de uma área, um valor por ponto da grade fina (`TERRAIN_FINE` por casa), linha a linha: base da planta e do
 * resumo que a IA recebe.
 */
export interface GroundSample {
  width: number;
  height: number;
  /** Peso de cada terreno (0 a 255), na ordem de `TERRAINS`; `null` = não aparece na área. */
  terrain: (Uint8Array | null)[];
  /** Índice do terreno que mais aparece no ponto, a partir de 1; 0 = nada pintado. */
  main: Uint8Array;
  /** Índice do piso em `FLOOR_MATERIALS`, a partir de 1; 0 = sem piso. */
  floor: Uint8Array;
  level: Int8Array;
  dune: Uint8Array;
}

/** Área máxima de quem não tem moldura (mapa por imagem ou mesa livre). */
const MAX_SIDE = 200;

/** A área da cena: a moldura ou, sem ela, o retângulo do que foi pintado e posto. */
export function sceneArea(content: StoreyContent): CellArea {
  const { frame } = content.map;
  if (frame) return { col: 0, row: 0, cols: frame.cols, rows: frame.rows };
  const cols: number[] = [];
  const rows: number[] = [];
  const include = (col: number, row: number) => {
    cols.push(col);
    rows.push(row);
  };
  for (const chunks of [content.terrain, content.relief, content.floors]) {
    for (const key of Object.keys(chunks ?? {})) {
      const [chunkCol, chunkRow] = key.split(",").map(Number);
      include(chunkCol * TERRAIN_CHUNK_CELLS, chunkRow * TERRAIN_CHUNK_CELLS);
      include((chunkCol + 1) * TERRAIN_CHUNK_CELLS, (chunkRow + 1) * TERRAIN_CHUNK_CELLS);
    }
  }
  for (const piece of [...content.props, ...content.houses, ...content.ships, ...content.torches]) include(piece.col, piece.row);
  for (const wall of content.walls) {
    include(wall.from.col, wall.from.row);
    include(wall.to.col, wall.to.row);
  }
  for (const point of [...content.bridges.flatMap(({ from, to }) => [from, to]), ...content.stairs.flatMap(({ points }) => points)]) include(point.x, point.y);
  for (const chest of content.chests) include(chest.col + 1, chest.row + 1);
  if (cols.length === 0) return { col: 0, row: 0, cols: 30, rows: 20 };
  const left = Math.floor(Math.min(...cols));
  const top = Math.floor(Math.min(...rows));
  const span = (last: number, first: number) => Math.min(MAX_SIDE, Math.max(1, Math.ceil(last) - first));
  return { col: left, row: top, cols: span(Math.max(...cols), left), rows: span(Math.max(...rows), top) };
}

/** As cachoeiras da área (B-79): a mesma regra do mapa. */
export function fallsIn(content: StoreyContent, area: CellArea): Waterfall[] {
  return findWaterfalls(content.terrain ?? {}, content.relief ?? {}).filter(
    ({ col, row }) => col >= area.col && row >= area.row && col <= area.col + area.cols && row <= area.row + area.rows,
  );
}

/** Copia um pedaço (32 × 32 pontos) para a amostra, só a parte que cai na área. */
function copyChunk(source: Uint8Array, target: Uint8Array, area: CellArea, width: number, height: number, chunkCol: number, chunkRow: number) {
  const left = chunkCol * TERRAIN_CHUNK_SIDE - area.col * TERRAIN_FINE;
  const top = chunkRow * TERRAIN_CHUNK_SIDE - area.row * TERRAIN_FINE;
  const from = Math.max(0, -left);
  const to = Math.min(TERRAIN_CHUNK_SIDE, width - left);
  if (to <= from) return;
  for (let line = Math.max(0, -top); line < Math.min(TERRAIN_CHUNK_SIDE, height - top); line++) {
    target.set(source.subarray(line * TERRAIN_CHUNK_SIDE + from, line * TERRAIN_CHUNK_SIDE + to), (top + line) * width + left + from);
  }
}

export function sampleGround(content: StoreyContent, area: CellArea): GroundSample {
  const width = area.cols * TERRAIN_FINE;
  const height = area.rows * TERRAIN_FINE;
  const size = width * height;
  const terrain: (Uint8Array | null)[] = TERRAINS.map(() => null);
  const floorBytes = new Uint8Array(size);
  const reliefBytes = new Uint8Array(size).fill(RELIEF_GROUND);
  const lastCol = Math.floor((area.col + area.cols - 1) / TERRAIN_CHUNK_CELLS);
  const lastRow = Math.floor((area.row + area.rows - 1) / TERRAIN_CHUNK_CELLS);
  for (let chunkRow = Math.floor(area.row / TERRAIN_CHUNK_CELLS); chunkRow <= lastRow; chunkRow++) {
    for (let chunkCol = Math.floor(area.col / TERRAIN_CHUNK_CELLS); chunkCol <= lastCol; chunkCol++) {
      const key = chunkKey(chunkCol, chunkRow);
      const place = (text: string | undefined, target: () => Uint8Array) => {
        const bytes = text ? decodeLayer(text) : null;
        if (bytes) copyChunk(bytes, target(), area, width, height, chunkCol, chunkRow);
      };
      TERRAINS.forEach((id, index) => place(content.terrain?.[key]?.[id], () => (terrain[index] ??= new Uint8Array(size))));
      place(content.floors?.[key], () => floorBytes);
      place(content.relief?.[key], () => reliefBytes);
    }
  }

  const main = new Uint8Array(size);
  const strongest = new Uint8Array(size);
  terrain.forEach((weights, index) => {
    if (!weights) return;
    for (let point = 0; point < size; point++) {
      if (weights[point] > strongest[point]) {
        strongest[point] = weights[point];
        main[point] = index + 1;
      }
    }
  });
  const floor = floorBytes.map((byte) => {
    const { material } = decodeFloorPoint(byte);
    return material ? FLOOR_MATERIALS.indexOf(material) + 1 : 0;
  });
  const level = new Int8Array(size);
  const dune = new Uint8Array(size);
  for (let point = 0; point < size; point++) {
    if (reliefBytes[point] === RELIEF_GROUND) continue;
    const relief = decodeReliefPoint(reliefBytes[point]);
    level[point] = relief.level;
    dune[point] = relief.dune;
  }
  return { width, height, terrain, main, floor, level, dune };
}
