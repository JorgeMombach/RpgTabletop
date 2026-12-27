import { geometryOf, type CombatantView, type MapConfig } from "@rpg/shared";
import type { FxBody } from "./attackFx";
import { tokenFill } from "./geometry";
import { tokenCenter } from "./Torch";

/** Centro e raio do token no mapa, como o Token desenha (B-30: de onde o efeito sai e onde estoura). Fora do mapa: `null`. */
export function tokenBody(c: CombatantView, grid: MapConfig): FxBody | null {
  if (!c.pos) return null;
  const center = tokenCenter(c, grid);
  const span = geometryOf(grid.grid).drawSpan(c.size);
  return { x: center.x, y: center.y, r: (grid.cellPx * span * tokenFill(c)) / 2, id: c.id };
}

/** Encostados: as bordas a menos de meia casa uma da outra (só para escolher o desenho; o app não confere alcance). */
export function adjacent(from: FxBody, to: FxBody, grid: MapConfig): boolean {
  return Math.hypot(to.x - from.x, to.y - from.y) - from.r - to.r <= grid.cellPx * 0.6;
}
