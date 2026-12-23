import {
  addRoom,
  COTTAGE_FURNITURE,
  doorCenter,
  emptyPlan,
  farApart,
  furnishSmallRoom,
  joinRooms,
  openFront,
  placeBacked,
  SCREEN_BOTTOM,
  type BuildingPlan,
  type QuarterTurns,
  type Taken,
  type WallSide,
} from "./cottage";
import type { TavernFurniture } from "./furniture";
import type { Rect } from "./homestead";
import { roundToCent } from "./placement";
import type { PlanePoint } from "./planeMath";
import type { Random } from "./random";

/**
 * Os prédios da cidade que têm função (B-68, docs/design/gerador.md, *Cidade*): a taverna pequena (salão, cozinha e
 * depósito), a loja (balcão na frente, depósito atrás) e a capela (uma nave). Como as de `cottage.ts`, cada planta nasce
 * com a frente embaixo e quem usa a gira. A do tipo *Taverna* não serve aqui: ela é o mapa todo.
 */

/** Na loja, mercadoria na estante e balcão sem banquetas. */
export const SHOP_FURNITURE: TavernFurniture = {
  ...COTTAGE_FURNITURE,
  counter: [{ prop: "counter", perCell: true, ends: true, exactSize: true }],
  shelf: [{ prop: "shelf", exactSize: true }],
  storage: [{ prop: "crates", exactSize: true }],
};
/** Na capela, o lugar de lanterna é um candelabro. */
export const CHAPEL_FURNITURE: TavernFurniture = { ...COTTAGE_FURNITURE, lantern: [{ torch: "candelabra" }] };

/** Do meio do balcão da taverna à parede de trás dele (cabe o barril de chope e quem serve), e dele às banquetas. */
const BAR_DEPTH = 1.8;
const BAR_STOOLS = 0.95;
const CASK_DEPTH = 0.65;
const CASK_PITCH = 1.3;
/** Das mesas: até a parede, até a porta e até a banqueta da mesa. */
const TABLE_INSET = 1.4;
const TABLE_DOOR_GAP = 1.7;
const TABLE_RADIUS = 1.2;
const SEAT_REACH = 0.95;

/** Mesas redondas com banquetas, até `count`, onde couber. */
function setTables(random: Random, plan: BuildingPlan, room: Rect, taken: Taken[], count: number) {
  const doors = plan.doors.map(doorCenter);
  for (let index = 0; index < count; index++) {
    const spots: PlanePoint[] = [];
    for (let y = room.row + TABLE_INSET; y <= room.row + room.height - TABLE_INSET + 0.01; y += 0.2)
      for (let x = room.col + TABLE_INSET; x <= room.col + room.width - TABLE_INSET + 0.01; x += 0.2) {
        const spot = { x, y };
        if (doors.every((door) => farApart(spot, door, TABLE_DOOR_GAP)) && taken.every((other) => farApart(spot, other, other.radius + TABLE_RADIUS)))
          spots.push(spot);
      }
    if (spots.length === 0) return;
    const spot = random.pick(spots);
    taken.push({ ...spot, radius: TABLE_RADIUS });
    plan.places.push({ role: "table", col: roundToCent(spot.x), row: roundToCent(spot.y), rotation: 0 });
    const free = [0, 1, 2, 3];
    for (let seats = random.int(2, 4); seats > 0; seats--) {
      const side = free.splice(random.int(0, free.length - 1), 1)[0];
      const [alongX, alongY] = [[0, -1], [1, 0], [0, 1], [-1, 0]][side]; // prettier-ignore
      plan.places.push({
        role: "seat",
        col: roundToCent(spot.x + alongX * SEAT_REACH),
        row: roundToCent(spot.y + alongY * SEAT_REACH),
        rotation: (side * 90 + 180) % 360,
      });
    }
  }
}

/** A taverna pequena, de 7 × 7 a 11 × 9: o balcão num lado do salão, com os barris de chope atrás; cozinha e depósito no fundo. */
export function planTavern(random: Random, compact: boolean, turns: QuarterTurns): BuildingPlan {
  const avoid = SCREEN_BOTTOM[turns];
  const width = compact ? random.int(7, 8) : random.int(9, 11);
  const backDepth = 3;
  const hallDepth = compact ? random.int(4, 5) : random.int(5, 6);
  const plan = emptyPlan(width, backDepth + hallDepth);
  const hall: Rect = { col: 0, row: backDepth, width, height: hallDepth };
  const kitchenWidth = compact ? 4 : random.int(5, 6);
  // De lado para a rua, um dos lados do salão fica embaixo na tela: o balcão vai no outro.
  const kitchenFirst = avoid === 90 ? true : avoid === 270 ? false : random.chance(0.5);
  const kitchen: Rect = { col: kitchenFirst ? 0 : width - kitchenWidth, row: 0, width: kitchenWidth, height: backDepth };
  const storage: Rect = { col: kitchenFirst ? kitchenWidth : 0, row: 0, width: width - kitchenWidth, height: backDepth };
  for (const room of [hall, kitchen, storage]) addRoom(plan, room);
  // O balcão fica do lado da cozinha, e a porta da rua, do outro.
  const barSide: WallSide = kitchenFirst ? 270 : 90;
  const fromBar = (depth: number) => (kitchenFirst ? depth : width - depth);
  openFront(plan, hall, kitchenFirst ? random.int(width - 4, width - 2) : random.int(1, 3), 1);
  joinRooms(plan, hall, kitchen);
  joinRooms(plan, kitchen, storage);

  const taken: Taken[] = [];
  const length = hallDepth - 2;
  const middle = hall.row + hallDepth / 2 + 0.25;
  const casks = length >= 3 ? 2 : 1;
  for (let index = 0; index < casks; index++) {
    const y = middle + (index - (casks - 1) / 2) * CASK_PITCH;
    plan.places.push({ role: "tap", col: roundToCent(fromBar(CASK_DEPTH)), row: roundToCent(y), rotation: barSide });
  }
  plan.places.push({ role: "counter", col: roundToCent(fromBar(BAR_DEPTH)), row: roundToCent(middle), rotation: barSide, length });
  for (let step = 0; step < length; step++) taken.push({ x: fromBar(BAR_DEPTH + BAR_STOOLS / 2), y: middle + step + 0.5 - length / 2, radius: 0.75 });
  const hearthSides = ([0, 90, 180, 270] as const).filter((side) => side !== barSide);
  placeBacked(random, plan, hall, "fireplace", 1.35, 0.5, taken, avoid, hearthSides);
  setTables(random, plan, hall, taken, compact ? 2 : 4);

  const cooking: Taken[] = [];
  placeBacked(random, plan, kitchen, "stove", 0.75, 0.5, cooking, avoid);
  placeBacked(random, plan, kitchen, "worktable", 0.85, 0.65, cooking, avoid);
  furnishSmallRoom(random, plan, storage, "storage", avoid);
  return plan;
}

/** A loja: a frente com o balcão e as estantes, e o depósito atrás dele. */
export function planShop(random: Random, compact: boolean, turns: QuarterTurns): BuildingPlan {
  const avoid = SCREEN_BOTTOM[turns];
  const width = compact ? random.int(5, 6) : random.int(6, 7);
  const [backDepth, shopDepth] = [3, compact ? 4 : 5];
  const plan = emptyPlan(width, backDepth + shopDepth);
  const shop: Rect = { col: 0, row: backDepth, width, height: shopDepth };
  const storage: Rect = { col: 0, row: 0, width, height: backDepth };
  addRoom(plan, shop);
  addRoom(plan, storage);
  openFront(plan, shop, random.int(1, width - 2), 1);
  joinRooms(plan, shop, storage);
  // O balcão atravessa a loja e deixa uma passagem num dos lados: o do alto da tela, senão ele subiria por cima da parede.
  const length = width - 2;
  const passOnRight = avoid === 270 || (avoid !== 90 && random.chance(0.5));
  const counterCol = passOnRight ? length / 2 : width - length / 2;
  const counterRow = shop.row + 1.5;
  plan.places.push({ role: "counter", col: counterCol, row: counterRow, rotation: 0, length });
  const taken: Taken[] = Array.from({ length }, (_, step) => ({ x: counterCol + step + 0.5 - length / 2, y: counterRow, radius: 0.55 }));
  placeBacked(random, plan, shop, "shelf", 0.65, 0.5, taken, avoid, [90, 270]);
  for (const role of ["shelf", "barrel", "storage"] as const) placeBacked(random, plan, shop, role, 0.6, 0.6, taken, avoid);
  const stocked: Taken[] = [];
  for (const role of ["shelf", "storage", "shelf", "barrel", "storage"] as const) placeBacked(random, plan, storage, role, 0.65, 0.65, stocked, avoid);
  return plan;
}

/** Da parede do fundo da capela ao altar, às estátuas e aos candelabros; o primeiro banco e a distância entre os bancos. */
const ALTAR_DEPTH = 1.1;
const STATUE_DEPTH = 1;
const CANDLE_DEPTH = 2.2;
const FIRST_PEW = 3.4;
const PEW_PITCH = 1.2;
/** Do último banco à porta. */
const PEW_DOOR_GAP = 1.5;

/** A capela: uma nave com o altar no fundo, entre duas estátuas, e bancos dos dois lados do corredor. */
export function planChapel(random: Random, compact: boolean): BuildingPlan {
  const width = compact ? 5 : 6;
  const depth = compact ? random.int(7, 8) : random.int(8, 9);
  const plan = emptyPlan(width, depth);
  const nave: Rect = { col: 0, row: 0, width, height: depth };
  addRoom(plan, nave);
  // Porta no eixo do altar; na larga, dupla.
  openFront(plan, nave, 2, width - 4);
  const middle = width / 2;
  plan.pieces.push({ kind: "altar", col: middle, row: ALTAR_DEPTH, rotation: 0 });
  for (const side of [-1, 1]) {
    plan.pieces.push({ kind: "statue", col: roundToCent(middle + side * (middle - 0.85)), row: STATUE_DEPTH, rotation: 0 });
    plan.places.push({ role: "lantern", col: roundToCent(middle + side * (middle - 1.1)), row: CANDLE_DEPTH, rotation: 0 });
    for (let row = FIRST_PEW; row <= depth - PEW_DOOR_GAP; row += PEW_PITCH)
      plan.pieces.push({ kind: "bench", col: roundToCent(middle + side * (middle - 1.05)), row: roundToCent(row), rotation: 0, scale: compact ? 0.8 : 0.9 });
  }
  return plan;
}
