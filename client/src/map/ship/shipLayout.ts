import { SHIP_HULLS, type MapQuality, type Ship, type ShipSize } from "@rpg/shared";

/**
 * Medidas do desenho do navio (docs/design/navio.md), sem DOM nem WebGL (testado no servidor): a caixa assada de cada
 * tamanho, a nitidez do preparo e a divisão dele em faixas.
 */

/** As duas peças assadas à parte: o casco com o convés (chão) e a mastreação (por cima dos objetos). */
export const SHIP_PIECES = ["hull", "rig"] as const;
export type ShipPiece = (typeof SHIP_PIECES)[number];

/** Folga da caixa assada além da boca (casas): mesas das enxárcias, âncoras e a espuma. */
const MARGIN = 0.42;

/** Caixa assada (centro e meia medida, em casas do navio, proa em +x), a mesma nas duas peças. */
export const SHIP_BOX: Record<ShipSize, { centerX: number; reachX: number; reachY: number }> = {
  large: { centerX: 0.85, reachX: 8.75, reachY: SHIP_HULLS.large.beam + MARGIN },
  small: { centerX: 0.35, reachX: 5.35, reachY: SHIP_HULLS.small.beam + MARGIN },
};

/** Altura do convés acima da linha d'água, em casas (`DECK_Z` do desenho). */
export const SHIP_DECK_HEIGHT = 0.42;

/**
 * Pontos assados por casa: de longe (sai primeiro, em poucos quadros, e não cintila com o mapa afastado) e de perto (a
 * nitidez aprovada; menos na qualidade Leve).
 */
export const SHIP_FAR_POINTS = 48;
const SHIP_NEAR_POINTS: Record<MapQuality, number> = { light: 96, auto: 128, sharp: 128 };
/** Pixels do aparelho por casa a partir dos quais a forma de longe borraria. */
const NEAR_FROM_PIXELS = 58;

/** As nitidezes pedidas nesta visão, na ordem em que são assadas (a última é a que se quer ver). */
export function shipPointsFor(pixelsPerCell: number, quality: MapQuality): number[] {
  return pixelsPerCell > NEAR_FROM_PIXELS ? [SHIP_FAR_POINTS, SHIP_NEAR_POINTS[quality]] : [SHIP_FAR_POINTS];
}

/** Tamanho da textura assada (px). */
export function shipBakeSize(size: ShipSize, points: number): { width: number; height: number } {
  const { reachX, reachY } = SHIP_BOX[size];
  return { width: Math.ceil(reachX * 2 * points), height: Math.ceil(reachY * 2 * points) };
}

/**
 * Pontos assados por quadro: a escuna grande de perto (~1,3 milhão de pontos por peça) leva ~68 ms na integrada do
 * notebook; em faixas deste tamanho cada quadro gasta ~3 ms.
 */
const BAKE_POINTS_PER_FRAME = 90_000;

/** Linhas da próxima faixa de uma textura com `width` × `height` e `done` linhas prontas, com `budget` pontos no quadro. */
export function shipBakeRows(width: number, height: number, done: number, budget = BAKE_POINTS_PER_FRAME): number {
  return Math.min(height - done, Math.max(1, Math.floor(budget / width)));
}

/** Chave de uma forma assada: navios iguais (tamanho e variação) dividem a mesma. */
export function shipShapeKey(ship: Pick<Ship, "kind" | "size" | "seed">, piece: ShipPiece, points: number): string {
  return `${ship.kind}|${ship.size}|${ship.seed}|${piece}|${points}`;
}

/** O que muda o desenho de um navio (o lugar e o giro não contam). */
export type ShipLook = Pick<Ship, "kind" | "size" | "seed" | "rigging">;

/** Chave da imagem da prévia de um navio. */
export const shipLookKey = (look: ShipLook) => `${look.kind}|${look.size}|${look.seed}|${look.rigging}`;

/** Lugar da alça de giro, em casas do centro: à frente do gurupés ou, sem os mastros (ele some junto), da proa. */
export const shipHandleReach = ({ size, rigging }: Pick<Ship, "size" | "rigging">) =>
  rigging ? SHIP_BOX[size].centerX + SHIP_BOX[size].reachX + 0.5 : SHIP_HULLS[size].length / 2 + 1;

/** Caixa do navio no mapa (casas), já girada, com `margin` casas em volta. */
export function shipBounds(ship: Pick<Ship, "size" | "col" | "row" | "rotation">, margin = 0): { left: number; top: number; right: number; bottom: number } {
  const { centerX, reachX, reachY } = SHIP_BOX[ship.size];
  const angle = (ship.rotation * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const middleX = ship.col + centerX * cos;
  const middleY = ship.row + centerX * sin;
  const halfX = Math.abs(cos) * reachX + Math.abs(sin) * reachY + margin;
  const halfY = Math.abs(sin) * reachX + Math.abs(cos) * reachY + margin;
  return { left: middleX - halfX, top: middleY - halfY, right: middleX + halfX, bottom: middleY + halfY };
}

/** O navio chega a menos de `radius` casas do ponto (a luz de uma tocha ali pode ter sombra dele). */
export function shipNear(ship: Pick<Ship, "size" | "col" | "row" | "rotation">, x: number, y: number, radius: number): boolean {
  const { centerX, reachX, reachY } = SHIP_BOX[ship.size];
  const angle = (ship.rotation * Math.PI) / 180;
  const along = (x - ship.col) * Math.cos(angle) + (y - ship.row) * Math.sin(angle) - centerX;
  const across = (y - ship.row) * Math.cos(angle) - (x - ship.col) * Math.sin(angle);
  return Math.hypot(Math.max(0, Math.abs(along) - reachX), Math.max(0, Math.abs(across) - reachY)) <= radius;
}
