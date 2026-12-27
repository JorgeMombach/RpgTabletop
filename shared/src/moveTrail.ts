import { geometryOf, type CellPoint } from "./gridGeometry";
import type { GridKind, GridPos, Size } from "./types";

/**
 * Rastro do arraste (B-85, docs/design/movimento-com-rastro.md): as casas por onde a mão levou o token, da saída até
 * onde está. O que conta é o meio do token, em unidades de casa.
 */
export interface MoveTrail {
  cells: GridPos[];
  /** Onde o meio do token estava no último movimento. */
  at: CellPoint;
}

/** Distância entre os pontos olhados num movimento da mão (casas): um arraste rápido pula várias casas de uma vez. */
const SAMPLE_STEP = 0.1;
/** No hex, até onde do meio a casa conta (de lado a lado, o hex tem 0,5). */
const HEX_REACH = 0.42;

const same = (a: GridPos, b: GridPos) => a.col === b.col && a.row === b.row;

/** Casas em linha reta de `from` a `to`, com as duas; cada uma é vizinha da anterior (a diagonal conta como vizinha). */
export function cellsAlong(from: GridPos, to: GridPos, kind: GridKind | undefined): GridPos[] {
  const geometry = geometryOf(kind);
  const steps = geometry.distance(from, to);
  const a = geometry.center(from);
  const b = geometry.center(to);
  return Array.from({ length: steps + 1 }, (_, step) => {
    const along = steps === 0 ? 0 : step / steps;
    // O empurrãozinho decide sempre para o mesmo lado quando a linha passa bem em cima da divisa.
    return geometry.cellAt({ x: a.x + (b.x - a.x) * along + 1e-6, y: a.y + (b.y - a.y) * along + 2e-6 });
  });
}

/** É um caminho: tem casas e cada uma é vizinha da anterior. */
export function isTrail(cells: GridPos[], kind: GridKind | undefined): boolean {
  const geometry = geometryOf(kind);
  return cells.length > 0 && cells.every((cell, index) => index === 0 || geometry.distance(cells[index - 1], cell) === 1);
}

export function startTrail(from: GridPos, size: Size | undefined, kind: GridKind | undefined): MoveTrail {
  return { cells: [from], at: geometryOf(kind).shapeCenter(from, size) };
}

/** Acrescenta `cell`: ligada em linha reta à última ou, se o rastro já passou por ela, voltando até lá. */
function reach(cells: GridPos[], cell: GridPos, kind: GridKind | undefined): GridPos[] {
  if (same(cells[cells.length - 1], cell)) return cells;
  let trail = cells;
  for (const next of cellsAlong(cells[cells.length - 1], cell, kind).slice(1)) {
    const visited = trail.findIndex((one) => same(one, next));
    trail = visited >= 0 ? trail.slice(0, visited + 1) : [...trail, next];
  }
  return trail;
}

/**
 * Casa que conta com o meio do token em `point`, ou `null` perto da quina, onde ainda não dá para saber se a mão vai
 * reto ou na diagonal. No quadrado é um losango de lado a lado da casa: reto, qualquer altura da casa serve; na
 * diagonal, a mão pode sair ~1/3 de casa da linha sem marcar as casas do lado.
 */
function countedCell(point: CellPoint, size: Size | undefined, kind: GridKind | undefined): GridPos | null {
  const geometry = geometryOf(kind);
  // O meio de quem ocupa várias casas não é o da casa de referência.
  const reference = { col: 0, row: 0 };
  const shape = geometry.shapeCenter(reference, size);
  const middle = geometry.center(reference);
  const cell = geometry.cellAt({ x: point.x - shape.x + middle.x, y: point.y - shape.y + middle.y });
  const center = geometry.shapeCenter(cell, size);
  const dx = Math.abs(point.x - center.x);
  const dy = Math.abs(point.y - center.y);
  const counts = geometry.kind === "square" ? dx + dy <= 0.5 : Math.hypot(dx, dy) <= HEX_REACH;
  return counts ? cell : null;
}

/** A mão levou o meio do token até `point`. Devolve o mesmo rastro de casas se nenhuma casa mudou. */
export function extendTrail(trail: MoveTrail, point: CellPoint, size: Size | undefined, kind: GridKind | undefined): MoveTrail {
  const { at } = trail;
  const samples = Math.max(1, Math.ceil(Math.hypot(point.x - at.x, point.y - at.y) / SAMPLE_STEP));
  let { cells } = trail;
  for (let sample = 1; sample <= samples; sample++) {
    const along = sample / samples;
    const cell = countedCell({ x: at.x + (point.x - at.x) * along, y: at.y + (point.y - at.y) * along }, size, kind);
    if (cell) cells = reach(cells, cell, kind);
  }
  return { cells, at: point };
}

/** Soltou: o rastro vai até a casa em que o token encaixa, mesmo que a mão estivesse perto da quina. */
export function endTrail(trail: MoveTrail, to: GridPos, kind: GridKind | undefined): GridPos[] {
  return reach(trail.cells, to, kind);
}
