import { HOUSE_SIZE, type House, type HouseCover, type HouseModel, type HousePlace, type MapQuality } from "@rpg/shared";
import { HOUSE_PARTS } from "./houseShapes";

/**
 * Medidas do desenho das casas de telhado (docs/design/gerador.md), sem DOM nem WebGL (testado no servidor): a caixa
 * assada de cada formato, a nitidez do preparo e o que cada casa divide com as outras.
 */

/** Folga em volta do lote (casas): a sombra do contato no chão. */
const MARGIN = 0.35;

/** Meias medidas da caixa assada, em casas. */
export function houseReach(model: HouseModel): { reachX: number; reachY: number } {
  const { cols, rows } = HOUSE_SIZE[model];
  return { reachX: cols / 2 + MARGIN, reachY: rows / 2 + MARGIN };
}

/** Pontos assados por casa: de longe (sai primeiro e serve até o zoom normal) e de perto. */
export const HOUSE_FAR_POINTS = 64;
const HOUSE_NEAR_POINTS: Record<MapQuality, number> = { light: 96, auto: 128, sharp: 128 };
/** Pixels do aparelho por casa a partir dos quais a forma de longe borraria. */
const NEAR_FROM_PIXELS = 76;

/** As nitidezes pedidas nesta visão, na ordem em que são assadas (a última é a que se quer ver). */
export function housePointsFor(pixelsPerCell: number, quality: MapQuality): number[] {
  return pixelsPerCell > NEAR_FROM_PIXELS ? [HOUSE_FAR_POINTS, HOUSE_NEAR_POINTS[quality]] : [HOUSE_FAR_POINTS];
}

/** Tamanho da textura assada (px). */
export function houseBakeSize(model: HouseModel, points: number): { width: number; height: number } {
  const { reachX, reachY } = houseReach(model);
  return { width: Math.ceil(reachX * 2 * points), height: Math.ceil(reachY * 2 * points) };
}

/** Níveis menores da textura (a metade de cada vez): de longe as telhas viram a média delas, sem chiado. */
export const HOUSE_LEVELS = 4;

/** Memória das duas texturas de uma forma (bytes), com os níveis menores. */
export function houseShapeBytes(model: HouseModel, points: number): number {
  const { width, height } = houseBakeSize(model, points);
  return Math.round(width * height * 4 * 2 * (4 / 3));
}

/** Versões das telhas de cada formato e cobertura: casas da mesma versão dividem a textura; o tom é de cada casa. */
export const HOUSE_VARIANTS = 3;

/** Tom de cada casa: puxa um pouco para o quente, o frio, o claro ou o escuro (da página aprovada). */
export const HOUSE_TINTS = [
  [1, 1, 1],
  [1.08, 1, 0.92],
  [0.9, 0.93, 0.97],
  [1.1, 1.08, 1.04],
  [0.86, 0.83, 0.8],
] as const;

/** O que muda o desenho de uma casa (o lugar e o giro não contam). */
export type HouseLook = Pick<House, "model" | "cover" | "seed">;

export const houseVariant = (seed: number) => seed % HOUSE_VARIANTS;
/** O tom sai de outra parte da semente: a mesma versão das telhas aparece em todos os tons. */
export const houseTint = (seed: number) => Math.floor(seed / HOUSE_VARIANTS) % HOUSE_TINTS.length;

/** Chave de uma forma assada. */
export const houseShapeKey = (look: HouseLook, points: number) => `${look.model}|${look.cover}|${houseVariant(look.seed)}|${points}`;
/** Chave da imagem de uma casa (prévia e botões do painel). */
export const houseLookKey = (look: HouseLook) => `${look.model}|${look.cover}|${houseVariant(look.seed)}|${houseTint(look.seed)}`;

/** Lugar da alça de giro, em casas do centro: acima do lote. */
export const houseHandleReach = (model: HouseModel) => HOUSE_SIZE[model].rows / 2 + 0.8;

/** Caixa da casa no mapa (casas), já girada, com `margin` casas em volta. */
export function houseBounds(house: HousePlace, margin = 0): { left: number; top: number; right: number; bottom: number } {
  const { reachX, reachY } = houseReach(house.model);
  const angle = (house.rotation * Math.PI) / 180;
  const [cos, sin] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
  const halfX = cos * reachX + sin * reachY + margin;
  const halfY = sin * reachX + cos * reachY + margin;
  return { left: house.col - halfX, top: house.row - halfY, right: house.col + halfX, bottom: house.row + halfY };
}

/** A casa chega a menos de `radius` casas do ponto (a luz de uma tocha ali pode ter sombra dela). */
export function houseNear(house: HousePlace, x: number, y: number, radius: number): boolean {
  const { reachX, reachY } = houseReach(house.model);
  const angle = (house.rotation * Math.PI) / 180;
  const across = (x - house.col) * Math.cos(angle) + (y - house.row) * Math.sin(angle);
  const down = (y - house.row) * Math.cos(angle) - (x - house.col) * Math.sin(angle);
  return Math.hypot(Math.max(0, Math.abs(across) - reachX), Math.max(0, Math.abs(down) - reachY)) <= radius;
}

/** Quanto cada cobertura sobe por casa (o `pitchOf` do shader): a palha é a mais íngreme. */
const ROOF_PITCH: Record<HouseCover, number> = { clay: 0.66, thatch: 0.95, slate: 0.85, shingle: 0.66 };

/** Altura do telhado no ponto (casas), sem chaminé nem lucarna; 0 fora das casas. A tocha em cima dele sobe junto. */
export function roofHeight(houses: House[], x: number, y: number): number {
  let top = 0;
  for (const house of houses) {
    const angle = (house.rotation * Math.PI) / 180;
    const across = (x - house.col) * Math.cos(angle) + (y - house.row) * Math.sin(angle);
    const down = (y - house.row) * Math.cos(angle) - (x - house.col) * Math.sin(angle);
    for (const [wingX, wingY, halfX, halfY, alongY, hip, eave] of HOUSE_PARTS[house.model].wings) {
      const sideX = halfX - Math.abs(across - wingX);
      const sideY = halfY - Math.abs(down - wingY);
      if (Math.min(sideX, sideY) <= 0) continue;
      const slope = hip ? Math.min(sideX, sideY) : alongY ? sideX : sideY;
      top = Math.max(top, eave + slope * ROOF_PITCH[house.cover]);
    }
  }
  return top;
}
