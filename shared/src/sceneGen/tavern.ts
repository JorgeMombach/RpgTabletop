import { paintFloor, type FloorChunks } from "../floor";
import { snapSconce } from "../sconce";
import { paintTerrain, type TerrainChunks } from "../terrain";
import { PROP_DEFAULTS, type GridPos, type MapTorch, type MapTorchStyle, type PropKind, type Wall } from "../types";
import { touchesWall, WALL_CLEARANCE } from "../wallClearance";
import { TAVERN_FURNITURE, type TavernFurniture, type TavernPlace } from "./furniture";
import { CellGrid } from "./grid";
import { GroundGrid, groundRuns } from "./ground";
import { GEN_CAPS, type Level } from "./options";
import { createPropPlacer, roundToCent, type Obstacle, type PropPlacer } from "./placement";
import { createRandom, type Random } from "./random";
import type { GeneratedScene, SceneDetail } from "./scene";

/**
 * Taverna (docs/design/gerador.md): prédio de madeira com o salão (a área de luta, mesas soltas, balcão e lareira) e
 * os cômodos numa faixa no fundo e, no nível alto, noutra ao lado; um quintal de terra batida na frente, até a
 * moldura, com a porta da frente dando para ele. O contorno (B-48) varia com a semente: a ala para a frente (o salão
 * perde um canto da frente e o quintal entra nele: o L), o recorte de um canto do fundo e a varanda na porta. A planta decide os **lugares** de mobília; o que cada lugar vira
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
/** A varanda (B-48): tábua do lado de fora da porta da frente, com parapeito e um vão para o quintal. */
const PORCH = -2;
/** Fundo da varanda (casas). */
const PORCH_DEPTH = 2;
/** Chances de cada traço do contorno (B-48): a ala para a frente (o L), o recorte num canto do fundo e a varanda. */
const FRONT_CUT_CHANCE = 0.6;
const BACK_NOTCH_CHANCE = 0.5;
const PORCH_CHANCE = 0.5;
/** Com a ala, chance de a porta da frente ficar no canto de dentro do L (e não na frente comprida). */
const CORNER_DOOR_CHANCE = 0.5;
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

/** A planta antes de espelhar: regiões, chão, portas, vãos do parapeito, lugares e área de luta, com a frente embaixo. */
interface LocalPlan {
  regions: Int16Array;
  carpet: Uint8Array;
  doors: DoorEdge[];
  /** Bordas entre a varanda e o quintal sem parapeito (a passagem). */
  openings: DoorEdge[];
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
  // Planta que não fecha (o contorno não deixou lugar para a área de luta) ou passa do teto de paredes: outra semente
  // derivada; a última tentativa é o retângulo simples, que sempre fecha.
  let plan: GeneratedScene | undefined;
  for (let attempt = 0; attempt < PLAN_ATTEMPTS && (!plan || plan.walls.length > GEN_CAPS.walls); attempt++)
    plan = planTavern(createRandom(seed + attempt), size, cols, rows, levels, attempt < PLAN_ATTEMPTS - 1) ?? plan;
  if (!plan) throw new Error("A taverna não saiu nem com o retângulo simples.");
  const { props, torches } = furnishTavern(createRandom((seed ^ FURNISH_SEED_MIX) >>> 0), plan, furniture, size, levels.mess);
  const scene = { ...plan, props, torches };
  if (detail === "preview") return scene;
  const paint = paintTavern(createRandom((seed ^ PAINT_SEED_MIX) >>> 0), scene.ground);
  return { ...scene, terrain: paint.terrain, floors: paint.floors };
}

/**
 * A planta e os lugares de mobília (sem objetos nem luz: isso é da `furnishTavern`). `shaped` sorteia o contorno
 * (B-48); sem ele, o retângulo simples. Nenhuma, se o contorno sorteado não deixou lugar para a área de luta.
 */
export function planTavern(random: Random, size: TavernSize, cols: number, rows: number, levels: TavernLevels, shaped = true): GeneratedScene | undefined {
  const local = planLocal(random, size, cols, rows, levels, shaped);
  if (!local) return undefined;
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
  const keysOf = (edges: readonly DoorEdge[]) =>
    new Set(
      edges.map((edge) => {
        const [first, second] = [edge.first, edge.second]
          .map((cell) => ({ col: cellCol(cell.col), row: cellRow(cell.row) }))
          .sort((left, right) => left.row - right.row || left.col - right.col);
        return edgeKey(first, second);
      }),
    );
  const doorKeys = keysOf(local.doors);
  const openKeys = keysOf(local.openings);
  const places = local.places.map((place): TavernPlace => ({ ...place, col: pointCol(place.col), row: pointRow(place.row), rotation: turn(place.rotation) }));
  const { side } = local.arena;
  const arena = { col: mirror ? cols - local.arena.col - side : local.arena.col, row: flip ? rows - local.arena.row - side : local.arena.row, side };
  const walls = buildTavernWalls(regions, doorKeys, openKeys, cols, rows);
  return { cols, rows, frameStyle: "wood", wallStyle: "wood", indoor: true, terrain: {}, floors: {}, relief: {}, walls, torches: [], props: [], stairs: [], bridges: [], currents: [], walkable, ground, arena, places };
}

/** Chave de uma borda entre duas casas vizinhas, `first` antes de `second` na leitura da grade. */
function edgeKey(first: GridPos, second: GridPos): string {
  return `${first.col},${first.row}|${second.col},${second.row}`;
}

function planLocal(random: Random, size: TavernSize, cols: number, rows: number, levels: TavernLevels, shaped: boolean): LocalPlan | undefined {
  const side = ARENA_SIDE[size];
  const hasSide = levels.chambers === 2;
  // Contorno (B-48), sorteado antes das medidas: a varanda na frente comprida pede um quintal mais fundo.
  const wantsCut = shaped && random.chance(FRONT_CUT_CHANCE);
  const wantsNotch = shaped && random.chance(BACK_NOTCH_CHANCE);
  const wantsPorch = shaped && random.chance(PORCH_CHANCE);
  const wantsCornerDoor = wantsCut && random.chance(CORNER_DOOR_CHANCE);

  // Prédio: folga da moldura dos lados e no fundo; na frente, o quintal até a moldura.
  const building: Rect = { col: random.int(2, 3), row: random.int(2, 3), width: 0, height: 0 };
  building.width = cols - random.int(2, 3) - building.col;
  const backDepthOf = (height: number) => Math.min(8, Math.max(5, Math.round(height * 0.3)));
  let yardDepth = YARD_DEPTH;
  if (wantsPorch && !wantsCornerDoor) {
    const height = rows - YARD_DEPTH - PORCH_DEPTH - building.row;
    if (height - backDepthOf(height) >= side + 5) yardDepth += PORCH_DEPTH;
  }
  building.height = rows - yardDepth - building.row;
  const front = building.row + building.height;
  const backDepth = backDepthOf(building.height);
  const sideWidth = hasSide ? Math.min(8, Math.max(5, Math.round(building.width * 0.2))) : 0;
  /** O miolo do salão: abaixo da faixa do fundo e à esquerda da faixa do lado. */
  const core: Rect = { col: building.col, row: building.row + backDepth, width: building.width - sideWidth, height: building.height - backDepth };

  // A ala (o L): o salão perde um canto da frente e o quintal entra nele. Com a faixa do lado, o canto é o da esquerda
  // (a faixa vira a ala que avança). Sobram ao menos 5 linhas de salão em cima e a área de luta folgada ao lado.
  let cut: Rect | undefined;
  let cutLeft = true;
  const cutDepthMax = Math.min(6, core.height - 5);
  const cutWidthRange = [Math.max(5, Math.round(core.width * 0.3)), Math.min(Math.round(core.width * 0.45), core.width - side - 3)] as const;
  if (wantsCut && cutDepthMax >= 3 && cutWidthRange[1] >= cutWidthRange[0]) {
    cutLeft = hasSide || random.chance(0.5);
    const width = random.int(...cutWidthRange);
    const depth = random.int(3, cutDepthMax);
    cut = { col: cutLeft ? core.col : core.col + core.width - width, row: front - depth, width, height: depth };
  }
  // O recorte do fundo: um canto da faixa dos cômodos fica de fora (a faixa encolhe; os cômodos cabem no resto).
  let notch: Rect | undefined;
  if (wantsNotch) {
    const width = random.int(4, 7);
    notch = { col: random.chance(0.5) ? building.col : building.col + building.width - width, row: building.row, width, height: backDepth };
  }
  const band = { from: building.col, to: building.col + building.width };
  if (notch && notch.col === building.col) band.from += notch.width;
  else if (notch) band.to -= notch.width;

  const regions = new Int16Array(cols * rows);
  const fill = (rect: Rect, region: number) => {
    for (let row = rect.row; row < rect.row + rect.height; row++) for (let col = rect.col; col < rect.col + rect.width; col++) regions[row * cols + col] = region;
  };
  fill(building, HALL);
  if (notch) fill(notch, OUTSIDE);
  if (cut) fill(cut, YARD);
  fill({ col: building.col, row: front, width: building.width, height: rows - front }, YARD);
  const regionAt = (col: number, row: number) => (col < 0 || row < 0 || col >= cols || row >= rows ? OUTSIDE : regions[row * cols + col]);
  const isHall = (col: number, row: number) => regionAt(Math.floor(col), Math.floor(row)) === HALL;

  const rooms = layRooms(random, size, levels.chambers, building, core, backDepth, sideWidth, band);
  for (const room of rooms) fill(room, room.region);

  // Portas: a da frente (2 casas, do salão para o quintal) e uma por cômodo. A da frente fica no trecho reto da frente
  // que sobrou da ala ou, às vezes, no canto de dentro do L (a parede recuada).
  const doors: DoorEdge[] = [];
  const cornerDoor = cut !== undefined && wantsCornerDoor;
  const doorRow = cut && cornerDoor ? cut.row - 1 : front - 1;
  const segment = cut
    ? cornerDoor
      ? { from: cut.col, to: cut.col + cut.width - 1 }
      : cutLeft
        ? { from: cut.col + cut.width, to: core.col + core.width - 1 }
        : { from: core.col, to: cut.col - 1 }
    : { from: core.col, to: core.col + core.width - 1 };
  const frontCol = Math.min(segment.to - 3, Math.max(segment.from + 2, Math.floor((segment.from + segment.to) / 2) + random.int(-3, 3)));
  for (const col of [frontCol, frontCol + 1]) doors.push({ first: { col, row: doorRow }, second: { col, row: doorRow + 1 } });

  // A varanda: na frente da porta, de tábua, com parapeito e um vão de 2 casas na frente da porta. Na frente comprida
  // só se o quintal ganhou a fundura dela; no canto do L, cabe sempre (a ala tem 3 casas ou mais de fundo).
  const openings: DoorEdge[] = [];
  const places: TavernPlace[] = [];
  if (wantsPorch && (cornerDoor || yardDepth > YARD_DEPTH)) {
    const width = Math.min(segment.to - segment.from + 1, random.int(6, 9));
    const from = Math.min(segment.to - width + 1, Math.max(segment.from, frontCol + 1 - Math.floor(width / 2)));
    fill({ col: from, row: doorRow + 1, width, height: PORCH_DEPTH }, PORCH);
    for (const col of [frontCol, frontCol + 1]) openings.push({ first: { col, row: doorRow + PORCH_DEPTH }, second: { col, row: doorRow + PORCH_DEPTH + 1 } });
    // Barris no canto da varanda mais longe do vão.
    const leftCorner = frontCol - from > from + width - 1 - (frontCol + 1);
    places.push({ role: "barrel", col: leftCorner ? from + 0.9 : from + width - 1.7, row: doorRow + 1.9, rotation: 0 });
  }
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
  if (rooms.some((room) => !roomDoors.has(room.region))) return undefined;
  doors.push(...roomDoors.values());

  const doorCenters = doors.map((door) => ({ x: (door.first.col + door.second.col) / 2 + 0.5, y: (door.first.row + door.second.row) / 2 + 0.5 }));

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
  // Com a ala do mesmo lado, a parede da lareira é só o trecho acima dela.
  const fireplaceWallBottom = cut && cutLeft === fireplaceLeft ? cut.row : core.row + core.height;
  const fireplace = { col: fireplaceLeft ? core.col + 0.5 : core.col + core.width - 0.5, row: core.row + Math.floor((fireplaceWallBottom - core.row) / 2) + 0.5 };
  places.push({ role: "fireplace", col: fireplace.col, row: fireplace.row, rotation: fireplaceLeft ? 270 : 90 });

  // Área de luta no miolo, longe do balcão e da lareira, inteira no salão (fora da ala).
  const arenaCols = [core.col + (fireplaceLeft ? 2 : 1), core.col + core.width - side - (fireplaceLeft ? 1 : 2)] as const;
  const arenaRows = [core.row + 3, core.row + core.height - side] as const;
  const arenaSpots: GridPos[] = [];
  for (let row = arenaRows[0]; row <= arenaRows[1]; row++)
    for (let col = arenaCols[0]; col <= arenaCols[1]; col++) {
      let inside = true;
      for (let cellRow = row; cellRow < row + side && inside; cellRow++) for (let cellCol = col; cellCol < col + side && inside; cellCol++) inside = isHall(cellCol, cellRow);
      if (inside) arenaSpots.push({ col, row });
    }
  if (arenaSpots.length === 0 && shaped) return undefined;
  const arenaSpot = arenaSpots.length > 0 ? random.pick(arenaSpots) : { col: arenaCols[0], row: arenaRows[0] };
  const arena = { ...arenaSpot, side };

  placeTables(random, places, core, arena, doorCenters, fireplace, TABLE_COUNTS[size][levels.furniture], isHall);
  for (const room of rooms) placeRoomFurniture(random, places, room, roomDoors.get(room.region), building);

  const carpet = new Uint8Array(cols * rows);
  layCarpets(random, carpet, cols, rooms, core, arena, HALL_CARPETS[size], isHall);
  return { regions, carpet, doors, openings, places, arena };
}

/**
 * Os cômodos (docs/design/gerador.md): cozinha sempre; depósito e quartos pelo nível. No nível alto, os quartos
 * vão primeiro na faixa do lado (direita, de cima para baixo) e o resto na do fundo, posta da direita para a
 * esquerda; a sobra da faixa do fundo, à esquerda, fica salão (um recanto ligado ao miolo).
 */
function layRooms(random: Random, size: TavernSize, chambers: Level, building: Rect, core: Rect, backDepth: number, sideWidth: number, band: { from: number; to: number }): Room[] {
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
  let right = band.to;
  for (const kind of backKinds) {
    const width = widthOf(kind);
    if (right - width < band.from) {
      if (kind === "kitchen" && backRooms.length > 0) {
        // Sem espaço para a cozinha: ela toma o lugar do último quarto posto.
        const dropped = backRooms.pop();
        if (dropped) right = dropped.col + dropped.width;
      } else continue;
      if (right - width < band.from) continue;
    }
    backRooms.push({ kind, band: "back", region: region++, col: right - width, row: building.row, width, height: backDepth });
    right -= width;
  }
  const leftmost = backRooms[backRooms.length - 1];
  if (leftmost && leftmost.col - band.from < MIN_ROOM) {
    leftmost.width += leftmost.col - band.from;
    leftmost.col = band.from;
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
  isHall: (col: number, row: number) => boolean,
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
    // Inteira no salão, com folga das paredes da ala (B-48): os quatro cantos da folga caem no salão.
    if (![-1.4, 1.4].every((alongCol) => [-1.4, 1.4].every((alongRow) => isHall(col + alongCol, row + alongRow)))) continue;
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
function layCarpets(
  random: Random,
  carpet: Uint8Array,
  cols: number,
  rooms: Room[],
  core: Rect,
  arena: { col: number; row: number; side: number },
  hallCarpets: number,
  isHall: (col: number, row: number) => boolean,
) {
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
    if (!isHall(col, row) || !isHall(col + width - 1, row) || !isHall(col, row + height - 1) || !isHall(col + width - 1, row + height - 1)) continue;
    fill({ col, row, width, height });
    laid++;
  }
}

/**
 * Paredes nas bordas entre regiões: prédio com fora, com o quintal, com a varanda e entre cômodos vira parede de
 * madeira; entre fora, quintal e varanda, cerca (menos no vão da varanda); as bordas marcadas como porta, porta. Bordas iguais seguidas viram um segmento só. Na linha da
 * moldura não há parede (o quintal chega nela).
 */
function buildTavernWalls(regions: Int16Array, doorKeys: Set<string>, openKeys: Set<string>, cols: number, rows: number): Omit<Wall, "id">[] {
  const regionAt = (col: number, row: number) => (col < 0 || row < 0 || col >= cols || row >= rows ? OUTSIDE : regions[row * cols + col]);
  const edgeKind = (first: GridPos, second: GridPos): "wall" | "fence" | "door" | null => {
    const a = regionAt(first.col, first.row);
    const b = regionAt(second.col, second.row);
    if (a === b) return null;
    const key = edgeKey(first, second);
    if (doorKeys.has(key)) return "door";
    // Entre fora, quintal e varanda: cerca (o parapeito da varanda), menos no vão dela.
    const outdoors = (region: number) => region === OUTSIDE || region === YARD || region === PORCH;
    if (outdoors(a) && outdoors(b)) return openKeys.has(key) ? null : "fence";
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
 * no chão, fora da parede; depois a bagunça pelo nível e a luz que falta. Sorteio próprio: a planta já está decidida.
 */
export function furnishTavern(
  random: Random,
  plan: GeneratedScene,
  furniture: TavernFurniture,
  size: TavernSize,
  mess: Level,
): { props: GeneratedScene["props"]; torches: Omit<MapTorch, "id">[] } {
  const { walkable, arena } = plan;
  const placed = plan.walls.map((wall, index): Wall => ({ ...wall, id: `gen${index}` }));
  const obstacles: Obstacle[] = [];
  const placer = createPropPlacer(random, placed, walkable, arena, obstacles);
  const torches: Omit<MapTorch, "id">[] = [];
  for (const place of plan.places ?? [])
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
  const light = new LightGrid(plan.walls, plan.cols, plan.rows, walkable);
  makeMess(random, placer, light, plan, size, mess);
  lightTavern(random, light, plan, placed, placer.props, torches, size);
  return { props: placer.props, torches };
}

/** Bagunça leve (nível 1 e 2), pelo salão inteiro: louça, moedas e um barril quebrado. */
const MESS_LOOSE: Record<TavernSize, number> = { small: 3, medium: 5, large: 7 };
const LOOSE_KINDS: readonly PropKind[] = ["pottery", "coins"];
/** Restos de briga (nível 2), perto da área de luta. */
const MESS_BRAWL: Record<TavernSize, number> = { small: 6, medium: 9, large: 12 };
const BRAWL_KINDS: readonly PropKind[] = ["barrelBroken", "crateBroken", "blood", "blood", "sword", "axe"];
/** Até onde (casas) os restos de briga se espalham além da área de luta. */
const BRAWL_REACH = 2.5;

/**
 * Bagunça pelo nível (docs/design/gerador.md): 0 = nada; 1 = louça e moedas pelo salão e um barril quebrado;
 * 2 = isso e restos de briga (barris e caixotes quebrados, sangue, espada e machado caídos) em volta da área de luta.
 */
function makeMess(random: Random, placer: PropPlacer, light: LightGrid, plan: GeneratedScene, size: TavernSize, mess: Level) {
  if (mess === 0) return;
  const hall = light.areaAt(plan.arena.col, plan.arena.row);
  const hallCells: GridPos[] = [];
  for (let row = 0; row < plan.rows; row++) for (let col = 0; col < plan.cols; col++) if (light.areaAt(col, row) === hall) hallCells.push({ col, row });
  const scatter = (kind: PropKind, cells: readonly GridPos[]) => {
    for (let attempt = 0; attempt < 8 && cells.length > 0; attempt++) {
      const cell = random.pick(cells);
      if (placer.place(kind, cell.col + 0.2 + random.next() * 0.6, cell.row + 0.2 + random.next() * 0.6)) return;
    }
  };
  for (let index = 0; index < MESS_LOOSE[size]; index++) scatter(random.pick(LOOSE_KINDS), hallCells);
  scatter("barrelBroken", hallCells);
  if (mess < 2) return;
  const { arena } = plan;
  const nearArena = hallCells.filter(
    (cell) => cell.col + 1 > arena.col - BRAWL_REACH && cell.col < arena.col + arena.side + BRAWL_REACH && cell.row + 1 > arena.row - BRAWL_REACH && cell.row < arena.row + arena.side + BRAWL_REACH,
  );
  for (let index = 0; index < MESS_BRAWL[size]; index++) scatter(random.pick(BRAWL_KINDS), nearArena);
}

/** Velas em parte das mesas. */
const CANDLE_CHANCE = 0.5;
/** Folgas (casas) de uma luz: até a linha de uma porta e até outra luz. */
const LIGHT_DOOR_GAP = 0.6;
const LIGHT_GAP = 0.8;

/**
 * As casas pelos olhos da luz: quais passos uma parede ou porta fechada barra (as paredes da taverna são todas de
 * eixo, nas linhas da grade), os pedaços fechados (salão, cada cômodo, quintal) e a distância em passos até a luz.
 */
class LightGrid {
  readonly cols: number;
  readonly rows: number;
  private readonly walkable: CellGrid;
  /** Passo da casa para a da direita barrado. */
  private readonly blockRight: Uint8Array;
  /** Passo da casa para a de baixo barrado. */
  private readonly blockDown: Uint8Array;
  private readonly areas: Int32Array;

  constructor(walls: readonly Omit<Wall, "id">[], cols: number, rows: number, walkable: CellGrid) {
    this.cols = cols;
    this.rows = rows;
    this.walkable = walkable;
    this.blockRight = new Uint8Array(cols * rows);
    this.blockDown = new Uint8Array(cols * rows);
    for (const wall of walls) {
      if (wall.from.row === wall.to.row) {
        const row = wall.from.row;
        if (row < 1 || row >= rows) continue;
        for (let col = Math.min(wall.from.col, wall.to.col); col < Math.max(wall.from.col, wall.to.col); col++) this.blockDown[(row - 1) * cols + col] = 1;
      } else {
        const col = wall.from.col;
        if (col < 1 || col >= cols) continue;
        for (let row = Math.min(wall.from.row, wall.to.row); row < Math.max(wall.from.row, wall.to.row); row++) this.blockRight[row * cols + col - 1] = 1;
      }
    }
    this.areas = new Int32Array(cols * rows).fill(-1);
    let area = 0;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        if (!walkable.get(col, row) || this.areas[row * cols + col] >= 0) continue;
        const distances = this.distances([{ col, row }]);
        for (let index = 0; index < distances.length; index++) if (distances[index] >= 0) this.areas[index] = area;
        area++;
      }
  }

  /** O pedaço fechado da casa; -1 fora do chão. */
  areaAt(col: number, row: number): number {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return -1;
    return this.areas[row * this.cols + col];
  }

  /** Os vizinhos de uma casa por onde a luz passa. */
  private neighbors(col: number, row: number): GridPos[] {
    const index = row * this.cols + col;
    const steps: GridPos[] = [];
    if (col + 1 < this.cols && !this.blockRight[index]) steps.push({ col: col + 1, row });
    if (col > 0 && !this.blockRight[index - 1]) steps.push({ col: col - 1, row });
    if (row + 1 < this.rows && !this.blockDown[index]) steps.push({ col, row: row + 1 });
    if (row > 0 && !this.blockDown[index - this.cols]) steps.push({ col, row: row - 1 });
    return steps.filter((step) => this.walkable.get(step.col, step.row));
  }

  /** Passos de cada casa até a origem mais perto; -1 onde não chega. Índice `row * cols + col`. */
  distances(sources: readonly GridPos[]): Int32Array {
    const distances = new Int32Array(this.cols * this.rows).fill(-1);
    const queue: GridPos[] = [];
    for (const source of sources) {
      if (!this.walkable.get(source.col, source.row) || distances[source.row * this.cols + source.col] >= 0) continue;
      distances[source.row * this.cols + source.col] = 0;
      queue.push(source);
    }
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head];
      const distance = distances[cell.row * this.cols + cell.col];
      for (const next of this.neighbors(cell.col, cell.row)) {
        if (distances[next.row * this.cols + next.col] >= 0) continue;
        distances[next.row * this.cols + next.col] = distance + 1;
        queue.push(next);
      }
    }
    return distances;
  }

  /** A casa mais perto de `start` (em passos, no mesmo pedaço) que serve; nenhuma se não há. */
  nearestFitting(start: GridPos, fits: (cell: GridPos) => boolean): GridPos | undefined {
    const seen = new Uint8Array(this.cols * this.rows);
    const queue: GridPos[] = [start];
    seen[start.row * this.cols + start.col] = 1;
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head];
      if (fits(cell)) return cell;
      for (const next of this.neighbors(cell.col, cell.row)) {
        if (seen[next.row * this.cols + next.col]) continue;
        seen[next.row * this.cols + next.col] = 1;
        queue.push(next);
      }
    }
    return undefined;
  }
}

/**
 * Alcance (casas) de cada luz da taverna: o `feet` de `TORCH_MODELS` (client/src/map/torchModels.ts) ÷ 5. Mudou lá?
 * Mude aqui: é a régua de "nenhuma casa no escuro".
 */
export const TAVERN_LIGHT_REACH: Partial<Record<MapTorchStyle, number>> = { brazier: 10, sconce: 8, lantern: 8, candelabra: 6, oilLamp: 5, candles: 4 };

/**
 * Luz do meio do salão: candelabro; no grande, braseiro de pé (o salão tem ~1.800 casas e, com o alcance de 6 do
 * candelabro, nem 40 luzes cobrem).
 */
const HALL_LIGHT: Record<TavernSize, MapTorchStyle> = { small: "candelabra", medium: "candelabra", large: "brazier" };

/** Uma luz possível: a tocha e até onde ela alcança (casas). */
interface LightSpot {
  torch: Omit<MapTorch, "id">;
  reach: number;
}

/**
 * Luz da taverna (docs/design/gerador.md): a lareira e o fogão já vêm da mobília; velas em parte das mesas; depois,
 * enquanto alguma casa ficar fora do alcance de toda luz do mesmo pedaço (a luz não passa parede nem porta fechada),
 * uma luz perto da casa mais escura, onde ela ilumina mais casas escuras: no salão, arandela se a casa encosta numa
 * parede e `HALL_LIGHT` no meio; lanterna no quintal; lamparina nos cômodos. No máximo `GEN_CAPS.torches`.
 */
function lightTavern(random: Random, light: LightGrid, plan: GeneratedScene, walls: Wall[], props: GeneratedScene["props"], torches: Omit<MapTorch, "id">[], size: TavernSize) {
  for (const table of props.filter((prop) => prop.kind === "table"))
    if (torches.length < GEN_CAPS.torches && random.chance(CANDLE_CHANCE)) torches.push({ col: table.col, row: table.row, style: "candles" });

  const { cols, rows } = plan;
  const hall = light.areaAt(plan.arena.col, plan.arena.row);
  const doors = walls.filter((wall) => wall.door).map(({ door: _door, ...wall }): Wall => wall);
  const woodWalls = walls.filter((wall) => wall.style !== "fence");
  /** Os pedaços de fora (o quintal e a varanda ligada a ele): luz de lanterna. */
  const outdoorAreas = new Set<number>();
  for (let row = 0; row < plan.rows; row++) for (let col = 0; col < plan.cols; col++) if (plan.ground.get(col, row) === "packedEarth") outdoorAreas.add(light.areaAt(col, row));
  const clearAt = (point: { x: number; y: number }) => {
    if (touchesWall(point, LIGHT_DOOR_GAP, doors)) return false;
    const clearOfProps = props.every((prop) => {
      const room = PROP_DEFAULTS[prop.kind].foot * prop.size + 0.3;
      return (prop.col - point.x) * (prop.col - point.x) + (prop.row - point.y) * (prop.row - point.y) >= room * room;
    });
    return clearOfProps && torches.every((torch) => (torch.col - point.x) * (torch.col - point.x) + (torch.row - point.y) * (torch.row - point.y) >= LIGHT_GAP * LIGHT_GAP);
  };
  /** A luz que caberia nesta casa, ou nenhuma. */
  const spotAt = (cell: GridPos): LightSpot | undefined => {
    const center = { x: cell.col + 0.5, y: cell.row + 0.5 };
    const area = light.areaAt(cell.col, cell.row);
    if (area === hall) {
      const sconce = snapSconce(center, woodWalls);
      if (sconce && light.areaAt(Math.floor(sconce.col), Math.floor(sconce.row)) === area && clearAt({ x: sconce.col, y: sconce.row }))
        return { torch: { col: sconce.col, row: sconce.row, style: "sconce", facing: sconce.facing }, reach: TAVERN_LIGHT_REACH.sconce ?? 0 };
    }
    if (touchesWall(center, WALL_CLEARANCE.torch, walls) || !clearAt(center)) return undefined;
    const style: MapTorchStyle = outdoorAreas.has(area) ? "lantern" : area === hall ? HALL_LIGHT[size] : "oilLamp";
    return { torch: { col: center.x, row: center.y, style }, reach: TAVERN_LIGHT_REACH[style] ?? 0 };
  };

  /**
   * Quanto cada casa está fora do alcance da luz mais generosa do mesmo pedaço: o menor (distância² − alcance²);
   * ≤ 0 é iluminada; infinito sem luz no pedaço. Atualizado a cada luz nova, só no pedaço dela.
   */
  const gap = new Float64Array(cols * rows).fill(Number.POSITIVE_INFINITY);
  const shine = (torch: Omit<MapTorch, "id">) => {
    const area = light.areaAt(Math.floor(torch.col), Math.floor(torch.row));
    const reach = TAVERN_LIGHT_REACH[torch.style] ?? 0;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        if (light.areaAt(col, row) !== area) continue;
        const alongCol = torch.col - col - 0.5;
        const alongRow = torch.row - row - 0.5;
        const index = row * cols + col;
        gap[index] = Math.min(gap[index], alongCol * alongCol + alongRow * alongRow - reach * reach);
      }
  };
  for (const torch of torches) shine(torch);
  const maxReach = Math.max(...Object.values(TAVERN_LIGHT_REACH).map((reach) => reach ?? 0));
  /** Casas que não servem para luz (para não tentar de novo a mesma casa escura). */
  const hopeless = new Uint8Array(cols * rows);
  while (torches.length < GEN_CAPS.torches) {
    // A casa escura da vez: primeiro um pedaço ainda sem luz nenhuma; depois a primeira casa escura na leitura (varrer
    // em ordem empacota as luzes melhor que começar pela mais escura, que as empurra para os cantos).
    let darkest: GridPos | undefined;
    let unlitArea = false;
    for (let row = 0; row < rows && !unlitArea; row++)
      for (let col = 0; col < cols; col++) {
        const index = row * cols + col;
        if (!plan.walkable.get(col, row) || hopeless[index] || gap[index] <= 0) continue;
        if (gap[index] === Number.POSITIVE_INFINITY) {
          darkest = { col, row };
          unlitArea = true;
          break;
        }
        darkest ??= { col, row };
      }
    if (!darkest) return;
    // Entre as luzes que cabem perto e alcançam a casa escura (casas de duas em duas, para ser leve), a que ilumina
    // mais casas escuras. Empate: a primeira na leitura.
    const area = light.areaAt(darkest.col, darkest.row);
    const darkCenter = { x: darkest.col + 0.5, y: darkest.row + 0.5 };
    let best: LightSpot | undefined;
    let bestLit = 0;
    for (let row = Math.max(0, darkest.row - maxReach); row <= Math.min(rows - 1, darkest.row + maxReach); row++)
      for (let col = Math.max(0, darkest.col - maxReach); col <= Math.min(cols - 1, darkest.col + maxReach); col++) {
        if ((row + col) % 2 !== (darkest.row + darkest.col) % 2 || light.areaAt(col, row) !== area) continue;
        const candidate = spotAt({ col, row });
        if (!candidate) continue;
        const { torch, reach } = candidate;
        const reachSquared = reach * reach;
        if ((torch.col - darkCenter.x) * (torch.col - darkCenter.x) + (torch.row - darkCenter.y) * (torch.row - darkCenter.y) > reachSquared) continue;
        let lit = 0;
        for (let litRow = Math.max(0, Math.floor(torch.row - reach)); litRow <= Math.min(rows - 1, Math.floor(torch.row + reach)); litRow++)
          for (let litCol = Math.max(0, Math.floor(torch.col - reach)); litCol <= Math.min(cols - 1, Math.floor(torch.col + reach)); litCol++) {
            if (gap[litRow * cols + litCol] <= 0 || light.areaAt(litCol, litRow) !== area) continue;
            const alongCol = torch.col - litCol - 0.5;
            const alongRow = torch.row - litRow - 0.5;
            if (alongCol * alongCol + alongRow * alongRow <= reachSquared) lit++;
          }
        if (lit > bestLit) {
          best = candidate;
          bestLit = lit;
        }
      }
    if (!best) {
      const fallback = light.nearestFitting(darkest, (cell) => spotAt(cell) !== undefined);
      best = fallback ? spotAt(fallback) : undefined;
    }
    if (!best) {
      hopeless[darkest.row * cols + darkest.col] = 1;
      continue;
    }
    torches.push(best.torch);
    shine(best.torch);
  }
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
