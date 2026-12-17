import { geometryOf, type CombatantView, type MapConfig } from "@rpg/shared";
import type { FxBody } from "./attackFx";
import { TOKEN_FILL } from "./Token";
import { tokenCenter } from "./Torch";

/** Centro e raio do token no mapa, como o Token desenha (B-30: de onde o efeito sai e onde estoura). Fora do mapa: `null`. */
export function tokenBody(c: CombatantView, grid: MapConfig): FxBody | null {
  if (!c.pos) return null;
  const center = tokenCenter(c, grid);
  const span = geometryOf(grid.grid).drawSpan(c.size);
  const fill = c.size === "tiny" ? 0.5 : c.summonerId ? 0.62 : TOKEN_FILL;
  return { x: center.x, y: center.y, r: (grid.cellPx * span * fill) / 2, id: c.id };
}

/** Encostados: as bordas a menos de meia casa uma da outra (só para escolher o desenho; o app não confere alcance). */
export function adjacent(from: FxBody, to: FxBody, grid: MapConfig): boolean {
  return Math.hypot(to.x - from.x, to.y - from.y) - from.r - to.r <= grid.cellPx * 0.6;
}
