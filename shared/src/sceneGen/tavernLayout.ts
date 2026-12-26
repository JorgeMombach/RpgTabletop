import type { GridPos } from "../types";
import { OUTSIDE, PORCH } from "./building";
import type { TavernPlace } from "./furniture";
import type { Level } from "./options";
import { roundToCent } from "./placement";
import type { Random } from "./random";

/**
 * A planta da taverna (docs/design/gerador.md, *Taverna: prédio e pátio*, B-48): o prédio por blocos na parte de
 * trás do mapa e o pátio de fora na frente, até a moldura. Os blocos:
 *
 * - o **salão**, com um tamanho máximo por tamanho de mapa (não cresce com o mapa: a briga é no meio dele);
 * - a **faixa do fundo**, atrás do salão: a cozinha (sempre em cima do salão, com o balcão na frente da porta dela),
 *   o depósito e, com muitos cômodos, quartos; a faixa pode ser mais estreita que o prédio (um recorte atrás) ou
 *   passar do salão para os lados (o T);
 * - as **alas**, uma de cada lado ou nenhuma, com quartos empilhados e, nas largas, um corredor encostado no salão;
 *   a ala pode avançar para o pátio (o L e o U);
 * - a **varanda**, às vezes, na frente da porta.
 *
 * Tudo com a frente embaixo; o `planTavern` (tavern.ts) espelha e vira por sorteio. A planta decide os **lugares** de
 * mobília; o que cada lugar vira sai da tabela `TAVERN_FURNITURE`.
 */

export type TavernSize = "small" | "medium" | "large";

export interface TavernLevels {
  chambers: Level;
  furniture: Level;
  mess: Level;
}

/** Região de cada casa: fora do prédio (`OUTSIDE`), a varanda (`PORCH`), o salão e, de `FIRST_ROOM` em diante, um cômodo cada. */
export const HALL = 1;
const FIRST_ROOM = 2;

/** Folga do prédio até a moldura, dos lados; atrás, de `BACK_MARGIN`. */
const SIDE_MARGIN = 2;
const BACK_MARGIN: Record<TavernSize, readonly [number, number]> = { small: [2, 2], medium: [2, 3], large: [2, 4] };
/** Cômodo menor que isto (casas), na sobra de uma faixa ou ala, é engolido pelo vizinho. */
const MIN_ROOM = 4;
/** Lado da área de luta. */
export const ARENA_SIDE: Record<TavernSize, number> = { small: 6, medium: 8, large: 8 };

/** Medidas dos blocos por tamanho de mapa (menor e maior), em casas. */
interface TavernDims {
  hallWidth: readonly [number, number];
  hallDepth: readonly [number, number];
  backDepth: readonly [number, number];
  wingWidth: readonly [number, number];
  /** Quanto a ala avança além da frente do salão. */
  projection: readonly [number, number];
  /** Fundo mínimo do pátio na frente do prédio. */
  patio: number;
  kitchenWidth: readonly [number, number];
  roomHeight: readonly [number, number];
}
const DIMS: Record<TavernSize, TavernDims> = {
  small: {
    hallWidth: [15, 19],
    hallDepth: [10, 11],
    backDepth: [4, 5],
    wingWidth: [5, 6],
    projection: [2, 3],
    patio: 3,
    kitchenWidth: [5, 6],
    roomHeight: [4, 4],
  },
  medium: {
    hallWidth: [18, 23],
    hallDepth: [12, 14],
    backDepth: [5, 6],
    wingWidth: [7, 8],
    projection: [3, 5],
    patio: 5,
    kitchenWidth: [6, 8],
    roomHeight: [4, 5],
  },
  large: {
    hallWidth: [20, 26],
    hallDepth: [13, 16],
    backDepth: [6, 8],
    wingWidth: [8, 10],
    projection: [4, 7],
    patio: 6,
    kitchenWidth: [7, 8],
    roomHeight: [4, 6],
  },
};
/** Ala com corredor: a partir desta largura (2 do corredor + o quarto). */
const CORRIDOR_WING = 7;
const CORRIDOR_WIDTH = 2;
/**
 * Alas por nível de *Cômodos*: chance da primeira e da segunda. No médio e no grande, o nível 0 já tem uma, para o
 * prédio não ficar minúsculo no meio do pátio.
 */
const WING_CHANCES: Record<TavernSize, readonly (readonly [number, number])[]> = {
  small: [
    [0, 0],
    [0.65, 0],
    [1, 0.6],
  ],
  medium: [
    [1, 0],
    [1, 0.35],
    [1, 0.8],
  ],
  large: [
    [1, 0],
    [1, 0.6],
    [1, 1],
  ],
};
/** Chance de a ala avançar para o pátio (senão fica rente à frente do salão). */
const PROJECTION_CHANCE = 0.65;
/** Chance de a faixa do fundo passar do salão para um lado sem ala (o T), e quanto. */
const OVERHANG_CHANCE = 0.45;
const OVERHANG: readonly [number, number] = [2, 4];
/** Quartos na faixa do fundo, por nível de *Cômodos* (os das alas vêm do fundo delas). */
const BACK_BEDROOMS: Record<TavernSize, readonly [number, number, number]> = { small: [0, 0, 1], medium: [0, 1, 2], large: [0, 1, 2] };
/** Varanda: chance, fundo e quanto de pátio ela pede na frente dela. */
const PORCH_CHANCE = 0.5;
export const PORCH_DEPTH = 2;
const PORCH_PATIO = 3;

/** Comprimento do balcão (menor e maior). */
const COUNTER_LENGTH: Record<TavernSize, readonly [number, number]> = { small: [3, 4], medium: [4, 5], large: [5, 6] };
/** Mesas no salão, por nível de *Mobília*. */
const TABLE_COUNTS: Record<TavernSize, readonly [number, number, number]> = { small: [2, 3, 5], medium: [3, 5, 8], large: [4, 7, 10] };
/** Grupos de mesas no salão (as mesas nascem perto do meio de um grupo). */
const TABLE_GROUPS: Record<TavernSize, readonly [number, number]> = { small: [1, 2], medium: [2, 3], large: [2, 4] };
const TABLE_GROUP_REACH = 4.5;
/** Tapetes no salão. */
const HALL_CARPETS: Record<TavernSize, number> = { small: 1, medium: 2, large: 2 };
/** Distância (casas) do assento ao meio da mesa. */
const SEAT_OFFSET = 0.95;
/**
 * Mesa comprida (B-49): parte das mesas vira mesa comprida com um banco de cada lado, se as outras mesas estão longe o
 * bastante para ela caber (é mais comprida que a redonda). Distância do banco ao meio da mesa, de través.
 */
const LONG_TABLE_CHANCE = 0.35;
const LONG_TABLE_GAP = 3.6;
const BENCH_OFFSET = 0.72;
/** Folga (casas) da lareira até o meio de uma porta, e as casas tentadas a partir do meio da parede. */
const FIREPLACE_DOOR_GAP = 2.2;
const FIREPLACE_SHIFTS: readonly number[] = [0, 1, -1, 2, -2, 3, -3, 4, -4];
/**
 * Barris de chope (B-49): atrás do balcão, mais longe da porta da cozinha que a prateleira (as distâncias tentadas, dos
 * dois lados), e a folga até o meio de uma porta.
 */
const TAP_FROM_DOOR: readonly number[] = Array.from({ length: 10 }, (_, step) => 3.9 + step * 0.6);
const TAP_DOOR_GAP = 1.6;
/** Fogão e bancada na parede de fora da cozinha: um de cada lado do meio. */
const STOVE_FROM_MIDDLE = 1;
const WORKTABLE_FROM_MIDDLE = 1.1;
/** Folgas (casas) das mesas: entre mesas (mais juntas com *Mobília* no máximo), até a área de luta, até uma porta, até a lareira. */
const TABLE_GAPS: readonly [number, number, number] = [3, 3, 2.6];
const TABLE_ARENA_GAP = 1.7;
const TABLE_DOOR_GAP = 2.2;
const TABLE_FIREPLACE_GAP = 2.5;
const TABLE_ATTEMPTS = 400;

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

type RoomKind = "kitchen" | "storage" | "bedroom" | "corridor";

interface Room extends Rect {
  kind: RoomKind;
  /** Região do cômodo no grid de regiões. */
  region: number;
  /** A parede de fora do cômodo, onde a cama encosta: a de cima (faixa do fundo) ou a do lado da ala. */
  outer: "top" | "left" | "right";
}

/** Uma porta de uma casa entre duas casas vizinhas (`first` antes de `second`, lendo a grade). */
export interface DoorEdge {
  first: GridPos;
  second: GridPos;
}

/** A planta antes de espelhar: regiões, chão, portas, vãos do parapeito, lugares e área de luta, com a frente embaixo. */
export interface LocalPlan {
  regions: Int16Array;
  carpet: Uint8Array;
  doors: DoorEdge[];
  /** Bordas entre a varanda e o pátio sem parapeito (a passagem). */
  openings: DoorEdge[];
  places: TavernPlace[];
  arena: { col: number; row: number; side: number };
  /** O meio da saída da porta da frente para o pátio (da varanda, se houver) e por onde o caminho sai. */
  entrance: { x: number; y: number };
}

/** Um lado do prédio. */
type Side = "left" | "right";

/**
 * A planta (B-48). Nenhuma, se a combinação sorteada não fechou (cômodo sem porta, área de luta sem lugar): quem
 * chama tenta outra semente.
 */
export function planLocal(random: Random, size: TavernSize, cols: number, rows: number, levels: TavernLevels): LocalPlan | undefined {
  const dims = DIMS[size];
  const side = ARENA_SIDE[size];

  // As alas: quantas, de que lado, largura e quanto avançam.
  const [firstChance, secondChance] = WING_CHANCES[size][levels.chambers];
  const wingCount = random.chance(firstChance) ? (random.chance(secondChance) ? 2 : 1) : 0;
  const wingSides: Side[] = wingCount === 2 ? ["left", "right"] : wingCount === 1 ? [random.chance(0.5) ? "left" : "right"] : [];
  const wingWidths = new Map<Side, number>(wingSides.map((wingSide) => [wingSide, random.int(...dims.wingWidth)]));
  const available = cols - 2 * SIDE_MARGIN;
  // O salão cabe entre as alas; se não couber nem o menor, a ala de um lado sai.
  let hallWidth = random.int(...dims.hallWidth);
  const wingsWidth = () => [...wingWidths.values()].reduce((total, width) => total + width, 0);
  if (available - wingsWidth() < dims.hallWidth[0] && wingSides.length > 1) wingWidths.delete(wingSides.pop() ?? "right");
  hallWidth = Math.min(hallWidth, available - wingsWidth());
  if (hallWidth < side + 3) return undefined;

  const backMargin = random.int(...BACK_MARGIN[size]);
  const backDepth = random.int(...dims.backDepth);
  const hall: Rect = { col: 0, row: backMargin + backDepth, width: hallWidth, height: random.int(...dims.hallDepth) };
  // O salão não pode deixar o pátio raso demais.
  hall.height = Math.min(hall.height, rows - dims.patio - hall.row);
  if (hall.height < side + 3) return undefined;
  const hallBottom = hall.row + hall.height;
  const slack = available - wingsWidth() - hallWidth;
  hall.col = SIDE_MARGIN + (wingWidths.get("left") ?? 0) + random.int(0, Math.max(0, slack));

  const wings = new Map<Side, Rect>();
  for (const wingSide of wingWidths.keys()) {
    const width = wingWidths.get(wingSide) ?? 0;
    const room = rows - dims.patio - hallBottom;
    const projection = random.chance(PROJECTION_CHANCE) ? Math.min(room, random.int(...dims.projection)) : 0;
    wings.set(wingSide, {
      col: wingSide === "left" ? hall.col - width : hall.col + hall.width,
      row: hall.row,
      width,
      height: hall.height + (projection >= 2 ? projection : 0),
    });
  }

  // Até onde a faixa do fundo pode ir: até a ala de cada lado ou, sem ala, um pouco além do salão (o T), às vezes.
  const limitOf = (wingSide: Side): number => {
    const wing = wings.get(wingSide);
    if (wing) return wingSide === "left" ? wing.col : wing.col + wing.width;
    const overhang = random.chance(OVERHANG_CHANCE) ? random.int(...OVERHANG) : 0;
    return wingSide === "left" ? Math.max(SIDE_MARGIN, hall.col - overhang) : Math.min(cols - SIDE_MARGIN, hall.col + hall.width + overhang);
  };
  const bandLimit = { from: limitOf("left"), to: limitOf("right") };

  const regions = new Int16Array(cols * rows);
  const fill = (rect: Rect, region: number) => {
    for (let row = rect.row; row < rect.row + rect.height; row++)
      for (let col = rect.col; col < rect.col + rect.width; col++) regions[row * cols + col] = region;
  };
  const regionAt = (col: number, row: number) => (col < 0 || row < 0 || col >= cols || row >= rows ? OUTSIDE : regions[row * cols + col]);
  const isHall = (col: number, row: number) => regionAt(Math.floor(col), Math.floor(row)) === HALL;
  fill(hall, HALL);

  let region = FIRST_ROOM;
  const rooms: Room[] = [];
  // As alas: corredor encostado no salão (nas largas) e quartos empilhados na parede de fora.
  for (const [wingSide, wing] of wings) {
    const corridor = wing.width >= CORRIDOR_WING;
    if (corridor)
      rooms.push({
        kind: "corridor",
        region: region++,
        outer: wingSide,
        col: wingSide === "left" ? wing.col + wing.width - CORRIDOR_WIDTH : wing.col,
        row: wing.row,
        width: CORRIDOR_WIDTH,
        height: wing.height,
      });
    const roomCol = corridor && wingSide === "right" ? wing.col + CORRIDOR_WIDTH : wing.col;
    const roomWidth = corridor ? wing.width - CORRIDOR_WIDTH : wing.width;
    const bottom = wing.row + wing.height;
    let row = wing.row;
    const stack: Room[] = [];
    while (bottom - row >= MIN_ROOM) {
      const height = Math.min(bottom - row, random.int(...dims.roomHeight));
      stack.push({ kind: "bedroom", region: region++, outer: wingSide, col: roomCol, row, width: roomWidth, height });
      row += height;
    }
    const last = stack[stack.length - 1];
    if (last) last.height = bottom - last.row;
    // Na ala sem corredor que avança, o último cômodo (só com porta para o de cima) vira depósito.
    if (!corridor && wing.height > hall.height && last && stack.length > 1) last.kind = "storage";
    rooms.push(...stack);
  }

  // A faixa do fundo: a cozinha em cima do salão; depósito e quartos a um lado e ao outro, enquanto couberem.
  const bandKinds: RoomKind[] = [];
  if (levels.chambers > 0 || size !== "small") bandKinds.push("storage");
  for (let count = 0; count < BACK_BEDROOMS[size][levels.chambers]; count++) bandKinds.push("bedroom");
  const kitchenWidth = random.int(...dims.kitchenWidth);
  const kitchenCol = random.int(hall.col + 1, Math.max(hall.col + 1, hall.col + hall.width - kitchenWidth - 1));
  const bandRow = backMargin;
  const band: Room[] = [{ kind: "kitchen", region: region++, outer: "top", col: kitchenCol, row: bandRow, width: kitchenWidth, height: backDepth }];
  let bandLeft = kitchenCol;
  let bandRight = kitchenCol + kitchenWidth;
  let towardLeft = random.chance(0.5);
  for (const kind of bandKinds) {
    const width = kind === "storage" ? random.int(4, 6) : random.int(4, 5);
    for (const tryLeft of [towardLeft, !towardLeft]) {
      if (tryLeft && bandLeft - width >= bandLimit.from) {
        bandLeft -= width;
        band.push({ kind, region: region++, outer: "top", col: bandLeft, row: bandRow, width, height: backDepth });
        break;
      }
      if (!tryLeft && bandRight + width <= bandLimit.to) {
        band.push({ kind, region: region++, outer: "top", col: bandRight, row: bandRow, width, height: backDepth });
        bandRight += width;
        break;
      }
    }
    towardLeft = !towardLeft;
  }
  // Em cima de uma ala a faixa vai até a ponta dela: mais quartos enquanto couberem; a sobra estreita (ou, sem ala,
  // a de menos de um cômodo) o cômodo da ponta engole, para não ficar um dente.
  while (wings.has("left") && bandLeft - bandLimit.from >= MIN_ROOM + 1) {
    const width = Math.min(5, bandLeft - bandLimit.from);
    bandLeft -= width;
    band.push({ kind: "bedroom", region: region++, outer: "top", col: bandLeft, row: bandRow, width, height: backDepth });
  }
  while (wings.has("right") && bandLimit.to - bandRight >= MIN_ROOM + 1) {
    const width = Math.min(5, bandLimit.to - bandRight);
    band.push({ kind: "bedroom", region: region++, outer: "top", col: bandRight, row: bandRow, width, height: backDepth });
    bandRight += width;
  }
  const leftmost = band.reduce((best, room) => (room.col < best.col ? room : best));
  const rightmost = band.reduce((best, room) => (room.col + room.width > best.col + best.width ? room : best));
  const leftGap = bandLeft - bandLimit.from;
  if (leftGap > 0 && (leftGap < MIN_ROOM || wings.has("left"))) {
    leftmost.col -= leftGap;
    leftmost.width += leftGap;
  }
  const rightGap = bandLimit.to - bandRight;
  if (rightGap > 0 && (rightGap < MIN_ROOM || wings.has("right"))) rightmost.width += rightGap;
  rooms.push(...band);
  // Os corredores primeiro: os quartos da ala procuram porta neles antes de procurar num vizinho.
  rooms.sort((left, right) => Number(right.kind === "corridor") - Number(left.kind === "corridor"));
  for (const room of rooms) fill(room, room.region);

  // Portas: a da frente (2 casas, do salão para o pátio) e uma por cômodo.
  const doors: DoorEdge[] = [];
  const frontRow = hallBottom - 1;
  const frontCol = Math.min(hall.col + hall.width - 4, Math.max(hall.col + 2, hall.col + Math.floor(hall.width / 2) - 1 + random.int(-3, 3)));
  for (const col of [frontCol, frontCol + 1]) doors.push({ first: { col, row: frontRow }, second: { col, row: hallBottom } });
  const kitchen = band[0];
  const roomDoors = new Map<number, DoorEdge>();
  // A porta da cozinha fica na linha do salão, para o balcão ficar na frente dela.
  const kitchenDoor = middleEdge(edgesBetween(kitchen, HALL, regionAt).filter((edge) => edge.second.row === hall.row));
  if (kitchenDoor) roomDoors.set(kitchen.region, kitchenDoor);
  for (const room of rooms)
    if (!roomDoors.has(room.region)) {
      const door = middleEdge(edgesBetween(room, HALL, regionAt));
      if (door) roomDoors.set(room.region, door);
    }
  // Cômodo sem parede com o salão: porta para um vizinho que já tem caminho (o corredor primeiro).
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
  if (rooms.some((room) => !roomDoors.has(room.region))) return undefined;
  doors.push(...roomDoors.values());

  // A varanda: na frente da porta, de tábua, com parapeito e um vão de 2 casas na frente da porta.
  const openings: DoorEdge[] = [];
  const places: TavernPlace[] = [];
  let entrance = { x: frontCol + 1, y: hallBottom + 0.5 };
  if (rows - hallBottom >= PORCH_DEPTH + PORCH_PATIO && random.chance(PORCH_CHANCE)) {
    const width = Math.min(hall.width, random.int(6, 9));
    const from = Math.min(hall.col + hall.width - width, Math.max(hall.col, frontCol + 1 - Math.floor(width / 2)));
    fill({ col: from, row: hallBottom, width, height: PORCH_DEPTH }, PORCH);
    for (const col of [frontCol, frontCol + 1])
      openings.push({ first: { col, row: hallBottom + PORCH_DEPTH - 1 }, second: { col, row: hallBottom + PORCH_DEPTH } });
    // Barris no canto da varanda mais longe do vão.
    const leftCorner = frontCol - from > from + width - 1 - (frontCol + 1);
    places.push({ role: "barrel", col: leftCorner ? from + 0.9 : from + width - 1.7, row: hallBottom + 0.9, rotation: 0 });
    entrance = { x: frontCol + 1, y: hallBottom + PORCH_DEPTH + 0.5 };
  }
  // Lanternas de fora: dos dois lados da porta e na frente de cada ala.
  places.push({ role: "lantern", col: frontCol - 0.6, row: entrance.y + 0.4, rotation: 0 });
  places.push({ role: "lantern", col: frontCol + 2.6, row: entrance.y + 0.4, rotation: 0 });
  for (const wing of wings.values()) places.push({ role: "lantern", col: wing.col + wing.width / 2, row: wing.row + wing.height + 1, rotation: 0 });

  const doorCenters = doors.map((door) => ({ x: (door.first.col + door.second.col) / 2 + 0.5, y: (door.first.row + door.second.row) / 2 + 0.5 }));

  // Balcão na frente da porta da cozinha, com uma casa atrás para quem serve; a prateleira encostada na parede.
  const doorCol = kitchenDoor ? kitchenDoor.first.col : hall.col + Math.floor(hall.width / 2);
  const counterLength = random.int(...COUNTER_LENGTH[size]);
  const counterCol = Math.min(hall.col + hall.width - 1 - counterLength / 2, Math.max(hall.col + 1 + counterLength / 2, doorCol + 0.5 + random.int(-1, 1)));
  places.push({ role: "counter", col: counterCol, row: hall.row + 1.5, rotation: 0, length: counterLength });
  const shelfSide = counterCol >= doorCol + 0.5 ? 1 : -1;
  places.push({ role: "shelf", col: doorCol + 0.5 + shelfSide * 2, row: hall.row + 0.4, rotation: 0 });

  // Barris de chope na parede de trás: do lado da prateleira ou do outro, o primeiro longe das portas e dentro do salão.
  const tapCol = TAP_FROM_DOOR.flatMap((distance) => [shelfSide * distance, -shelfSide * distance])
    .map((offset) => doorCol + 0.5 + offset)
    .find(
      (col) =>
        col > hall.col + 1.2 &&
        col < hall.col + hall.width - 1.2 &&
        doorCenters.every((door) => (door.x - col) * (door.x - col) + (door.y - hall.row - 0.45) * (door.y - hall.row - 0.45) >= TAP_DOOR_GAP * TAP_DOOR_GAP),
    );
  if (tapCol !== undefined) places.push({ role: "tap", col: roundToCent(tapCol), row: hall.row + 0.45, rotation: 0 });

  // Lareira no meio de uma parede do lado do salão: a sem ala; sem ou com as duas, a mais longe do balcão.
  const counterNearLeft = counterCol - hall.col < hall.col + hall.width - counterCol;
  const fireplaceLeft = wings.has("left") !== wings.has("right") ? wings.has("right") : !counterNearLeft;
  // No meio da parede ou, se uma porta do lado cair ali, na casa mais perto do meio longe das portas (a lareira é um
  // objeto de verdade desde o B-49, e objeto não fica na porta).
  const fireplaceCol = fireplaceLeft ? hall.col + 0.5 : hall.col + hall.width - 0.5;
  const middleRow = hall.row + Math.floor(hall.height / 2) + 0.5;
  const clearOfDoors = (row: number) =>
    doorCenters.every((door) => (door.x - fireplaceCol) * (door.x - fireplaceCol) + (door.y - row) * (door.y - row) >= FIREPLACE_DOOR_GAP * FIREPLACE_DOOR_GAP);
  const fireplaceRow =
    FIREPLACE_SHIFTS.map((shift) => middleRow + shift).find((row) => row > hall.row + 1 && row < hall.row + hall.height - 1 && clearOfDoors(row)) ?? middleRow;
  const fireplace = { col: fireplaceCol, row: fireplaceRow };
  places.push({ role: "fireplace", col: fireplace.col, row: fireplace.row, rotation: fireplaceLeft ? 270 : 90 });

  // Área de luta no salão, longe do balcão e da lareira.
  const arenaCols = [hall.col + (fireplaceLeft ? 2 : 1), hall.col + hall.width - side - (fireplaceLeft ? 1 : 2)] as const;
  const arenaRows = [hall.row + 3, hall.row + hall.height - side] as const;
  if (arenaCols[1] < arenaCols[0] || arenaRows[1] < arenaRows[0]) return undefined;
  const arena = { col: random.int(...arenaCols), row: random.int(...arenaRows), side };

  placeTables(
    random,
    places,
    hall,
    arena,
    doorCenters,
    fireplace,
    TABLE_COUNTS[size][levels.furniture],
    TABLE_GAPS[levels.furniture],
    TABLE_GROUPS[size],
    isHall,
  );
  for (const room of rooms) placeRoomFurniture(random, places, room, roomDoors.get(room.region));

  const carpet = new Uint8Array(cols * rows);
  layCarpets(random, carpet, cols, rooms, hall, arena, HALL_CARPETS[size]);
  return { regions, carpet, doors, openings, places, arena, entrance };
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
 * Mesas em grupos no salão (nunca em grade: lugar e giro sorteados): cada mesa nasce perto do meio de um grupo, fora
 * da área de luta, longe do balcão, das portas e da lareira; cada uma com 2 a 4 assentos em volta. Ao menos 4
 * assentos no total. Se os grupos não couberem as mesas pedidas, o resto vai solto pelo salão.
 */
function placeTables(
  random: Random,
  places: TavernPlace[],
  hall: Rect,
  arena: { col: number; row: number; side: number },
  doorCenters: readonly { x: number; y: number }[],
  fireplace: { col: number; row: number },
  wanted: number,
  tableGap: number,
  groupRange: readonly [number, number],
  isHall: (col: number, row: number) => boolean,
) {
  const farFrom = (col: number, row: number, x: number, y: number, gap: number) => (col - x) * (col - x) + (row - y) * (row - y) >= gap * gap;
  const tables: { col: number; row: number; tilt: (typeof TABLE_TILTS)[number]; quarter: number; free: number[] }[] = [];
  const top = hall.row + 3.6;
  const bottom = hall.row + hall.height - 1.4;
  const left = hall.col + 1.4;
  const right = hall.col + hall.width - 1.4;
  const outsideArena = (col: number, row: number, gap: number) =>
    !(col > arena.col - gap && col < arena.col + arena.side + gap && row > arena.row - gap && row < arena.row + arena.side + gap);
  // Os meios dos grupos: pontos do salão fora da área de luta.
  const groups: { x: number; y: number }[] = [];
  const groupCount = random.int(...groupRange);
  for (let attempt = 0; attempt < 60 && groups.length < groupCount && bottom > top && right > left; attempt++) {
    const x = left + random.next() * (right - left);
    const y = top + random.next() * (bottom - top);
    if (outsideArena(x, y, TABLE_ARENA_GAP + 0.5) && groups.every((group) => farFrom(x, y, group.x, group.y, TABLE_GROUP_REACH * 1.5))) groups.push({ x, y });
  }
  for (let attempt = 0; attempt < TABLE_ATTEMPTS && tables.length < wanted && bottom > top && right > left; attempt++) {
    const col = roundToCent(left + random.next() * (right - left));
    const row = roundToCent(top + random.next() * (bottom - top));
    // Nas primeiras três quartas partes das tentativas, só perto de um grupo; depois, solta.
    if (attempt < TABLE_ATTEMPTS * 0.75 && groups.length > 0 && groups.every((group) => farFrom(col, row, group.x, group.y, TABLE_GROUP_REACH))) continue;
    if (!outsideArena(col, row, TABLE_ARENA_GAP)) continue;
    if (![-1.4, 1.4].every((alongCol) => [-1.4, 1.4].every((alongRow) => isHall(col + alongCol, row + alongRow)))) continue;
    if (!farFrom(col, row, fireplace.col, fireplace.row, TABLE_FIREPLACE_GAP)) continue;
    if (!doorCenters.every((door) => farFrom(col, row, door.x, door.y, TABLE_DOOR_GAP))) continue;
    if (!tables.every((table) => farFrom(col, row, table.col, table.row, tableGap))) continue;
    tables.push({ col, row, tilt: random.pick(TABLE_TILTS), quarter: random.int(0, 1), free: [0, 1, 2, 3] });
  }
  const seatAt = (table: (typeof tables)[number]) => {
    const seatSide = table.free.splice(random.int(0, table.free.length - 1), 1)[0];
    // Lado do assento (0 em cima, 1 à direita, 2 embaixo, 3 à esquerda) girado pela mesa, sem trigonometria.
    const [along, across] = [
      [0, -SEAT_OFFSET],
      [SEAT_OFFSET, 0],
      [0, SEAT_OFFSET],
      [-SEAT_OFFSET, 0],
    ][(seatSide + table.quarter) % 4];
    const { cos, sin } = table.tilt;
    places.push({
      role: "seat",
      col: roundToCent(table.col + along * cos - across * sin),
      row: roundToCent(table.row + along * sin + across * cos),
      rotation: ((((seatSide + table.quarter) * 90 + 180 + table.tilt.degrees) % 360) + 360) % 360,
    });
  };
  let seats = 0;
  for (const table of tables) {
    const rotation = (table.quarter * 90 + table.tilt.degrees + 360) % 360;
    const long =
      random.chance(LONG_TABLE_CHANCE) && tables.every((other) => other === table || farFrom(table.col, table.row, other.col, other.row, LONG_TABLE_GAP));
    if (long) {
      // um banco de cada lado, de través do comprimento (girado com a mesa, sem trigonometria)
      places.push({ role: "longTable", col: table.col, row: table.row, rotation });
      for (const side of [-1, 1]) {
        const [along, across] = table.quarter === 0 ? [0, side * BENCH_OFFSET] : [-side * BENCH_OFFSET, 0];
        const { cos, sin } = table.tilt;
        places.push({
          role: "bench",
          col: roundToCent(table.col + along * cos - across * sin),
          row: roundToCent(table.row + along * sin + across * cos),
          rotation,
        });
      }
      table.free = [];
      seats += 4;
      continue;
    }
    places.push({ role: "table", col: table.col, row: table.row, rotation });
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
 * cantos (fora o da porta); no quarto, a cama encostada na parede de fora. O corredor fica livre.
 */
function placeRoomFurniture(random: Random, places: TavernPlace[], room: Room, door: DoorEdge | undefined) {
  const doorCenter = door ? { x: (door.first.col + door.second.col) / 2 + 0.5, y: (door.first.row + door.second.row) / 2 + 0.5 } : null;
  const clearOfDoor = (col: number, row: number) =>
    !doorCenter || (col - doorCenter.x) * (col - doorCenter.x) + (row - doorCenter.y) * (row - doorCenter.y) >= 1.8 * 1.8;
  const middleCol = room.col + room.width / 2;
  if (room.kind === "corridor") return;
  if (room.kind === "kitchen") {
    places.push({ role: "stove", col: roundToCent(middleCol - STOVE_FROM_MIDDLE), row: room.row + 0.5, rotation: 0 });
    places.push({ role: "worktable", col: roundToCent(middleCol + WORKTABLE_FROM_MIDDLE), row: room.row + 0.5, rotation: 0 });
    places.push({ role: "table", col: roundToCent(middleCol), row: roundToCent(room.row + room.height / 2 + 0.3), rotation: 0 });
    return;
  }
  if (room.kind === "storage") {
    // O segundo volume da pilha fica ao lado do primeiro: sempre para dentro do cômodo, senão atravessa a parede (B-84).
    const intoRoom = (corner: { col: number; row: number }, pick: number) =>
      pick % 2 === 0 ? (corner.col < middleCol ? 0 : 180) : corner.row < room.row + room.height / 2 ? 90 : 270;
    const corners = [
      { col: room.col + 0.9, row: room.row + 0.9 },
      { col: room.col + room.width - 0.9, row: room.row + 0.9 },
      { col: room.col + 0.9, row: room.row + room.height - 0.9 },
      { col: room.col + room.width - 0.9, row: room.row + room.height - 0.9 },
    ].filter((corner) => clearOfDoor(corner.col, corner.row));
    corners.forEach((corner, index) =>
      places.push({
        role: index % 2 === 0 ? "storage" : "barrel",
        col: roundToCent(corner.col),
        row: roundToCent(corner.row),
        rotation: intoRoom(corner, random.int(0, 3)),
      }),
    );
    return;
  }
  // Quarto: a cama na parede de fora, longe da porta.
  for (let attempt = 0; attempt < 6; attempt++) {
    const spot =
      room.outer === "top"
        ? { col: room.col + 1 + random.next() * (room.width - 2), row: room.row + 1, rotation: 0 }
        : room.outer === "right"
          ? { col: room.col + room.width - 1, row: room.row + 1 + random.next() * (room.height - 2), rotation: 90 }
          : { col: room.col + 1, row: room.row + 1 + random.next() * (room.height - 2), rotation: 270 };
    if (!clearOfDoor(spot.col, spot.row) && attempt < 5) continue;
    places.push({ role: "bed", col: roundToCent(spot.col), row: roundToCent(spot.row), rotation: spot.rotation });
    return;
  }
}

/** Tapetes: em parte dos quartos (com uma casa de folga das paredes) e um ou dois no salão, fora da área de luta. */
function layCarpets(
  random: Random,
  carpet: Uint8Array,
  cols: number,
  rooms: Room[],
  hall: Rect,
  arena: { col: number; row: number; side: number },
  hallCarpets: number,
) {
  const fill = (rect: Rect) => {
    for (let row = rect.row; row < rect.row + rect.height; row++) for (let col = rect.col; col < rect.col + rect.width; col++) carpet[row * cols + col] = 1;
  };
  for (const room of rooms)
    if (room.kind === "bedroom" && room.width >= 4 && room.height >= 4 && random.chance(0.6))
      fill({ col: room.col + 1, row: room.row + 1, width: room.width - 2, height: room.height - 2 });
  const hallRugs: Rect[] = [];
  let laid = 0;
  for (let attempt = 0; attempt < 40 && laid < hallCarpets; attempt++) {
    const width = random.int(3, 4);
    const height = random.int(2, 3);
    const col = random.int(hall.col + 1, Math.max(hall.col + 1, hall.col + hall.width - 1 - width));
    const row = random.int(hall.row + 3, Math.max(hall.row + 3, hall.row + hall.height - 1 - height));
    const touchesArena = col < arena.col + arena.side && arena.col < col + width && row < arena.row + arena.side && arena.row < row + height;
    if (touchesArena || col + width > hall.col + hall.width || row + height > hall.row + hall.height) continue;
    // dois tapetes encostados viram uma mancha só, em "L" (B-84): sempre uma casa de chão entre eles
    if (hallRugs.some((rug) => col <= rug.col + rug.width && rug.col <= col + width && row <= rug.row + rug.height && rug.row <= row + height)) continue;
    const rug: Rect = { col, row, width, height };
    fill(rug);
    hallRugs.push(rug);
    laid++;
  }
}
