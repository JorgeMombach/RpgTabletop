import { SHIP_HULLS, shipHull, type MapQuality, type Ship, type ShipKind, type ShipPlace, type ShipSize } from "@rpg/shared";

/**
 * Medidas do desenho do navio (docs/design/navio.md), sem DOM nem WebGL (testado no servidor): a caixa assada de cada
 * tamanho, a nitidez do preparo e a divisão dele em faixas.
 */

/** As duas peças assadas à parte: o casco com o convés (chão) e a mastreação (por cima dos objetos). */
export const SHIP_PIECES = ["hull", "rig"] as const;
export type ShipPiece = (typeof SHIP_PIECES)[number];

/** Folga da caixa assada além da boca (casas): mesas das enxárcias, âncoras e a espuma. */
const MARGIN = 0.42;

interface ShipBox {
  centerX: number;
  reachX: number;
  reachY: number;
}

const SCHOONER_BOXES: Record<ShipSize, ShipBox> = {
  large: { centerX: 0.85, reachX: 8.75, reachY: SHIP_HULLS.schooner.large.beam + MARGIN },
  small: { centerX: 0.35, reachX: 5.35, reachY: 1.3 + MARGIN },
};
/** No galeão cada peça tem a sua: as vergas passam da borda; a bandeira e o gurupés, das pontas. */
const GALLEON_BOXES: Record<ShipPiece, ShipBox> = {
  hull: { centerX: -0.1, reachX: 12.8, reachY: 3.5 },
  rig: { centerX: 1.15, reachX: 14.75, reachY: 3.95 },
};

/** Caixa assada de uma peça (centro e meia medida, em casas do navio, proa em +x). A da mastreação contém a do casco. */
export const shipBox = ({ kind, size }: Pick<Ship, "kind" | "size">, piece: ShipPiece = "rig"): ShipBox =>
  kind === "galleon" ? GALLEON_BOXES[piece] : SCHOONER_BOXES[size];

/**
 * Partes em que o preparo de uma peça se divide, cada uma com o seu programa, e onde (x, em casas) uma acaba e a outra
 * começa. Só o casco do galeão: num programa só, ele passava de 5 s para compilar.
 */
export const shipBakeParts = (kind: ShipKind, piece: ShipPiece): number[] => (kind === "galleon" && piece === "hull" ? [1, 2] : [0]);
export const GALLEON_HULL_SPLIT = -4.4;

/**
 * Pontos assados por casa: de longe (sai primeiro, em poucos quadros, e não cintila com o mapa afastado) e de perto (a
 * nitidez aprovada; menos na qualidade Leve). A mastreação do galeão leva menos: a caixa dela é a maior de todas, e pano
 * e cabo não perdem nada visível.
 */
export const SHIP_FAR_POINTS = 48;
const NEAR_POINTS: Record<ShipKind, Record<ShipPiece, { full: number; reduced: number }>> = {
  schooner: { hull: { full: 128, reduced: 96 }, rig: { full: 128, reduced: 96 } },
  galleon: { hull: { full: 128, reduced: 96 }, rig: { full: 96, reduced: 64 } },
};
/** Teto da memória das formas de perto dos navios de uma cena, em MB: quatro escunas, medidas na placa alvo (~78). */
export const SHIP_MEMORY_LIMIT = 80;
/** Pixels do aparelho por casa a partir dos quais a forma de longe borraria. */
const NEAR_FROM_PIXELS = 58;

/** O que decide a nitidez: o zoom, a qualidade do mapa e se os navios da cena passam do teto de memória. */
export interface ShipView {
  pixelsPerCell: number;
  quality: MapQuality;
  crowded: boolean;
}

/** As nitidezes de uma peça nesta visão, na ordem em que são assadas (a última é a que se quer ver). */
export function shipPointsFor(kind: ShipKind, piece: ShipPiece, { pixelsPerCell, quality, crowded }: ShipView): number[] {
  if (pixelsPerCell <= NEAR_FROM_PIXELS) return [SHIP_FAR_POINTS];
  const { full, reduced } = NEAR_POINTS[kind][piece];
  // é o galeão que cede: a escuna pesa a metade
  return [SHIP_FAR_POINTS, quality === "light" || (crowded && kind === "galleon") ? reduced : full];
}

/** Tamanho da textura assada (px). */
export function shipBakeSize(ship: Pick<Ship, "kind" | "size">, piece: ShipPiece, points: number): { width: number; height: number } {
  const { reachX, reachY } = shipBox(ship, piece);
  return { width: Math.ceil(reachX * 2 * points), height: Math.ceil(reachY * 2 * points) };
}

/** Memória das formas de perto dos navios (MB): duas texturas de 4 bytes por ponto em cada peça, escondida ou não. */
export function shipMemory(ships: Pick<Ship, "kind" | "size">[], crowded: boolean): number {
  let bytes = 0;
  for (const ship of ships) {
    for (const piece of SHIP_PIECES) {
      const points = shipPointsFor(ship.kind, piece, { pixelsPerCell: Infinity, quality: "auto", crowded });
      const { width, height } = shipBakeSize(ship, piece, points[points.length - 1]);
      bytes += width * height * 8;
    }
  }
  return bytes / 2 ** 20;
}

/** Os navios da cena não cabem no teto na nitidez cheia: os galeões passam para a reduzida. */
export const shipsCrowded = (ships: Pick<Ship, "kind" | "size">[]) => shipMemory(ships, false) > SHIP_MEMORY_LIMIT;

/**
 * Pontos assados por quadro: a escuna grande de perto (~1,3 milhão de pontos por peça) leva ~68 ms na integrada do
 * notebook; em faixas deste tamanho cada quadro gasta ~3 ms.
 */
const BAKE_POINTS_PER_FRAME = 90_000;
/** Cada ponto do casco do galeão custa ~1,5 vez o da escuna. */
export const shipBakeBudget = (kind: ShipKind, piece: ShipPiece) => (kind === "galleon" && piece === "hull" ? 60_000 : BAKE_POINTS_PER_FRAME);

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
/** Os navios que a ferramenta oferece, do menor ao maior. */
export const SHIP_MODELS = [
  { id: "schooner-small", kind: "schooner", size: "small" },
  { id: "schooner-large", kind: "schooner", size: "large" },
  { id: "galleon", kind: "galleon", size: "large" },
] as const satisfies (Pick<Ship, "kind" | "size"> & { id: string })[];
export type ShipModel = (typeof SHIP_MODELS)[number];

export const shipModelOf = ({ kind, size }: Pick<Ship, "kind" | "size">): ShipModel =>
  SHIP_MODELS.find((model) => model.kind === kind && model.size === size) ?? SHIP_MODELS[1];

export const shipLookKey = (look: ShipLook) => `${look.kind}|${look.size}|${look.seed}|${look.rigging}`;

/** Lugar da alça de giro, em casas do centro: à frente do gurupés ou, sem os mastros (ele some junto), da proa. */
export function shipHandleReach(ship: Pick<Ship, "kind" | "size" | "rigging">): number {
  const { centerX, reachX } = shipBox(ship);
  return ship.rigging ? centerX + reachX + 0.5 : shipHull(ship).length / 2 + 1;
}

/** Caixa do navio no mapa (casas), já girada, com `margin` casas em volta. */
export function shipBounds(ship: ShipPlace, margin = 0): { left: number; top: number; right: number; bottom: number } {
  const { centerX, reachX, reachY } = shipBox(ship);
  const angle = (ship.rotation * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const middleX = ship.col + centerX * cos;
  const middleY = ship.row + centerX * sin;
  const halfX = Math.abs(cos) * reachX + Math.abs(sin) * reachY + margin;
  const halfY = Math.abs(sin) * reachX + Math.abs(cos) * reachY + margin;
  return { left: middleX - halfX, top: middleY - halfY, right: middleX + halfX, bottom: middleY + halfY };
}

/** O navio chega a menos de `radius` casas do ponto (a luz de uma tocha ali pode ter sombra dele). */
export function shipNear(ship: ShipPlace, x: number, y: number, radius: number): boolean {
  const { centerX, reachX, reachY } = shipBox(ship);
  const angle = (ship.rotation * Math.PI) / 180;
  const along = (x - ship.col) * Math.cos(angle) + (y - ship.row) * Math.sin(angle) - centerX;
  const across = (y - ship.row) * Math.cos(angle) - (x - ship.col) * Math.sin(angle);
  return Math.hypot(Math.max(0, Math.abs(along) - reachX), Math.max(0, Math.abs(across) - reachY)) <= radius;
}
