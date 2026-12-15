import { paintFloor, type FloorChunks } from "../floor";
import { paintTerrain, type TerrainChunks } from "../terrain";
import type { GridPos, Wall } from "../types";
import { CellGrid } from "./grid";
import { GEN_CAPS, type Level } from "./options";
import { createRandom, type Random } from "./random";
import type { GeneratedScene } from "./scene";

/**
 * Masmorra (docs/design/gerador.md): salão principal (a área de luta), salas sem encostar umas nas outras, corredores
 * de 2 casas em L ligando tudo (árvore mínima + alguns laços), portas onde corredor e sala se encontram, piso de laje
 * e rocha escura em volta.
 */

/** Uma sala: canto de cima à esquerda e tamanho, em casas. */
interface Room {
  col: number;
  row: number;
  width: number;
  height: number;
}

/** Folga da moldura até o chão. */
const MARGIN = 2;
/** Casas de rocha entre duas salas, no mínimo. */
const ROOM_GAP = 2;
/** Salas além do salão, por tamanho da cena e nível de *Salas*. */
const ROOM_COUNTS: Record<"small" | "medium" | "large", readonly [number, number, number]> = {
  small: [4, 6, 8],
  medium: [7, 10, 13],
  large: [10, 14, 18],
};
/** Lado das salas (menor e maior), por nível de *Salas*. */
const ROOM_SIDES: readonly [number, number][] = [
  [5, 9],
  [4, 8],
  [4, 6],
];
const PLACE_ATTEMPTS = 200;
/** Tentativas com outra semente derivada, se a planta passar dos tetos. */
const PLAN_ATTEMPTS = 10;
/** Região de cada casa: 0 = rocha, 1..n = sala n, `CORRIDOR` = corredor. */
const ROCK = 0;
const CORRIDOR = -1;
/** Corredor encostado numa sala por mais que isto vira parede com uma porta de 2 casas no meio. */
const DOOR_MAX = 3;

export interface DungeonLevels {
  rooms: Level;
  clutter: Level;
}

export function generateDungeon(seed: number, size: "small" | "medium" | "large", cols: number, rows: number, levels: DungeonLevels): GeneratedScene {
  let plan = planDungeon(createRandom(seed), size, cols, rows, levels);
  for (let attempt = 1; attempt < PLAN_ATTEMPTS && plan.walls.length > GEN_CAPS.walls; attempt++) plan = planDungeon(createRandom(seed + attempt), size, cols, rows, levels);
  return plan;
}

function planDungeon(random: Random, size: "small" | "medium" | "large", cols: number, rows: number, levels: DungeonLevels): GeneratedScene {
  const rooms = placeRooms(random, size, cols, rows, levels.rooms);
  const regions = new Int16Array(cols * rows);
  const regionAt = (col: number, row: number) => (col < 0 || row < 0 || col >= cols || row >= rows ? ROCK : regions[row * cols + col]);
  rooms.forEach((room, index) => {
    for (let row = room.row; row < room.row + room.height; row++) for (let col = room.col; col < room.col + room.width; col++) regions[row * cols + col] = index + 1;
  });
  for (const [from, to] of connections(random, rooms)) carveCorridor(random, regions, cols, centerOf(rooms[from]), centerOf(rooms[to]));

  const walkable = new CellGrid(cols, rows);
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) walkable.set(col, row, regionAt(col, row) !== ROCK);
  const hall = rooms[0];
  const side = Math.min(hall.width, hall.height);
  const arena = { col: hall.col + Math.floor((hall.width - side) / 2), row: hall.row + Math.floor((hall.height - side) / 2), side };

  return {
    cols,
    rows,
    frameStyle: "stone",
    wallStyle: "stone",
    indoor: true,
    terrain: paintRock(random, cols, rows),
    floors: paintFlagstone(walkable),
    walls: buildWalls(regionAt, cols, rows),
    torches: [],
    props: [],
    walkable,
    arena,
  };
}

/** O salão principal primeiro (é a área de luta), depois as salas, sem encostar umas nas outras. */
function placeRooms(random: Random, size: "small" | "medium" | "large", cols: number, rows: number, roomsLevel: Level): Room[] {
  const hallSide = size === "small" ? 8 : random.int(10, 12);
  const rooms: Room[] = [
    {
      col: random.int(MARGIN, cols - MARGIN - hallSide),
      row: random.int(MARGIN, rows - MARGIN - hallSide),
      width: hallSide,
      height: hallSide,
    },
  ];
  const wanted = ROOM_COUNTS[size][roomsLevel];
  // Poucas salas são maiores; muitas, menores (senão não cabem).
  const [smallest, largest] = ROOM_SIDES[roomsLevel];
  const shrink = size === "small" ? 1 : 0;
  for (let attempt = 0; attempt < PLACE_ATTEMPTS && rooms.length < wanted + 1; attempt++) {
    const width = random.int(smallest, largest - shrink);
    const height = random.int(smallest, largest - shrink);
    const room = { col: random.int(MARGIN, cols - MARGIN - width), row: random.int(MARGIN, rows - MARGIN - height), width, height };
    const crowded = rooms.some(
      (other) =>
        room.col < other.col + other.width + ROOM_GAP &&
        other.col < room.col + room.width + ROOM_GAP &&
        room.row < other.row + other.height + ROOM_GAP &&
        other.row < room.row + room.height + ROOM_GAP,
    );
    if (!crowded) rooms.push(room);
  }
  return rooms;
}

function centerOf(room: Room): GridPos {
  return { col: room.col + Math.floor(room.width / 2), row: room.row + Math.floor(room.height / 2) };
}

/** Árvore mínima (Prim, distância em casas) e mais um laço a cada 4 salas, entre vizinhas próximas. */
function connections(random: Random, rooms: Room[]): [number, number][] {
  const centers = rooms.map(centerOf);
  const distance = (first: number, second: number) => Math.abs(centers[first].col - centers[second].col) + Math.abs(centers[first].row - centers[second].row);
  const linked = new Set<number>([0]);
  const pairs: [number, number][] = [];
  while (linked.size < rooms.length) {
    let best: [number, number] | null = null;
    for (const inside of linked)
      for (let outside = 0; outside < rooms.length; outside++) {
        if (linked.has(outside)) continue;
        if (!best || distance(inside, outside) < distance(best[0], best[1])) best = [inside, outside];
      }
    if (!best) break;
    pairs.push(best);
    linked.add(best[1]);
  }
  const loops = Math.floor(rooms.length / 4);
  for (let loop = 0; loop < loops; loop++) {
    const from = random.int(0, rooms.length - 1);
    const nearest = rooms
      .map((_, index) => index)
      .filter((index) => index !== from && !pairs.some(([first, second]) => (first === from && second === index) || (first === index && second === from)))
      .sort((first, second) => distance(from, first) - distance(from, second));
    if (nearest.length > 0) pairs.push([from, nearest[Math.min(1, nearest.length - 1)]]);
  }
  return pairs;
}

/** Corredor de 2 casas em L, de centro a centro; as casas de sala continuam da sala. */
function carveCorridor(random: Random, regions: Int16Array, cols: number, from: GridPos, to: GridPos) {
  const mark = (col: number, row: number) => {
    if (regions[row * cols + col] === ROCK) regions[row * cols + col] = CORRIDOR;
  };
  const horizontal = (row: number, fromCol: number, toCol: number) => {
    for (let col = Math.min(fromCol, toCol); col <= Math.max(fromCol, toCol) + 1; col++) {
      mark(col, row);
      mark(col, row + 1);
    }
  };
  const vertical = (col: number, fromRow: number, toRow: number) => {
    for (let row = Math.min(fromRow, toRow); row <= Math.max(fromRow, toRow) + 1; row++) {
      mark(col, row);
      mark(col + 1, row);
    }
  };
  if (random.chance(0.5)) {
    horizontal(from.row, from.col, to.col);
    vertical(to.col, from.row, to.row);
  } else {
    vertical(from.col, from.row, to.row);
    horizontal(to.row, from.col, to.col);
  }
}

/**
 * Paredes nas bordas entre regiões: chão com rocha vira parede; sala com corredor vira porta (ou, num encontro longo,
 * parede com uma porta de 2 casas no meio). Bordas iguais seguidas na mesma linha viram um segmento só.
 */
function buildWalls(regionAt: (col: number, row: number) => number, cols: number, rows: number): Omit<Wall, "id">[] {
  const walls: Omit<Wall, "id">[] = [];
  const edgeKind = (first: number, second: number): string | null => {
    if (first === second) return null;
    if (first === ROCK || second === ROCK) return "wall";
    return `link:${Math.min(first, second)},${Math.max(first, second)}`;
  };
  const emit = (kind: string, along: (offset: number) => GridPos, start: number, end: number) => {
    if (kind === "wall") {
      walls.push({ from: along(start), to: along(end) });
      return;
    }
    const length = end - start;
    if (length <= DOOR_MAX) {
      walls.push({ from: along(start), to: along(end), door: { open: false } });
      return;
    }
    const doorStart = start + Math.floor((length - 2) / 2);
    walls.push({ from: along(start), to: along(doorStart) });
    walls.push({ from: along(doorStart), to: along(doorStart + 2), door: { open: false } });
    walls.push({ from: along(doorStart + 2), to: along(end) });
  };
  const scanLine = (count: number, kindAt: (offset: number) => string | null, along: (offset: number) => GridPos) => {
    let runKind: string | null = null;
    let runStart = 0;
    for (let offset = 0; offset <= count; offset++) {
      const kind = offset < count ? kindAt(offset) : null;
      if (kind === runKind) continue;
      if (runKind) emit(runKind, along, runStart, offset);
      runKind = kind;
      runStart = offset;
    }
  };
  for (let row = 0; row <= rows; row++)
    scanLine(
      cols,
      (col) => edgeKind(regionAt(col, row - 1), regionAt(col, row)),
      (col) => ({ col, row }),
    );
  for (let col = 0; col <= cols; col++)
    scanLine(
      rows,
      (row) => edgeKind(regionAt(col - 1, row), regionAt(col, row)),
      (row) => ({ col, row }),
    );
  return walls;
}

/** Rocha escura na moldura inteira (nunca o couro da mesa), com manchas de pedra. */
function paintRock(random: Random, cols: number, rows: number): TerrainChunks {
  const terrain: TerrainChunks = {};
  const clip = { cols, rows };
  paintTerrain(terrain, { terrain: "dirtDark", radius: 1, strength: 1, points: [], rect: { from: { x: 0, y: 0 }, to: { x: cols, y: rows } } }, new Map(), clip);
  const patches = Math.round((cols * rows) / 40);
  for (let patch = 0; patch < patches; patch++)
    paintTerrain(terrain, { terrain: "stone", radius: random.int(2, 4), strength: 0.5, points: [random.next() * cols, random.next() * rows] }, new Map(), clip);
  return terrain;
}

/** Laje em todo o chão: uma passada retangular por trecho seguido de chão em cada linha. */
function paintFlagstone(walkable: CellGrid): FloorChunks {
  const floors: FloorChunks = {};
  const clip = { cols: walkable.cols, rows: walkable.rows };
  for (let row = 0; row < walkable.rows; row++) {
    let start: number | null = null;
    for (let col = 0; col <= walkable.cols; col++) {
      const open = walkable.get(col, row);
      if (open && start === null) start = col;
      if (!open && start !== null) {
        paintFloor(floors, { material: "flagstone", vertical: false, shape: { kind: "rect", from: { x: start, y: row }, to: { x: col, y: row + 1 } } }, [], "stone", clip);
        start = null;
      }
    }
  }
  return floors;
}
