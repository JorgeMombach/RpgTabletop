import type { LightPoint } from "./light";
import { snapShipTurn } from "./ship";

/**
 * Casas só de telhado (docs/design/gerador.md, ADR-28): a casa vista de cima, sem dentro, para encher uma rua sem
 * paredes, piso e móveis. Peças do mapa com lista própria, como os navios. Tapam a visão como um volume (sightVolume.ts),
 * mas não seguram o token (ADR-06).
 */

/** Formatos, em ids estáveis (vão no arquivo de sessão). */
export const HOUSE_MODELS = ["hut", "house", "narrow", "townhouse", "lshape", "inn"] as const;
export type HouseModel = (typeof HOUSE_MODELS)[number];

/** Coberturas: telha de barro, palha, ardósia e tabuinha de madeira (a ordem é a do desenho). */
export const HOUSE_COVERS = ["clay", "thatch", "slate", "shingle"] as const;
export type HouseCover = (typeof HOUSE_COVERS)[number];

/** Casas que cada formato ocupa com giro 0 (o beiral fica dentro). */
export const HOUSE_SIZE: Record<HouseModel, { cols: number; rows: number }> = {
  hut: { cols: 4, rows: 3 },
  house: { cols: 6, rows: 4 },
  narrow: { cols: 3, rows: 5 },
  townhouse: { cols: 6, rows: 6 },
  lshape: { cols: 7, rows: 6 },
  inn: { cols: 10, rows: 6 },
};

export interface House {
  id: string;
  model: HouseModel;
  cover: HouseCover;
  /** Centro, em casas (centésimos). */
  col: number;
  row: number;
  /** Graus inteiros, de 0 a 359 (sentido do relógio). */
  rotation: number;
  /** Sorteia o tom do telhado e as peças dele. */
  seed: number;
  /** *Atrapalha a visão*: ninguém vê através dela. */
  blocks: boolean;
}

/** O que diz o lugar de uma casa no mapa. */
export type HousePlace = Pick<House, "model" | "col" | "row" | "rotation">;

/** Os quatro cantos do lote no mapa, em casas, em volta. */
export function houseCorners(house: HousePlace): LightPoint[] {
  const { cols, rows } = HOUSE_SIZE[house.model];
  const angle = (house.rotation * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([sideX, sideY]) => {
    const [across, down] = [(sideX * cols) / 2, (sideY * rows) / 2];
    // sem os restos da conta (1e-16): encostada na moldura, a casa reta está dentro
    return { x: tidy(house.col + across * cos - down * sin), y: tidy(house.row + across * sin + down * cos) };
  });
}

const tidy = (value: number) => Math.round(value * 1e6) / 1e6 + 0;

/** A casa com o lote no ponto (a última da lista fica por cima), ou `null`. */
export function houseAt(houses: House[], point: LightPoint): House | null {
  for (let index = houses.length - 1; index >= 0; index--) {
    const house = houses[index];
    const { cols, rows } = HOUSE_SIZE[house.model];
    const angle = (house.rotation * Math.PI) / 180;
    const [offsetX, offsetY] = [point.x - house.col, point.y - house.row];
    const across = offsetX * Math.cos(angle) + offsetY * Math.sin(angle);
    const down = offsetY * Math.cos(angle) - offsetX * Math.sin(angle);
    if (Math.abs(across) <= cols / 2 && Math.abs(down) <= rows / 2) return house;
  }
  return null;
}

/** Giro da alça: gruda nos retos e nas diagonais, como no navio; livre com Shift. */
export const snapHouseTurn = snapShipTurn;

const cent = (value: number) => Math.round(value * 100) / 100;
/** No meio da casa ou na linha mais perto; no empate, um sobe e o outro desce: ir e voltar dá no mesmo lugar. */
const centerOf = (cells: number, value: number) => (cells % 2 === 0 ? Math.ceil(value - 0.5) : Math.floor(value) + 0.5) + 0;

/** Centro encaixado no grid: reta, o lote cai nas casas; torta, na meia casa. Livre com Shift, em centésimos. */
export function snapHouse(house: HousePlace, free: boolean): Pick<House, "col" | "row"> {
  if (free) return { col: cent(house.col), row: cent(house.row) };
  if (house.rotation % 90 !== 0) return { col: Math.round(house.col * 2) / 2, row: Math.round(house.row * 2) / 2 };
  const { cols, rows } = HOUSE_SIZE[house.model];
  const [across, down] = house.rotation % 180 === 0 ? [cols, rows] : [rows, cols];
  return { col: centerOf(across, house.col), row: centerOf(down, house.row) };
}

/** Girar ou trocar o formato: a casa encaixada continua encaixada (o centro anda meia casa se precisar); a livre fica. */
export function refitHouse(house: HousePlace, changes: Partial<Pick<House, "model" | "rotation">>): Partial<Pick<House, "model" | "rotation" | "col" | "row">> {
  const before = snapHouse(house, false);
  if (before.col !== house.col || before.row !== house.row) return changes;
  const after = snapHouse({ ...house, ...changes }, false);
  return { ...changes, ...(after.col !== house.col && { col: after.col }), ...(after.row !== house.row && { row: after.row }) };
}
