import { snapSconce } from "../sconce";
import { PROP_DEFAULTS, type GridPos, type MapTorch, type MapTorchStyle, type Wall } from "../types";
import { touchesWall, WALL_CLEARANCE } from "../wallClearance";
import type { TavernFurniture, TavernPlace } from "./furniture";
import type { CellGrid } from "./grid";
import { GEN_CAPS } from "./options";
import { roundToCent, type Obstacle, type PropPlacer } from "./placement";
import type { Random } from "./random";
import type { GeneratedScene } from "./scene";

/**
 * Prédios do gerador de cena, comuns à taverna e à fazenda (docs/design/gerador.md, *Prédios reaproveitáveis*): da
 * planta em regiões (uma por cômodo) saem as paredes, as portas e as janelas; dos lugares de mobília, os objetos e as
 * luzes; e a régua de luz de dentro. A planta de cada prédio fica com quem a desenha.
 */

/** Região de fora do prédio e a da varanda; os cômodos são números positivos. */
export const OUTSIDE = 0;
export const PORCH = -2;

/** Chave de uma borda entre duas casas vizinhas, `first` antes de `second` na leitura da grade. */
export function edgeKey(first: GridPos, second: GridPos): string {
  return `${first.col},${first.row}|${second.col},${second.row}`;
}

/**
 * Paredes nas bordas entre regiões: prédio com o pátio, com a varanda e entre cômodos vira parede de madeira; varanda
 * com o pátio, cerca (o parapeito), menos no vão; as bordas marcadas como porta, porta. Bordas iguais seguidas viram
 * um segmento só; as bordas sorteadas por `pickWindows`, janela. Na linha da moldura não há parede (o pátio chega nela).
 */
export function buildRoomWalls(
  regions: Int16Array,
  doorKeys: Set<string>,
  openKeys: Set<string>,
  windowKeys: Set<string>,
  cols: number,
  rows: number,
): Omit<Wall, "id">[] {
  const regionAt = (col: number, row: number) => (col < 0 || row < 0 || col >= cols || row >= rows ? OUTSIDE : regions[row * cols + col]);
  const edgeKind = (first: GridPos, second: GridPos): EdgeKind | null => {
    const a = regionAt(first.col, first.row);
    const b = regionAt(second.col, second.row);
    if (a === b) return null;
    const key = edgeKey(first, second);
    if (doorKeys.has(key)) return "door";
    if (windowKeys.has(key)) return "window";
    // Entre o pátio e a varanda: cerca (o parapeito), menos no vão dela.
    const outdoors = (region: number) => region === OUTSIDE || region === PORCH;
    if (outdoors(a) && outdoors(b)) return openKeys.has(key) ? null : "fence";
    return "wall";
  };
  const walls: Omit<Wall, "id">[] = [];
  const emit = (kind: EdgeKind, from: GridPos, to: GridPos) => {
    if (kind === "door") walls.push({ from, to, door: { open: false } });
    else if (kind === "window") walls.push({ from, to, window: {} });
    else if (kind === "fence") walls.push({ from, to, style: "fence" });
    else walls.push({ from, to });
  };
  const scanLine = (count: number, kindAt: (offset: number) => EdgeKind | null, along: (offset: number) => GridPos) => {
    let runKind: EdgeKind | null = null;
    let runStart = 0;
    for (let offset = 0; offset <= count; offset++) {
      const kind = offset < count ? kindAt(offset) : null;
      if (kind === runKind) continue;
      if (runKind) emit(runKind, along(runStart), along(offset));
      runKind = kind;
      runStart = offset;
    }
  };
  for (let row = 1; row < rows; row++)
    scanLine(
      cols,
      (col) => edgeKind({ col, row: row - 1 }, { col, row }),
      (col) => ({ col, row }),
    );
  for (let col = 1; col < cols; col++)
    scanLine(
      rows,
      (row) => edgeKind({ col: col - 1, row }, { col, row }),
      (row) => ({ col, row }),
    );
  return walls;
}

type EdgeKind = "wall" | "fence" | "door" | "window";

/** Distância mínima e máxima (casas, ao longo da parede) entre duas janelas, e a chance de cada vaga virar janela. */
const WINDOW_GAP: readonly [number, number] = [3, 5];
const WINDOW_CHANCE = 0.75;
/** Móveis de costas para a parede: janela nenhuma atrás deles (até esta distância do centro, mais meio balcão). */
const WALL_BACKED: ReadonlySet<TavernPlace["role"]> = new Set(["counter", "shelf", "fireplace", "stove", "bed"]);
const WINDOW_CLEARANCE = 1.6;

/**
 * Janelas (B-47) nas paredes do prédio com o pátio: só no meio de um trecho reto (as duas bordas vizinhas também
 * são parede de fora do mesmo cômodo, então nem canto nem encontro com parede de dentro), longe de porta e de móvel
 * de costas para a parede. Uma a cada 3 a 5 casas, com folga; todo cômodo que tem vaga ganha pelo menos uma.
 */
export function pickWindows(
  random: Random,
  regions: Int16Array,
  doorKeys: Set<string>,
  places: readonly TavernPlace[],
  cols: number,
  rows: number,
): Set<string> {
  const regionAt = (col: number, row: number) => (col < 0 || row < 0 || col >= cols || row >= rows ? OUTSIDE : regions[row * cols + col]);
  const building = (region: number) => region !== OUTSIDE && region !== PORCH;
  interface EdgeSlot {
    key: string;
    /** O cômodo de dentro, com o lado (+ dentro depois da linha, - antes); 0 se a borda não é parede de fora. */
    inside: number;
    door: boolean;
    middle: { x: number; y: number };
  }
  const slotOf = (first: GridPos, second: GridPos, middle: { x: number; y: number }): EdgeSlot => {
    const a = regionAt(first.col, first.row);
    const b = regionAt(second.col, second.row);
    const key = edgeKey(first, second);
    const inside = building(a) && b === OUTSIDE ? -a : building(b) && a === OUTSIDE ? b : 0;
    return { key, inside, door: doorKeys.has(key), middle };
  };
  const lines: EdgeSlot[][] = [];
  for (let row = 1; row < rows; row++)
    lines.push(Array.from({ length: cols }, (_, col) => slotOf({ col, row: row - 1 }, { col, row }, { x: col + 0.5, y: row })));
  for (let col = 1; col < cols; col++)
    lines.push(Array.from({ length: rows }, (_, row) => slotOf({ col: col - 1, row }, { col, row }, { x: col, y: row + 0.5 })));
  const behindFurniture = (middle: { x: number; y: number }) =>
    places.some((place) => {
      if (!WALL_BACKED.has(place.role)) return false;
      const reach = WINDOW_CLEARANCE + (place.length ?? 0) / 2;
      return (place.col - middle.x) * (place.col - middle.x) + (place.row - middle.y) * (place.row - middle.y) < reach * reach;
    });
  const chosen = new Set<string>();
  /** Vagas que sobraram, por cômodo, para quem ficou sem janela. */
  const spare = new Map<number, { line: EdgeSlot[]; offset: number }[]>();
  const windowed = new Set<number>();
  for (const line of lines) {
    let lastWindow = -Infinity;
    let gap = random.int(WINDOW_GAP[0], WINDOW_GAP[1]);
    for (let offset = 1; offset < line.length - 1; offset++) {
      const [before, slot, after] = [line[offset - 1], line[offset], line[offset + 1]];
      if (slot.inside === 0 || before.inside !== slot.inside || after.inside !== slot.inside) continue;
      if (before.door || slot.door || after.door || behindFurniture(slot.middle)) continue;
      const room = Math.abs(slot.inside);
      if (offset - lastWindow >= gap && random.chance(WINDOW_CHANCE)) {
        chosen.add(slot.key);
        windowed.add(room);
        lastWindow = offset;
        gap = random.int(WINDOW_GAP[0], WINDOW_GAP[1]);
      } else if (offset - lastWindow >= 2) spare.set(room, [...(spare.get(room) ?? []), { line, offset }]);
    }
  }
  for (const [room, slots] of spare) {
    if (windowed.has(room)) continue;
    const free = slots.filter(({ line, offset }) => !chosen.has(line[offset - 1].key) && !chosen.has(line[offset + 1].key));
    if (free.length === 0) continue;
    const { line, offset } = free[random.int(0, free.length - 1)];
    chosen.add(line[offset].key);
  }
  return chosen;
}

/** Quarto de volta do lugar: (ao longo, para a frente) → (coluna, linha), sem trigonometria. */
function quarterTurn(rotation: number, along: number, across: number): { col: number; row: number } {
  switch (((Math.round(rotation / 90) % 4) + 4) % 4) {
    case 1:
      return { col: -across, row: along };
    case 2:
      return { col: -along, row: -across };
    case 3:
      return { col: across, row: -along };
    default:
      return { col: along, row: across };
  }
}

/** Onde a mobília entra: o chão, as paredes, as luzes já postas e os lugares ocupados (as duas últimas crescem aqui). */
export interface FurnishTarget {
  walkable: CellGrid;
  walls: Wall[];
  torches: Omit<MapTorch, "id">[];
  obstacles: Obstacle[];
}

/**
 * O que cada lugar vira, pela tabela: objetos pelo colocador (sem encavalar, fora de parede e porta) e luzes no chão,
 * fora da parede, ou presas nela (a arandela).
 */
export function furnishPlaces(random: Random, placer: PropPlacer, places: readonly TavernPlace[], furniture: TavernFurniture, target: FurnishTarget) {
  const { walkable, walls, torches, obstacles } = target;
  const woodWalls = walls.filter((wall) => wall.style !== "fence");
  for (const place of places)
    for (const piece of furniture[place.role]) {
      if ("torch" in piece) {
        const offset = quarterTurn(place.rotation, piece.along ?? 0, piece.across ?? 0);
        const spot = { col: roundToCent(place.col + offset.col), row: roundToCent(place.row + offset.row) };
        if (torches.length >= GEN_CAPS.torches || !walkable.get(Math.floor(spot.col), Math.floor(spot.row))) continue;
        if (piece.torch === "sconce") {
          // presa na parede mais perto (a dos lados da lareira), virada para dentro
          const sconce = snapSconce({ x: spot.col, y: spot.row }, woodWalls);
          if (!sconce || !walkable.get(Math.floor(sconce.col), Math.floor(sconce.row))) continue;
          torches.push({ col: sconce.col, row: sconce.row, style: "sconce", facing: sconce.facing });
          obstacles.push({ x: sconce.col, y: sconce.row, radius: 0.3 });
          continue;
        }
        if (touchesWall({ x: spot.col, y: spot.row }, WALL_CLEARANCE.torch, walls)) continue;
        torches.push({ col: spot.col, row: spot.row, style: piece.torch });
        obstacles.push({ x: spot.col, y: spot.row, radius: 0.5 });
        continue;
      }
      const repeats = piece.perCell && place.length ? place.length : 1;
      for (let index = 0; index < repeats; index++) {
        if (piece.chance !== undefined && !random.chance(piece.chance)) continue;
        const along = (piece.along ?? 0) + (repeats > 1 ? index + 0.5 - repeats / 2 : 0);
        const offset = quarterTurn(place.rotation, along, piece.across ?? 0);
        // pontas da fileira: a primeira casa é a ponta esquerda (1), a última a direita (2), as do meio o meio (0)
        const variant = piece.ends ? (repeats > 1 && index === 0 ? 1 : repeats > 1 && index === repeats - 1 ? 2 : 0) : piece.variant;
        placer.place(piece.prop, place.col + offset.col, place.row + offset.row, (place.rotation + (piece.turn ?? 0)) % 360, piece.scale ?? 1, {
          exactSize: piece.exactSize,
          variant,
        });
      }
    }
}

/** Folgas (casas) de uma luz: até a linha de uma porta e até outra luz. */
const LIGHT_DOOR_GAP = 0.6;
export const LIGHT_GAP = 0.8;

/**
 * As casas pelos olhos da luz: quais passos uma parede ou porta fechada barra (as paredes dos prédios são todas de
 * eixo, nas linhas da grade), os pedaços fechados (salão, cada cômodo, quintal) e a distância em passos até a luz.
 */
export class LightGrid {
  readonly cols: number;
  readonly rows: number;
  private readonly walkable: CellGrid;
  /** Passo da casa para a da direita barrado. */
  private readonly blockRight: Uint8Array;
  /** Passo da casa para a de baixo barrado. */
  private readonly blockDown: Uint8Array;
  private readonly areas: Int32Array;

  constructor(walls: readonly Omit<Wall, "id">[], cols: number, rows: number, walkable: CellGrid) {
    this.cols = cols;
    this.rows = rows;
    this.walkable = walkable;
    this.blockRight = new Uint8Array(cols * rows);
    this.blockDown = new Uint8Array(cols * rows);
    for (const wall of walls) {
      if (wall.from.row === wall.to.row) {
        const row = wall.from.row;
        if (row < 1 || row >= rows) continue;
        for (let col = Math.min(wall.from.col, wall.to.col); col < Math.max(wall.from.col, wall.to.col); col++) this.blockDown[(row - 1) * cols + col] = 1;
      } else {
        const col = wall.from.col;
        if (col < 1 || col >= cols) continue;
        for (let row = Math.min(wall.from.row, wall.to.row); row < Math.max(wall.from.row, wall.to.row); row++) this.blockRight[row * cols + col - 1] = 1;
      }
    }
    this.areas = new Int32Array(cols * rows).fill(-1);
    let area = 0;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        if (!walkable.get(col, row) || this.areas[row * cols + col] >= 0) continue;
        const distances = this.distances([{ col, row }]);
        for (let index = 0; index < distances.length; index++) if (distances[index] >= 0) this.areas[index] = area;
        area++;
      }
  }

  /** O pedaço fechado da casa; -1 fora do chão. */
  areaAt(col: number, row: number): number {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return -1;
    return this.areas[row * this.cols + col];
  }

  /** Os vizinhos de uma casa por onde a luz passa. */
  private neighbors(col: number, row: number): GridPos[] {
    const index = row * this.cols + col;
    const steps: GridPos[] = [];
    if (col + 1 < this.cols && !this.blockRight[index]) steps.push({ col: col + 1, row });
    if (col > 0 && !this.blockRight[index - 1]) steps.push({ col: col - 1, row });
    if (row + 1 < this.rows && !this.blockDown[index]) steps.push({ col, row: row + 1 });
    if (row > 0 && !this.blockDown[index - this.cols]) steps.push({ col, row: row - 1 });
    return steps.filter((step) => this.walkable.get(step.col, step.row));
  }

  /** Passos de cada casa até a origem mais perto; -1 onde não chega. Índice `row * cols + col`. */
  distances(sources: readonly GridPos[]): Int32Array {
    const distances = new Int32Array(this.cols * this.rows).fill(-1);
    const queue: GridPos[] = [];
    for (const source of sources) {
      if (!this.walkable.get(source.col, source.row) || distances[source.row * this.cols + source.col] >= 0) continue;
      distances[source.row * this.cols + source.col] = 0;
      queue.push(source);
    }
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head];
      const distance = distances[cell.row * this.cols + cell.col];
      for (const next of this.neighbors(cell.col, cell.row)) {
        if (distances[next.row * this.cols + next.col] >= 0) continue;
        distances[next.row * this.cols + next.col] = distance + 1;
        queue.push(next);
      }
    }
    return distances;
  }

  /** A casa mais perto de `start` (em passos, no mesmo pedaço) que serve; nenhuma se não há. */
  nearestFitting(start: GridPos, fits: (cell: GridPos) => boolean): GridPos | undefined {
    const seen = new Uint8Array(this.cols * this.rows);
    const queue: GridPos[] = [start];
    seen[start.row * this.cols + start.col] = 1;
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head];
      if (fits(cell)) return cell;
      for (const next of this.neighbors(cell.col, cell.row)) {
        if (seen[next.row * this.cols + next.col]) continue;
        seen[next.row * this.cols + next.col] = 1;
        queue.push(next);
      }
    }
    return undefined;
  }
}

/**
 * Alcance (casas) de cada luz de dentro: o `feet` de `TORCH_MODELS` (client/src/map/torchModels.ts) ÷ 5. Mudou lá?
 * Mude aqui: é a régua de "nenhuma casa no escuro".
 */
export const TAVERN_LIGHT_REACH: Partial<Record<MapTorchStyle, number>> = { brazier: 10, sconce: 8, lantern: 8, candelabra: 6, oilLamp: 5, candles: 4 };
/**
 * Parte do alcance que conta como "iluminada" (B-48): no fim do alcance a luz já é quase escuro, então cada casa de
 * dentro fica a até 3/4 do alcance de uma luz.
 */
export const TAVERN_LIGHT_COVER = 0.75;
/** O alcance que vale para a régua de luz. */
const coverOf = (style: MapTorchStyle) => (TAVERN_LIGHT_REACH[style] ?? 0) * TAVERN_LIGHT_COVER;

/** Uma luz possível: a tocha e até onde ela alcança (casas). */
interface LightSpot {
  torch: Omit<MapTorch, "id">;
  reach: number;
}

/** O que muda de um prédio para outro na régua de luz. */
export interface RoomLighting {
  /** Casas que têm de ficar iluminadas (dentro dos prédios). */
  inside: (col: number, row: number) => boolean;
  /** A luz de chão de um pedaço fechado, pelo número de casas dele. */
  floorLight: (area: number, cells: number) => MapTorchStyle;
  /** Arandela nas paredes deste pedaço? Sem isto, em todos os de dentro. */
  sconces?: (area: number) => boolean;
}

/**
 * Régua de luz de dentro (docs/design/gerador.md): enquanto alguma casa de dentro ficar longe do miolo
 * (`TAVERN_LIGHT_COVER` do alcance) de toda luz do mesmo pedaço (a luz não passa parede nem porta fechada), uma luz
 * perto da casa mais escura, onde ela ilumina mais casas escuras: arandela se a casa encosta numa parede de dentro;
 * senão a luz de chão do pedaço (lanterna nos pedaços abertos). No máximo `GEN_CAPS.torches`.
 */
export function lightRooms(light: LightGrid, walls: Wall[], props: GeneratedScene["props"], torches: Omit<MapTorch, "id">[], lighting: RoomLighting) {
  const { cols, rows } = light;
  const { inside } = lighting;
  const doors = walls.filter((wall) => wall.door).map(({ door: _door, ...wall }): Wall => wall);
  const woodWalls = walls.filter((wall) => wall.style !== "fence");
  /** Os pedaços de fora (o pátio e a varanda ligada a ele): luz de lanterna. E quantas casas tem cada pedaço. */
  const outdoorAreas = new Set<number>();
  const areaSizes = new Map<number, number>();
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const area = light.areaAt(col, row);
      if (!inside(col, row)) outdoorAreas.add(area);
      areaSizes.set(area, (areaSizes.get(area) ?? 0) + 1);
    }
  const clearAt = (point: { x: number; y: number }) => {
    if (touchesWall(point, LIGHT_DOOR_GAP, doors)) return false;
    const clearOfProps = props.every((prop) => {
      const room = PROP_DEFAULTS[prop.kind].foot * prop.size + 0.3;
      return (prop.col - point.x) * (prop.col - point.x) + (prop.row - point.y) * (prop.row - point.y) >= room * room;
    });
    return (
      clearOfProps &&
      torches.every((torch) => (torch.col - point.x) * (torch.col - point.x) + (torch.row - point.y) * (torch.row - point.y) >= LIGHT_GAP * LIGHT_GAP)
    );
  };
  /** A luz que caberia nesta casa, ou nenhuma. */
  const spotAt = (cell: GridPos): LightSpot | undefined => {
    const center = { x: cell.col + 0.5, y: cell.row + 0.5 };
    const area = light.areaAt(cell.col, cell.row);
    // Arandela em qualquer parede de dentro (salão, corredor, cômodo): alcança longe e não ocupa o chão.
    if (!outdoorAreas.has(area) && (lighting.sconces?.(area) ?? true)) {
      const sconce = snapSconce(center, woodWalls);
      if (sconce && light.areaAt(Math.floor(sconce.col), Math.floor(sconce.row)) === area && clearAt({ x: sconce.col, y: sconce.row }))
        return { torch: { col: sconce.col, row: sconce.row, style: "sconce", facing: sconce.facing }, reach: coverOf("sconce") };
    }
    if (touchesWall(center, WALL_CLEARANCE.torch, walls) || !clearAt(center)) return undefined;
    const style: MapTorchStyle = outdoorAreas.has(area) ? "lantern" : lighting.floorLight(area, areaSizes.get(area) ?? 0);
    return { torch: { col: center.x, row: center.y, style }, reach: coverOf(style) };
  };

  /**
   * Quanto cada casa está fora do alcance da luz mais generosa do mesmo pedaço: o menor (distância² − alcance²);
   * ≤ 0 é iluminada; infinito sem luz no pedaço. Atualizado a cada luz nova, só no pedaço dela.
   */
  const gap = new Float64Array(cols * rows).fill(Number.POSITIVE_INFINITY);
  const shine = (torch: Omit<MapTorch, "id">) => {
    const area = light.areaAt(Math.floor(torch.col), Math.floor(torch.row));
    const reach = coverOf(torch.style);
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        if (light.areaAt(col, row) !== area) continue;
        const alongCol = torch.col - col - 0.5;
        const alongRow = torch.row - row - 0.5;
        const index = row * cols + col;
        gap[index] = Math.min(gap[index], alongCol * alongCol + alongRow * alongRow - reach * reach);
      }
  };
  for (const torch of torches) shine(torch);
  const maxReach = Math.ceil(Math.max(...Object.values(TAVERN_LIGHT_REACH).map((reach) => reach ?? 0)) * TAVERN_LIGHT_COVER);
  /** Casas que não servem para luz (para não tentar de novo a mesma casa escura). */
  const hopeless = new Uint8Array(cols * rows);
  while (torches.length < GEN_CAPS.torches) {
    // A casa escura da vez: primeiro um pedaço ainda sem luz nenhuma; depois a primeira casa escura na leitura (varrer
    // em ordem empacota as luzes melhor que começar pela mais escura, que as empurra para os cantos).
    let darkest: GridPos | undefined;
    let unlitArea = false;
    for (let row = 0; row < rows && !unlitArea; row++)
      for (let col = 0; col < cols; col++) {
        const index = row * cols + col;
        if (!inside(col, row) || hopeless[index] || gap[index] <= 0) continue;
        if (gap[index] === Number.POSITIVE_INFINITY) {
          darkest = { col, row };
          unlitArea = true;
          break;
        }
        darkest ??= { col, row };
      }
    if (!darkest) break;
    // Entre as luzes que cabem perto e alcançam a casa escura (casas de duas em duas, para ser leve), a que ilumina
    // mais casas escuras. Empate: a primeira na leitura.
    const area = light.areaAt(darkest.col, darkest.row);
    const darkCenter = { x: darkest.col + 0.5, y: darkest.row + 0.5 };
    let best: LightSpot | undefined;
    let bestLit = 0;
    for (let row = Math.max(0, darkest.row - maxReach); row <= Math.min(rows - 1, darkest.row + maxReach); row++)
      for (let col = Math.max(0, darkest.col - maxReach); col <= Math.min(cols - 1, darkest.col + maxReach); col++) {
        if ((row + col) % 2 !== (darkest.row + darkest.col) % 2 || light.areaAt(col, row) !== area) continue;
        const candidate = spotAt({ col, row });
        if (!candidate) continue;
        const { torch, reach } = candidate;
        const reachSquared = reach * reach;
        if ((torch.col - darkCenter.x) * (torch.col - darkCenter.x) + (torch.row - darkCenter.y) * (torch.row - darkCenter.y) > reachSquared) continue;
        let lit = 0;
        for (let litRow = Math.max(0, Math.floor(torch.row - reach)); litRow <= Math.min(rows - 1, Math.floor(torch.row + reach)); litRow++)
          for (let litCol = Math.max(0, Math.floor(torch.col - reach)); litCol <= Math.min(cols - 1, Math.floor(torch.col + reach)); litCol++) {
            if (gap[litRow * cols + litCol] <= 0 || !inside(litCol, litRow) || light.areaAt(litCol, litRow) !== area) continue;
            const alongCol = torch.col - litCol - 0.5;
            const alongRow = torch.row - litRow - 0.5;
            if (alongCol * alongCol + alongRow * alongRow <= reachSquared) lit++;
          }
        if (lit > bestLit) {
          best = candidate;
          bestLit = lit;
        }
      }
    if (!best) {
      const fallback = light.nearestFitting(darkest, (cell) => spotAt(cell) !== undefined);
      best = fallback ? spotAt(fallback) : undefined;
    }
    if (!best) {
      hopeless[darkest.row * cols + darkest.col] = 1;
      continue;
    }
    torches.push(best.torch);
    shine(best.torch);
  }
}
