import { areaPolygonCells, geometryOf, groupRange, sizeSpan, type Area, type ClientState, type CombatantView, type GridPos, type MapConfig } from "@rpg/shared";
import { shapeCenterAt } from "../map/geometry";
import type { ContentBox } from "../map/fitView";

/** Para onde o telão olha sozinho (B-94). Contas puras; quem move o mapa é o `useAutoCamera`. */
export interface CameraView {
  x: number;
  y: number;
  scale: number;
}

export interface Viewport {
  width: number;
  height: number;
  /** Pixels cobertos no alto da tela (a faixa da iniciativa): o quadro fica abaixo deles. */
  top?: number;
}

type Grid = Pick<MapConfig, "cellPx" | "offsetX" | "offsetY" | "grid">;
type MeasuredGrid = Grid & Pick<MapConfig, "feetPerCell">;
type Placed = CombatantView & { pos: GridPos };

/** Quem o telão acompanha; `key` muda quando muda o motivo de olhar (outra vez, o combate acabou). */
export interface Focus {
  key: string;
  members: Placed[];
}

/** Casas de altura que sempre aparecem: menos que isto, da mesa não se vê quem está em volta. */
const MIN_ROWS = 16;
/** Casas de altura até onde a câmera se afasta para mostrar os adversários e a área marcada (B-98). */
const MAX_ROWS = 24;
/** Até quantas casas de quem está na vez um adversário entra no quadro. */
const NEAR_CELLS = 12;
/** Casas livres em volta de quem se acompanha. */
const MARGIN = 3;
/** Parte de cada borda da tela em que quem se acompanha já está saindo da vista. */
const EDGE = 0.15;
/** Quanto o zoom pode estar longe do ideal sem a câmera mexer. */
const ZOOM_SLACK = 1.6;

/** Onde a faixa da iniciativa termina no telão, em pixels (`.big-screen .init-track` no CSS). */
const TRACK_BOTTOM = 172;

/** A tela do telão com o que a faixa da iniciativa cobre; numa janela baixa, no máximo 30% dela. */
export function underTrack(size: { width: number; height: number }, trackShown: boolean): Viewport {
  return { width: size.width, height: size.height, top: trackShown ? Math.min(TRACK_BOTTOM, size.height * 0.3) : 0 };
}

/** `key` do `Focus` fora da vez de alguém. */
const PARTY = "party";

/** Os que estão no mapa e os jogadores veem. */
const onMap = (combatants: CombatantView[]): Placed[] => combatants.flatMap((one) => (one.pos && !one.hidden ? [{ ...one, pos: one.pos }] : []));

/** Quem está na vez (o grupo de mobs inteiro). */
function actingNow({ allies, battle }: ClientState): CombatantView[] {
  const { combat, mobs, npcs } = battle;
  if (!combat.active || combat.order.length === 0) return [];
  const byId = new Map<string, CombatantView>([...allies, ...mobs, ...npcs].map((one) => [one.id, one]));
  const [start, end] = groupRange(combat.order, combat.turnIndex, (id) => byId.get(id));
  return combat.order.slice(start, end).flatMap((id) => byId.get(id) ?? []);
}

/** Em combate, quem está na vez; fora dele, ou na vez de alguém que os jogadores não veem, o grupo. */
export function focusOf(state: ClientState): Focus | null {
  const { combat } = state.battle;
  const acting = onMap(actingNow(state));
  if (acting.length > 0) return { key: `turn:${combat.turn}:${acting[0].id}`, members: acting };
  const party = onMap(state.allies);
  return party.length > 0 ? { key: PARTY, members: party } : null;
}

/** O retângulo de quem se acompanha, em pixels do mundo. */
export function boxOf(members: Placed[], grid: Grid): ContentBox {
  const sides = members.map(({ pos, size }) => {
    const center = shapeCenterAt(pos, size, grid);
    const reach = (Math.max(1, sizeSpan(size)) / 2) * grid.cellPx;
    return { left: center.x - reach, right: center.x + reach, top: center.y - reach, bottom: center.y + reach };
  });
  const left = Math.min(...sides.map((side) => side.left));
  const top = Math.min(...sides.map((side) => side.top));
  return { x: left, y: top, width: Math.max(...sides.map((side) => side.right)) - left, height: Math.max(...sides.map((side) => side.bottom)) - top };
}

const union = (first: ContentBox, second: ContentBox): ContentBox => {
  const [x, y] = [Math.min(first.x, second.x), Math.min(first.y, second.y)];
  return {
    x,
    y,
    width: Math.max(first.x + first.width, second.x + second.width) - x,
    height: Math.max(first.y + first.height, second.y + second.height) - y,
  };
};

/** O retângulo de uma área de magia, em pixels do mundo. */
function areaBox(area: Area, grid: MeasuredGrid): ContentBox {
  const radius = area.feet / grid.feetPerCell;
  const { col, row } = area.origin;
  const round = area.kind === "sphere" || area.kind === "cylinder";
  const corners = round ? [col - radius, row - radius, col + radius, row + radius] : areaPolygonCells(area, grid.feetPerCell);
  const columns = corners.filter((_, index) => index % 2 === 0);
  const rows = corners.filter((_, index) => index % 2 === 1);
  const [left, top] = [Math.min(...columns), Math.min(...rows)];
  return {
    x: grid.offsetX + left * grid.cellPx,
    y: grid.offsetY + top * grid.cellPx,
    width: (Math.max(...columns) - left) * grid.cellPx,
    height: (Math.max(...rows) - top) * grid.cellPx,
  };
}

/** Adversários de pé e à vista perto de quem está na vez, do mais perto ao mais longe: mobs na vez de aliado ou NPC, aliados na de mob. */
function opponentsNear({ allies, battle }: ClientState, acting: Placed[], grid: Grid): Placed[] {
  const { distance } = geometryOf(grid.grid);
  const others = acting[0].type === "mob" ? allies : battle.mobs;
  return onMap(others)
    .filter((one) => !one.down && one.hp !== 0)
    .map((one) => ({ one, cells: Math.min(...acting.map(({ pos }) => distance(pos, one.pos))) }))
    .filter(({ cells }) => cells <= NEAR_CELLS)
    .sort((first, second) => first.cells - second.cells)
    .map(({ one }) => one);
}

/**
 * O que o telão enquadra: quem se acompanha e, na vez de alguém, também a área sendo marcada e os adversários por perto.
 * Só entra o que cabe sem afastar além de `MAX_ROWS`: quem está na vez nunca sai do quadro por causa dos outros.
 */
export function frameOf(focus: Focus, state: ClientState, areas: Area[], grid: MeasuredGrid, viewport: Viewport): ContentBox {
  const base = boxOf(focus.members, grid);
  if (focus.key === PARTY) return base;
  const farthest = Math.min(viewport.height / (MAX_ROWS * grid.cellPx), viewOn(base, grid.cellPx, viewport).scale);
  const extras = [...areas.map((area) => areaBox(area, grid)), ...opponentsNear(state, focus.members, grid).map((one) => boxOf([one], grid))];
  return extras.reduce((frame, extra) => {
    const wider = union(frame, extra);
    return viewOn(wider, grid.cellPx, viewport).scale >= farthest ? wider : frame;
  }, base);
}

/** A visão com o retângulo no meio da tela, com folga em volta e sem chegar perto demais. */
export function viewOn(box: ContentBox, cellPx: number, viewport: Viewport): CameraView {
  const margin = 2 * MARGIN * cellPx;
  const top = viewport.top ?? 0;
  const free = viewport.height - top;
  const scale = Math.min(viewport.width / (box.width + margin), free / (box.height + margin), viewport.height / (MIN_ROWS * cellPx));
  return {
    scale,
    x: viewport.width / 2 - (box.x + box.width / 2) * scale,
    y: top + free / 2 - (box.y + box.height / 2) * scale,
  };
}

/**
 * Quem se acompanha continua bem à vista? Passo curto não move a câmera: mexer a cada casa cansa quem olha. Num quadro
 * largo, em que nem a visão ideal deixa a borda toda livre, basta metade da folga dela (senão mexeria sempre).
 */
export function stillInView(box: ContentBox, view: CameraView, cellPx: number, viewport: Viewport): boolean {
  const ideal = viewOn(box, cellPx, viewport);
  const zoom = ideal.scale / view.scale;
  if (zoom > ZOOM_SLACK || zoom < 1 / ZOOM_SLACK) return false;
  const left = box.x * view.scale + view.x;
  const top = box.y * view.scale + view.y;
  const sideEdge = Math.min(viewport.width * EDGE, (box.x * ideal.scale + ideal.x) / 2);
  const covered = viewport.top ?? 0;
  const topEdge = Math.min(viewport.height * EDGE, (box.y * ideal.scale + ideal.y - covered) / 2);
  return (
    left >= sideEdge &&
    top >= covered + topEdge &&
    left + box.width * view.scale <= viewport.width - sideEdge &&
    top + box.height * view.scale <= viewport.height - topEdge
  );
}

/** Entre duas visões: o centro anda e o zoom muda por igual (de 1× a 2× leva o mesmo que de 2× a 4×). `progress` de 0 a 1. */
export function between(from: CameraView, to: CameraView, progress: number, viewport: Viewport): CameraView {
  const centerOf = (view: CameraView) => ({ x: (viewport.width / 2 - view.x) / view.scale, y: (viewport.height / 2 - view.y) / view.scale });
  const [start, end] = [centerOf(from), centerOf(to)];
  const scale = from.scale * (to.scale / from.scale) ** progress;
  return {
    scale,
    x: viewport.width / 2 - (start.x + (end.x - start.x) * progress) * scale,
    y: viewport.height / 2 - (start.y + (end.y - start.y) * progress) * scale,
  };
}
