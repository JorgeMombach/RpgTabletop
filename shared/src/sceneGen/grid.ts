import { LIMITS } from "../events";
import type { GridPos } from "../types";

/** Casas marcadas de uma área de `cols` × `rows` (andáveis, bloqueadas…); fora da área, nada está marcado. */
export class CellGrid {
  readonly cols: number;
  readonly rows: number;
  private readonly cells: Uint8Array;

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.cells = new Uint8Array(cols * rows);
  }

  get(col: number, row: number): boolean {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return false;
    return this.cells[row * this.cols + col] === 1;
  }

  set(col: number, row: number, value: boolean): void {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return;
    this.cells[row * this.cols + col] = value ? 1 : 0;
  }

  fillRect(col: number, row: number, width: number, height: number): void {
    for (let y = row; y < row + height; y++) for (let x = col; x < col + width; x++) this.set(x, y, true);
  }

  count(): number {
    let total = 0;
    for (const cell of this.cells) total += cell;
    return total;
  }
}

/** Casas marcadas que se alcançam a partir de `start`, andando pelos 4 vizinhos. */
export function reachableFrom(grid: CellGrid, start: GridPos): CellGrid {
  const reached = new CellGrid(grid.cols, grid.rows);
  if (!grid.get(start.col, start.row)) return reached;
  const queue: GridPos[] = [start];
  reached.set(start.col, start.row, true);
  for (let cell = queue.pop(); cell; cell = queue.pop()) {
    for (const [stepCol, stepRow] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const col = cell.col + stepCol;
      const row = cell.row + stepRow;
      if (grid.get(col, row) && !reached.get(col, row)) {
        reached.set(col, row, true);
        queue.push({ col, row });
      }
    }
  }
  return reached;
}

/**
 * Passos (4 vizinhos, pelas casas marcadas) da origem mais perto (`start`, uma casa ou várias) até cada casa; -1 onde
 * não chega. Índice `row * cols + col`. Origem fora das casas marcadas não conta.
 */
export function stepDistances(grid: CellGrid, start: GridPos | readonly GridPos[]): Int32Array {
  const distances = new Int32Array(grid.cols * grid.rows).fill(-1);
  const queue: GridPos[] = [];
  for (const origin of "col" in start ? [start] : start) {
    if (!grid.get(origin.col, origin.row) || distances[origin.row * grid.cols + origin.col] === 0) continue;
    distances[origin.row * grid.cols + origin.col] = 0;
    queue.push(origin);
  }
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    const distance = distances[cell.row * grid.cols + cell.col];
    for (const [stepCol, stepRow] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const col = cell.col + stepCol;
      const row = cell.row + stepRow;
      if (!grid.get(col, row) || distances[row * grid.cols + col] >= 0) continue;
      distances[row * grid.cols + col] = distance + 1;
      queue.push({ col, row });
    }
  }
  return distances;
}

/** Lado do maior quadrado de casas marcadas em `grid` sem nenhuma marcada em `blocked`. */
export function largestOpenSquare(grid: CellGrid, blocked: CellGrid): number {
  return largestOpenSquareAt(grid, blocked).side;
}

/**
 * O maior quadrado de casas marcadas em `grid` sem nenhuma marcada em `blocked`: canto de cima à esquerda e lado
 * (o primeiro achado, lendo de cima para baixo e da esquerda para a direita). Lado 0 se não há casa livre.
 */
export function largestOpenSquareAt(grid: CellGrid, blocked: CellGrid): { col: number; row: number; side: number } {
  // Programação dinâmica clássica: o lado do quadrado que termina em cada casa.
  const sides = new Uint16Array(grid.cols * grid.rows);
  let best = { col: 0, row: 0, side: 0 };
  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      if (!grid.get(col, row) || blocked.get(col, row)) continue;
      const up = row > 0 ? sides[(row - 1) * grid.cols + col] : 0;
      const left = col > 0 ? sides[row * grid.cols + col - 1] : 0;
      const diagonal = row > 0 && col > 0 ? sides[(row - 1) * grid.cols + col - 1] : 0;
      const side = 1 + Math.min(up, left, diagonal);
      sides[row * grid.cols + col] = side;
      if (side > best.side) best = { col: col - side + 1, row: row - side + 1, side };
    }
  }
  return best;
}

/**
 * Paredes no contorno das casas marcadas: cada borda entre casa marcada e não marcada, juntando as que seguem na
 * mesma linha em segmentos de até `LIMITS.wallLength` casas. Pontas nos cantos do grid.
 */
export function outlineWalls(grid: CellGrid): { from: GridPos; to: GridPos }[] {
  const walls: { from: GridPos; to: GridPos }[] = [];
  const pushRun = (fromPos: GridPos, toPos: GridPos) => walls.push({ from: fromPos, to: toPos });
  // Bordas horizontais: a linha `row` (entre as casas row−1 e row).
  for (let row = 0; row <= grid.rows; row++) {
    let start: number | null = null;
    for (let col = 0; col <= grid.cols; col++) {
      const edge = col < grid.cols && grid.get(col, row - 1) !== grid.get(col, row);
      if (edge && start === null) start = col;
      const runEnds = start !== null && (!edge || col - start >= LIMITS.wallLength);
      if (runEnds && start !== null) {
        pushRun({ col: start, row }, { col, row });
        start = edge ? col : null;
      }
    }
  }
  // Bordas verticais: a coluna `col` (entre as casas col−1 e col).
  for (let col = 0; col <= grid.cols; col++) {
    let start: number | null = null;
    for (let row = 0; row <= grid.rows; row++) {
      const edge = row < grid.rows && grid.get(col - 1, row) !== grid.get(col, row);
      if (edge && start === null) start = row;
      const runEnds = start !== null && (!edge || row - start >= LIMITS.wallLength);
      if (runEnds && start !== null) {
        pushRun({ col, row: start }, { col, row });
        start = edge ? row : null;
      }
    }
  }
  return walls;
}
