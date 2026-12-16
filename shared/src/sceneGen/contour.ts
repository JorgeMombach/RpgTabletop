import type { GridPos } from "../types";
import type { CellGrid } from "./grid";
import { roundToCent } from "./placement";

/**
 * Contorno sem escada (caverna, docs/design/gerador.md): paredes em volta das casas marcadas que cortam os cantos em
 * diagonal em vez de seguir as bordas das casas em degraus.
 *
 * 1. *Marching squares* sobre os centros das casas (marcada = 1): a linha passa no meio de cada passo entre uma casa
 *    marcada e uma não marcada, então todo passo do chão para a rocha é cortado e nenhum passo entre duas casas de
 *    chão é. Os cantos viram chanfros de 45°. No caso de sela (xadrez 2 × 2), o chão fica ligado.
 * 2. Cada linha é simplificada (Douglas–Peucker, até `tolerance` casa): degraus seguidos viram uma diagonal longa,
 *    retas seguidas viram uma parede só. Com tolerância abaixo de 0,35 (a distância do chanfro ao centro da casa),
 *    nenhuma casa muda de lado.
 * 3. Corta tudo na moldura: fora dela as casas copiam a casa da borda, então chão que encosta na moldura fica aberto
 *    (a boca da caverna) e não há parede na linha da moldura.
 *
 * Só soma, produto e comparação (sem raiz nem trigonometria): o mesmo resultado em qualquer motor.
 */
export function contourWalls(grid: CellGrid, tolerance = 0.25): { from: GridPos; to: GridPos }[] {
  const { cols, rows } = grid;
  const clampCol = (col: number) => Math.min(cols - 1, Math.max(0, col));
  const clampRow = (row: number) => Math.min(rows - 1, Math.max(0, row));
  const marked = (col: number, row: number) => (grid.get(clampCol(col), clampRow(row)) ? 1 : 0);

  // Pontos do contorno: o meio de um passo entre dois centros vizinhos. `h` = passo para a direita a partir de
  // (col, row); `v` = passo para baixo.
  const points = new Map<string, Point>();
  const links = new Map<string, string[]>();
  const pointKey = (kind: "h" | "v", col: number, row: number): string => {
    const key = `${kind}${col},${row}`;
    if (!points.has(key)) points.set(key, kind === "h" ? { x: col + 1, y: row + 0.5 } : { x: col + 0.5, y: row + 1 });
    return key;
  };
  const link = (first: string, second: string) => {
    links.set(first, [...(links.get(first) ?? []), second]);
    links.set(second, [...(links.get(second) ?? []), first]);
  };
  for (let row = -1; row < rows; row++)
    for (let col = -1; col < cols; col++) {
      const topLeft = marked(col, row);
      const topRight = marked(col + 1, row);
      const bottomRight = marked(col + 1, row + 1);
      const bottomLeft = marked(col, row + 1);
      const index = topLeft * 8 + topRight * 4 + bottomRight * 2 + bottomLeft;
      if (index === 0 || index === 15) continue;
      const top = () => pointKey("h", col, row);
      const bottom = () => pointKey("h", col, row + 1);
      const left = () => pointKey("v", col, row);
      const right = () => pointKey("v", col + 1, row);
      switch (index) {
        case 1:
        case 14:
          link(left(), bottom());
          break;
        case 2:
        case 13:
          link(bottom(), right());
          break;
        case 3:
        case 12:
          link(left(), right());
          break;
        case 4:
        case 11:
          link(top(), right());
          break;
        case 6:
        case 9:
          link(top(), bottom());
          break;
        case 7:
        case 8:
          link(top(), left());
          break;
        case 5:
          // Sela: chão em cima à direita e embaixo à esquerda, ligado; cada canto de rocha cortado à parte.
          link(top(), left());
          link(bottom(), right());
          break;
        case 10:
          link(top(), right());
          link(left(), bottom());
          break;
      }
    }

  const walls: { from: GridPos; to: GridPos }[] = [];
  const emit = (from: Point, to: Point) => {
    const clipped = clipToFrame(from, to, cols, rows);
    if (!clipped) return;
    const start = { col: roundToCent(clipped[0].x), row: roundToCent(clipped[0].y) };
    const end = { col: roundToCent(clipped[1].x), row: roundToCent(clipped[1].y) };
    const alongCol = end.col - start.col;
    const alongRow = end.row - start.row;
    // Menos de um décimo de casa o servidor recusa (é um clique, não um traço).
    if (alongCol * alongCol + alongRow * alongRow < 0.01) return;
    walls.push({ from: start, to: end });
  };
  for (const chain of chainsOf(links)) {
    const line = chain.keys.map((key) => points.get(key) ?? { x: 0, y: 0 });
    const simple = chain.closed ? simplifyLoop(line, tolerance) : simplifyLine(line, tolerance);
    for (let index = 0; index + 1 < simple.length; index++) emit(simple[index], simple[index + 1]);
    if (chain.closed && simple.length > 2) emit(simple[simple.length - 1], simple[0]);
  }
  return walls;
}

interface Point {
  x: number;
  y: number;
}

/**
 * As linhas do contorno, na ordem em que os pontos apareceram: primeiro as abertas (de uma ponta solta à outra, as que
 * saem da moldura), depois os laços fechados.
 */
function chainsOf(links: Map<string, string[]>): { keys: string[]; closed: boolean }[] {
  const visited = new Set<string>();
  const chains: { keys: string[]; closed: boolean }[] = [];
  const walk = (start: string): string[] => {
    const keys = [start];
    visited.add(start);
    let current = start;
    for (;;) {
      const next = (links.get(current) ?? []).find((key) => !visited.has(key));
      if (next === undefined) return keys;
      keys.push(next);
      visited.add(next);
      current = next;
    }
  };
  for (const [key, neighbors] of links) if (neighbors.length === 1 && !visited.has(key)) chains.push({ keys: walk(key), closed: false });
  for (const key of links.keys()) if (!visited.has(key)) chains.push({ keys: walk(key), closed: true });
  return chains;
}

/** Distância ao quadrado de `point` ao segmento `from`–`to`. */
function distanceToSegmentSquared(point: Point, from: Point, to: Point): number {
  const alongX = to.x - from.x;
  const alongY = to.y - from.y;
  const lengthSquared = alongX * alongX + alongY * alongY;
  const fraction = lengthSquared === 0 ? 0 : Math.min(1, Math.max(0, ((point.x - from.x) * alongX + (point.y - from.y) * alongY) / lengthSquared));
  const offsetX = from.x + alongX * fraction - point.x;
  const offsetY = from.y + alongY * fraction - point.y;
  return offsetX * offsetX + offsetY * offsetY;
}

/** Douglas–Peucker numa linha aberta: guarda as pontas e os pontos que se afastam mais que `tolerance`. */
function simplifyLine(line: Point[], tolerance: number): Point[] {
  if (line.length <= 2) return line;
  const keep = new Array<boolean>(line.length).fill(false);
  keep[0] = true;
  keep[line.length - 1] = true;
  const limit = tolerance * tolerance;
  const stack: [number, number][] = [[0, line.length - 1]];
  for (let span = stack.pop(); span; span = stack.pop()) {
    const [first, last] = span;
    let farthest = -1;
    let farthestDistance = limit;
    for (let index = first + 1; index < last; index++) {
      const distance = distanceToSegmentSquared(line[index], line[first], line[last]);
      if (distance > farthestDistance) {
        farthest = index;
        farthestDistance = distance;
      }
    }
    if (farthest < 0) continue;
    keep[farthest] = true;
    stack.push([first, farthest], [farthest, last]);
  }
  return line.filter((_, index) => keep[index]);
}

/** Douglas–Peucker num laço: parte no primeiro ponto e no mais longe dele, e simplifica as duas metades. */
function simplifyLoop(loop: Point[], tolerance: number): Point[] {
  if (loop.length <= 3) return loop;
  let farthest = 1;
  let farthestDistance = -1;
  for (let index = 1; index < loop.length; index++) {
    const offsetX = loop[index].x - loop[0].x;
    const offsetY = loop[index].y - loop[0].y;
    const distance = offsetX * offsetX + offsetY * offsetY;
    if (distance > farthestDistance) {
      farthest = index;
      farthestDistance = distance;
    }
  }
  const firstHalf = simplifyLine(loop.slice(0, farthest + 1), tolerance);
  const secondHalf = simplifyLine([...loop.slice(farthest), loop[0]], tolerance);
  return [...firstHalf, ...secondHalf.slice(1, -1)];
}

/** Corta o segmento no retângulo da moldura (Liang–Barsky); `null` se fica todo fora. */
function clipToFrame(from: Point, to: Point, cols: number, rows: number): [Point, Point] | null {
  const alongX = to.x - from.x;
  const alongY = to.y - from.y;
  let enter = 0;
  let leave = 1;
  const limits: [number, number][] = [
    [-alongX, from.x],
    [alongX, cols - from.x],
    [-alongY, from.y],
    [alongY, rows - from.y],
  ];
  for (const [direction, room] of limits) {
    if (direction === 0) {
      if (room < 0) return null;
      continue;
    }
    const fraction = room / direction;
    if (direction < 0) enter = Math.max(enter, fraction);
    else leave = Math.min(leave, fraction);
    if (enter > leave) return null;
  }
  return [
    { x: from.x + alongX * enter, y: from.y + alongY * enter },
    { x: from.x + alongX * leave, y: from.y + alongY * leave },
  ];
}
