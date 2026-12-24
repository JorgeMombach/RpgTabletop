import type { Bridge } from "../bridge";
import { buildCityWall, MOAT_NONE, WALL_DEPTH, type CityWall } from "./cityWall";
import { CellGrid, largestOpenSquareAt } from "./grid";
import { inRect, markRect, middleOf, type Rect } from "./homestead";
import type { Level } from "./options";
import { trailCover, trailLine, type OutdoorNoises, type Trail } from "./outdoor";
import { roundToCent } from "./placement";
import type { PlanePoint } from "./planeMath";
import type { Random } from "./random";
import { streetDistances } from "./town";
import type { River } from "./waterGen";

/**
 * O traçado da cidade (B-68, docs/design/gerador.md, *Cidade*): o marco (canal ou muralha), a rua principal de uma borda
 * curta à outra, a praça em cima dela, as ruas menores e, nos quarteirões que sobram depois dos prédios, os quintais, o pátio e os becos (`openBlocks`).
 * Só a geometria: os prédios, os telhados e os objetos são de `city.ts`.
 *
 * As contas são feitas em `u`: casas a partir do lado oposto ao marco (`outward` diz para que lado do mapa ele fica).
 */

export type SizeId = "small" | "medium" | "large";

/** Valores da linha *Marco*. */
export const LANDMARK_CANAL: Level = 1;
export const LANDMARK_WALL: Level = 2;

const PLAZA: Record<SizeId, { width: number; height: number }> = {
  small: { width: 10, height: 7 },
  medium: { width: 16, height: 11 },
  large: { width: 16, height: 12 },
};
/** Casas livres entre a praça e a borda do mapa: cabe uma casa. */
const PLAZA_MARGIN: Record<SizeId, number> = { small: 4, medium: 8, large: 12 };
/** Do meio da rua principal até o lado comprido da praça que fica junto dela. */
const STREET_TO_PLAZA_EDGE = 2.5;
const ARENA_SIDE: Record<SizeId, number> = { small: 6, medium: 8, large: 8 };

const CANAL_WIDTH: Record<SizeId, number> = { small: 2, medium: 3, large: 3 };
const QUAY_WIDTH: Record<SizeId, number> = { small: 1, medium: 2, large: 2 };
/** Casas da outra margem, com o cais. */
const FAR_BANK: Record<SizeId, readonly [number, number]> = { small: [7, 8], medium: [11, 13], large: [15, 18] };
/** Chance de a praça abrir para o cais. */
const PLAZA_ON_QUAY = 0.6;
/** Quanto a água passa por baixo do cais: a beira dela é torta, a da laje é reta. */
const WATER_UNDER_QUAY = 0.5;
/** Distância mínima (linhas) entre a ponte de pedra e a de tábuas. */
const BRIDGE_GAP = 6;

/** Casas de campo do lado de fora da muralha. */
const FIELD_STRIP: Record<SizeId, number> = { small: 4, medium: 6, large: 8 };
const WALL_TOWER: Record<SizeId, 3 | 4> = { small: 3, medium: 4, large: 4 };
const WALL_STAIR: Record<SizeId, number> = { small: 3, medium: 4, large: 4 };
const RAMPARTS_WALKWAY: Level = 1;
/** Casas livres ao pé da muralha. */
const WALL_LANE = 2;

/** Meia largura das ruas (a terra da beira) e do calçamento delas. */
const MAIN_HALF_WIDTH = 2.1;
const SIDE_HALF_WIDTH = 1.6;
export const MAIN_PAVING = 1.9;
export const SIDE_PAVING = 1.4;
/** Meio da rua principal: quanto pode sair do meio do mapa, e quanto as pontas dela sobem ou descem. */
const MAIN_ROW_SWING: Record<SizeId, number> = { small: 1, medium: 2, large: 3 };
const MAIN_END_SWING: Record<SizeId, number> = { small: 1, medium: 2, large: 3 };
const MAIN_WOBBLE: Record<SizeId, number> = { small: 0.6, medium: 1.6, large: 2.4 };
const SIDE_WOBBLE: Record<SizeId, number> = { small: 0.4, medium: 1, large: 1.4 };
const SIDE_STREETS: Record<SizeId, readonly [number, number]> = { small: [1, 2], medium: [2, 3], large: [4, 4] };
/** Com o mesmo número de ruas dos dois lados, quanto elas se afastam (parte do trecho): esquina em T, não em cruz. */
const T_JUNCTION_SHIFT = 0.12;
/** Entre duas ruas menores do mesmo lado: cabe uma fila de casas de cada lado. A que não couber não sai. */
const STREET_SPACING = 11;
/** Uma rua menor a menos disto da praça entra nela. */
const PLAZA_PULL = 5;

/** Quarteirão menor que isto não ganha quintal reservado. */
const YARD_BLOCK: Record<SizeId, number> = { small: 40, medium: 60, large: 60 };
const YARD_SIDE: Record<SizeId, number> = { small: 2, medium: 3, large: 3 };
/** O pátio (a segunda área de luta): a que distância da rua começa, para caber uma casa na frente, e os lados dele. */
const PATIO_FROM_STREET = 3.6;
const PATIO_SIDE: Record<SizeId, readonly [number, number]> = { small: [99, 99], medium: [5, 6], large: [6, 7] };
const SECOND_ALLEY_AREA = 130;
const WIDE_ALLEY_CHANCE = 0.35;

export interface Canal {
  water: Rect;
  quays: Rect[];
  river: River;
  bridges: Omit<Bridge, "id">[];
}

/** O calçamento: linhas com a meia largura e retângulos. */
export interface CityPaving {
  lines: { points: PlanePoint[]; radius: number }[];
  rects: Rect[];
}

/** O miolo dos quarteirões. */
export interface CityBlocks {
  /** Os becos, em retângulos retos. */
  alleys: Rect[];
  /** Os quintais reservados (os telhados não entram) e o pátio, que fica vazio. */
  yards: Rect[];
  patio: Rect | null;
}

export interface CityPlan {
  landmark: Level;
  canal: Canal | null;
  cityWall: CityWall | null;
  plaza: Rect;
  arena: { col: number; row: number; side: number };
  /** A linha do meio da rua principal, na praça. */
  mainRow: number;
  mainStreets: Trail[];
  sideStreets: Trail[];
  /** A faixa de terra ao pé da muralha. */
  wallLane: Rect | null;
  mainPaving: CityPaving;
  sidePaving: CityPaving;
  /** Ruas, praça, cais, muralha e campo, com a beira: nada se constrói. */
  taken: CellGrid;
  /** Onde a frente das casas dá: ruas, praça e cais. */
  street: CellGrid;
  /** Passagens onde nenhum objeto entra. */
  paths: CellGrid;
  /** Do `u` ao retângulo no mapa. */
  rectAt: (fromU: number, toU: number, row: number, height: number) => Rect;
}

/** A linha da rua na coluna `x` (ela sempre avança na mesma direção). */
function rowOnStreet(points: readonly PlanePoint[], x: number): number | null {
  for (let index = 1; index < points.length; index++) {
    const [start, end] = [points[index - 1], points[index]];
    if (Math.min(start.x, end.x) > x || Math.max(start.x, end.x) < x || start.x === end.x) continue;
    return start.y + ((end.y - start.y) * (x - start.x)) / (end.x - start.x);
  }
  return null;
}

/** Um retângulo de terra batida como trilha: uma linha grossa pelo meio dele. */
export function groundStrip(rect: Rect): Trail {
  const { x, y } = middleOf(rect);
  const upright = rect.height > rect.width;
  const halfWidth = Math.min(rect.width, rect.height) / 2 + 0.3;
  const reach = Math.max(rect.width, rect.height) / 2;
  const points = upright
    ? [
        { x, y: y - reach },
        { x, y: y + reach },
      ]
    : [
        { x: x - reach, y },
        { x: x + reach, y },
      ];
  return { points, halfWidth, kind: "packedEarth" };
}

export function planCity(random: Random, noises: OutdoorNoises, size: SizeId, cols: number, rows: number, landmark: Level): CityPlan {
  const outward = random.chance(0.5) ? 1 : -1;
  const xAt = (u: number) => (outward === 1 ? u : cols - u);
  const rectAt = (fromU: number, toU: number, row: number, height: number): Rect => ({ col: Math.min(xAt(fromU), xAt(toU)), row, width: toU - fromU, height });
  const swing = MAIN_ROW_SWING[size];
  const mainRow = Math.round(rows / 2) + random.int(-swing, swing - 1) + 0.5;

  // O marco: onde a cidade termina deste lado (`townEnd`) e onde ela recomeça do outro (`farFrom`).
  const [canalWidth, quayWidth] = [CANAL_WIDTH[size], QUAY_WIDTH[size]];
  const waterTo = cols - random.int(...FAR_BANK[size]);
  const waterFrom = waterTo - canalWidth;
  const wallBase = cols - FIELD_STRIP[size] - WALL_DEPTH;
  const canal = landmark === LANDMARK_CANAL ? digCanal(random, { size, cols, rows, mainRow, rectAt, xAt, waterFrom, waterTo }) : null;
  const cityWall =
    landmark === LANDMARK_WALL
      ? buildCityWall({
          cols,
          rows,
          outward,
          base: wallBase,
          gateRow: mainRow - 1.5,
          gateTower: WALL_TOWER[size],
          sideTowers: 0,
          stairLength: WALL_STAIR[size],
          ramparts: RAMPARTS_WALKWAY,
          moat: MOAT_NONE,
          moatWidth: 0,
        })
      : null;
  const townEnd = canal ? waterFrom - quayWidth : cityWall ? wallBase - WALL_LANE : cols;
  const plazaEnd = cityWall ? wallBase - WALL_STAIR[size] - 1 : townEnd;

  // A praça, com a rua principal num dos lados compridos, e a área de luta numa ponta dela, em cima da rua.
  const { width, height } = PLAZA[size];
  const margin = PLAZA_MARGIN[size];
  const onQuay = canal !== null && random.chance(PLAZA_ON_QUAY);
  const lastFrom = Math.max(margin, plazaEnd - width - (landmark === 0 ? margin : 2));
  const plazaFrom = onQuay ? plazaEnd - width : random.int(margin, lastFrom);
  const plazaTo = plazaFrom + width;
  const streetBelow = random.chance(0.5);
  const plazaRow = streetBelow ? mainRow + STREET_TO_PLAZA_EDGE - height : mainRow - STREET_TO_PLAZA_EDGE;
  const plaza = rectAt(plazaFrom, plazaTo, plazaRow, height);
  const side = ARENA_SIDE[size];
  const arenaFrom = random.chance(0.5) ? plazaFrom : plazaTo - side;
  const arenaRect = rectAt(arenaFrom, arenaFrom + side, streetBelow ? plazaRow + height - side : plazaRow, side);

  // A rua principal: reta na praça, na ponte e no portão; torta no resto, até as duas bordas curtas.
  const at = (u: number, y: number): PlanePoint => ({ x: xAt(u), y });
  const endRow = () => mainRow + (random.next() * 2 - 1) * MAIN_END_SWING[size];
  const wobble = MAIN_WOBBLE[size];
  const street = (points: PlanePoint[], halfWidth: number): Trail => ({ points, halfWidth, kind: "packedEarth" });
  const westEnd = trailLine(noises.trail, at(plazaFrom, mainRow), at(-1, endRow()), wobble);
  /** O outro lado da praça: até a borda, até o cais ou até o portão. */
  const straightFrom = cityWall ? wallBase - WALL_STAIR[size] - 1 : townEnd;
  const eastEnd =
    landmark === 0
      ? trailLine(noises.trail, at(plazaTo, mainRow), at(cols + 1, endRow()), wobble)
      : plazaTo < straightFrom
        ? [...trailLine(noises.trail, at(plazaTo, mainRow), at(straightFrom, mainRow), wobble), at(townEnd, mainRow)]
        : [at(townEnd, mainRow)];
  const mainStreets = [street([...westEnd.slice().reverse(), ...eastEnd], MAIN_HALF_WIDTH)];
  const farFrom = canal ? waterTo + quayWidth : cityWall ? wallBase + WALL_DEPTH : cols;
  if (landmark !== 0) mainStreets.push(street(trailLine(noises.trail, at(farFrom, mainRow), at(cols + 1, endRow()), wobble / 2), MAIN_HALF_WIDTH));

  // As ruas menores, da borda comprida até a rua principal ou a praça, sem se alinhar dos dois lados.
  const count = random.int(...SIDE_STREETS[size]);
  const firstUp = random.chance(0.5);
  const perSide = [Math.ceil(count / 2), Math.floor(count / 2)];
  const sideStreets = perSide.flatMap((streets, half) => {
    const up = (half === 0) === firstUp;
    const shift = perSide[0] === perSide[1] ? (half === 0 ? -1 : 1) * T_JUNCTION_SHIFT * townEnd : 0;
    let previous = -Infinity;
    return Array.from({ length: streets }, (_, index) => index).flatMap((index) => {
      const wanted = (townEnd * (index + 1)) / (streets + 1) + shift + random.int(-1, 1);
      // Perto demais da praça sobraria uma tira entre as duas: a rua entra nela.
      const pulled =
        wanted < plazaFrom && wanted > plazaFrom - PLAZA_PULL ? plazaFrom + 1.6 : wanted > plazaTo && wanted < plazaTo + PLAZA_PULL ? plazaTo - 1.6 : wanted;
      const from = Math.max(Math.min(townEnd - 3, Math.max(4, pulled)), previous + STREET_SPACING);
      if (from > townEnd - 3) return [];
      previous = from;
      const inPlaza = from > plazaFrom && from < plazaTo;
      const joint = inPlaza ? (up ? plazaRow + 0.5 : plazaRow + height - 0.5) : (rowOnStreet(mainStreets[0].points, xAt(from)) ?? mainRow);
      const drift = random.int(-2, 2);
      const outer = Math.min(townEnd - 2, Math.max(2, from + drift));
      return [street(trailLine(noises.trail, at(from, joint), at(outer, up ? -1 : rows + 1), SIDE_WOBBLE[size]), SIDE_HALF_WIDTH)];
    });
  });

  // O que já está tomado.
  const [taken, streetCells, paths] = [new CellGrid(cols, rows), new CellGrid(cols, rows), new CellGrid(cols, rows)];
  for (const trail of [...mainStreets, ...sideStreets])
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const cover = trailCover(trail, noises.trail, col + 0.5, row + 0.5);
        if (cover >= 0.05) for (const cells of [taken, paths]) cells.set(col, row, true);
        if (cover >= 0.5) streetCells.set(col, row, true);
      }
  for (const cells of [taken, streetCells]) markRect(cells, plaza);
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) if (inRect(plaza, col + 0.5, row + 0.5)) paths.set(col, row, false);
  if (canal) {
    for (const quay of canal.quays) for (const cells of [taken, streetCells]) markRect(cells, quay);
    markRect(taken, canal.water);
  }
  if (cityWall) {
    markRect(taken, rectAt(townEnd, cols, 0, rows));
    // A torre entra na largura da rua: em cima dela não é passagem.
    for (const { rect } of cityWall.towers)
      for (let row = rect.row; row < rect.row + rect.height; row++) for (let col = rect.col; col < rect.col + rect.width; col++) paths.set(col, row, false);
    markRect(paths, cityWall.passage);
    for (const rect of cityWall.stairRects) {
      markRect(taken, { ...rect, row: rect.row - 1, height: rect.height + 2 });
      markRect(paths, rect);
    }
  }

  // O pincel do calçamento é redondo na ponta: perto da laje quem termina a rua é um retângulo.
  const trimmed = (points: readonly PlanePoint[]) =>
    canal || cityWall
      ? points.filter((point) => (point.x - xAt(townEnd - MAIN_PAVING)) * outward <= 0 || (point.x - xAt(farFrom + MAIN_PAVING)) * outward >= 0)
      : [...points];
  const squareEnds = landmark === 0 ? [] : [rectAt(townEnd - 3, cityWall ? wallBase + WALL_DEPTH - WALL_TOWER[size] : townEnd, mainRow - 2.5, 5)];
  if (canal) squareEnds.push(rectAt(farFrom, farFrom + 3, mainRow - 2.5, 5));
  for (const rect of squareEnds) for (const cells of [taken, streetCells]) markRect(cells, rect);
  const inTown = cityWall ? mainStreets.slice(0, 1) : mainStreets;
  return {
    landmark,
    canal,
    cityWall,
    plaza,
    arena: { col: arenaRect.col, row: arenaRect.row, side },
    mainRow,
    mainStreets,
    sideStreets,
    wallLane: cityWall ? rectAt(townEnd, wallBase, 0, rows) : null,
    mainPaving: { lines: inTown.map(({ points }) => ({ points: trimmed(points), radius: MAIN_PAVING })), rects: [plaza, ...squareEnds] },
    sidePaving: { lines: sideStreets.map(({ points }) => ({ points, radius: SIDE_PAVING })), rects: [] },
    taken,
    street: streetCells,
    paths,
    rectAt,
  };
}

interface CanalSite {
  size: SizeId;
  cols: number;
  rows: number;
  mainRow: number;
  waterFrom: number;
  waterTo: number;
  xAt: (u: number) => number;
  rectAt: CityPlan["rectAt"];
}

/** O canal, de cima a baixo do mapa: a água, os dois cais, a ponte de pedra na rua principal e a de tábuas longe dela. */
function digCanal(random: Random, { size, rows, mainRow, waterFrom, waterTo, xAt, rectAt }: CanalSite): Canal {
  const quayWidth = QUAY_WIDTH[size];
  const middle = xAt((waterFrom + waterTo) / 2);
  const width = waterTo - waterFrom;
  const crossing = (row: number, deck: 2 | 3, kind: "stone" | "plank"): Omit<Bridge, "id"> => ({
    from: { x: roundToCent(xAt(waterFrom - 0.6)), y: row },
    to: { x: roundToCent(xAt(waterTo + 0.6)), y: row },
    width: deck,
    kind,
  });
  // Do lado em que há mais canal, longe da moldura e da outra ponte.
  const [above, below] = [mainRow, rows - mainRow];
  const longest = Math.max(above, below);
  const reach = random.int(BRIDGE_GAP, Math.max(BRIDGE_GAP, Math.floor(longest) - 3));
  const plankRow = Math.round(above > below ? mainRow - reach : mainRow + reach);
  return {
    water: rectAt(waterFrom, waterTo, 0, rows),
    quays: [rectAt(waterFrom - quayWidth, waterFrom, 0, rows), rectAt(waterTo, waterTo + quayWidth, 0, rows)],
    river: {
      points: Array.from({ length: rows + 3 }, (_, index) => ({ x: middle, y: index - 1 })),
      halfWidth: width / 2 + WATER_UNDER_QUAY,
      deepHalfWidth: width >= 3 ? 0.55 : 0.1,
    },
    bridges: [crossing(mainRow, 3, "stone"), crossing(plankRow, 2, "plank")],
  };
}

/** Os quarteirões (as casas livres ligadas entre si), na ordem de leitura. */
function cityBlocks(taken: CellGrid): PlanePoint[][] {
  const seen = new CellGrid(taken.cols, taken.rows);
  const blocks: PlanePoint[][] = [];
  for (let row = 0; row < taken.rows; row++)
    for (let col = 0; col < taken.cols; col++) {
      if (taken.get(col, row) || seen.get(col, row)) continue;
      const cells: PlanePoint[] = [{ x: col, y: row }];
      seen.set(col, row, true);
      for (let head = 0; head < cells.length; head++)
        for (const [stepCol, stepRow] of /* prettier-ignore */ [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const next = { x: cells[head].x + stepCol, y: cells[head].y + stepRow };
          if (next.x < 0 || next.y < 0 || next.x >= taken.cols || next.y >= taken.rows) continue;
          if (taken.get(next.x, next.y) || seen.get(next.x, next.y)) continue;
          seen.set(next.x, next.y, true);
          cells.push(next);
        }
      blocks.push(cells);
    }
  return blocks;
}

/**
 * Depois dos prédios que abrem (já em `taken`): eles precisam de mais lugar. Um pátio no que tiver lugar, um quintal em cada um dos outros
 * quarteirões, e um ou dois becos até a rua, que ficam em `taken` e `paths`. Com `closed` os quarteirões fecham: só o pátio.
 */
export function openBlocks(random: Random, size: SizeId, { taken, street, paths }: Pick<CityPlan, "taken" | "street" | "paths">, closed: boolean): CityBlocks {
  const { cols, rows } = taken;
  const fromStreet = streetDistances(street);
  const deep = new CellGrid(cols, rows);
  for (let row = 1; row < rows - 1; row++)
    for (let col = 1; col < cols - 1; col++) deep.set(col, row, !taken.get(col, row) && fromStreet(col, row) >= PATIO_FROM_STREET);
  const [leastSide, mostSide] = PATIO_SIDE[size];
  const widest = largestOpenSquareAt(deep, taken);
  const patioSide = Math.min(widest.side, mostSide);
  const inset = Math.floor((widest.side - patioSide) / 2);
  const patio: Rect | null = widest.side >= leastSide ? { col: widest.col + inset, row: widest.row + inset, width: patioSide, height: patioSide } : null;

  const yards: Rect[] = [];
  const alleys: Rect[] = [];
  for (const cells of cityBlocks(taken)) {
    if (cells.length < YARD_BLOCK[size]) continue;
    const hasPatio = patio !== null && cells.some(({ x, y }) => inRect(patio, x + 0.5, y + 0.5));
    const yard = hasPatio && patio ? patio : deepestYard(cells, taken, fromStreet, YARD_SIDE[size]);
    if (!yard) continue;
    if (!hasPatio && closed) continue;
    if (!hasPatio) yards.push(yard);
    const ways = alleysFrom(random, yard, taken, street);
    const wanted = cells.length >= SECOND_ALLEY_AREA ? 2 : 1;
    alleys.push(...ways.slice(0, wanted));
  }
  for (const alley of alleys) for (const cells of [taken, paths]) markRect(cells, alley);
  return { yards, patio, alleys };
}

/** O quintal no lugar do quarteirão mais longe da rua, sem encostar na moldura se der. */
function deepestYard(cells: readonly PlanePoint[], taken: CellGrid, fromStreet: (col: number, row: number) => number, side: number): Rect | null {
  let best: Rect | null = null;
  let bestDepth = -Infinity;
  for (const { x, y } of cells) {
    const rect: Rect = { col: x, row: y, width: side, height: side };
    if (x + side > taken.cols || y + side > taken.rows) continue;
    let free = true;
    for (let row = y; row < y + side; row++) for (let col = x; col < x + side; col++) if (taken.get(col, row)) free = false;
    if (!free) continue;
    const middle = middleOf(rect);
    const toFrame = Math.min(middle.x, taken.cols - middle.x, middle.y, taken.rows - middle.y);
    const depth = Math.min(fromStreet(middle.x, middle.y), toFrame + 2);
    if (depth > bestDepth) {
      bestDepth = depth;
      best = rect;
    }
  }
  return best;
}

/** As saídas retas do quintal até a rua, a mais curta primeiro. */
function alleysFrom(random: Random, yard: Rect, taken: CellGrid, street: CellGrid): Rect[] {
  const width = random.chance(WIDE_ALLEY_CHANCE) ? 2 : 1;
  const [firstCol, firstRow] = [yard.col + random.int(0, yard.width - width), yard.row + random.int(0, yard.height - width)];
  const ways: Rect[] = [];
  for (const [stepCol, stepRow] of /* prettier-ignore */ [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const start = {
      col: stepCol > 0 ? yard.col + yard.width : stepCol < 0 ? yard.col - 1 : firstCol,
      row: stepRow > 0 ? yard.row + yard.height : stepRow < 0 ? yard.row - 1 : firstRow,
    };
    const lineAt = (step: number) =>
      Array.from({ length: width }, (_, aside) => ({
        col: start.col + stepCol * step + (stepRow !== 0 ? aside : 0),
        row: start.row + stepRow * step + (stepCol !== 0 ? aside : 0),
      }));
    let length = 0;
    while (lineAt(length).every(({ col, row }) => col >= 0 && row >= 0 && col < taken.cols && row < taken.rows && !taken.get(col, row))) length++;
    // A beira da rua (tomada, mas ainda não rua) conta como chegada.
    const reaches = [0, 1].some((extra) => lineAt(length + extra).every(({ col, row }) => street.get(col, row)));
    if (!reaches || length === 0) continue;
    const last = { col: start.col + stepCol * (length - 1), row: start.row + stepRow * (length - 1) };
    ways.push({
      col: Math.min(start.col, last.col),
      row: Math.min(start.row, last.row),
      width: stepCol !== 0 ? length : width,
      height: stepRow !== 0 ? length : width,
    });
  }
  const lengthOf = (way: Rect) => Math.max(way.width, way.height);
  return ways.sort((one, other) => lengthOf(one) - lengthOf(other));
}
