import { HOUSE_SIZE, type HouseModel } from "../house";
import { CellGrid } from "./grid";
import { markRect, middleOf, squaredDistance, type Rect } from "./homestead";
import { roundToCent } from "./placement";
import { squaredDistanceToSegment, type PlanePoint } from "./planeMath";
import type { Random } from "./random";
import {
  COMPACT_MODELS,
  JOINED_CHANCE,
  ROOF_COVERS,
  ROOF_DRAWINGS,
  ROOF_MODELS,
  roofOn,
  SECOND_COVER_CHANCE,
  SMALLER_MODELS,
  streetDistances,
  type RoofHouse,
  type RoofLot,
  type TownMood,
} from "./town";

/**
 * Os telhados dos quarteirões (B-68, docs/design/gerador.md, *Cidade*): casas de frente para a rua mais perto, seja ela
 * deitada ou em pé, encostadas umas nas outras, tortas onde a rua é torta, com a frente um pouco recuada em algumas.
 * Nenhuma fecha um quintal.
 */

/** Uma casa de telhado e o lado (vetor de uma casa) para onde ela olha. */
export interface CityRoof extends RoofLot {
  front: PlanePoint;
  /** Os quatro cantos no mapa, com a frente recuada e o giro torto. */
  outline: PlanePoint[];
}

export interface RoofSpace {
  /** Onde não se constrói (cresce aqui). */
  taken: CellGrid;
  street: CellGrid;
  /** Os becos: servem de frente quando a rua está longe. */
  alleys: CellGrid;
  /** Por onde não se anda: prédios e telhados (cresce aqui). */
  solid: CellGrid;
  /** Uma casa da rua, de onde todo quintal tem de ser alcançado. */
  start: { col: number; row: number };
  /** As linhas das ruas, para as casas acompanharem as tortas. */
  streetLines: readonly (readonly PlanePoint[])[];
}

/** O giro da casa e para onde a frente olha: embaixo, à esquerda, em cima, à direita. */
const FACINGS: readonly { rotation: number; front: PlanePoint }[] = [
  { rotation: 0, front: { x: 0, y: 1 } },
  { rotation: 90, front: { x: -1, y: 0 } },
  { rotation: 180, front: { x: 0, y: -1 } },
  { rotation: 270, front: { x: 1, y: 0 } },
];
/** Os poucos ângulos das casas tortas, com cosseno e seno escritos, e a inclinação da rua a partir da qual valem. */
const TILTS: readonly { degrees: number; cos: number; sin: number; slope: number }[] = [
  { degrees: 8, cos: 0.99027, sin: 0.13917, slope: 0.105 },
  { degrees: 4, cos: 0.99756, sin: 0.06976, slope: 0.05 },
];
/** Até onde (casas) a rua puxa o giro da casa. */
const TILT_REACH = 4.5;
/** Quanto a frente recua (casas), e em quantas casas. */
const SETBACKS: readonly number[] = [0.25, 0.5];
const SETBACK_CHANCE = 0.45;
/** Quanto (casas) além do telhado uma casa do mapa ainda conta como coberta: o canto torto pode encostar na beira da rua. */
const EAVES = 0.15;
/** Quanto dois telhados podem entrar um no outro (casas): as geminadas encostam. */
const ROOF_TOUCH = 0.01;
/** Peso da distância até a rua, do beco em relação a ela, e o prêmio de encostar na vizinha. */
const FRONT_WEIGHT = 1.6;
const ALLEY_PENALTY = 1.5;
/** Além disto (casas), a frente já não dá para a rua: só na falta de lugar melhor. */
const FRONT_REACH = 2.5;
const FAR_FRONT_WEIGHT = 3;
/** Até onde (casas) a frente fica da rua. Em *Muitas* os quarteirões fecham (`closed`) e o miolo também tem casa. */
const FARTHEST_FRONT = 4;
/** Abaixo desta parte das casas pedidas, o miolo dos quarteirões também entra. */
const LEAST_ROOFS = 0.65;
const NEIGHBOR_BONUS = 1.2;
/** Um vão fechado de até tantas casas entre os fundos passa. */
const POCKET = 2;

/** Soma de casas tomadas a partir do canto, para saber na hora se um retângulo está livre. */
function sumOf(cells: CellGrid): Int32Array {
  const stride = cells.cols + 1;
  const sums = new Int32Array(stride * (cells.rows + 1));
  for (let row = 0; row < cells.rows; row++)
    for (let col = 0; col < cells.cols; col++)
      sums[(row + 1) * stride + col + 1] =
        sums[row * stride + col + 1] + sums[(row + 1) * stride + col] - sums[row * stride + col] + (cells.get(col, row) ? 1 : 0);
  return sums;
}

/** As casas do mapa que o telhado cobre, com a folga do beiral; `null` se um canto dele sai do mapa. */
function coveredCells(lot: Rect, house: RoofHouse, tilt: { cos: number; sin: number }, cols: number, rows: number): PlanePoint[] | null {
  const [halfWidth, halfHeight] = [lot.width / 2, lot.height / 2];
  const reachX = halfWidth * tilt.cos + halfHeight * Math.abs(tilt.sin);
  const reachY = halfHeight * tilt.cos + halfWidth * Math.abs(tilt.sin);
  if (house.col - reachX < 0 || house.row - reachY < 0 || house.col + reachX > cols || house.row + reachY > rows) return null;
  const cells: PlanePoint[] = [];
  for (let row = Math.floor(house.row - reachY - 1); row <= house.row + reachY + 1; row++)
    for (let col = Math.floor(house.col - reachX - 1); col <= house.col + reachX + 1; col++) {
      if (col < 0 || row < 0 || col >= cols || row >= rows) continue;
      const [offsetX, offsetY] = [col + 0.5 - house.col, row + 0.5 - house.row];
      const across = Math.abs(offsetX * tilt.cos + offsetY * tilt.sin);
      const down = Math.abs(offsetY * tilt.cos - offsetX * tilt.sin);
      if (across < halfWidth + EAVES && down < halfHeight + EAVES) cells.push({ x: col, y: row });
    }
  return cells;
}

/** Os quatro cantos do telhado, com o seno e o cosseno da tabela (iguais em qualquer motor). */
function roofCorners(lot: Rect, house: RoofHouse, tilt: { cos: number; sin: number }): PlanePoint[] {
  const [halfWidth, halfHeight] = [lot.width / 2, lot.height / 2];
  return /* prettier-ignore */ [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sideX, sideY]) => ({
    x: house.col + sideX * halfWidth * tilt.cos - sideY * halfHeight * tilt.sin,
    y: house.row + sideX * halfWidth * tilt.sin + sideY * halfHeight * tilt.cos,
  }));
}

/** Os dois telhados entram um no outro? Há um lado que os separa, ou entram. */
function roofsOverlap(one: readonly PlanePoint[], other: readonly PlanePoint[]): boolean {
  for (const corners of [one, other])
    for (const side of [0, 1]) {
      const [alongX, alongY] = [corners[side + 1].x - corners[side].x, corners[side + 1].y - corners[side].y];
      const length = Math.sqrt(alongX * alongX + alongY * alongY);
      const spread = (points: readonly PlanePoint[]) => points.map((point) => (point.x * alongX + point.y * alongY) / length);
      const [first, second] = [spread(one), spread(other)];
      if (Math.min(Math.max(...first), Math.max(...second)) - Math.max(Math.min(...first), Math.min(...second)) < ROOF_TOUCH) return false;
    }
  return true;
}

/** Quanto a rua mais perto da frente se inclina ao longo dela (tangente), no sentido em que a casa giraria. */
function streetSlope(lines: RoofSpace["streetLines"], from: PlanePoint, front: PlanePoint): number {
  let nearest = TILT_REACH * TILT_REACH;
  let slope = 0;
  for (const points of lines)
    for (let index = 1; index < points.length; index++) {
      const [start, end] = [points[index - 1], points[index]];
      const distance = squaredDistanceToSegment(from.x, from.y, start, end);
      if (distance >= nearest) continue;
      const [alongX, alongY] = [end.x - start.x, end.y - start.y];
      const [along, aside] = front.x === 0 ? [alongX, alongY] : [alongY, -alongX];
      // Uma rua que vem de frente não diz como a casa fica.
      if (Math.abs(along) <= Math.abs(aside)) continue;
      nearest = distance;
      slope = aside / along;
    }
  return slope;
}

/** Casas livres que não se alcançam de `start` a pé, sem passar pelos telhados. */
function shutCells(solid: CellGrid, extra: ReadonlySet<number>, start: { col: number; row: number }): number {
  const { cols, rows } = solid;
  const blocked = (index: number) => extra.has(index) || solid.get(index % cols, Math.floor(index / cols));
  const seen = new Uint8Array(cols * rows);
  const first = start.row * cols + start.col;
  const queue = [first];
  seen[first] = 1;
  for (let head = 0; head < queue.length; head++) {
    const index = queue[head];
    const col = index % cols;
    for (const next of [col > 0 ? index - 1 : -1, col < cols - 1 ? index + 1 : -1, index - cols, index + cols]) {
      if (next < 0 || next >= cols * rows || seen[next] || blocked(next)) continue;
      seen[next] = 1;
      queue.push(next);
    }
  }
  let free = 0;
  for (let index = 0; index < cols * rows; index++) if (!blocked(index)) free++;
  return free - queue.length;
}

/** Enche os quarteirões com até `count` casas; `compact` (o mapa pequeno) fica só com os formatos menores. */
export function fillBlocks(random: Random, space: RoofSpace, count: number, mood: TownMood, compact: boolean, closed: boolean): CityRoof[] {
  const { taken, solid, start } = space;
  const { cols, rows } = taken;
  const fromStreet = streetDistances(space.street);
  const fromAlley = space.alleys.count() > 0 ? streetDistances(space.alleys) : () => cols + rows;
  const frontage = (col: number, row: number) => Math.min(fromStreet(col, row), fromAlley(col, row) + ALLEY_PENALTY);
  let farthest = closed ? cols + rows : FARTHEST_FRONT;
  const covers = random.pick(ROOF_COVERS[mood]);
  const drawing = random.int(0, ROOF_DRAWINGS - 1);
  const models = compact ? ROOF_MODELS[mood].filter(({ model }) => COMPACT_MODELS.includes(model) || model === "house") : ROOF_MODELS[mood];
  const total = models.reduce((sum, entry) => sum + entry.weight, 0);
  const roofCells = new CellGrid(cols, rows);
  const roofs: CityRoof[] = [];
  let inns = 0;
  let shut = shutCells(solid, new Set(), start);

  /** O melhor lote para cada lado da frente, do melhor para o pior. */
  const lotsFor = (model: HouseModel) => {
    const sums = sumOf(taken);
    const stride = cols + 1;
    const found: { lot: Rect; facing: (typeof FACINGS)[number]; score: number }[] = [];
    for (const facing of FACINGS) {
      const turned = facing.front.x !== 0;
      const { cols: long, rows: deep } = HOUSE_SIZE[model];
      const [width, height] = turned ? [deep, long] : [long, deep];
      let best: { lot: Rect; facing: typeof facing; score: number } | null = null;
      for (let row = 0; row + height <= rows; row++)
        for (let col = 0; col + width <= cols; col++) {
          const busy =
            sums[(row + height) * stride + col + width] - sums[row * stride + col + width] - sums[(row + height) * stride + col] + sums[row * stride + col];
          if (busy > 0) continue;
          const [middleX, middleY] = [col + width / 2, row + height / 2];
          const frontX = facing.front.x === 0 ? middleX : facing.front.x > 0 ? col + width : col - 1;
          const frontY = facing.front.y === 0 ? middleY : facing.front.y > 0 ? row + height : row - 1;
          if (frontX < 0 || frontY < 0 || frontX >= cols || frontY >= rows || solid.get(Math.floor(frontX), Math.floor(frontY))) continue;
          if (frontage(frontX, frontY) > farthest) continue;
          const ends = turned ? [frontage(frontX, row), frontage(frontX, row + height - 1)] : [frontage(col, frontY), frontage(col + width - 1, frontY)];
          const beside = turned
            ? roofCells.get(Math.floor(middleX), row - 1) || roofCells.get(Math.floor(middleX), row + height)
            : roofCells.get(col - 1, Math.floor(middleY)) || roofCells.get(col + width, Math.floor(middleY));
          const score =
            frontage(frontX, frontY) * FRONT_WEIGHT +
            Math.max(0, frontage(frontX, frontY) - FRONT_REACH) * FAR_FRONT_WEIGHT +
            (ends[0] + ends[1]) * 0.4 -
            (beside ? NEIGHBOR_BONUS : 0) +
            random.next() * 1.5;
          if (!best || score < best.score) best = { lot: { col, row, width, height }, facing, score };
        }
      if (best) found.push(best);
    }
    return found.sort((one, other) => one.score - other.score);
  };

  const settle = (model: HouseModel, joined: boolean): boolean => {
    const cover = covers[random.chance(SECOND_COVER_CHANCE) ? 1 : 0];
    const setback = random.chance(SETBACK_CHANCE) ? random.pick(SETBACKS) : 0;
    for (const { lot, facing } of lotsFor(model)) {
      const { front, rotation } = facing;
      const middle = middleOf(lot);
      const doorstep = { x: middle.x + front.x * (lot.width / 2 + 0.5), y: middle.y + front.y * (lot.height / 2 + 0.5) };
      const slope = streetSlope(space.streetLines, doorstep, front);
      const tilt = TILTS.find((entry) => Math.abs(slope) >= entry.slope);
      const straight = { degrees: 0, cos: 1, sin: 0 };
      const turned = tilt ? { degrees: slope > 0 ? tilt.degrees : -tilt.degrees, cos: tilt.cos, sin: slope > 0 ? tilt.sin : -tilt.sin } : straight;
      const base = roofOn(random, lot, model, cover, rotation, drawing);
      const tries = [
        { turn: turned, back: setback },
        { turn: turned, back: 0 },
        { turn: straight, back: setback },
        { turn: straight, back: 0 },
      ];
      for (const { turn, back } of tries) {
        const house: RoofHouse = {
          ...base.house,
          col: roundToCent(base.house.col - front.x * back),
          row: roundToCent(base.house.row - front.y * back),
          rotation: (rotation + turn.degrees + 360) % 360,
        };
        const cells = coveredCells(lot, house, turn, cols, rows);
        if (!cells || cells.some(({ x, y }) => taken.get(x, y))) continue;
        const outline = roofCorners(lot, house, turn);
        if (roofs.some((other) => roofsOverlap(outline, other.outline))) continue;
        const lotCells = new Set(cells.map(({ x, y }) => y * cols + x));
        const nowShut = shutCells(solid, lotCells, start);
        if (nowShut > shut + POCKET) break;
        shut = nowShut;
        for (const { x, y } of cells) for (const grid of [taken, solid, roofCells]) grid.set(x, y, true);
        // Ninguém constrói na soleira; e, sem casa geminada, fica um vão de cada lado.
        markRect(taken, frontStrip(lot, front));
        if (!joined) for (const strip of sideStrips(lot, front)) markRect(taken, strip);
        roofs.push({ lot, house, front, outline });
        return true;
      }
    }
    return false;
  };

  for (let index = 0; index < count; index++) {
    let roll = random.next() * total;
    const drawn = (models.find((entry) => (roll -= entry.weight) < 0) ?? models[0]).model;
    const wanted: HouseModel = drawn === "inn" && inns > 0 ? "townhouse" : drawn;
    const joined = random.chance(JOINED_CHANCE[mood]);
    const model = [...new Set([wanted, ...(compact ? COMPACT_MODELS : SMALLER_MODELS)])].find((candidate) => settle(candidate, joined));
    if (!model && farthest === FARTHEST_FRONT && roofs.length < count * LEAST_ROOFS) {
      farthest = cols + rows;
      continue;
    }
    if (!model) break;
    if (model === "inn") inns++;
  }
  return roofs;
}

const frontStrip = (lot: Rect, front: PlanePoint): Rect =>
  front.x === 0
    ? { col: lot.col, row: front.y > 0 ? lot.row + lot.height : lot.row - 1, width: lot.width, height: 1 }
    : { col: front.x > 0 ? lot.col + lot.width : lot.col - 1, row: lot.row, width: 1, height: lot.height };

const sideStrips = (lot: Rect, front: PlanePoint): Rect[] =>
  front.x === 0
    ? [lot.col - 1, lot.col + lot.width].map((col) => ({ col, row: lot.row, width: 1, height: lot.height }))
    : [lot.row - 1, lot.row + lot.height].map((row) => ({ col: lot.col, row, width: lot.width, height: 1 }));

/** Onde fica a lanterna da casa: na frente dela, ao lado da porta. */
export function lampSpot({ lot, front }: CityRoof): PlanePoint {
  const { x, y } = middleOf(lot);
  return { x: x + front.x * (lot.width / 2 + 0.45) + front.y * 0.9, y: y + front.y * (lot.height / 2 + 0.45) + front.x * 0.9 };
}

/** O ponto está debaixo do telhado, ou a menos de `margin` casas dele? */
export function underRoof({ outline }: CityRoof, point: PlanePoint, margin = 0): boolean {
  return outline.every((corner, index) => {
    const next = outline[(index + 1) % outline.length];
    const [alongX, alongY] = [next.x - corner.x, next.y - corner.y];
    const inward = alongX * (point.y - corner.y) - alongY * (point.x - corner.x);
    return inward > -margin * Math.sqrt(alongX * alongX + alongY * alongY);
  });
}

/** Os telhados do mais perto ao mais longe do ponto: a luz começa pela praça. */
export const nearestRoofs = (roofs: readonly CityRoof[], from: PlanePoint) =>
  [...roofs].sort((one, other) => squaredDistance(middleOf(one.lot), from) - squaredDistance(middleOf(other.lot), from));
