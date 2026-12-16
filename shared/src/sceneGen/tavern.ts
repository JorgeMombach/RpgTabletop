import { paintFloor, type FloorChunks } from "../floor";
import { paintTerrain, type TerrainChunks } from "../terrain";
import type { GridPos, MapTorch, Wall } from "../types";
import { touchesWall, WALL_CLEARANCE } from "../wallClearance";
import { TAVERN_FURNITURE, type TavernFurniture, type TavernPlace } from "./furniture";
import { CellGrid } from "./grid";
import { GroundGrid, groundRuns } from "./ground";
import { GEN_CAPS, type Level } from "./options";
import { createPropPlacer, roundToCent, type Obstacle } from "./placement";
import { createRandom, type Random } from "./random";
import type { GeneratedScene, SceneDetail } from "./scene";

/**
 * Taverna (docs/design/gerador.md): prédio de madeira com o salão (a área de luta, mesas soltas, balcão e lareira) e
 * os cômodos numa faixa no fundo e, no nível alto, noutra ao lado; um quintal de terra batida na frente, até a
 * moldura, com a porta da frente dando para ele. A planta decide os **lugares** de mobília; o que cada lugar vira
 * sai da tabela `TAVERN_FURNITURE` (furniture.ts), com sorteio próprio: trocar a tabela não mexe na planta.
 *
 * A planta é feita com a frente embaixo e a faixa do lado à direita; no fim ela é espelhada (direita ↔ esquerda) e
 * virada (frente em cima) por sorteio, então a frente fica embaixo ou em cima e a faixa de qualquer lado.
 */

export interface TavernLevels {
  chambers: Level;
  furniture: Level;
  mess: Level;
}

type TavernSize = "small" | "medium" | "large";

/** Fundo do quintal, da parede da frente até a moldura. */
const YARD_DEPTH = 2;
/** Região de cada casa: fora (terra escura), quintal, salão e, de `FIRST_ROOM` em diante, um cômodo cada. */
const OUTSIDE = 0;
const YARD = -1;
const HALL = 1;
const FIRST_ROOM = 2;
/** Cômodo menor que isto (casas), na sobra de uma faixa, é engolido pelo vizinho. */
const MIN_ROOM = 4;
/** Lado da área de luta. */
const ARENA_SIDE: Record<TavernSize, number> = { small: 6, medium: 8, large: 8 };
/** Comprimento do balcão (menor e maior). */
const COUNTER_LENGTH: Record<TavernSize, readonly [number, number]> = { small: [3, 4], medium: [4, 5], large: [5, 6] };
/** Mesas no salão, por nível de *Mobília*. */
const TABLE_COUNTS: Record<TavernSize, readonly [number, number, number]> = { small: [2, 3, 5], medium: [3, 6, 9], large: [5, 9, 13] };
/** Quartos, por nível de *Cômodos* (o 0 é só a cozinha). */
const BEDROOM_COUNTS: Record<TavernSize, readonly [number, number, number]> = { small: [0, 1, 3], medium: [0, 2, 4], large: [0, 2, 5] };
/** Tapetes no salão. */
const HALL_CARPETS: Record<TavernSize, number> = { small: 1, medium: 2, large: 2 };
/** Distância (casas) do assento ao meio da mesa. */
const SEAT_OFFSET = 0.95;
/** Folgas (casas) das mesas: entre mesas, até a área de luta, até uma porta, até a lareira. */
const TABLE_GAP = 3;
const TABLE_ARENA_GAP = 1.7;
const TABLE_DOOR_GAP = 2.2;
const TABLE_FIREPLACE_GAP = 2.5;
const TABLE_ATTEMPTS = 400;
/** Tentativas com outra semente derivada, se a planta passar do teto de paredes. */
const PLAN_ATTEMPTS = 10;

/** Mistura da semente para o sorteio da mobília e o da pintura do chão, separados do da planta. */
const FURNISH_SEED_MIX = 0x2c1b3c6d;
const PAINT_SEED_MIX = 0x5bd1e995;

/**
 * Giros pequenos das mesas, com cosseno e seno escritos (sem `Math.cos`/`Math.sin`: as mesmas contas em qualquer
 * motor, para a prévia bater com a cena do servidor). Positivo é no sentido do relógio na tela.
 */
const TABLE_TILTS: readonly { degrees: number; cos: number; sin: number }[] = [
  { degrees: -15, cos: 0.9659, sin: -0.2588 },
  { degrees: -10, cos: 0.9848, sin: -0.1736 },
  { degrees: -5, cos: 0.9962, sin: -0.0872 },
  { degrees: 0, cos: 1, sin: 0 },
  { degrees: 5, cos: 0.9962, sin: 0.0872 },
  { degrees: 10, cos: 0.9848, sin: 0.1736 },
  { degrees: 15, cos: 0.9659, sin: 0.2588 },
];

/** Um retângulo de casas: canto de cima à esquerda e tamanho. */
interface Rect {
  col: number;
  row: number;
  width: number;
  height: number;
}

type RoomKind = "kitchen" | "storage" | "bedroom";

interface Room extends Rect {
  kind: RoomKind;
  /** Região do cômodo no grid de regiões. */
  region: number;
  /** Na faixa do lado (a parede de fora é a da direita) ou na do fundo (a de cima). */
  band: "back" | "side";
}

/** Uma porta de uma casa entre duas casas vizinhas (`first` antes de `second`, lendo a grade). */
interface DoorEdge {
  first: GridPos;
  second: GridPos;
}

/** A planta antes de espelhar: regiões, chão, portas, lugares e área de luta, com a frente embaixo. */
interface LocalPlan {
  regions: Int16Array;
  carpet: Uint8Array;
  doors: DoorEdge[];
  places: TavernPlace[];
  arena: { col: number; row: number; side: number };
}

export function generateTavern(
  seed: number,
  size: TavernSize,
  cols: number,
  rows: number,
  levels: TavernLevels,
  detail: SceneDetail,
  furniture: TavernFurniture = TAVERN_FURNITURE,
): GeneratedScene {
  let plan = planTavern(createRandom(seed), size, cols, rows, levels);
  for (let attempt = 1; attempt < PLAN_ATTEMPTS && plan.walls.length > GEN_CAPS.walls; attempt++) plan = planTavern(createRandom(seed + attempt), size, cols, rows, levels);
  const { props, torches } = furnishTavern(createRandom((seed ^ FURNISH_SEED_MIX) >>> 0), plan.places ?? [], furniture, plan.walls, plan.walkable, plan.arena);
  const scene = { ...plan, props, torches };
  if (detail === "preview") return scene;
  const paint = paintTavern(createRandom((seed ^ PAINT_SEED_MIX) >>> 0), scene.ground);
  return { ...scene, terrain: paint.terrain, floors: paint.floors };
}

/** A planta e os lugares de mobília (sem objetos nem luz: isso é da `furnishTavern`). */
export function planTavern(random: Random, size: TavernSize, cols: number, rows: number, levels: TavernLevels): GeneratedScene {
  const local = planLocal(random, size, cols, rows, levels);
  const mirror = random.chance(0.5);
  const flip = random.chance(0.5);
  const cellCol = (col: number) => (mirror ? cols - 1 - col : col);
  const cellRow = (row: number) => (flip ? rows - 1 - row : row);
  const pointCol = (col: number) => roundToCent(mirror ? cols - col : col);
  const pointRow = (row: number) => roundToCent(flip ? rows - row : row);
  const turn = (rotation: number) => {
    const mirrored = mirror ? (360 - rotation) % 360 : rotation;
    return flip ? (540 - mirrored) % 360 : mirrored;
  };

  const regions = new Int16Array(cols * rows);
  const walkable = new CellGrid(cols, rows);
  const ground = new GroundGrid(cols, rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const index = row * cols + col;
      const region = local.regions[index];
      const target = cellRow(row) * cols + cellCol(col);
      regions[target] = region;
      if (region === OUTSIDE) continue;
      walkable.set(cellCol(col), cellRow(row), true);
      ground.set(cellCol(col), cellRow(row), region === YARD ? "packedEarth" : local.carpet[index] ? "carpet" : "plank");
    }
  const doorKeys = new Set(
    local.doors.map((door) => {
      const [first, second] = [door.first, door.second]
        .map((cell) => ({ col: cellCol(cell.col), row: cellRow(cell.row) }))
        .sort((left, right) => left.row - right.row || left.col - right.col);
      return edgeKey(first, second);
    }),
  );
  const places = local.places.map((place): TavernPlace => ({ ...place, col: pointCol(place.col), row: pointRow(place.row), rotation: turn(place.rotation) }));
  const { side } = local.arena;
  const arena = { col: mirror ? cols - local.arena.col - side : local.arena.col, row: flip ? rows - local.arena.row - side : local.arena.row, side };
  const walls = buildTavernWalls(regions, doorKeys, cols, rows);
  return { cols, rows, frameStyle: "wood", wallStyle: "wood", indoor: true, terrain: {}, floors: {}, relief: {}, walls, torches: [], props: [], stairs: [], walkable, ground, arena, places };
}

/** Chave de uma borda entre duas casas vizinhas, `first` antes de `second` na leitura da grade. */
function edgeKey(first: GridPos, second: GridPos): string {
  return `${first.col},${first.row}|${second.col},${second.row}`;
}

function planLocal(random: Random, size: TavernSize, cols: number, rows: number, levels: TavernLevels): LocalPlan {
  // Prédio: folga da moldura dos lados e no fundo; na frente, o quintal até a moldura.
  const building: Rect = { col: random.int(2, 3), row: random.int(2, 3), width: 0, height: 0 };
  building.width = cols - random.int(2, 3) - building.col;
  building.height = rows - YARD_DEPTH - building.row;
  const front = building.row + building.height;
  const backDepth = Math.min(8, Math.max(5, Math.round(building.height * 0.3)));
  const hasSide = levels.chambers === 2;
  const sideWidth = hasSide ? Math.min(8, Math.max(5, Math.round(building.width * 0.2))) : 0;
  /** O miolo do salão: abaixo da faixa do fundo e à esquerda da faixa do lado. */
  const core: Rect = { col: building.col, row: building.row + backDepth, width: building.width - sideWidth, height: building.height - backDepth };

  const regions = new Int16Array(cols * rows);
  const fill = (rect: Rect, region: number) => {
    for (let row = rect.row; row < rect.row + rect.height; row++) for (let col = rect.col; col < rect.col + rect.width; col++) regions[row * cols + col] = region;
  };
  fill(building, HALL);
  fill({ col: building.col, row: front, width: building.width, height: rows - front }, YARD);
  const regionAt = (col: number, row: number) => (col < 0 || row < 0 || col >= cols || row >= rows ? OUTSIDE : regions[row * cols + col]);

  const rooms = layRooms(random, size, levels.chambers, building, core, backDepth, sideWidth);
  for (const room of rooms) fill(room, room.region);

  // Portas: a da frente (2 casas, do salão para o quintal) e uma por cômodo.
  const doors: DoorEdge[] = [];
  const frontCol = Math.min(core.col + core.width - 3, Math.max(core.col + 2, core.col + Math.floor(core.width / 2) - 1 + random.int(-3, 3)));
  for (const col of [frontCol, frontCol + 1]) doors.push({ first: { col, row: front - 1 }, second: { col, row: front } });
  const kitchen = rooms.find((room) => room.kind === "kitchen");
  const roomDoors = new Map<number, DoorEdge>();
  if (kitchen) {
    // A porta da cozinha fica na linha do miolo, para o balcão ficar na frente dela.
    const door = middleEdge(edgesBetween(kitchen, HALL, regionAt).filter((edge) => edge.second.row === core.row && edge.second.col < core.col + core.width));
    if (door) roomDoors.set(kitchen.region, door);
  }
  for (const room of rooms) if (!roomDoors.has(room.region)) {
    const door = middleEdge(edgesBetween(room, HALL, regionAt));
    if (door) roomDoors.set(room.region, door);
  }
  // Cômodo sem parede com o salão: porta para um vizinho que já tem caminho (o quarto do canto, a despensa).
  for (let pass = 0; pass < rooms.length; pass++)
    for (const room of rooms) {
      if (roomDoors.has(room.region)) continue;
      for (const other of rooms) {
        if (!roomDoors.has(other.region)) continue;
        const door = middleEdge(edgesBetween(room, other.region, regionAt));
        if (door) {
          roomDoors.set(room.region, door);
          break;
        }
      }
    }
  doors.push(...roomDoors.values());

  const doorCenters = doors.map((door) => ({ x: (door.first.col + door.second.col) / 2 + 0.5, y: (door.first.row + door.second.row) / 2 + 0.5 }));
  const places: TavernPlace[] = [];

  // Balcão na frente da porta da cozinha, com uma casa atrás para quem serve; a prateleira encostada na parede.
  const kitchenDoor = kitchen ? roomDoors.get(kitchen.region) : undefined;
  const doorCol = kitchenDoor ? kitchenDoor.first.col : core.col + Math.floor(core.width / 2);
  const counterLength = random.int(...COUNTER_LENGTH[size]);
  const counterCol = Math.min(core.col + core.width - 1 - counterLength / 2, Math.max(core.col + 1 + counterLength / 2, doorCol + 0.5 + random.int(-1, 1)));
  places.push({ role: "counter", col: counterCol, row: core.row + 1.5, rotation: 0, length: counterLength });
  const shelfSide = counterCol >= doorCol + 0.5 ? 1 : -1;
  places.push({ role: "shelf", col: doorCol + 0.5 + shelfSide * 2, row: core.row + 0.4, rotation: 0 });

  // Lareira no meio de uma parede de fora do salão (a sem cômodos, a mais longe do balcão).
  const counterNearLeft = counterCol - core.col < core.col + core.width - counterCol;
  const fireplaceLeft = hasSide || !counterNearLeft;
  const fireplace = { col: fireplaceLeft ? core.col + 0.5 : core.col + core.width - 0.5, row: core.row + Math.floor(core.height / 2) + 0.5 };
  places.push({ role: "fireplace", col: fireplace.col, row: fireplace.row, rotation: fireplaceLeft ? 270 : 90 });

  // Área de luta no miolo, longe do balcão e da lareira.
  const side = ARENA_SIDE[size];
  const arenaCols = [core.col + (fireplaceLeft ? 2 : 1), core.col + core.width - side - (fireplaceLeft ? 1 : 2)] as const;
  const arenaRows = [core.row + 3, core.row + core.height - side] as const;
  const arena = {
    col: arenaCols[1] >= arenaCols[0] ? random.int(...arenaCols) : arenaCols[0],
    row: arenaRows[1] >= arenaRows[0] ? random.int(...arenaRows) : arenaRows[0],
    side,
  };

  placeTables(random, places, core, arena, doorCenters, fireplace, TABLE_COUNTS[size][levels.furniture]);
  for (const room of rooms) placeRoomFurniture(random, places, room, roomDoors.get(room.region), building);

  const carpet = new Uint8Array(cols * rows);
  layCarpets(random, carpet, cols, rooms, core, arena, HALL_CARPETS[size]);
  return { regions, carpet, doors, places, arena };
}

/**
 * Os cômodos (docs/design/gerador.md): cozinha sempre; depósito e quartos pelo nível. No nível alto, os quartos
 * vão primeiro na faixa do lado (direita, de cima para baixo) e o resto na do fundo, posta da direita para a
 * esquerda; a sobra da faixa do fundo, à esquerda, fica salão (um recanto ligado ao miolo).
 */
function layRooms(random: Random, size: TavernSize, chambers: Level, building: Rect, core: Rect, backDepth: number, sideWidth: number): Room[] {
  const rooms: Room[] = [];
  let region = FIRST_ROOM;
  let bedrooms = BEDROOM_COUNTS[size][chambers];

  if (sideWidth > 0) {
    const sideCol = core.col + core.width;
    let row = core.row;
    const bottom = building.row + building.height;
    while (bedrooms > 0 && bottom - row >= MIN_ROOM) {
      const height = Math.min(bottom - row, random.int(4, 5));
      rooms.push({ kind: "bedroom", band: "side", region: region++, col: sideCol, row, width: sideWidth, height });
      row += height;
      bedrooms--;
    }
    const last = rooms[rooms.length - 1];
    if (last && bottom - row < MIN_ROOM) last.height = bottom - last.row;
  }

  const backKinds: RoomKind[] = ["kitchen"];
  if (chambers > 0) backKinds.push("storage");
  for (let count = 0; count < bedrooms; count++) backKinds.push("bedroom");
  // Ordem sorteada; com a faixa do lado, a cozinha não vai para o canto em cima dela (precisa de parede com o miolo).
  for (let index = backKinds.length - 1; index > 0; index--) {
    const other = random.int(0, index);
    [backKinds[index], backKinds[other]] = [backKinds[other], backKinds[index]];
  }
  if (sideWidth > 0 && backKinds[0] === "kitchen" && backKinds.length > 1) [backKinds[0], backKinds[1]] = [backKinds[1], backKinds[0]];
  const widthOf = (kind: RoomKind) => (kind === "kitchen" ? random.int(6, 8) : kind === "storage" ? random.int(4, 6) : random.int(4, 5));
  const backRooms: Room[] = [];
  let right = building.col + building.width;
  for (const kind of backKinds) {
    const width = widthOf(kind);
    if (right - width < building.col) {
      if (kind === "kitchen" && backRooms.length > 0) {
        // Sem espaço para a cozinha: ela toma o lugar do último quarto posto.
        const dropped = backRooms.pop();
        if (dropped) right = dropped.col + dropped.width;
      } else continue;
      if (right - width < building.col) continue;
    }
    backRooms.push({ kind, band: "back", region: region++, col: right - width, row: building.row, width, height: backDepth });
    right -= width;
  }
  const leftmost = backRooms[backRooms.length - 1];
  if (leftmost && leftmost.col - building.col < MIN_ROOM) {
    leftmost.width += leftmost.col - building.col;
    leftmost.col = building.col;
  }
  return [...rooms, ...backRooms];
}

/** As bordas entre as casas do cômodo e as da região `target`, como portas possíveis. */
function edgesBetween(room: Rect & { region: number }, target: number, regionAt: (col: number, row: number) => number): DoorEdge[] {
  const edges: DoorEdge[] = [];
  for (let row = room.row; row < room.row + room.height; row++)
    for (let col = room.col; col < room.col + room.width; col++) {
      if (regionAt(col, row) !== room.region) continue;
      if (regionAt(col, row - 1) === target) edges.push({ first: { col, row: row - 1 }, second: { col, row } });
      if (regionAt(col, row + 1) === target) edges.push({ first: { col, row }, second: { col, row: row + 1 } });
      if (regionAt(col - 1, row) === target) edges.push({ first: { col: col - 1, row }, second: { col, row } });
      if (regionAt(col + 1, row) === target) edges.push({ first: { col, row }, second: { col: col + 1, row } });
    }
  return edges;
}

/** A borda do meio do trecho reto mais comprido (bordas seguidas na mesma linha); nenhuma se a lista é vazia. */
function middleEdge(edges: DoorEdge[]): DoorEdge | undefined {
  const lineOf = (edge: DoorEdge) => (edge.first.row === edge.second.row ? `v${edge.second.col}` : `h${edge.second.row}`);
  const offsetOf = (edge: DoorEdge) => (edge.first.row === edge.second.row ? edge.second.row : edge.second.col);
  const sorted = [...edges].sort((left, right) => lineOf(left).localeCompare(lineOf(right)) || offsetOf(left) - offsetOf(right));
  let best: DoorEdge[] = [];
  let run: DoorEdge[] = [];
  for (const edge of sorted) {
    const previous = run[run.length - 1];
    if (previous && lineOf(previous) === lineOf(edge) && offsetOf(edge) === offsetOf(previous) + 1) run.push(edge);
    else run = [edge];
    if (run.length > best.length) best = [...run];
  }
  return best[Math.floor(best.length / 2)];
}

/**
 * Mesas soltas no miolo do salão (nunca em grade: lugar e giro sorteados), fora da área de luta, longe do balcão,
 * das portas e da lareira; cada uma com 2 a 4 assentos em volta. Ao menos 4 assentos no total.
 */
function placeTables(
  random: Random,
  places: TavernPlace[],
  core: Rect,
  arena: { col: number; row: number; side: number },
  doorCenters: readonly { x: number; y: number }[],
  fireplace: { col: number; row: number },
  wanted: number,
) {
  const farFrom = (col: number, row: number, x: number, y: number, gap: number) => (col - x) * (col - x) + (row - y) * (row - y) >= gap * gap;
  const tables: { col: number; row: number; tilt: (typeof TABLE_TILTS)[number]; quarter: number; free: number[] }[] = [];
  const top = core.row + 3.6;
  const bottom = core.row + core.height - 1.4;
  const left = core.col + 1.4;
  const right = core.col + core.width - 1.4;
  for (let attempt = 0; attempt < TABLE_ATTEMPTS && tables.length < wanted && bottom > top && right > left; attempt++) {
    const col = roundToCent(left + random.next() * (right - left));
    const row = roundToCent(top + random.next() * (bottom - top));
    const nearArena =
      col > arena.col - TABLE_ARENA_GAP && col < arena.col + arena.side + TABLE_ARENA_GAP && row > arena.row - TABLE_ARENA_GAP && row < arena.row + arena.side + TABLE_ARENA_GAP;
    if (nearArena) continue;
    if (!farFrom(col, row, fireplace.col, fireplace.row, TABLE_FIREPLACE_GAP)) continue;
    if (!doorCenters.every((door) => farFrom(col, row, door.x, door.y, TABLE_DOOR_GAP))) continue;
    if (!tables.every((table) => farFrom(col, row, table.col, table.row, TABLE_GAP))) continue;
    tables.push({ col, row, tilt: random.pick(TABLE_TILTS), quarter: random.int(0, 1), free: [0, 1, 2, 3] });
  }
  const seatAt = (table: (typeof tables)[number]) => {
    const side = table.free.splice(random.int(0, table.free.length - 1), 1)[0];
    // Lado do assento (0 em cima, 1 à direita, 2 embaixo, 3 à esquerda) girado pela mesa, sem trigonometria.
    const [along, across] = [
      [0, -SEAT_OFFSET],
      [SEAT_OFFSET, 0],
      [0, SEAT_OFFSET],
      [-SEAT_OFFSET, 0],
    ][(side + table.quarter) % 4];
    const { cos, sin } = table.tilt;
    places.push({
      role: "seat",
      col: roundToCent(table.col + along * cos - across * sin),
      row: roundToCent(table.row + along * sin + across * cos),
      rotation: (((side + table.quarter) * 90 + 180 + table.tilt.degrees) % 360 + 360) % 360,
    });
  };
  let seats = 0;
  for (const table of tables) {
    places.push({ role: "table", col: table.col, row: table.row, rotation: (table.quarter * 90 + table.tilt.degrees + 360) % 360 });
    const count = random.int(2, 4);
    for (let index = 0; index < count; index++) seatAt(table);
    seats += count;
  }
  for (const table of tables)
    while (seats < 4 && table.free.length > 0) {
      seatAt(table);
      seats++;
    }
}

/**
 * A mobília de cada cômodo: na cozinha, o fogão na parede de fora e uma mesa no meio; no depósito, barris e pilhas nos
 * cantos (fora o da porta); no quarto, a cama encostada na parede de fora.
 */
function placeRoomFurniture(random: Random, places: TavernPlace[], room: Room, door: DoorEdge | undefined, building: Rect) {
  const doorCenter = door ? { x: (door.first.col + door.second.col) / 2 + 0.5, y: (door.first.row + door.second.row) / 2 + 0.5 } : null;
  const clearOfDoor = (col: number, row: number) => !doorCenter || (col - doorCenter.x) * (col - doorCenter.x) + (row - doorCenter.y) * (row - doorCenter.y) >= 1.8 * 1.8;
  const middleCol = room.col + room.width / 2;
  if (room.kind === "kitchen") {
    places.push({ role: "stove", col: roundToCent(middleCol), row: room.row + 0.5, rotation: 0 });
    places.push({ role: "table", col: roundToCent(middleCol), row: roundToCent(room.row + room.height / 2 + 0.3), rotation: 0 });
    return;
  }
  if (room.kind === "storage") {
    const corners = [
      { col: room.col + 0.9, row: room.row + 0.9 },
      { col: room.col + room.width - 0.9, row: room.row + 0.9 },
      { col: room.col + 0.9, row: room.row + room.height - 0.9 },
      { col: room.col + room.width - 0.9, row: room.row + room.height - 0.9 },
    ].filter((corner) => clearOfDoor(corner.col, corner.row));
    corners.forEach((corner, index) => places.push({ role: index % 2 === 0 ? "storage" : "barrel", col: roundToCent(corner.col), row: roundToCent(corner.row), rotation: random.int(0, 3) * 90 }));
    return;
  }
  // Quarto: a cama na parede de fora (em cima na faixa do fundo; à direita na do lado), longe da porta.
  for (let attempt = 0; attempt < 6; attempt++) {
    const spot =
      room.band === "back"
        ? { col: room.col + 1 + random.next() * (room.width - 2), row: building.row + 1, rotation: 0 }
        : { col: room.col + room.width - 1, row: room.row + 1 + random.next() * (room.height - 2), rotation: 90 };
    if (!clearOfDoor(spot.col, spot.row) && attempt < 5) continue;
    places.push({ role: "bed", col: roundToCent(spot.col), row: roundToCent(spot.row), rotation: spot.rotation });
    return;
  }
}

/** Tapetes: em parte dos quartos (com uma casa de folga das paredes) e um ou dois no salão, fora da área de luta. */
function layCarpets(random: Random, carpet: Uint8Array, cols: number, rooms: Room[], core: Rect, arena: { col: number; row: number; side: number }, hallCarpets: number) {
  const fill = (rect: Rect) => {
    for (let row = rect.row; row < rect.row + rect.height; row++) for (let col = rect.col; col < rect.col + rect.width; col++) carpet[row * cols + col] = 1;
  };
  for (const room of rooms) if (room.kind === "bedroom" && room.width >= 4 && room.height >= 4 && random.chance(0.6)) fill({ col: room.col + 1, row: room.row + 1, width: room.width - 2, height: room.height - 2 });
  let laid = 0;
  for (let attempt = 0; attempt < 40 && laid < hallCarpets; attempt++) {
    const width = random.int(3, 4);
    const height = random.int(2, 3);
    const col = random.int(core.col + 1, Math.max(core.col + 1, core.col + core.width - 1 - width));
    const row = random.int(core.row + 3, Math.max(core.row + 3, core.row + core.height - 1 - height));
    const touchesArena = col < arena.col + arena.side && arena.col < col + width && row < arena.row + arena.side && arena.row < row + height;
    if (touchesArena || col + width > core.col + core.width || row + height > core.row + core.height) continue;
    fill({ col, row, width, height });
    laid++;
  }
}

/**
 * Paredes nas bordas entre regiões: prédio com fora, com o quintal e entre cômodos vira parede de madeira; quintal
 * com fora, cerca; as bordas marcadas como porta, porta. Bordas iguais seguidas viram um segmento só. Na linha da
 * moldura não há parede (o quintal chega nela).
 */
function buildTavernWalls(regions: Int16Array, doorKeys: Set<string>, cols: number, rows: number): Omit<Wall, "id">[] {
  const regionAt = (col: number, row: number) => (col < 0 || row < 0 || col >= cols || row >= rows ? OUTSIDE : regions[row * cols + col]);
  const edgeKind = (first: GridPos, second: GridPos): "wall" | "fence" | "door" | null => {
    const a = regionAt(first.col, first.row);
    const b = regionAt(second.col, second.row);
    if (a === b) return null;
    if (doorKeys.has(edgeKey(first, second))) return "door";
    if ((a === OUTSIDE && b === YARD) || (a === YARD && b === OUTSIDE)) return "fence";
    return "wall";
  };
  const walls: Omit<Wall, "id">[] = [];
  const emit = (kind: "wall" | "fence" | "door", from: GridPos, to: GridPos) => {
    if (kind === "door") walls.push({ from, to, door: { open: false } });
    else if (kind === "fence") walls.push({ from, to, style: "fence" });
    else walls.push({ from, to });
  };
  const scanLine = (count: number, kindAt: (offset: number) => "wall" | "fence" | "door" | null, along: (offset: number) => GridPos) => {
    let runKind: "wall" | "fence" | "door" | null = null;
    let runStart = 0;
    for (let offset = 0; offset <= count; offset++) {
      const kind = offset < count ? kindAt(offset) : null;
      if (kind === runKind) continue;
      if (runKind) emit(runKind, along(runStart), along(offset));
      runKind = kind;
      runStart = offset;
    }
  };
  for (let row = 1; row < rows; row++)
    scanLine(
      cols,
      (col) => edgeKind({ col, row: row - 1 }, { col, row }),
      (col) => ({ col, row }),
    );
  for (let col = 1; col < cols; col++)
    scanLine(
      rows,
      (row) => edgeKind({ col: col - 1, row }, { col, row }),
      (row) => ({ col, row }),
    );
  return walls;
}

/** Quarto de volta do lugar: (ao longo, para a frente) → (coluna, linha), sem trigonometria. */
function quarterTurn(rotation: number, along: number, across: number): { col: number; row: number } {
  switch (((Math.round(rotation / 90) % 4) + 4) % 4) {
    case 1:
      return { col: -across, row: along };
    case 2:
      return { col: -along, row: -across };
    case 3:
      return { col: across, row: -along };
    default:
      return { col: along, row: across };
  }
}

/**
 * O que cada lugar vira, pela tabela: objetos pelo `createPropPlacer` (sem encavalar, fora de parede e porta) e luzes
 * no chão, fora da parede. Sorteio próprio: a planta já está decidida.
 */
export function furnishTavern(
  random: Random,
  places: readonly TavernPlace[],
  furniture: TavernFurniture,
  walls: Omit<Wall, "id">[],
  walkable: CellGrid,
  arena: GeneratedScene["arena"],
): { props: GeneratedScene["props"]; torches: Omit<MapTorch, "id">[] } {
  const placed = walls.map((wall, index): Wall => ({ ...wall, id: `gen${index}` }));
  const obstacles: Obstacle[] = [];
  const placer = createPropPlacer(random, placed, walkable, arena, obstacles);
  const torches: Omit<MapTorch, "id">[] = [];
  for (const place of places)
    for (const piece of furniture[place.role]) {
      if ("torch" in piece) {
        const offset = quarterTurn(place.rotation, piece.along ?? 0, piece.across ?? 0);
        const spot = { col: roundToCent(place.col + offset.col), row: roundToCent(place.row + offset.row) };
        if (torches.length >= GEN_CAPS.torches || !walkable.get(Math.floor(spot.col), Math.floor(spot.row))) continue;
        if (touchesWall({ x: spot.col, y: spot.row }, WALL_CLEARANCE.torch, placed)) continue;
        torches.push({ col: spot.col, row: spot.row, style: piece.torch });
        obstacles.push({ x: spot.col, y: spot.row, radius: 0.5 });
        continue;
      }
      const repeats = piece.perCell && place.length ? place.length : 1;
      for (let index = 0; index < repeats; index++) {
        const along = (piece.along ?? 0) + (repeats > 1 ? index + 0.5 - repeats / 2 : 0);
        const offset = quarterTurn(place.rotation, along, piece.across ?? 0);
        placer.place(piece.prop, place.col + offset.col, place.row + offset.row, (place.rotation + (piece.turn ?? 0)) % 360, piece.scale ?? 1);
      }
    }
  return { props: placer.props, torches };
}

/** Terra escura na moldura inteira, terra batida no quintal; tábuas e tapetes pelo retrato. */
function paintTavern(random: Random, ground: GroundGrid): { terrain: TerrainChunks; floors: FloorChunks } {
  const { cols, rows } = ground;
  const terrain: TerrainChunks = {};
  const floors: FloorChunks = {};
  const clip = { cols, rows };
  paintTerrain(terrain, { terrain: "dirtDark", radius: 1, strength: 1, points: [], rect: { from: { x: 0, y: 0 }, to: { x: cols, y: rows } } }, new Map(), clip);
  const vertical = random.chance(0.5);
  groundRuns(ground, (kind, row, fromCol, toCol) => {
    const rect = { from: { x: fromCol, y: row }, to: { x: toCol, y: row + 1 } };
    if (kind === "packedEarth") paintTerrain(terrain, { terrain: "packedEarth", radius: 1, strength: 1, points: [], rect }, new Map(), clip);
    else if (kind === "plank" || kind === "carpet") paintFloor(floors, { material: kind, vertical, shape: { kind: "rect", from: rect.from, to: rect.to } }, [], "wood", clip);
  });
  return { terrain, floors };
}
