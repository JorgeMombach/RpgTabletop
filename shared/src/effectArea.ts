import type { Area } from "./events";
import { geometryOf } from "./gridGeometry";
import type { CellPoint } from "./gridGeometry";
import type { GridKind, GridPos, MapConfig, MapEffect, Size } from "./types";

/**
 * Forma das áreas de efeito em casas, usada pelo desenho (client) e por quem está dentro (servidor, B-27).
 * Pontos em "unidades de casa", como a geometria do grid.
 */

/** Largura da linha do 5e (pés). */
export const LINE_WIDTH_FT = 5;

/** Folga para o centro de casa que cai bem na borda da área contar como dentro. */
const EDGE = 1e-6;

/**
 * Contorno do cone, da linha e do cubo do 5e em casas (cone com a largura igual à distância; linha de 5 ft; cubo com a
 * origem no meio de uma face). Esfera e cilindro não têm contorno (são círculo): lista vazia.
 */
export function areaPolygonCells(area: Area, feetPerCell: number): number[] {
  const { x: ox, y: oy } = { x: area.origin.col, y: area.origin.row };
  const length = area.feet / feetPerCell;
  const d = { x: Math.cos(area.angle), y: Math.sin(area.angle) };
  const n = { x: -d.y, y: d.x };
  const at = (along: number, side: number) => [ox + d.x * along + n.x * side, oy + d.y * along + n.y * side];
  switch (area.kind) {
    case "cone":
      return [ox, oy, ...at(length, length / 2), ...at(length, -length / 2)];
    case "line": {
      const half = LINE_WIDTH_FT / feetPerCell / 2;
      return [...at(0, half), ...at(length, half), ...at(length, -half), ...at(0, -half)];
    }
    case "cube":
      return [...at(0, length / 2), ...at(length, length / 2), ...at(length, -length / 2), ...at(0, -length / 2)];
    default:
      return [];
  }
}

/**
 * Ponto do mapa (em casas) para levar a câmera a um efeito: o meio da forma. Na pintura, a casa pintada mais perto do
 * meio, porque ela pode estar em pedaços e o meio cair num vão.
 */
export function effectCenter(effect: Pick<MapEffect, "area" | "cells">, feetPerCell: number, grid: GridKind | undefined): CellPoint {
  const { area, cells } = effect;
  if (cells && cells.length >= 2) {
    const geometry = geometryOf(grid);
    const centers: CellPoint[] = [];
    for (let index = 0; index + 1 < cells.length; index += 2) centers.push(geometry.center({ col: cells[index], row: cells[index + 1] }));
    const middle = averagePoint(centers);
    const distance = (point: CellPoint) => Math.hypot(point.x - middle.x, point.y - middle.y);
    return centers.reduce((nearest, point) => (distance(point) < distance(nearest) ? point : nearest));
  }
  const outline = areaPolygonCells(area, feetPerCell);
  if (outline.length === 0) return { x: area.origin.col, y: area.origin.row };
  const corners: CellPoint[] = [];
  for (let index = 0; index + 1 < outline.length; index += 2) corners.push({ x: outline[index], y: outline[index + 1] });
  return averagePoint(corners);
}

function averagePoint(points: CellPoint[]): CellPoint {
  const sum = points.reduce((total, point) => ({ x: total.x + point.x, y: total.y + point.y }), { x: 0, y: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length };
}

/** O ponto está dentro do polígono convexo (pares x, y)? A borda conta. */
function insideConvex(point: CellPoint, polygon: number[]): boolean {
  let sign = 0;
  const corners = polygon.length / 2;
  for (let index = 0; index < corners; index++) {
    const [ax, ay] = [polygon[index * 2], polygon[index * 2 + 1]];
    const next = (index + 1) % corners;
    const [bx, by] = [polygon[next * 2], polygon[next * 2 + 1]];
    const cross = (bx - ax) * (point.y - ay) - (by - ay) * (point.x - ax);
    if (Math.abs(cross) <= EDGE) continue;
    const side = Math.sign(cross);
    if (sign !== 0 && side !== sign) return false;
    sign = side;
  }
  return true;
}

/** O ponto (em casas) está dentro da área de 5e (círculo ou polígono)? */
export function pointInArea(point: CellPoint, area: Area, feetPerCell: number): boolean {
  if (area.kind === "sphere" || area.kind === "cylinder") {
    const radius = area.feet / feetPerCell;
    return Math.hypot(point.x - area.origin.col, point.y - area.origin.row) <= radius + EDGE;
  }
  return insideConvex(point, areaPolygonCells(area, feetPerCell));
}

/**
 * O efeito pode ser arrastado pelo mapa (B-60)? Pintura não tem forma para mover; névoa é da cena (grande, posta pelo
 * mestre: decisão do dono); o que anda com o token se move com ele.
 */
export function effectMovable(effect: Pick<MapEffect, "cells" | "preset" | "followId">): boolean {
  return !effect.cells && effect.preset !== "fog" && !effect.followId;
}

/**
 * O token está dentro do efeito (B-27)? Conta se o centro de alguma casa dele cai na área (token grande pegando só a
 * borda também conta). Pintura: alguma casa dele é uma das pintadas. Token fora do mapa nunca está dentro.
 */
export function combatantInEffect(
  effect: Pick<MapEffect, "area" | "cells">,
  combatant: { pos: GridPos | null; size?: Size },
  map: Pick<MapConfig, "feetPerCell" | "grid">,
): boolean {
  if (!combatant.pos) return false;
  const geometry = geometryOf(map.grid);
  const cells = geometry.footprint(combatant.pos, combatant.size);
  if (effect.cells) {
    const painted = new Set<string>();
    for (let index = 0; index + 1 < effect.cells.length; index += 2) painted.add(`${effect.cells[index]},${effect.cells[index + 1]}`);
    return cells.some((cell) => painted.has(`${cell.col},${cell.row}`));
  }
  return cells.some((cell) => pointInArea(geometry.center(cell), effect.area, map.feetPerCell));
}

/**
 * Efeito com dano em que o token está (B-59), para a marca no token: os mesmos que dão aviso no servidor (ligados e com
 * dano por turno). Com vários, o de cima (o último da lista, como o desenho). Só mostra: o app não aplica o dano (ADR-06).
 */
export function harmfulEffectOn<E extends Pick<MapEffect, "area" | "cells" | "active" | "damage">>(
  combatant: { pos: GridPos | null; size?: Size },
  effects: readonly E[],
  map: Pick<MapConfig, "feetPerCell" | "grid">,
): E | undefined {
  if (!combatant.pos) return undefined;
  for (let index = effects.length - 1; index >= 0; index--) {
    const effect = effects[index];
    if (effect.active && effect.damage && combatantInEffect(effect, combatant, map)) return effect;
  }
  return undefined;
}
