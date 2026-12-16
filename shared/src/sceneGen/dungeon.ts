import { paintFloor, type FloorChunks } from "../floor";
import { snapSconce } from "../sconce";
import { paintTerrain, type TerrainChunks } from "../terrain";
import { PROP_DEFAULTS, type GridPos, type MapProp, type MapTorch, type PropKind, type Wall } from "../types";
import { propClearance, touchesWall } from "../wallClearance";
import { CellGrid } from "./grid";
import { GEN_CAPS, type Level } from "./options";
import { createRandom, type Random } from "./random";
import type { GeneratedScene, SceneDetail } from "./scene";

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

/** Mistura da semente para o sorteio da pintura do chão, separado do da planta. */
const PAINT_SEED_MIX = 0x5bd1e995;

export function generateDungeon(seed: number, size: "small" | "medium" | "large", cols: number, rows: number, levels: DungeonLevels, detail: SceneDetail): GeneratedScene {
  let plan = planDungeon(createRandom(seed), size, cols, rows, levels);
  for (let attempt = 1; attempt < PLAN_ATTEMPTS && plan.walls.length > GEN_CAPS.walls; attempt++) plan = planDungeon(createRandom(seed + attempt), size, cols, rows, levels);
  if (detail === "preview") return plan;
  // A pintura tem sorteio próprio: a prévia pula a parte mais cara (o pincel de terreno ponto a ponto, ~80 ms no
  // grande) e continua igual à cena criada em paredes, luzes e enfeites.
  return { ...plan, terrain: paintRock(createRandom((seed ^ PAINT_SEED_MIX) >>> 0), cols, rows), floors: paintFlagstone(plan.walkable) };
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
  const walls = buildWalls(regionAt, cols, rows);
  const placed = walls.map((wall, index): Wall => ({ ...wall, id: `gen${index}` }));
  const torches = lightDungeon(rooms, regionAt, placed, cols, rows);
  const props = decorateDungeon(random, rooms, regionAt, placed, walkable, arena, levels.clutter);

  return { cols, rows, frameStyle: "stone", wallStyle: "stone", indoor: true, terrain: {}, floors: {}, walls, torches, props, walkable, arena };
}

/** Centésimos de casa, como o servidor guarda. */
const cent = (value: number) => Math.round(value * 100) / 100 + 0;

/** Distância (casas) entre as arandelas de um corredor. */
const CORRIDOR_LIGHT_GAP = 5;

/**
 * Luz (docs/design/gerador.md): arandelas nas paredes, 1 nas salas pequenas (área < 40), 2 até 80, 3 acima; depois
 * os corredores, onde nenhuma luz de corredor chega a menos de `CORRIDOR_LIGHT_GAP` casas. No máximo `GEN_CAPS.torches`.
 */
function lightDungeon(rooms: Room[], regionAt: (col: number, row: number) => number, walls: Wall[], cols: number, rows: number): Omit<MapTorch, "id">[] {
  const torches: Omit<MapTorch, "id">[] = [];
  const tryAt = (pointer: { x: number; y: number }, minGap: number): boolean => {
    if (torches.length >= GEN_CAPS.torches) return false;
    const spot = snapSconce(pointer, walls);
    if (!spot || torches.some((torch) => Math.hypot(torch.col - spot.col, torch.row - spot.row) < minGap)) return false;
    torches.push({ col: spot.col, row: spot.row, style: "sconce", facing: spot.facing });
    return true;
  };
  for (const room of rooms) {
    const area = room.width * room.height;
    const wanted = area < 40 ? 1 : area <= 80 ? 2 : 3;
    // Meio de cada lado, 0,4 casa para dentro: em cima, embaixo, à esquerda, à direita.
    const middles = [
      { x: room.col + room.width / 2, y: room.row + 0.4 },
      { x: room.col + room.width / 2, y: room.row + room.height - 0.4 },
      { x: room.col + 0.4, y: room.row + room.height / 2 },
      { x: room.col + room.width - 0.4, y: room.row + room.height / 2 },
    ];
    let lit = 0;
    for (const middle of middles) if (lit < wanted && tryAt(middle, 2)) lit++;
  }
  // A luz das salas não passa as paredes: no corredor só conta a luz do próprio corredor. Se não couber no teto, as
  // arandelas do corredor se espaçam mais, até caberem todas (senão o último corredor ficaria no escuro).
  const roomTorches = torches.length;
  for (const gap of CORRIDOR_LIGHT_GAPS) {
    torches.length = roomTorches;
    if (lightCorridors(regionAt, cols, rows, gap, tryAt, () => torches.slice(roomTorches), () => torches.length >= GEN_CAPS.torches)) break;
  }
  return torches;
}

/** Espaçamentos (casas) tentados entre as arandelas de um corredor, do mais junto ao mais solto. */
const CORRIDOR_LIGHT_GAPS: readonly number[] = [CORRIDOR_LIGHT_GAP, 6, 7, 8, 10, 12];

/** Põe as arandelas dos corredores com o espaçamento dado; falso se o teto acabou antes. */
function lightCorridors(
  regionAt: (col: number, row: number) => number,
  cols: number,
  rows: number,
  gap: number,
  tryAt: (pointer: { x: number; y: number }, minGap: number) => boolean,
  corridorTorches: () => Omit<MapTorch, "id">[],
  full: () => boolean,
): boolean {
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      if (regionAt(col, row) !== CORRIDOR) continue;
      const center = { x: col + 0.5, y: row + 0.5 };
      if (corridorTorches().some((torch) => Math.hypot(torch.col - center.x, torch.row - center.y) < gap)) continue;
      const toRock = [
        { x: center.x, y: row + 0.1, rock: regionAt(col, row - 1) === ROCK },
        { x: center.x, y: row + 0.9, rock: regionAt(col, row + 1) === ROCK },
        { x: col + 0.1, y: center.y, rock: regionAt(col - 1, row) === ROCK },
        { x: col + 0.9, y: center.y, rock: regionAt(col + 1, row) === ROCK },
      ].find((side) => side.rock);
      if (toRock && !tryAt(toRock, 2) && full()) return false;
    }
  return true;
}

/** Enfeites soltos pelo chão das salas e corredores. */
const LOOSE_CLUTTER: readonly PropKind[] = ["bones", "rubble", "skeleton", "pottery", "coins", "barrelBroken", "crateBroken", "blood"];
/** Enfeites encostados na parede. */
const WALL_CLUTTER: readonly PropKind[] = ["shackles", "tapestry"];
/** Enfeites a cada 10 casas de chão, por nível de *Enfeites*. */
const CLUTTER_PER_TEN: readonly number[] = [0.5, 1, 2];
/** Variações de desenho de cada objeto (as mesmas do servidor e do client). */
const PROP_SEED_COUNT = 2 ** 16;
/** Folga (casas) entre um objeto e a linha de uma porta. */
const DOOR_CLEARANCE = 0.8;

/**
 * Pilares em pares nas salas grandes, um altar ou estátua numa sala, uma jaula noutra e enfeites pelo nível. Nada
 * fora do chão, em cima de parede ou porta, encavalado, nem tapando a visão na área de luta.
 */
function decorateDungeon(
  random: Random,
  rooms: Room[],
  regionAt: (col: number, row: number) => number,
  walls: Wall[],
  walkable: CellGrid,
  arena: { col: number; row: number; side: number },
  clutter: Level,
): Omit<MapProp, "id">[] {
  const props: Omit<MapProp, "id">[] = [];
  const doors = walls.filter((wall) => wall.door);
  const fits = (kind: PropKind, col: number, row: number, size: number): boolean => {
    if (props.length >= GEN_CAPS.props) return false;
    if (!walkable.get(Math.floor(col), Math.floor(row))) return false;
    if (touchesWall({ x: col, y: row }, propClearance(kind, size), walls)) return false;
    // `touchesWall` pula as portas; aqui a porta conta, então ela entra como parede comum.
    if (doors.some((door) => touchesWall({ x: col, y: row }, DOOR_CLEARANCE, [{ id: door.id, from: door.from, to: door.to }]))) return false;
    const inArena = col >= arena.col && col <= arena.col + arena.side && row >= arena.row && row <= arena.row + arena.side;
    if (PROP_DEFAULTS[kind].blocks && inArena) return false;
    const foot = PROP_DEFAULTS[kind].foot * size;
    return props.every((other) => Math.hypot(other.col - col, other.row - row) >= foot + PROP_DEFAULTS[other.kind].foot * other.size);
  };
  const place = (kind: PropKind, col: number, row: number, rotation: number = random.int(0, 359)): boolean => {
    const size = cent(Math.min(4, Math.max(0.25, PROP_DEFAULTS[kind].size * (0.85 + random.next() * 0.3))));
    const at = { col: cent(col), row: cent(row) };
    if (!fits(kind, at.col, at.row, size)) return false;
    const { above, blocks } = PROP_DEFAULTS[kind];
    props.push({ kind, col: at.col, row: at.row, size, rotation, seed: random.int(0, PROP_SEED_COUNT - 1), above, blocks });
    return true;
  };
  const randomSpot = (room: Room) => ({ col: room.col + 0.5 + random.next() * (room.width - 1), row: room.row + 0.5 + random.next() * (room.height - 1) });

  // Pilares nas salas grandes (fora o salão), em pares simétricos a 2 casas das paredes.
  for (const room of rooms.slice(1)) {
    if (room.width < 8 || room.height < 8) continue;
    const left = room.col + 2.5;
    const right = room.col + room.width - 2.5;
    for (const row of [room.row + 2.5, room.row + room.height - 2.5]) {
      place("pillar", left, row, 0);
      place("pillar", right, row, 0);
    }
  }
  // Uma sala especial com altar ou estátua no meio, outra com uma jaula.
  const others = rooms.slice(1);
  if (others.length > 0) {
    const shrine = random.pick(others);
    place(random.chance(0.5) ? "altar" : "statue", shrine.col + shrine.width / 2, shrine.row + shrine.height / 2, 0);
    const prison = random.pick(others);
    const spot = randomSpot(prison);
    place("cage", spot.col, spot.row);
  }
  // Enfeites soltos e encostados, pela área de cada sala.
  for (const room of rooms) {
    const wanted = Math.round(((room.width * room.height) / 10) * CLUTTER_PER_TEN[clutter]);
    for (let attempt = 0, done = 0; done < wanted && attempt < wanted * 6; attempt++) {
      if (random.chance(0.2)) {
        // Encostado: no meio de um lado, longe da parede só a folga do objeto.
        const kind = random.pick(WALL_CLUTTER);
        const inset = propClearance(kind, PROP_DEFAULTS[kind].size * 1.15) + 0.05;
        const along = random.next();
        const sides = [
          { col: room.col + 0.5 + along * (room.width - 1), row: room.row + inset, rotation: 0 },
          { col: room.col + room.width - inset, row: room.row + 0.5 + along * (room.height - 1), rotation: 90 },
          { col: room.col + 0.5 + along * (room.width - 1), row: room.row + room.height - inset, rotation: 180 },
          { col: room.col + inset, row: room.row + 0.5 + along * (room.height - 1), rotation: 270 },
        ];
        const side = random.pick(sides);
        if (place(kind, side.col, side.row, side.rotation)) done++;
      } else {
        const spot = randomSpot(room);
        if (place(random.pick(LOOSE_CLUTTER), spot.col, spot.row)) done++;
      }
    }
  }
  // Alguns pelos corredores.
  const corridorCells: GridPos[] = [];
  for (let row = 0; row < walkable.rows; row++) for (let col = 0; col < walkable.cols; col++) if (regionAt(col, row) === CORRIDOR) corridorCells.push({ col, row });
  const corridorWanted = Math.round((corridorCells.length / 20) * CLUTTER_PER_TEN[clutter]);
  for (let attempt = 0, done = 0; corridorCells.length > 0 && done < corridorWanted && attempt < corridorWanted * 6; attempt++) {
    const cell = random.pick(corridorCells);
    if (place(random.pick(LOOSE_CLUTTER), cell.col + 0.2 + random.next() * 0.6, cell.row + 0.2 + random.next() * 0.6)) done++;
  }
  return props;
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
