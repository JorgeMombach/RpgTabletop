import type { GridPos, PropKind } from "../types";
import type { TavernFurniture, TavernPlace } from "./furniture";
import { TAVERN_FURNITURE } from "./furniture";
import type { PlanePoint } from "./planeMath";
import { roundToCent } from "./placement";
import type { Random } from "./random";

/**
 * Plantas de prédios pequenos (B-68, docs/design/gerador.md, *Prédios reaproveitáveis*): a casinha de 2 a 4 cômodos, o
 * celeiro com portão e baias e o barracão. Cada planta nasce com a frente embaixo, a partir do canto (0, 0), e
 * `turnPlan` a gira em quartos de volta; quem usa põe no mapa. Os portões da cidade e a cidade reaproveitam.
 */

/** Uma borda entre duas casas vizinhas (`first` antes de `second`, lendo a grade). */
export interface CellEdge {
  first: GridPos;
  second: GridPos;
}

/** Um objeto solto da planta (o feno do celeiro), com o centro em casas. */
export interface PlanPiece {
  kind: PropKind;
  col: number;
  row: number;
  rotation: number;
  /** Tamanho, quando não é o de sempre. */
  scale?: number;
}

export interface BuildingPlan {
  width: number;
  height: number;
  /** O cômodo de cada casa, de 1 em diante; 0 = fora do prédio (o recorte da planta). Índice `row * width + col`. */
  cells: Uint8Array;
  rooms: number;
  doors: CellEdge[];
  /** O meio da porta da frente, na linha da parede, e quantas casas ela tem. */
  front: PlanePoint;
  frontWidth: number;
  /** Para que lado a frente olha (vetor de uma casa). */
  facing: PlanePoint;
  /** Divisórias baixas de dentro (as baias), em cerca. */
  rails: { from: GridPos; to: GridPos }[];
  places: TavernPlace[];
  pieces: PlanPiece[];
}

interface Rect {
  col: number;
  row: number;
  width: number;
  height: number;
}

/** Quartos de volta no sentido do relógio; a frente fica embaixo (0), à esquerda (1), em cima (2) ou à direita (3). */
export type QuarterTurns = 0 | 1 | 2 | 3;

/** A mobília da casinha: a da taverna (a prateleira de garrafas vira a despensa), com menos coisas no depósito. */
export const COTTAGE_FURNITURE: TavernFurniture = {
  ...TAVERN_FURNITURE,
  barrel: [{ prop: "barrel" }],
  storage: [{ prop: "sacks" }],
};

/** Lados de um cômodo, pelo giro do móvel de costas para ele: em cima, à direita, embaixo, à esquerda. */
export type WallSide = 0 | 90 | 180 | 270;
const WALL_SIDES: readonly WallSide[] = [0, 90, 180, 270];
/** O lado da planta que fica embaixo na tela depois dos quartos de volta: móvel de costas para lá mostraria só o fundo. */
export const SCREEN_BOTTOM: Record<QuarterTurns, WallSide> = { 0: 180, 1: 90, 2: 0, 3: 270 };

/** Móvel desenhado em pé sobe na tela: encostado na parede do alto, fica mais para dentro, senão a cobre. */
const TOP_WALL_INSET: Partial<Record<TavernPlace["role"], number>> = { shelf: 0.4, stove: 0.3, worktable: 0.3 };

/** Folgas (casas): de um móvel encostado até o meio de uma porta, e entre a mesa e o resto. */
const DOOR_GAP = 1.6;
const TABLE_WALL_GAP = 1.55;
const SEAT_OFFSET = 0.95;

export function emptyPlan(width: number, height: number): BuildingPlan {
  return {
    width,
    height,
    cells: new Uint8Array(width * height),
    rooms: 0,
    doors: [],
    front: { x: width / 2, y: height },
    frontWidth: 1,
    facing: { x: 0, y: 1 },
    rails: [],
    places: [],
    pieces: [],
  };
}

export function addRoom(plan: BuildingPlan, rect: Rect): number {
  plan.rooms++;
  for (let row = rect.row; row < rect.row + rect.height; row++)
    for (let col = rect.col; col < rect.col + rect.width; col++) plan.cells[row * plan.width + col] = plan.rooms;
  return plan.rooms;
}

/** Porta no meio da parede comum de dois cômodos vizinhos (um ao lado do outro ou um em cima do outro). */
export function joinRooms(plan: BuildingPlan, one: Rect, other: Rect) {
  const top = Math.max(one.row, other.row);
  const bottom = Math.min(one.row + one.height, other.row + other.height);
  const left = Math.max(one.col, other.col);
  const right = Math.min(one.col + one.width, other.col + other.width);
  if (bottom > top) {
    const row = Math.floor((top + bottom) / 2);
    const col = Math.max(one.col, other.col);
    plan.doors.push({ first: { col: col - 1, row }, second: { col, row } });
  } else {
    const col = Math.floor((left + right) / 2);
    const row = Math.max(one.row, other.row);
    plan.doors.push({ first: { col, row: row - 1 }, second: { col, row } });
  }
}

/** Porta da frente no cômodo `room`, a partir da coluna `col` (1 casa; 2 no portão do celeiro). */
export function openFront(plan: BuildingPlan, room: Rect, col: number, width: number) {
  const row = room.row + room.height;
  for (let step = 0; step < width; step++) plan.doors.push({ first: { col: col + step, row: row - 1 }, second: { col: col + step, row } });
  plan.front = { x: col + width / 2, y: row };
  plan.frontWidth = width;
}

export const doorCenter = (door: CellEdge): PlanePoint => ({
  x: (door.first.col + door.second.col) / 2 + 0.5,
  y: (door.first.row + door.second.row) / 2 + 0.5,
});
export const farApart = (one: PlanePoint, other: PlanePoint, gap: number) => {
  const alongX = one.x - other.x;
  const alongY = one.y - other.y;
  return alongX * alongX + alongY * alongY >= gap * gap;
};

/** Lugares já tomados de um cômodo: o centro e o raio. */
export type Taken = PlanePoint & { radius: number };

/**
 * Um lugar encostado numa parede do cômodo, longe das portas e do que já entrou: `half` = meia largura do móvel e
 * `depth` = do centro dele à parede. Nenhum lugar: o móvel fica de fora.
 */
export function placeBacked(
  random: Random,
  plan: BuildingPlan,
  room: Rect,
  role: TavernPlace["role"],
  half: number,
  depth: number,
  taken: Taken[],
  avoid: WallSide | null,
  sides: readonly WallSide[] = WALL_SIDES,
): TavernPlace | null {
  const doors = plan.doors.map(doorCenter);
  const spots: TavernPlace[] = [];
  const screenTop = avoid === null ? null : (avoid + 180) % 360;
  for (const side of sides) {
    if (side === avoid) continue;
    const length = side % 180 === 0 ? room.width : room.height;
    const inset = side === screenTop ? depth + (TOP_WALL_INSET[role] ?? 0) : depth;
    for (let along = half + 0.2; along <= length - half - 0.2; along += 0.5) {
      const at: PlanePoint =
        side === 0
          ? { x: room.col + along, y: room.row + inset }
          : side === 90
            ? { x: room.col + room.width - inset, y: room.row + along }
            : side === 180
              ? { x: room.col + along, y: room.row + room.height - inset }
              : { x: room.col + inset, y: room.row + along };
      if (!doors.every((door) => farApart(at, door, DOOR_GAP + half * 0.4)) || !taken.every((other) => farApart(at, other, half + other.radius))) continue;
      spots.push({ role, col: roundToCent(at.x), row: roundToCent(at.y), rotation: side });
    }
  }
  if (spots.length === 0) return null;
  const place = random.pick(spots);
  plan.places.push(place);
  taken.push({ x: place.col, y: place.row, radius: half });
  return place;
}

/** A sala com cozinha: lareira, fogão, bancada, estante e a mesa com os assentos no meio livre. */
function furnishMain(random: Random, plan: BuildingPlan, room: Rect, avoid: WallSide) {
  const taken: Taken[] = [];
  // Toda casa tem lareira: sem outra parede livre, na de baixo da tela mesmo.
  if (!placeBacked(random, plan, room, "fireplace", 1.35, 0.5, taken, avoid)) placeBacked(random, plan, room, "fireplace", 1.35, 0.5, taken, null);
  const stove = placeBacked(random, plan, room, "stove", 0.75, 0.5, taken, avoid);
  // A bancada na mesma parede do fogão, se couber: a cozinha fica num canto só.
  const kitchenSide = WALL_SIDES.filter((side) => side === stove?.rotation);
  if (!placeBacked(random, plan, room, "worktable", 0.85, 0.65, taken, avoid, kitchenSide))
    placeBacked(random, plan, room, "worktable", 0.85, 0.65, taken, avoid);
  const doors = plan.doors.map(doorCenter);
  const tables: PlanePoint[] = [];
  for (let row = room.row + 1.6; row <= room.row + room.height - 1.6; row += 0.5)
    for (let col = room.col + 1.6; col <= room.col + room.width - 1.6; col += 0.5) {
      const spot = { x: col, y: row };
      if (doors.every((door) => farApart(spot, door, 1.9)) && taken.every((other) => farApart(spot, other, TABLE_WALL_GAP))) tables.push(spot);
    }
  if (tables.length > 0) {
    const spot = random.pick(tables);
    plan.places.push({ role: "table", col: roundToCent(spot.x), row: roundToCent(spot.y), rotation: 0 });
    taken.push({ ...spot, radius: 1.2 });
    const free = [0, 1, 2, 3];
    for (let seats = random.int(2, 4); seats > 0; seats--) {
      const side = free.splice(random.int(0, free.length - 1), 1)[0];
      const [alongX, alongY] = [[0, -1], [1, 0], [0, 1], [-1, 0]][side]; // prettier-ignore
      plan.places.push({
        role: "seat",
        col: roundToCent(spot.x + alongX * SEAT_OFFSET),
        row: roundToCent(spot.y + alongY * SEAT_OFFSET),
        rotation: (side * 90 + 180) % 360,
      });
    }
  }
  placeBacked(random, plan, room, "shelf", 0.65, 0.45, taken, avoid);
}

export function furnishSmallRoom(random: Random, plan: BuildingPlan, room: Rect, use: "bedroom" | "storage", avoid: WallSide) {
  const taken: Taken[] = [];
  if (use === "bedroom") {
    placeBacked(random, plan, room, "bed", 0.6, 1.12, taken, avoid);
    // No quarto maior, uma segunda cama às vezes; senão, um barril de roupa e tralha.
    if (room.width * room.height >= 20 && random.chance(0.6)) placeBacked(random, plan, room, "bed", 0.75, 1.12, taken, avoid);
    placeBacked(random, plan, room, "barrel", 0.45, 0.6, taken, avoid);
    return;
  }
  for (const role of ["storage", "barrel", "storage", "barrel"] as const) placeBacked(random, plan, room, role, 0.5, 0.6, taken, avoid);
}

/**
 * A casinha (2 a 4 cômodos): a sala com a porta da frente e, de um lado, dos dois lados ou atrás dela, os quartos e o
 * depósito. `compact` limita o fundo a 6 casas (o mapa pequeno): os cômodos ficam em fila. O cômodo do lado pode recuar
 * da frente, e a casa sai em L.
 */
export function planCottage(random: Random, rooms: 2 | 3 | 4, compact: boolean, turns: QuarterTurns): BuildingPlan {
  const avoid = SCREEN_BOTTOM[turns];
  if (rooms === 2 || compact) {
    const sides = rooms === 2 ? 1 : 2;
    const height = compact ? 6 : random.int(6, 7);
    const mainWidth = compact ? 6 : random.int(6, 7);
    const sideWidths = Array.from({ length: sides }, () => (compact ? 4 : random.int(4, 5)));
    const leftFirst = sides === 2 || random.chance(0.5);
    const mainCol = leftFirst ? sideWidths[0] : 0;
    const plan = emptyPlan(mainWidth + sideWidths.reduce((total, width) => total + width, 0), height);
    const main: Rect = { col: mainCol, row: 0, width: mainWidth, height };
    const small = sideWidths.map((width, index): Rect => {
      const setBack = random.int(0, 2);
      return { col: leftFirst && index === 0 ? 0 : mainCol + mainWidth, row: 0, width, height: height - setBack };
    });
    addRoom(plan, main);
    for (const room of small) addRoom(plan, room);
    openFront(plan, main, main.col + random.int(2, mainWidth - 3), 1);
    for (const room of small) joinRooms(plan, main, room);
    furnishMain(random, plan, main, avoid);
    small.forEach((room, index) => furnishSmallRoom(random, plan, room, index === 0 ? "bedroom" : "storage", avoid));
    return plan;
  }
  // Sala na frente, inteira, e uma faixa de 2 ou 3 cômodos atrás.
  const width = rooms === 3 ? random.int(9, 10) : random.int(11, 12);
  const backDepth = 4;
  const frontDepth = random.int(5, 6);
  const plan = emptyPlan(width, backDepth + frontDepth);
  const setIn = random.int(0, 2);
  const main: Rect = { col: random.chance(0.5) ? setIn : 0, row: backDepth, width: width - setIn, height: frontDepth };
  addRoom(plan, main);
  const count = rooms - 1;
  const small = Array.from({ length: count }, (_, index): Rect => {
    const from = Math.round((width * index) / count);
    return { col: from, row: 0, width: Math.round((width * (index + 1)) / count) - from, height: backDepth };
  });
  for (const room of small) addRoom(plan, room);
  openFront(plan, main, main.col + random.int(2, main.width - 3), 1);
  for (const room of small) joinRooms(plan, main, room);
  furnishMain(random, plan, main, avoid);
  const storage = random.int(0, count - 1);
  small.forEach((room, index) => furnishSmallRoom(random, plan, room, index === storage ? "storage" : "bedroom", avoid));
  return plan;
}

/** A casa estreita de cidade (2 cômodos): a sala com a porta para a rua e um quarto do lado. Cabe onde a casinha não cabe. */
export function planTownhouse(random: Random, compact: boolean, turns: QuarterTurns): BuildingPlan {
  const avoid = SCREEN_BOTTOM[turns];
  const height = compact ? 5 : random.int(5, 6);
  const mainWidth = compact ? 4 : random.int(4, 5);
  const plan = emptyPlan(mainWidth + 3, height);
  const mainFirst = random.chance(0.5);
  const main: Rect = { col: mainFirst ? 0 : 3, row: 0, width: mainWidth, height };
  const bedroom: Rect = { col: mainFirst ? mainWidth : 0, row: 0, width: 3, height };
  addRoom(plan, main);
  addRoom(plan, bedroom);
  openFront(plan, main, main.col + random.int(1, mainWidth - 2), 1);
  joinRooms(plan, main, bedroom);
  furnishMain(random, plan, main, avoid);
  furnishSmallRoom(random, plan, bedroom, "bedroom", avoid);
  return plan;
}

/** O casebre: um cômodo só, com cama e barril. A casa da guarda é ele, com o cavalete de armas posto por quem usa. */
export function planHut(random: Random, turns: QuarterTurns): BuildingPlan {
  const plan = emptyPlan(4, 5);
  const room: Rect = { col: 0, row: 0, width: 4, height: 5 };
  addRoom(plan, room);
  openFront(plan, room, random.int(1, 2), 1);
  const taken: Taken[] = [];
  placeBacked(random, plan, room, "bed", 0.6, 1.12, taken, SCREEN_BOTTOM[turns]);
  placeBacked(random, plan, room, "barrel", 0.45, 0.6, taken, SCREEN_BOTTOM[turns]);
  return plan;
}

/** Baia do celeiro: largura e fundo, em casas. */
const STALL_WIDTH = 3;
const STALL_DEPTH = 3;

/**
 * O celeiro: um vão só com o portão de 2 casas na frente e feno nos cantos; com `stalls`, uma fila de baias encostada
 * no fundo, separadas por cerca, cada uma com a sua passagem, cocho ou feno.
 */
export function planBarn(random: Random, compact: boolean, stalls: boolean): BuildingPlan {
  const width = compact ? 7 : random.int(9, 11);
  const height = compact ? 6 : random.int(7, 8);
  const plan = emptyPlan(width, height);
  const hall: Rect = { col: 0, row: 0, width, height };
  addRoom(plan, hall);
  openFront(plan, hall, Math.floor(width / 2) - 1, 2);
  const bale = (col: number, row: number) => plan.pieces.push({ kind: "hayBales", col, row, rotation: random.pick([0, 90]) });
  if (stalls) {
    const count = Math.floor(width / STALL_WIDTH);
    for (let index = 0; index < count; index++) {
      const from = index * STALL_WIDTH;
      const to = index === count - 1 ? width : from + STALL_WIDTH;
      if (index > 0) plan.rails.push({ from: { col: from, row: 0 }, to: { col: from, row: STALL_DEPTH } });
      // A frente da baia com uma passagem de uma casa e meia.
      plan.rails.push({ from: { col: from, row: STALL_DEPTH }, to: { col: to - 1.5, row: STALL_DEPTH } });
      const middle = (from + to) / 2;
      if (index === 0 || random.chance(0.6)) plan.pieces.push({ kind: "trough", col: middle, row: 0.75, rotation: 0 });
      else plan.pieces.push({ kind: "haystack", col: middle, row: 1.2, rotation: 0 });
    }
  } else {
    plan.pieces.push({ kind: "haystack", col: 1.3, row: 1.4, rotation: 0 });
    bale(width - 1.1, 1.2);
    bale(width - 2.7, 1.1);
    if (!compact) bale(width / 2 - 0.4, 1.1);
  }
  bale(1.1, height - 1.1);
  plan.pieces.push({ kind: random.chance(0.5) ? "sacks" : "barrel", col: width - 0.9, row: height - 0.9, rotation: random.int(0, 359) });
  plan.pieces.push({ kind: "barrel", col: width - 0.8, row: height - 1.9, rotation: random.int(0, 359) });
  return plan;
}

/** O barracão: um cômodo só, de ferramenta e depósito. */
export function planShed(random: Random): BuildingPlan {
  const width = random.int(4, 5);
  const height = 4;
  const plan = emptyPlan(width, height);
  const room: Rect = { col: 0, row: 0, width, height };
  addRoom(plan, room);
  openFront(plan, room, random.int(1, width - 2), 1);
  const pieces: readonly PropKind[] = ["planks", "crate", "sacks", "barrel"];
  const corners = [
    { col: 0.9, row: 0.9 },
    { col: width - 0.9, row: 0.9 },
    { col: width / 2, row: 0.8 },
    { col: width - 0.8, row: 2 },
  ];
  corners.forEach((corner, index) => plan.pieces.push({ kind: pieces[index], ...corner, rotation: random.int(0, 3) * 90 }));
  return plan;
}

/** A planta girada em quartos de volta (paredes, portas, móveis e o lado da frente juntos). */
export function turnPlan(plan: BuildingPlan, turns: QuarterTurns): BuildingPlan {
  if (turns === 0) return plan;
  const { width, height } = plan;
  const point = ({ x, y }: PlanePoint): PlanePoint =>
    turns === 1 ? { x: height - y, y: x } : turns === 2 ? { x: width - x, y: height - y } : { x: y, y: width - x };
  const spot = <Spot extends { col: number; row: number }>(at: Spot): Spot => {
    const moved = point({ x: at.col, y: at.row });
    return { ...at, col: roundToCent(moved.x), row: roundToCent(moved.y) };
  };
  const cell = (at: GridPos): GridPos => {
    const middle = point({ x: at.col + 0.5, y: at.row + 0.5 });
    return { col: middle.x - 0.5, row: middle.y - 0.5 };
  };
  const spin = <Spot extends { rotation: number }>(at: Spot): Spot => ({ ...at, rotation: (at.rotation + turns * 90) % 360 });
  const turnedWidth = turns === 2 ? width : height;
  const cells = new Uint8Array(width * height);
  for (let row = 0; row < height; row++)
    for (let col = 0; col < width; col++) {
      const to = cell({ col, row });
      cells[to.row * turnedWidth + to.col] = plan.cells[row * width + col];
    }
  return {
    ...plan,
    width: turnedWidth,
    height: turns === 2 ? height : width,
    cells,
    doors: plan.doors.map((door) => {
      const [first, second] = [cell(door.first), cell(door.second)].sort((one, other) => one.row - other.row || one.col - other.col);
      return { first, second };
    }),
    front: point(plan.front),
    facing: turns === 1 ? { x: -1, y: 0 } : turns === 2 ? { x: 0, y: -1 } : { x: 1, y: 0 },
    rails: plan.rails.map((rail) => ({ from: spot(rail.from), to: spot(rail.to) })),
    places: plan.places.map((place) => spin(spot(place))),
    pieces: plan.pieces.map((piece) => spin(spot(piece))),
  };
}
