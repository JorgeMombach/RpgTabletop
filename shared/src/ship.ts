import type { LightPoint } from "./light";

/**
 * Navios (docs/design/navio.md, ADR-26): peças do mapa com lista própria, como as pontes. O convés faz papel de chão (o
 * grid, os objetos e os tokens ficam por cima); os mastros e as velas são desenhados à parte e podem ser escondidos.
 * Só visuais (ADR-06).
 */

export const SHIP_KINDS = ["schooner", "galleon"] as const;
export type ShipKind = (typeof SHIP_KINDS)[number];

export const SHIP_SIZES = ["large", "small"] as const;
export type ShipSize = (typeof SHIP_SIZES)[number];

/**
 * Comprimento do casco e fileiras de casas do convés; `beam` = meia boca (a maior meia largura, em casas) e `transom` =
 * largura da popa sobre a maior. O gurupés e a ponta da retranca passam do casco.
 */
export interface ShipHull {
  length: number;
  rows: number;
  beam: number;
  transom: number;
}

/** O casco de cada navio, por tamanho. Todos têm o grande; o galeão só tem esse. */
export const SHIP_HULLS: Record<ShipKind, { large: ShipHull; small?: ShipHull }> = {
  schooner: {
    large: { length: 14, rows: 3, beam: 1.8, transom: 0.87 },
    small: { length: 8, rows: 2, beam: 1.3, transom: 0.76 },
  },
  galleon: { large: { length: 24, rows: 5, beam: 3, transom: 0.8 } },
};

/** Os tamanhos que o navio tem. */
export const shipSizes = (kind: ShipKind): ShipSize[] => SHIP_SIZES.filter((size) => SHIP_HULLS[kind][size] !== undefined);

/** O casco de um navio (o servidor não deixa entrar tamanho que o tipo não tem). */
export const shipHull = ({ kind, size }: Pick<Ship, "kind" | "size">): ShipHull => SHIP_HULLS[kind][size] ?? SHIP_HULLS[kind].large;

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

/** O que define o casco no mapa: o navio, o lugar e o giro. */
export type ShipPlace = Pick<Ship, "kind" | "size" | "col" | "row" | "rotation">;

/** Proa e popa do casco (sem o gurupés), em casas. */
export function shipEnds(ship: ShipPlace): [LightPoint, LightPoint] {
  const half = shipHull(ship).length / 2;
  const angle = (ship.rotation * Math.PI) / 180;
  const alongX = Math.cos(angle) * half;
  const alongY = Math.sin(angle) * half;
  return [
    { x: ship.col + alongX, y: ship.row + alongY },
    { x: ship.col - alongX, y: ship.row - alongY },
  ];
}

const unit = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (from: number, to: number, t: number) => from + (to - from) * t;

/**
 * Galeão (docs/design/galeao-glsl.js, com 24 casas): quinas dos conveses ao comprido, em casas do centro do casco e
 * sempre em linha do grid, de popa a proa; `bow` = onde o casco fecha e `beak` = onde começa o beque (a ponta de grade).
 */
const GALLEON = { poop: -8, quarter: -4, fore: 6, bow: 10.4, beak: 9.7, beakLength: 2.35 } as const;
/** Alturas do galeão acima da linha d'água, em casas: convés do meio, castelos, tombadilho e beque. */
const GALLEON_DECKS = { waist: 0.6, castle: 1.15, poop: 1.65, beak: 0.4 } as const;
/** Convés da escuna, um só, acima da linha d'água (casas). */
export const SCHOONER_DECK_HEIGHT = 0.42;

/** Meia largura do casco do galeão, sem o beque (`gHalf` do desenho). */
function galleonHalf(along: number): number {
  const { length, beam, transom } = SHIP_HULLS.galleon.large;
  const aft = mix(transom, 1, smooth(unit((along + length / 2) / 8)));
  return beam * aft * (1 - unit((along - 3) / (GALLEON.bow - 3)) ** 3) ** 0.6;
}

/** Meia largura do beque do galeão, a ponta na frente do casco. */
function galleonBeakHalf(along: number): number {
  const fromStart = along - GALLEON.beak;
  if (fromStart < 0 || fromStart > GALLEON.beakLength) return 0;
  return mix(1.02, 0.13, (fromStart / GALLEON.beakLength) ** 0.8);
}

/**
 * Meia largura do casco a `along` casas do centro (proa em +): popa cortada reta, boca maior no meio, proa em ponta. A
 * mesma conta do desenho (`shipHalf` em docs/design/navio-glsl.js e `gHalf` em galeao-glsl.js).
 */
export function shipHalfWidth(ship: Pick<Ship, "kind" | "size">, along: number): number {
  if (ship.kind === "galleon") return Math.max(galleonHalf(along), galleonBeakHalf(along));
  const { length, beam, transom } = shipHull(ship);
  const t = unit(along / length + 0.5);
  const aft = smooth(Math.min(1, t / 0.42));
  const toBow = unit((t - 0.5) / 0.5);
  return beam * mix(transom, 1, aft) * Math.max(1 - toBow ** 2.4, 0) ** 0.82;
}

/** O ponto do mapa visto do navio: casas ao comprido (proa em +) e de través, a partir do centro do casco. */
function fromShip(ship: ShipPlace, point: LightPoint): { along: number; across: number } {
  const angle = (ship.rotation * Math.PI) / 180;
  const offsetX = point.x - ship.col;
  const offsetY = point.y - ship.row;
  return {
    along: offsetX * Math.cos(angle) + offsetY * Math.sin(angle),
    across: offsetY * Math.cos(angle) - offsetX * Math.sin(angle),
  };
}

const onHull = (ship: ShipPlace, { along, across }: { along: number; across: number }) =>
  Math.abs(along) <= shipHull(ship).length / 2 && Math.abs(across) <= shipHalfWidth(ship, along);

/** O navio com o casco no ponto (o último da lista fica por cima), ou `null`: ali o chão é o convés. */
export function shipAt(ships: Ship[], point: LightPoint): Ship | null {
  for (let index = ships.length - 1; index >= 0; index--) {
    if (onHull(ships[index], fromShip(ships[index], point))) return ships[index];
  }
  return null;
}

/** Escadas do galeão: meia largura e comprimento (casas), já com a folga do último degrau. */
const STAIR_HALF = 0.38;
const STAIR_RUN = 1.02;

/** Piso do galeão num ponto do casco, com a rampa das escadas (`gLevel` do desenho). */
function galleonLevel(along: number, across: number): number {
  const { waist, castle, poop, beak } = GALLEON_DECKS;
  const side = Math.abs(across);
  if (side >= galleonHalf(along)) return beak;
  const onStair = (middle: number, run: number) => Math.abs(side - middle) < STAIR_HALF && run > 0 && run < STAIR_RUN;
  const fromQuarter = along - GALLEON.quarter;
  const fromFore = GALLEON.fore - along;
  const fromPoop = along - GALLEON.poop;
  if (onStair(2, fromQuarter)) return mix(castle, waist, unit(fromQuarter));
  if (onStair(2, fromFore)) return mix(castle, waist, unit(fromFore));
  if (onStair(1.5, fromPoop)) return mix(poop, castle, unit(fromPoop));
  if (fromPoop < 0) return poop;
  return fromQuarter < 0 || fromFore < 0 ? castle : waist;
}

/**
 * Altura do convés no ponto, em casas acima da linha d'água; 0 fora do casco. Só para luz e sombra: tokens, objetos e
 * tochas sobem com o piso, e subir ou descer é livre (ADR-06).
 */
export function shipDeckHeight(ship: ShipPlace, point: LightPoint): number {
  const spot = fromShip(ship, point);
  if (!onHull(ship, spot)) return 0;
  return ship.kind === "galleon" ? galleonLevel(spot.along, spot.across) : SCHOONER_DECK_HEIGHT;
}

/** Trechos de cada bordo no contorno do casco. */
const OUTLINE_STEPS = 24;

/** Contorno do casco no mapa, em casas (da popa à proa por um bordo e de volta pelo outro). */
export function shipOutline(ship: ShipPlace): LightPoint[] {
  const { length } = shipHull(ship);
  const angle = (ship.rotation * Math.PI) / 180;
  const [alongX, alongY] = [Math.cos(angle), Math.sin(angle)];
  const points: LightPoint[] = [];
  for (const side of [-1, 1]) {
    for (let step = 0; step <= OUTLINE_STEPS; step++) {
      const along = (step / OUTLINE_STEPS - 0.5) * length * -side;
      const across = shipHalfWidth(ship, along) * side;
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
export function snapShip(ship: ShipPlace, free: boolean): Pick<Ship, "col" | "row"> {
  if (free) return { col: cent(ship.col), row: cent(ship.row) };
  if (ship.rotation % 90 !== 0) return { col: Math.round(ship.col * 2) / 2, row: Math.round(ship.row * 2) / 2 };
  const { length, rows } = shipHull(ship);
  const [across, down] = ship.rotation % 180 === 0 ? [length, rows] : [rows, length];
  const center = (cells: number, value: number) => (cells % 2 === 0 ? toLine(value) : toHalfCell(value)) + 0;
  return { col: center(across, ship.col), row: center(down, ship.row) };
}

/** Girar ou trocar o navio ou o tamanho: o encaixado continua encaixado (o centro anda meia casa se precisar); o livre fica. */
export function refitShip(ship: Ship, changes: Partial<Pick<Ship, "kind" | "size" | "rotation">>): Partial<ShipPlace> {
  const before = snapShip(ship, false);
  if (before.col !== ship.col || before.row !== ship.row) return changes;
  const after = snapShip({ ...ship, ...changes }, false);
  return { ...changes, ...(after.col !== ship.col && { col: after.col }), ...(after.row !== ship.row && { row: after.row }) };
}
