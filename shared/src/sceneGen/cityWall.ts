import type { Bridge } from "../bridge";
import { paintFloor, type FloorChunks } from "../floor";
import type { Stair } from "../stair";
import type { MapTorch, Wall } from "../types";
import type { Rect } from "./homestead";
import type { Level } from "./options";
import { roundToCent } from "./placement";
import type { PlanePoint } from "./planeMath";
import type { River } from "./waterGen";

/**
 * A muralha de uma cidade (B-68, docs/design/gerador.md): reta, de cima a baixo do mapa, com o portão de duas portas
 * entre duas torres, a passarela em cima dela com escada e ameias, mais torres ao longo e o fosso com a ponte. Só a
 * geometria: quem usa escolhe onde ela passa e o que fica dos dois lados. Os portões da cidade e a cidade usam.
 *
 * As contas são feitas em `u`: casas a partir da borda do lado da cidade, para fora (`outward` diz para que lado do
 * mapa isso é). A passarela ocupa `u` de `base` a `base + 2`; as torres chegam a `base + 3`, onde o fosso começa.
 */

/** Valores da linha *Muralha*: parede grossa sem subida, com passarela, ou com mais torres e balistas. */
export const RAMPARTS_PLAIN: Level = 0;
export const RAMPARTS_FORTIFIED: Level = 2;
/** Valores da linha *Fosso*. */
export const MOAT_NONE: Level = 0;
export const MOAT_DRY: Level = 1;
export const MOAT_WATER: Level = 2;

/** Casas da passagem do portão (a largura da estrada e da ponte), do fundo da passarela e da muralha com as torres. */
const GATE_WIDTH = 3;
const WALK_DEPTH = 2;
export const WALL_DEPTH = 3;
/** Lado das torres ao longo da muralha e largura da escada. */
const SIDE_TOWER = 3;
const STAIR_WIDTH = 2;
/**
 * Casas da beira de dentro até o meio da muralha simples e até as ameias dela, encostadas por fora. As duas linhas
 * ficam entre os mesmos centros de casa (0,5 e 1,5): nenhuma casa sobra fechada entre elas.
 */
const PLAIN_MIDDLE = 0.7;
const PLAIN_PARAPET = 1.48;
/** Casas de passarela entre a torre do portão e a primeira torre do lado: a escada chega ali. */
const STAIR_LANDING = 3;
const THICKNESS = { rampart: 0.65, battlement: 0.35, stone: 0.3, gate: 0.3 } as const;

export interface CityWallOptions {
  cols: number;
  rows: number;
  /** Para que lado do mapa fica o lado de fora: 1 = direita, -1 = esquerda. */
  outward: 1 | -1;
  /** Casas da cidade: onde a passarela começa. */
  base: number;
  /** A primeira linha da passagem do portão. */
  gateRow: number;
  /** Lado das duas torres do portão: 3, ou 4 (avança uma casa para dentro da cidade). */
  gateTower: 3 | 4;
  /** Torres ao longo de cada metade, além da do portão. */
  sideTowers: number;
  /** Casas que a escada avança na cidade. */
  stairLength: number;
  ramparts: Level;
  moat: Level;
  moatWidth: number;
}

export interface Tower {
  rect: Rect;
  gate: boolean;
  /** Acima (-1) ou abaixo (1) do portão, na tela. */
  half: 1 | -1;
}

export interface CityWall {
  walls: Omit<Wall, "id">[];
  towers: Tower[];
  /** As arandelas do portão, por dentro e por fora. */
  sconces: Omit<MapTorch, "id">[];
  stairs: Omit<Stair, "id">[];
  /** As casas de cada escada, com uma livre na frente do pé. */
  stairRects: Rect[];
  bridge: Omit<Bridge, "id"> | null;
  /** O fosso, seco ou com água. */
  moat: Rect | null;
  /** A água do fosso, para o plano de água da cena. */
  river: River | null;
  /** Tudo o que é de laje: a passagem, a passarela e as torres. */
  paved: Rect[];
  passage: Rect;
  /** O meio da passagem, na linha dela. */
  gateMiddle: number;
  /** Do `u` à coluna do mapa. */
  xAt: (u: number) => number;
  /** O retângulo de `fromU` a `toU`, a partir da linha `row`. */
  rectAt: (fromU: number, toU: number, row: number, height: number) => Rect;
}

export function buildCityWall(options: CityWallOptions): CityWall {
  const { cols, rows, outward, base, gateRow, gateTower, ramparts, moat } = options;
  const xAt = (u: number) => (outward === 1 ? u : cols - u);
  const rectAt = (fromU: number, toU: number, row: number, height: number): Rect => ({ col: Math.min(xAt(fromU), xAt(toU)), row, width: toU - fromU, height });
  const front = base + WALL_DEPTH;
  const back = front - gateTower;
  const gateEnd = gateRow + GATE_WIDTH;
  const gateMiddle = gateRow + GATE_WIDTH / 2;
  const plain = ramparts === RAMPARTS_PLAIN;

  const walls: Omit<Wall, "id">[] = [];
  const at = (u: number, row: number) => ({ col: roundToCent(xAt(u)), row: roundToCent(row) });
  const wall = (style: "rampart" | "battlement" | "stone", from: PlanePoint, to: PlanePoint) => {
    if (from.x === to.x && from.y === to.y) return;
    walls.push({ from: at(from.x, from.y), to: at(to.x, to.y), style, thickness: THICKNESS[style] });
  };
  const stoneDoor = (u: number, row: number, height: number) =>
    walls.push({ from: at(u, row), to: at(u, row + height), style: "stone", thickness: THICKNESS.stone, door: { open: false } });

  // O portão: duas folhas de madeira por fora, abertas, e a grade por dentro, fechada.
  const leaf = GATE_WIDTH / 2;
  for (const row of [gateRow, gateRow + leaf]) {
    walls.push({ from: at(front, row), to: at(front, row + leaf), style: "wood", thickness: THICKNESS.gate, door: { open: true } });
    walls.push({ from: at(back, row), to: at(back, row + leaf), style: "iron", thickness: THICKNESS.gate, door: { open: false } });
  }

  const passage = rectAt(back, front, gateRow, GATE_WIDTH);
  const towers: Tower[] = [];
  const paved: Rect[] = [passage];
  const stairs: Omit<Stair, "id">[] = [];
  const stairRects: Rect[] = [];
  for (const half of [-1, 1] as const) {
    // `away`: linhas a partir do portão, para cima ou para baixo; a muralha vai até a moldura.
    const rowAt = (away: number) => (half === -1 ? gateRow - away : gateEnd + away);
    const length = half === -1 ? gateRow : rows - gateEnd;
    const spanRow = (from: number, to: number) => Math.min(rowAt(from), rowAt(to));
    towers.push({ rect: rectAt(back, front, spanRow(0, gateTower), gateTower), gate: true, half });
    paved.push(rectAt(back, front, spanRow(0, gateTower), gateTower));
    // A torre do portão: pedra para a passagem e para a cidade (da rua não se vê o campo por cima dela), ameias para fora.
    const along = (style: "rampart" | "battlement" | "stone", u: number, from: number, to: number) =>
      wall(style, { x: u, y: rowAt(from) }, { x: u, y: rowAt(to) });
    const across = (style: "battlement" | "stone", away: number, from: number, to: number) =>
      wall(style, { x: from, y: rowAt(away) }, { x: to, y: rowAt(away) });
    across("stone", 0, back, front);
    along("battlement", front, 0, gateTower);
    if (plain) {
      // Sem passarela: a torre abre por uma porta para a cidade, e a muralha grossa segue do meio dela.
      const doorFrom = gateTower - 2;
      along("stone", back, 0, doorFrom);
      stoneDoor(back, spanRow(doorFrom, doorFrom + 1), 1);
      along("stone", back, doorFrom + 1, gateTower);
      across("stone", gateTower, back, base + 1);
      across("battlement", gateTower, base + 1, front);
      // As ameias vão ao lado da muralha, e não em cima: onde duas paredes se cobrem, só a mais grossa aparece.
      along("rampart", base + PLAIN_MIDDLE, gateTower, length);
      along("battlement", base + PLAIN_PARAPET, gateTower, length);
      continue;
    }
    along("stone", back, 0, gateTower);
    across("stone", gateTower, back, base);
    across("battlement", gateTower, base + WALK_DEPTH, front);
    paved.push(rectAt(base, base + WALK_DEPTH, spanRow(gateTower, length), length - gateTower));

    // As torres do lado, espalhadas no que sobra depois do trecho da escada.
    const spare = length - gateTower - STAIR_LANDING - options.sideTowers * SIDE_TOWER;
    let reached: number = gateTower;
    for (let index = 0; index < options.sideTowers; index++) {
      const from: number =
        index === 0 ? gateTower + STAIR_LANDING + Math.floor(spare / (options.sideTowers + 1)) : reached + Math.ceil(spare / (options.sideTowers + 1));
      const to = from + SIDE_TOWER;
      along("battlement", base + WALK_DEPTH, reached, from);
      across("battlement", from, base + WALK_DEPTH, front);
      along("battlement", front, from, to);
      across("battlement", to, base + WALK_DEPTH, front);
      const rect = rectAt(base, front, spanRow(from, to), SIDE_TOWER);
      towers.push({ rect, gate: false, half });
      paved.push(rect);
      reached = to;
    }
    along("battlement", base + WALK_DEPTH, reached, length);

    // A parede de dentro, inteira, com a porta de duas folhas no alto da escada.
    const stairFrom = gateTower + 1;
    const stairTo = stairFrom + STAIR_WIDTH;
    const stairMiddle = rowAt(stairFrom + STAIR_WIDTH / 2);
    along("stone", base, gateTower, stairFrom);
    for (const step of [0, 1]) stoneDoor(base, spanRow(stairFrom, stairTo) + step, 1);
    along("stone", base, stairTo, length);
    stairs.push({
      shape: "path",
      points: [
        { x: roundToCent(xAt(base - options.stairLength)), y: stairMiddle },
        { x: roundToCent(xAt(base - 0.15)), y: stairMiddle },
      ],
      width: STAIR_WIDTH,
      material: "stone",
      exit: "up",
    });
    stairRects.push(rectAt(base - options.stairLength - 1, base, spanRow(gateTower, gateTower + STAIR_LANDING), STAIR_LANDING));
  }

  const sconces: Omit<MapTorch, "id">[] = [];
  const outwardFacing = outward === 1 ? 0 : 180;
  for (const row of [gateRow - 0.7, gateEnd + 0.7]) {
    sconces.push({ col: roundToCent(xAt(front + 0.12)), row: roundToCent(row), style: "sconce", facing: outwardFacing });
  }
  // As de dentro ficam nas paredes da passagem, junto da grade: iluminam a passagem e, por ela, a rua.
  sconces.push({ col: roundToCent(xAt(back + 0.7)), row: roundToCent(gateRow + 0.12), style: "sconce", facing: 90 });
  sconces.push({ col: roundToCent(xAt(back + 0.7)), row: roundToCent(gateEnd - 0.12), style: "sconce", facing: 270 });

  const far = front + options.moatWidth;
  const middle = xAt(front + options.moatWidth / 2);
  return {
    walls,
    towers,
    sconces,
    stairs,
    stairRects,
    bridge:
      moat === MOAT_NONE
        ? null
        : { from: { x: roundToCent(xAt(front)), y: gateMiddle }, to: { x: roundToCent(xAt(far + 0.6)), y: gateMiddle }, width: GATE_WIDTH, kind: "plank" },
    moat: moat === MOAT_NONE ? null : rectAt(front, far, 0, rows),
    river:
      moat === MOAT_WATER
        ? {
            points: Array.from({ length: rows + 3 }, (_, index) => ({ x: middle, y: index - 1 })),
            halfWidth: options.moatWidth / 2 + 0.15,
            // O fundo nunca chega às casas da beira: dá para contornar as torres pela água rasa.
            deepHalfWidth: options.moatWidth >= 3 ? 0.55 : 0.1,
          }
        : null,
    paved,
    passage,
    gateMiddle,
    xAt,
    rectAt,
  };
}

/** A laje da passagem, da passarela e das torres (só no `"full"`). */
export function paveCityWall(floors: FloorChunks, { paved }: CityWall, cols: number, rows: number): void {
  for (const { col, row, width, height } of paved)
    paintFloor(
      floors,
      { material: "flagstone", vertical: false, shape: { kind: "rect", from: { x: col, y: row }, to: { x: col + width, y: row + height } } },
      [],
      "wood",
      { cols, rows },
    );
}
