import { groupRange, sizeSpan, type ClientState, type CombatantView, type GridPos, type MapConfig } from "@rpg/shared";
import { shapeCenterAt } from "../map/geometry";
import type { ContentBox } from "../map/fitView";

/** Para onde o telão olha sozinho (B-94). Contas puras; quem move o mapa é o `useAutoCamera`. */
export interface CameraView {
  x: number;
  y: number;
  scale: number;
}

interface Viewport {
  width: number;
  height: number;
}

type Grid = Pick<MapConfig, "cellPx" | "offsetX" | "offsetY" | "grid">;
type Placed = CombatantView & { pos: GridPos };

/** Quem o telão acompanha; `key` muda quando muda o motivo de olhar (outra vez, o combate acabou). */
export interface Focus {
  key: string;
  members: Placed[];
}

/** Casas de altura que sempre aparecem: menos que isto, da mesa não se vê quem está em volta. */
const MIN_ROWS = 16;
/** Casas livres em volta de quem se acompanha. */
const MARGIN = 3;
/** Parte de cada borda da tela em que quem se acompanha já está saindo da vista. */
const EDGE = 0.15;
/** Quanto o zoom pode estar longe do ideal sem a câmera mexer. */
const ZOOM_SLACK = 1.6;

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
  return party.length > 0 ? { key: "party", members: party } : null;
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

/** A visão com o retângulo no meio da tela, com folga em volta e sem chegar perto demais. */
export function viewOn(box: ContentBox, cellPx: number, viewport: Viewport): CameraView {
  const margin = 2 * MARGIN * cellPx;
  const scale = Math.min(viewport.width / (box.width + margin), viewport.height / Math.max(box.height + margin, MIN_ROWS * cellPx));
  return {
    scale,
    x: viewport.width / 2 - (box.x + box.width / 2) * scale,
    y: viewport.height / 2 - (box.y + box.height / 2) * scale,
  };
}

/** Quem se acompanha continua bem à vista? Passo curto não move a câmera: mexer a cada casa cansa quem olha. */
export function stillInView(box: ContentBox, view: CameraView, cellPx: number, viewport: Viewport): boolean {
  const zoom = viewOn(box, cellPx, viewport).scale / view.scale;
  if (zoom > ZOOM_SLACK || zoom < 1 / ZOOM_SLACK) return false;
  const left = box.x * view.scale + view.x;
  const top = box.y * view.scale + view.y;
  return (
    left >= viewport.width * EDGE &&
    top >= viewport.height * EDGE &&
    left + box.width * view.scale <= viewport.width * (1 - EDGE) &&
    top + box.height * view.scale <= viewport.height * (1 - EDGE)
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
