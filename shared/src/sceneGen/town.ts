import { HOUSE_SIZE, type House, type HouseCover, type HouseModel } from "../house";
import type { MapTorch, PropKind } from "../types";
import { RAMPARTS_FORTIFIED, type CityWall } from "./cityWall";
import type { BuildingPlan } from "./cottage";
import { CellGrid } from "./grid";
import {
  findSpot,
  grownRect,
  inRect,
  insideBy,
  insideFrame,
  markRect,
  middleOf,
  plantGarden,
  rectFits,
  squaredDistance,
  type PlacedBuilding,
  type Rect,
} from "./homestead";
import type { Level } from "./options";
import { roundToCent, type Obstacle, type PropPlacer } from "./placement";
import type { PlanePoint } from "./planeMath";
import type { Random } from "./random";

/**
 * Peças de cidade (B-68, docs/design/gerador.md, *Uma cidade mais viva*): os prédios com a porta para a rua, as casas só
 * de telhado em volta dela e os cantinhos com assunto (feira, carga, posto da guarda, poço, lenha, horta). Os portões
 * usam; a cidade reaproveita.
 */

/** Uma casa de telhado da cena, ainda sem id. */
export type RoofHouse = Omit<House, "id">;

/** De comércio (telhas, ruas calçadas, feira cheia) ou rural (palha, hortas, feno). */
export type TownMood = "trade" | "rural";

/** Um prédio com a passagem da porta até a rua. */
export interface StreetBuilding extends PlacedBuilding {
  alley: Rect;
}

/** Onde os prédios podem ficar: as casas tomadas e as da rua, onde a porta chega. */
export interface StreetSpace {
  taken: CellGrid;
  street: CellGrid;
}

/**
 * Um prédio com a porta virada para a rua, para o lado que a planta olha. Da porta sai uma passagem reta até a rua, da
 * largura dela, por onde nada mais passa. O lugar de menor `score` que serve; nenhum, `null`.
 */
export function placeOnStreet(
  random: Random,
  { taken, street }: StreetSpace,
  plan: BuildingPlan,
  score: (rect: Rect, alleyLength: number) => number,
): Omit<StreetBuilding, "firstRegion"> | null {
  const { front, facing, frontWidth: width } = plan;
  const sideways = facing.x !== 0;
  const forward = facing.x + facing.y > 0;
  const step = forward ? 1 : -1;
  let best: { rect: Rect; alley: Rect } | null = null;
  let bestScore = Infinity;
  for (let row = 1; row + plan.height <= taken.rows - 1; row++)
    for (let col = 1; col + plan.width <= taken.cols - 1; col++) {
      const rect: Rect = { col, row, width: plan.width, height: plan.height };
      if (!rectFits(taken, rect) || !insideFrame(rect, taken)) continue;
      // `along` anda da porta para a rua; `aside`, na largura da porta.
      const doorAside = Math.floor((sideways ? row + front.y : col + front.x) - width / 2);
      const first = sideways ? (forward ? col + plan.width : col - 1) : forward ? row + plan.height : row - 1;
      const cellsAt = (along: number) =>
        Array.from({ length: width }, (_, aside) => (sideways ? { x: along, y: doorAside + aside } : { x: doorAside + aside, y: along }));
      const end = sideways ? taken.cols : taken.rows;
      const onStreet = (along: number) => along >= 0 && along < end && cellsAt(along).every(({ x, y }) => street.get(x, y));
      const blocked = (along: number) => along < 0 || along >= end || cellsAt(along).some(({ x, y }) => taken.get(x, y));
      let length = 0;
      while (!onStreet(first + step * length) && !blocked(first + step * length)) length++;
      if (!onStreet(first + step * length)) continue;
      const start = forward ? first : first - length + 1;
      const alley: Rect = sideways ? { col: start, row: doorAside, width: length, height: width } : { col: doorAside, row: start, width, height: length };
      const value = score(rect, length) + random.next() * 2;
      if (value < bestScore) {
        bestScore = value;
        best = { rect, alley };
      }
    }
  return best ? { ...best, plan } : null;
}

/** Distância (casas) do meio de cada casa do mapa até a rua mais perto. */
export function streetDistances(street: CellGrid): (col: number, row: number) => number {
  const { cols, rows } = street;
  const cells: PlanePoint[] = [];
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) if (street.get(col, row)) cells.push({ x: col, y: row });
  const distances = new Float64Array(cols * rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const here = { x: col, y: row };
      distances[row * cols + col] = Math.sqrt(cells.reduce((nearest, cell) => Math.min(nearest, squaredDistance(cell, here)), cols * cols + rows * rows));
    }
  const within = (value: number, last: number) => Math.min(last, Math.max(0, Math.floor(value)));
  return (col, row) => distances[within(row, rows - 1) * cols + within(col, cols - 1)];
}

/** Os formatos de cada cidade, com o peso no sorteio: a de comércio tem sobrados e estalagem, a rural é baixa. */
export const ROOF_MODELS: Record<TownMood, readonly { model: HouseModel; weight: number }[]> = {
  trade: [
    { model: "house", weight: 4 },
    { model: "narrow", weight: 4 },
    { model: "townhouse", weight: 2 },
    { model: "lshape", weight: 1.5 },
    { model: "inn", weight: 0.8 },
    { model: "hut", weight: 1 },
  ],
  rural: [
    { model: "house", weight: 4 },
    { model: "hut", weight: 4 },
    { model: "lshape", weight: 1.2 },
    { model: "narrow", weight: 1 },
  ],
};
/** O telhado de quase todas as casas da cidade e o das outras. */
export const ROOF_COVERS: Record<TownMood, readonly (readonly [HouseCover, HouseCover])[]> = {
  trade: [
    ["clay", "slate"],
    ["clay", "shingle"],
    ["slate", "clay"],
  ],
  rural: [
    ["thatch", "shingle"],
    ["shingle", "thatch"],
  ],
};
export const SECOND_COVER_CHANCE = 0.3;
/** Os menores, na ordem em que se tenta quando o sorteado não cabe. */
export const SMALLER_MODELS: readonly HouseModel[] = ["house", "narrow", "hut"];
export const COMPACT_MODELS: readonly HouseModel[] = ["narrow", "hut"];
/** Desenhos por formato e cobertura, e tons (`houseLayout.ts`): a semente é `tom × 3 + desenho`. */
export const ROOF_DRAWINGS = 3;
const ROOF_TINTS = 5;
/** Casas livres entre um telhado e o vizinho de lado (às vezes nenhuma, na de comércio) e o da outra fila. */
export const JOINED_CHANCE: Record<TownMood, number> = { trade: 0.55, rural: 0 };

/** Um telhado no mapa, com o lote dele. */
export interface RoofLot {
  lot: Rect;
  house: RoofHouse;
}

/**
 * Uma casa de telhado no lote, com a frente para o lado de `facing`. Um desenho só por formato e cobertura em cada cena:
 * cada desenho é preparado e guardado na placa uma vez, e o tom, que sai de graça, faz a diferença entre as vizinhas.
 */
export function roofOn(random: Random, lot: Rect, model: HouseModel, cover: HouseCover, rotation: number, drawing: number): RoofLot {
  const { x, y } = middleOf(lot);
  return {
    lot,
    house: { model, cover, col: x, row: y, rotation, seed: random.int(0, ROOF_TINTS - 1) * ROOF_DRAWINGS + (drawing % ROOF_DRAWINGS), blocks: true },
  };
}

/**
 * As casas de telhado da cidade: as primeiras de frente para a rua, encostadas; as outras atrás delas. `compact` (o mapa
 * pequeno) fica só com os formatos menores, para caber mais de uma.
 */
export function fillWithRoofs(random: Random, { taken, street }: StreetSpace, count: number, mood: TownMood, compact: boolean): RoofLot[] {
  const roofs: RoofLot[] = [];
  const fromStreet = streetDistances(street);
  const covers = random.pick(ROOF_COVERS[mood]);
  const drawing = random.int(0, ROOF_DRAWINGS - 1);
  const models = compact ? ROOF_MODELS[mood].filter(({ model }) => COMPACT_MODELS.includes(model)) : ROOF_MODELS[mood];
  const total = models.reduce((sum, entry) => sum + entry.weight, 0);
  let inns = 0;
  for (let index = 0; index < count; index++) {
    let roll = random.next() * total;
    const drawn = (models.find((entry) => (roll -= entry.weight) < 0) ?? models[0]).model;
    const wanted: HouseModel = drawn === "inn" && inns > 0 ? "townhouse" : drawn;
    const joined = random.chance(JOINED_CHANCE[mood]) ? 0 : 1;
    for (const model of new Set([wanted, ...(compact ? COMPACT_MODELS : SMALLER_MODELS)])) {
      const { cols: width, rows: height } = HOUSE_SIZE[model];
      /** A rua fica embaixo do lote? */
      const streetBelow = (rect: Rect) => fromStreet(rect.col + rect.width / 2, rect.row + rect.height) <= fromStreet(rect.col + rect.width / 2, rect.row - 1);
      const lot = findSpot(random, taken, width, height, 1.2, (rect) => {
        const front = streetBelow(rect) ? rect.row + rect.height : rect.row - 1;
        // No mapa pequeno, a partir da borda: uma casa no meio do lugar tira o da outra.
        const packed = compact ? Math.min(rect.col, taken.cols - rect.col - rect.width) * 0.6 : 0;
        return (
          packed + fromStreet(rect.col + rect.width / 2, front) * 1.6 + fromStreet(rect.col, front) * 0.2 + fromStreet(rect.col + rect.width - 1, front) * 0.2
        );
      });
      if (!lot) continue;
      if (model === "inn") inns++;
      const cover = covers[random.chance(SECOND_COVER_CHANCE) ? 1 : 0];
      roofs.push(roofOn(random, lot, model, cover, streetBelow(lot) ? 0 : 180, drawing));
      markRect(taken, { col: lot.col - joined, row: lot.row - 1, width: lot.width + joined * 2, height: lot.height + 2 });
      break;
    }
  }
  return roofs;
}

/** Até onde (casas) da rua um telhado ainda tem a frente nela, e casas entre duas lanternas. */
const FRONTAGE = 3.2;
const LAMP_SPACING = 5;

/** Uma lanterna na frente de parte das casas de telhado que dão para a rua, longe umas das outras e dos cantinhos (tomaria o lugar da barraca). */
export function hangRoofLanterns(
  roofs: readonly RoofLot[],
  { street, corners }: { street: CellGrid; corners: readonly Corner[] },
  count: number,
  torches: Omit<MapTorch, "id">[],
  obstacles: Obstacle[],
) {
  const fromStreet = streetDistances(street);
  let hung = 0;
  for (const { lot, house } of roofs) {
    if (hung >= count) return;
    const below = house.rotation === 0;
    const lamp = { col: roundToCent(lot.col + lot.width / 2 + 0.9), row: roundToCent(below ? lot.row + lot.height + 0.3 : lot.row - 0.3) };
    if (fromStreet(lamp.col, lamp.row) > FRONTAGE || corners.some(({ rect }) => inRect(grownRect(rect, 0.3), lamp.col, lamp.row))) continue;
    if (torches.some((torch) => squaredDistance({ x: torch.col, y: torch.row }, { x: lamp.col, y: lamp.row }) < LAMP_SPACING * LAMP_SPACING)) continue;
    torches.push({ ...lamp, style: "lantern" });
    obstacles.push({ x: lamp.col, y: lamp.row, radius: 0.5 });
    hung++;
  }
}

/** Um objeto do cantinho, a partir do canto de cima e da esquerda dele. */
interface CornerPiece {
  kind: PropKind;
  x: number;
  y: number;
  rotation: number;
  scale?: number;
  seed?: number;
}

/** Um cantinho com assunto: o tamanho em casas, o que há nele e, se tiver, a luz. */
export interface CornerPlan {
  width: number;
  height: number;
  pieces: CornerPiece[];
  light?: { x: number; y: number; style: "campfire" | "lantern" };
  /** Uma horta: em vez das peças, as faixas de verdura (e a terra lavrada por baixo). */
  garden?: boolean;
}

export interface Corner {
  rect: Rect;
  plan: CornerPlan;
}

const turnAbout = (random: Random, degrees: number) => (random.int(-degrees, degrees) + 360) % 360;
const anyTurn = (random: Random) => random.int(0, 359);

/** Casas de uma barraca na feira, com as mercadorias do lado, e de uma fila à outra, com o corredor no meio. */
const STALL_PITCH = 3;
const STALL_ROW = 3;

/** A feira: até três ou quatro barracas lado a lado, em uma ou duas filas, com a mercadoria nos vãos. */
export function planMarket(random: Random, stalls: number, seeds: readonly number[]): CornerPlan {
  const lines = stalls > 3 ? 2 : 1;
  const perLine = Math.ceil(stalls / lines);
  const pieces: CornerPiece[] = [];
  // A lanterna no corredor do meio; com uma fila só, na ponta dela.
  const light = lines > 1 ? { x: perLine * 1.5 - 0.3, y: 2.6, style: "lantern" as const } : { x: 0.05, y: 0.6, style: "lantern" as const };
  const goods: readonly PropKind[] = ["crate", "sacks", "barrel", "crate", "barrel"];
  for (let index = 0; index < stalls; index++) {
    const [across, line] = [index % perLine, Math.floor(index / perLine)];
    const [x, y] = [across * STALL_PITCH + 1.2, line * STALL_ROW + 1.1];
    pieces.push({ kind: "marketStall", x, y, rotation: 0, seed: seeds[index % seeds.length] });
    pieces.push({ kind: random.pick(goods), x: x + 1.4, y: y - 0.1, rotation: anyTurn(random), scale: 0.9 });
    if (random.chance(0.5)) pieces.push({ kind: random.pick(goods), x: x + 1.35, y: y + 0.75, rotation: anyTurn(random), scale: 0.85 });
  }
  return { width: perLine * STALL_PITCH, height: lines * STALL_ROW - (lines === 1 ? 1 : 0), pieces, light };
}

/** A carga chegando: a carroça e, atrás dela, caixotes, sacos e barris descarregados. */
export function planCargo(random: Random): CornerPlan {
  const pieces: CornerPiece[] = [
    { kind: "cart", x: 1.6, y: 1.5, rotation: turnAbout(random, 12) },
    { kind: "crates", x: 3.6, y: 0.9, rotation: turnAbout(random, 10) },
    { kind: "sacks", x: 3.4, y: 2.2, rotation: anyTurn(random) },
    { kind: random.chance(0.5) ? "barrel" : "crate", x: 4.4, y: 1.9, rotation: anyTurn(random) },
  ];
  return { width: 5, height: 3, pieces };
}

/** O posto da guarda: a fogueira com um banco, o cavalete de armas e um barril. */
export function planGuardPost(random: Random): CornerPlan {
  const pieces: CornerPiece[] = [
    { kind: "weaponRack", x: 1.1, y: 1, rotation: 0, scale: 0.9 },
    { kind: "bench", x: 2.6, y: 2.6, rotation: 0 },
    { kind: "barrel", x: 0.6, y: 2.2, rotation: anyTurn(random) },
  ];
  return { width: 4, height: 3, pieces, light: { x: 2.8, y: 1.5, style: "campfire" } };
}

/** O poço com bancos em volta e o cocho dos animais. */
export function planWell(): CornerPlan {
  const pieces: CornerPiece[] = [
    { kind: "well", x: 2, y: 1.6, rotation: 0 },
    { kind: "bench", x: 0.6, y: 1.7, rotation: 90 },
    { kind: "bench", x: 3.4, y: 1.7, rotation: 270 },
    { kind: "trough", x: 2, y: 3.1, rotation: 0 },
  ];
  return { width: 4, height: 4, pieces };
}

/** A lenha atrás da casa: toras, o cepo e as tábuas. */
export function planWoodpile(random: Random): CornerPlan {
  const pieces: CornerPiece[] = [
    { kind: "log", x: 0.9, y: 0.55, rotation: turnAbout(random, 5) },
    { kind: "log", x: 1, y: 1.35, rotation: turnAbout(random, 5) },
    { kind: "stump", x: 2.4, y: 0.6, rotation: anyTurn(random) },
    { kind: random.chance(0.5) ? "planks" : "barrel", x: 2.3, y: 1.5, rotation: turnAbout(random, 15) },
  ];
  return { width: 3, height: 2, pieces };
}

/** O canto dos animais da cidade rural: feno e cocho. */
export function planHayCorner(random: Random): CornerPlan {
  const pieces: CornerPiece[] = [
    { kind: "haystack", x: 1.1, y: 1.1, rotation: anyTurn(random) },
    { kind: "hayBales", x: 2.9, y: 1, rotation: turnAbout(random, 10) },
    { kind: "trough", x: 2, y: 2.5, rotation: 0 },
  ];
  return { width: 4, height: 3, pieces };
}

/** A horta de fundo de quintal, em faixas de 2 casas. */
export const planGarden = (random: Random): CornerPlan => ({ width: random.int(2, 3) * 2, height: random.int(2, 3), pieces: [], garden: true });

/** Põe o cantinho no lugar livre de menor `score` e toma as casas dele; sem lugar, `null`. */
export function settleCorner(random: Random, busy: CellGrid, plan: CornerPlan, score: (rect: Rect) => number): Corner | null {
  const rect = findSpot(random, busy, plan.width, plan.height, 1.5, score);
  if (!rect) return null;
  markRect(busy, rect);
  return { rect, plan };
}

/** As luzes dos cantinhos, antes dos objetos. */
export function lightCorners(corners: readonly Corner[], torches: Omit<MapTorch, "id">[], obstacles: Obstacle[]) {
  for (const { rect, plan } of corners) {
    if (!plan.light) continue;
    const { x, y, style } = plan.light;
    torches.push({ col: roundToCent(rect.col + x), row: roundToCent(rect.row + y), style });
    obstacles.push({ x: rect.col + x, y: rect.row + y, radius: style === "campfire" ? 0.6 : 0.27 });
  }
}

/** Os objetos do cantinho; o que não couber (a parede ou a porta perto) fica de fora. */
export function furnishCorner(random: Random, placer: PropPlacer, { rect, plan }: Corner) {
  if (plan.garden) return plantGarden(random, placer, rect);
  for (const { kind, x, y, rotation, scale, seed } of plan.pieces) placer.place(kind, rect.col + x, rect.row + y, rotation, scale, { exactSize: true, seed });
}

/** O tronco do castigo. */
export const PILLORY: CornerPlan = { width: 2, height: 2, pieces: [{ kind: "pillory", x: 1, y: 1, rotation: 0 }] };

/** O varal com o cesto. Sem giro: a roupa fica de frente para quem olha. */
export const planLaundry = (): CornerPlan => ({ width: 3, height: 2, pieces: [{ kind: "clothesline", x: 1.5, y: 1.4, rotation: 0 }] });

export const awayFrom = (rect: Rect, from: PlanePoint) => Math.sqrt(squaredDistance(middleOf(rect), from));
/** A distância da rua até o lado do cantinho mais perto dela. */
export const cornerReach = (fromStreet: (col: number, row: number) => number, rect: Rect) =>
  Math.min(fromStreet(middleOf(rect).x, rect.row - 1), fromStreet(middleOf(rect).x, rect.row + rect.height));

/** Os cantinhos de quintal atrás das casas (lenha, horta, feno), longe da rua e uns dos outros. */
export function settleYards(random: Random, plans: readonly CornerPlan[], { taken: busy, street }: StreetSpace, roofs: readonly RoofLot[]): Corner[] {
  const fromStreet = streetDistances(street);
  const corners: Corner[] = [];
  for (const plan of plans) {
    const corner = settleCorner(random, busy, plan, (rect) => {
      const middle = middleOf(rect);
      const nearest = roofs.reduce((least, { lot }) => Math.min(least, Math.max(0, -insideBy(lot, middle.x, middle.y))), 12);
      const crowd = corners.reduce((most, other) => Math.max(most, 6 - Math.sqrt(squaredDistance(middleOf(other.rect), middle))), 0);
      return nearest * 1.5 - Math.min(8, fromStreet(middle.x, middle.y)) * (roofs.length > 0 ? 0.6 : 1.5) + crowd;
    });
    if (corner) corners.push(corner);
  }
  return corners;
}

const BRUSH_STEP = 0.5;

/** O pincel do calçamento ao longo da linha: ele pinta em volta de cada ponto, sem ligar um ao outro, então os trechos longos ganham pontos no meio. */
export function pavingBrush(line: readonly PlanePoint[], radius: number) {
  return {
    kind: "brush" as const,
    radius,
    points: line.flatMap((point, index) => {
      const next = line[Math.min(index + 1, line.length - 1)];
      const steps = Math.max(1, Math.ceil(Math.sqrt(squaredDistance(point, next)) / BRUSH_STEP));
      return Array.from({ length: steps }, (_, step) => [point.x + ((next.x - point.x) * step) / steps, point.y + ((next.y - point.y) * step) / steps]).flat();
    }),
  };
}

/** Distância, em casas, em que o cavalete (em pé, ele sobe na tela) já não cobre a cama. */
const RACK_CLEARANCE = 1.7;

/** O cavalete de armas da casa da guarda: longe da cama e, entre os lugares livres, o mais perto da parede do fundo. */
export function armGuardhouse(placer: PropPlacer, { rect, plan }: PlacedBuilding) {
  const doorOnTop = plan.facing.y < 0;
  const beds = placer.props.filter((prop) => prop.kind === "bed" && inRect(rect, prop.col, prop.row));
  const spots: { col: number; row: number; cost: number }[] = [];
  for (let inset = 1.1; inset <= rect.height - 1; inset += 0.4)
    for (const aside of [0, 0.5, -0.5, 1, -1]) {
      const col = rect.col + rect.width / 2 + aside;
      const row = doorOnTop ? rect.row + rect.height - inset : rect.row + inset;
      const near = beds.reduce((nearest, bed) => Math.min(nearest, Math.sqrt(squaredDistance({ x: bed.col, y: bed.row }, { x: col, y: row }))), RACK_CLEARANCE);
      spots.push({ col, row, cost: (RACK_CLEARANCE - near) * 10 + inset + Math.abs(aside) * 0.1 });
    }
  spots.sort((first, second) => first.cost - second.cost);
  for (const spot of spots) if (placer.place("weaponRack", spot.col, spot.row, 0, 0.9, { exactSize: true })) return;
}

/** As torres: braseiro no canto da cidade, balista no meio apontada para fora (na *Fortificada*) e o estandarte na frente. */
export function armTowers(
  placer: PropPlacer,
  cityWall: CityWall,
  levels: { ramparts: Level; clutter: Level },
  colors: number,
  torches: Omit<MapTorch, "id">[],
  obstacles: Obstacle[],
) {
  const outward = cityWall.xAt(1) - cityWall.xAt(0);
  for (const { rect, gate, half } of cityWall.towers) {
    const middle = middleOf(rect);
    const reach = rect.width / 2 - 0.65;
    // O lado da torre virado para o portão.
    const toGate = -half * reach;
    const brazier = { col: middle.x - outward * reach, row: middle.y + toGate };
    torches.push({ ...brazier, style: "brazier" });
    obstacles.push({ x: brazier.col, y: brazier.row, radius: 0.35 });
    if (levels.ramparts === RAMPARTS_FORTIFIED)
      placer.place("ballista", middle.x + outward * 0.15, middle.y + (gate ? 0.2 : 0.1), outward > 0 ? 0 : 180, 0.9, { exactSize: true });
    if (!gate && levels.clutter === 0) continue;
    // Em pé, o pano sobe na tela: na torre de baixo, um pouco para dentro, senão cobre a passagem.
    const bannerRow = middle.y + (half === 1 ? -reach + 0.35 : reach);
    placer.place("banner", middle.x + outward * reach, bannerRow, 0, 1, { exactSize: true, seed: colors });
  }
}
