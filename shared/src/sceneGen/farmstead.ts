import { HOUSE_SIZE, type HouseCover, type HouseModel } from "../house";
import type { Wall } from "../types";
import { planBarn, turnPlan, type QuarterTurns } from "./cottage";
import { fenceAround, findSpot, furnishPen, grownRect, markRect, middleOf, plantGarden, squaredDistance, type Field, type Rect } from "./homestead";
import type { Level } from "./options";
import type { PropPlacer } from "./placement";
import type { PlanePoint } from "./planeMath";
import type { Random } from "./random";
import { placeOnStreet, roofOn, streetDistances, type RoofLot, type StreetBuilding, type StreetSpace } from "./town";

/**
 * A fazendinha na beira da estrada (B-68, docs/design/gerador.md, *Uma cidade mais viva*), com as peças da *Fazenda*: a
 * casa, só de telhado, o celeiro aberto com o portão para a estrada, o curral, a horta e os campos plantados. Entra o que
 * couber no lado de fora da muralha.
 */

type SizeId = "small" | "medium" | "large";

/** Campos plantados por nível de *Decorações*, e o comprimento (em pares de casas) e o fundo deles. */
const FIELD_COUNTS: Record<SizeId, readonly number[]> = { small: [0, 1, 1], medium: [0, 1, 2], large: [1, 2, 3] };
const FIELD_PAIRS: Record<SizeId, readonly [number, number]> = { small: [2, 3], medium: [3, 5], large: [4, 5] };
const FIELD_DEPTH: Record<SizeId, readonly [number, number]> = { small: [3, 3], medium: [3, 5], large: [4, 5] };
const FARM_COVERS: readonly HouseCover[] = ["thatch", "shingle"];
const PEN_SIDE: Record<SizeId, readonly [number, number]> = { small: [4, 4], medium: [4, 5], large: [5, 6] };

export interface Farmstead {
  roof: RoofLot | null;
  barn: Omit<StreetBuilding, "firstRegion"> | null;
  pen: Rect | null;
  garden: Rect | null;
  fields: Field[];
}

/** A terra que as plantas pedem, e a que os animais e as carroças pisam. */
export const farmSoil = ({ fields, garden }: Farmstead): Rect[] => (garden ? [...fields, garden] : [...fields]);
export const farmYards = ({ barn, pen }: Farmstead): Rect[] => [...(barn ? [grownRect(barn.rect, 0.4)] : []), ...(pen ? [pen] : [])];

/** Escolhe os lugares da fazendinha em `land` (as casas de fora, com a estrada em `street`) e toma as casas dela. */
export function planFarmstead(random: Random, size: SizeId, level: Level, land: StreetSpace, vertical: boolean): Farmstead {
  const { taken, street } = land;
  const farm: Farmstead = { roof: null, barn: null, pen: null, garden: null, fields: [] };
  if (size === "small" && level === 0) return farm;
  const fromStreet = streetDistances(street);
  if (size !== "small" && level > 0) {
    const sides: readonly QuarterTurns[] = random.chance(0.5) ? [0, 2] : [2, 0];
    for (const turns of sides) {
      // Perto da estrada, mas não na beira: sobra terreiro na frente do portão.
      farm.barn = placeOnStreet(random, land, turnPlan(planBarn(random, true, level === 2), turns), (_rect, length) => Math.abs(length - 2) * 1.5);
      if (farm.barn) break;
    }
    if (farm.barn) {
      markRect(taken, grownRect(farm.barn.rect, 1));
      markRect(taken, farm.barn.alley);
    }
  }
  const { barn } = farm;
  /** O meio da fazenda: o celeiro, ou a casa quando não há. */
  let heart: PlanePoint | null = barn ? middleOf(barn.rect) : null;
  const nearHeart = (rect: Rect) => (heart ? Math.sqrt(squaredDistance(middleOf(rect), heart)) : 0);

  const model: HouseModel = size === "small" ? "hut" : size === "large" && random.chance(0.4) ? "lshape" : "house";
  const { cols: width, rows: height } = HOUSE_SIZE[model];
  const lot = findSpot(random, taken, width, height, 2, (rect) => nearHeart(rect) + fromStreet(middleOf(rect).x, middleOf(rect).y) * (heart ? 0.3 : 0.8));
  if (lot) {
    // A frente para o portão do celeiro; sem celeiro, para a estrada.
    const facesDown = barn
      ? barn.rect.row + barn.plan.front.y > lot.row + lot.height / 2
      : fromStreet(lot.col, lot.row + lot.height) < fromStreet(lot.col, lot.row - 1);
    farm.roof = roofOn(random, lot, model, random.pick(FARM_COVERS), facesDown ? 0 : 180, 0);
    markRect(taken, grownRect(lot, 1));
    heart ??= middleOf(lot);
  }
  if (level > 0 && size !== "small") {
    const pen =
      findSpot(random, taken, random.int(...PEN_SIDE[size]) + 1, random.int(...PEN_SIDE[size]), 1.5, nearHeart) ??
      findSpot(random, taken, 4, 4, 1.5, nearHeart);
    if (pen) {
      farm.pen = pen;
      markRect(taken, grownRect(pen, 1));
    }
  }
  if (level === 2 && size !== "small") {
    const garden = findSpot(random, taken, random.int(2, 3) * 2, 3, 1.5, (rect) => (lot ? Math.sqrt(squaredDistance(middleOf(rect), middleOf(lot))) : 0));
    if (garden) {
      farm.garden = garden;
      markRect(taken, grownRect(garden, 1));
    }
  }
  const firstCrop = random.int(0, 1);
  for (let index = 0; index < FIELD_COUNTS[size][level]; index++) {
    for (const long of [random.int(...FIELD_PAIRS[size]) * 2, 6, 4]) {
      const deep = random.int(...FIELD_DEPTH[size]);
      // Nos cantos do que sobrou, puxados para a casa.
      const spot = findSpot(random, taken, vertical ? deep : long, vertical ? long : deep, 4, (rect) => {
        const middle = middleOf(rect);
        return Math.min(middle.x, taken.cols - middle.x) + Math.min(middle.y, taken.rows - middle.y) + nearHeart(rect) * 0.4;
      });
      if (!spot) continue;
      farm.fields.push({ ...spot, crop: (firstCrop + index) % 2 === 0 ? "wheat" : "corn", harvested: 0 });
      markRect(taken, grownRect(spot, 1));
      break;
    }
  }
  return farm;
}

/** As cercas do curral, com a porteira virada para o celeiro. */
export function farmFences({ pen, barn }: Farmstead): Omit<Wall, "id">[] {
  return pen ? fenceAround(pen, barn ? middleOf(barn.rect) : middleOf(pen), 1.5, true) : [];
}

/** O curral, a horta e o que há dentro do celeiro; os campos são plantados por quem monta a cena. */
export function furnishFarmstead(random: Random, placer: PropPlacer, { pen, garden, barn }: Farmstead) {
  if (barn) for (const piece of barn.plan.pieces) placer.place(piece.kind, barn.rect.col + piece.col, barn.rect.row + piece.row, piece.rotation, 0.95);
  if (pen) furnishPen(random, placer, pen);
  if (garden) plantGarden(random, placer, garden);
}
