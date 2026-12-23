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

/** Comprimento do casco e fileiras de casas do convés, por tamanho. O gurupés e a ponta da retranca passam do casco. */
export const SHIP_HULLS: Record<ShipSize, { length: number; rows: number }> = {
  large: { length: 14, rows: 3 },
  small: { length: 8, rows: 2 },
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
