import { PROP_DEFAULTS, PROP_VARIANTS, type MapProp, type PropKind, type Wall } from "../types";
import { propClearance, touchesWall } from "../wallClearance";
import type { CellGrid } from "./grid";
import { GEN_CAPS } from "./options";
import type { Random } from "./random";
import type { GeneratedScene } from "./scene";

/** Centésimos de casa, como o servidor guarda. */
export const roundToCent = (value: number) => Math.round(value * 100) / 100 + 0;

/** Variações de desenho de cada objeto (as mesmas do servidor e do client). */
export const PROP_SEED_COUNT = 2 ** 16;
/**
 * Semente da variação `pick` de um tipo com `count` desenhos (`PROP_VARIANTS`): o desenho lê `semente % 997 % count`,
 * então a semente fica abaixo de 997 (990, múltiplo de 2 e 3) e o resto da divisão por `count` é a variação.
 */
export function variantSeed(raw: number, count: number, pick: number): number {
  return Math.floor((raw % 990) / count) * count + pick;
}

/**
 * Como pôr uma peça: `exactSize` = sem sortear o tamanho (os pedaços do balcão se encostam); `variant` = o desenho
 * (`PROP_VARIANTS`); `seed` = a semente do desenho, em vez da sorteada (a plantação repete poucas).
 */
export interface PlaceStyle {
  exactSize?: boolean;
  variant?: number;
  seed?: number;
}

/** Folga (casas) entre um objeto e a linha de uma porta. */
const DOOR_CLEARANCE = 0.8;

/** Cargas soltas: o desenho enche o pé, então ele inteiro fica fora da parede (os móveis encostam nela). */
const LOOSE_LOADS: ReadonlySet<PropKind> = new Set<PropKind>(["barrel", "crate", "crates", "sacks"]);

/** A cama é comprida: metade do trecho por onde o pé dela corre, dos dois lados do centro (no tamanho 1). */
const BED_REACH = 0.45;

/** Os centros do pé de um objeto: um só, menos na cama, que tem três ao longo do comprimento. */
function footCenters(prop: { kind: PropKind; col: number; row: number; size: number; rotation: number }): { x: number; y: number }[] {
  if (prop.kind !== "bed") return [{ x: prop.col, y: prop.row }];
  const reach = BED_REACH * prop.size;
  const upright = Math.round(prop.rotation / 90) % 2 !== 0;
  return [-reach, 0, reach].map((along) => ({ x: prop.col + (upright ? 0 : along), y: prop.row + (upright ? along : 0) }));
}

/** Um círculo onde não entra objeto (o pé de uma escada, por exemplo), em casas. */
export interface Obstacle {
  x: number;
  y: number;
  radius: number;
}

export interface PropPlacer {
  /** Os objetos postos até agora, na ordem. */
  readonly props: Omit<MapProp, "id">[];
  /** Cabe um objeto deste tipo e tamanho aqui? (no chão, longe de parede e porta, sem encavalar, fora da arena se tapa a visão) */
  fits(kind: PropKind, col: number, row: number, size: number, rotation?: number): boolean;
  /**
   * Sorteia tamanho (padrão × 0,85 a 1,15), rotação (se não vier) e variação, e põe o objeto se couber. Falso se
   * não coube (o sorteio de tamanho e rotação já andou: a sequência continua determinística). `scale` multiplica o
   * tamanho padrão (o assento da taverna é um barril pela metade); `style` fixa o tamanho ou escolhe o desenho.
   */
  place(kind: PropKind, col: number, row: number, rotation?: number, scale?: number, style?: PlaceStyle): boolean;
  /**
   * O mesmo colocador (mesma lista de objetos, mesmo sorteio), mas pondo só nas casas de `ground` em vez das andáveis:
   * barcos e pedras na água. As outras regras (parede, porta, arena, obstáculos, pé dos outros) continuam.
   */
  on(ground: CellGrid): PropPlacer;
}

/**
 * Colocação de objetos sem encavalar (docs/design/gerador.md, *Régua de qualidade* 2 e 3), comum a todos os tipos:
 * nada fora do chão, em cima de parede ou porta, a menos do pé de outro objeto, nem tapando a visão na arena; e no
 * máximo `GEN_CAPS.props`.
 */
export function createPropPlacer(
  random: Random,
  walls: Wall[],
  walkable: CellGrid,
  arena: GeneratedScene["arena"],
  obstacles: readonly Obstacle[] = [],
): PropPlacer {
  const props: Omit<MapProp, "id">[] = [];
  const doors = walls.filter((wall) => wall.door);
  const placerOn = (allowed: CellGrid): PropPlacer => {
    const fits = (kind: PropKind, col: number, row: number, size: number, rotation = 0): boolean => {
      if (props.length >= GEN_CAPS.props) return false;
      if (!allowed.get(Math.floor(col), Math.floor(row))) return false;
      if (touchesWall({ x: col, y: row }, propClearance(kind, size) * (LOOSE_LOADS.has(kind) ? 2 : 1), walls)) return false;
      // `touchesWall` pula as portas; aqui a porta conta, então ela entra como parede comum.
      if (doors.some((door) => touchesWall({ x: col, y: row }, DOOR_CLEARANCE, [{ id: door.id, from: door.from, to: door.to }]))) return false;
      const inArena = col >= arena.col && col <= arena.col + arena.side && row >= arena.row && row <= arena.row + arena.side;
      if (PROP_DEFAULTS[kind].blocks && inArena) return false;
      const foot = PROP_DEFAULTS[kind].foot * size;
      const centers = footCenters({ kind, col, row, size, rotation });
      // Distâncias ao quadrado, só com produto: as mesmas contas em qualquer motor (sem `Math.hypot` nem `**`).
      const clearOf = (obstacle: Obstacle) => {
        const room = foot + obstacle.radius;
        return centers.every((center) => {
          const alongCol = obstacle.x - center.x;
          const alongRow = obstacle.y - center.y;
          return alongCol * alongCol + alongRow * alongRow >= room * room;
        });
      };
      if (!obstacles.every(clearOf)) return false;
      return props.every((other) => {
        const radius = PROP_DEFAULTS[other.kind].foot * other.size;
        return footCenters(other).every((center) => clearOf({ ...center, radius }));
      });
    };
    const place = (kind: PropKind, col: number, row: number, rotation: number = random.int(0, 359), scale = 1, style: PlaceStyle = {}): boolean => {
      const jitter = style.exactSize ? 1 : 0.85 + random.next() * 0.3;
      const size = roundToCent(Math.min(4, Math.max(0.25, PROP_DEFAULTS[kind].size * scale * jitter)));
      const at = { col: roundToCent(col), row: roundToCent(row) };
      if (!fits(kind, at.col, at.row, size, rotation)) return false;
      const { above, blocks } = PROP_DEFAULTS[kind];
      const raw = random.int(0, PROP_SEED_COUNT - 1);
      const variants = PROP_VARIANTS[kind];
      const seed = style.seed ?? (variants !== undefined && style.variant !== undefined ? variantSeed(raw, variants, style.variant) : raw);
      props.push({ kind, col: at.col, row: at.row, size, rotation, seed, above, blocks });
      return true;
    };
    return { props, fits, place, on: placerOn };
  };
  return placerOn(walkable);
}

/**
 * Um grupo de `count` objetos do mesmo tipo em volta de (`col`, `row`), cada um a até `spread` casas do centro (num
 * quadrado), com tamanho, rotação e variação sorteados pelo `place`. Tenta 3 vezes por objeto; devolve quantos couberam.
 */
export function placeCluster(random: Random, placer: PropPlacer, kind: PropKind, col: number, row: number, count: number, spread: number): number {
  let placed = 0;
  for (let attempt = 0; attempt < count * 3 && placed < count; attempt++) {
    const atCol = col + (random.next() * 2 - 1) * spread;
    const atRow = row + (random.next() * 2 - 1) * spread;
    if (placer.place(kind, atCol, atRow)) placed++;
  }
  return placed;
}
