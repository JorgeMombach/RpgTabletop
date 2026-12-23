import type { LightPoint } from "./light";

/**
 * Navios (docs/design/navio.md, ADR-26): peças do mapa com lista própria, como as pontes. O convés faz papel de chão (o
 * grid, os objetos e os tokens ficam por cima); os mastros e as velas são desenhados à parte e podem ser escondidos.
 * Só visuais (ADR-06).
 */

export const SHIP_KINDS = ["schooner"] as const;
export type ShipKind = (typeof SHIP_KINDS)[number];

export const SHIP_SIZES = ["large", "small"] as const;
export type ShipSize = (typeof SHIP_SIZES)[number];

/**
 * Comprimento do casco e fileiras de casas do convés, por tamanho; `beam` = meia boca (a maior meia largura, em casas) e
 * `transom` = largura da popa sobre a maior. O gurupés e a ponta da retranca passam do casco.
 */
export const SHIP_HULLS: Record<ShipSize, { length: number; rows: number; beam: number; transom: number }> = {
  large: { length: 14, rows: 3, beam: 1.8, transom: 0.87 },
  small: { length: 8, rows: 2, beam: 1.3, transom: 0.76 },
};

export interface Ship {
  id: string;
  kind: ShipKind;
  size: ShipSize;
  /** Centro do casco, em casas (centésimos). */
  col: number;
  row: number;
  /** Graus inteiros, de 0 a 359; 0 = proa para a direita, 90 = para baixo. */
  rotation: number;
  /** Sorteia a cor da cinta e da flâmula, as tábuas e as dobras do pano. */
  seed: number;
  /** Mastros e velas à mostra. */
  rigging: boolean;
}

/** Proa e popa do casco (sem o gurupés), em casas. */
export function shipEnds(ship: Pick<Ship, "size" | "col" | "row" | "rotation">): [LightPoint, LightPoint] {
  const half = SHIP_HULLS[ship.size].length / 2;
  const angle = (ship.rotation * Math.PI) / 180;
  const alongX = Math.cos(angle) * half;
  const alongY = Math.sin(angle) * half;
  return [
    { x: ship.col + alongX, y: ship.row + alongY },
    { x: ship.col - alongX, y: ship.row - alongY },
  ];
}

/**
 * Meia largura do casco a `along` casas do centro (proa em +): popa cortada reta, boca maior no meio, proa em ponta. A
 * mesma conta do desenho (`shipHalf`, docs/design/navio-glsl.js).
 */
export function shipHalfWidth(size: ShipSize, along: number): number {
  const { length, beam, transom } = SHIP_HULLS[size];
  const t = Math.min(1, Math.max(0, along / length + 0.5));
  const aft = Math.min(1, t / 0.42);
  const toBow = Math.min(1, Math.max(0, (t - 0.5) / 0.5));
  return beam * (transom + (1 - transom) * aft * aft * (3 - 2 * aft)) * Math.max(1 - toBow ** 2.4, 0) ** 0.82;
}

/** O navio com o casco no ponto (o último da lista fica por cima), ou `null`: ali o chão é o convés. */
export function shipAt(ships: Ship[], point: LightPoint): Ship | null {
  for (let index = ships.length - 1; index >= 0; index--) {
    const ship = ships[index];
    const angle = (ship.rotation * Math.PI) / 180;
    const offsetX = point.x - ship.col;
    const offsetY = point.y - ship.row;
    const along = offsetX * Math.cos(angle) + offsetY * Math.sin(angle);
    const across = Math.abs(offsetY * Math.cos(angle) - offsetX * Math.sin(angle));
    if (Math.abs(along) <= SHIP_HULLS[ship.size].length / 2 && across <= shipHalfWidth(ship.size, along)) return ship;
  }
  return null;
}

/** Trechos de cada bordo no contorno do casco. */
const OUTLINE_STEPS = 24;

/** Contorno do casco no mapa, em casas (da popa à proa por um bordo e de volta pelo outro). */
export function shipOutline(ship: Pick<Ship, "size" | "col" | "row" | "rotation">): LightPoint[] {
  const { length } = SHIP_HULLS[ship.size];
  const angle = (ship.rotation * Math.PI) / 180;
  const [alongX, alongY] = [Math.cos(angle), Math.sin(angle)];
  const points: LightPoint[] = [];
  for (const side of [-1, 1]) {
    for (let step = 0; step <= OUTLINE_STEPS; step++) {
      const along = (step / OUTLINE_STEPS - 0.5) * length * -side;
      const across = shipHalfWidth(ship.size, along) * side;
      points.push({ x: ship.col + along * alongX - across * alongY, y: ship.row + along * alongY + across * alongX });
    }
  }
  return points;
}

const cent = (value: number) => Math.round(value * 100) / 100;
const FULL_TURN = 360;
/** Graus em volta de um giro reto ou diagonal em que a alça gruda nele. */
const TURN_GRIP = 6;

/** Giro da alça, em graus inteiros de 0 a 359: gruda nos retos e nas diagonais; livre com Shift. */
export function snapShipTurn(degrees: number, free: boolean): number {
  const nearest = Math.round(degrees / 45) * 45;
  const turn = !free && Math.abs(degrees - nearest) <= TURN_GRIP ? nearest : Math.round(degrees);
  return ((turn % FULL_TURN) + FULL_TURN) % FULL_TURN;
}

/** No meio da casa ou na linha mais perto; no empate, um sobe e o outro desce: ir e voltar dá no mesmo lugar. */
const toHalfCell = (value: number) => Math.floor(value) + 0.5;
const toLine = (value: number) => Math.ceil(value - 0.5);

/**
 * Centro do casco encaixado no grid: nos giros retos as tábuas acompanham as casas (número ímpar de casas num sentido:
 * o centro fica no meio de uma casa; par: numa linha); torto, na meia casa. Livre com Shift, em centésimos.
 */
export function snapShip(ship: Pick<Ship, "size" | "col" | "row" | "rotation">, free: boolean): Pick<Ship, "col" | "row"> {
  if (free) return { col: cent(ship.col), row: cent(ship.row) };
  if (ship.rotation % 90 !== 0) return { col: Math.round(ship.col * 2) / 2, row: Math.round(ship.row * 2) / 2 };
  const { length, rows } = SHIP_HULLS[ship.size];
  const [across, down] = ship.rotation % 180 === 0 ? [length, rows] : [rows, length];
  const center = (cells: number, value: number) => (cells % 2 === 0 ? toLine(value) : toHalfCell(value)) + 0;
  return { col: center(across, ship.col), row: center(down, ship.row) };
}

/** Girar ou trocar o tamanho: navio encaixado continua encaixado (o centro anda meia casa se precisar); o livre fica. */
export function refitShip(ship: Ship, changes: Partial<Pick<Ship, "size" | "rotation">>): Partial<Pick<Ship, "size" | "rotation" | "col" | "row">> {
  const before = snapShip(ship, false);
  if (before.col !== ship.col || before.row !== ship.row) return changes;
  const after = snapShip({ ...ship, ...changes }, false);
  return { ...changes, ...(after.col !== ship.col && { col: after.col }), ...(after.row !== ship.row && { row: after.row }) };
}
