// Contas das casas de uma zona com gatilho (B-93), sem Konva nem estado: dá para testar no servidor.
import { cellsAlong, cellsInsideFrame, geometryOf, type GridKind, type GridPos, type MapConfig, type MapPoint } from "@rpg/shared";

const keyOf = ({ col, row }: GridPos) => `${col},${row}`;

export const cellsOfFlat = (flat: readonly number[]): GridPos[] =>
  Array.from({ length: Math.floor(flat.length / 2) }, (_, index) => ({ col: flat[index * 2], row: flat[index * 2 + 1] }));
export const flatOfCells = (cells: readonly GridPos[]): number[] => cells.flatMap(({ col, row }) => [col, row]);

/** O retângulo de casas entre as duas, com elas. */
export function cellsBetween(from: GridPos, to: GridPos): GridPos[] {
  const [firstCol, lastCol] = [Math.min(from.col, to.col), Math.max(from.col, to.col)];
  const [firstRow, lastRow] = [Math.min(from.row, to.row), Math.max(from.row, to.row)];
  const cells: GridPos[] = [];
  for (let row = firstRow; row <= lastRow; row++) for (let col = firstCol; col <= lastCol; col++) cells.push({ col, row });
  return cells;
}

/** O traço do pincel de uma casa à outra: com o mouse rápido, nenhuma fica para trás. */
export function brushed(cells: readonly GridPos[], from: GridPos, to: GridPos, grid: GridKind | undefined): GridPos[] {
  return joined(cells, cellsAlong(from, to, grid));
}

export function joined(cells: readonly GridPos[], more: readonly GridPos[]): GridPos[] {
  const all = new Map(cells.map((cell) => [keyOf(cell), cell]));
  for (const cell of more) all.set(keyOf(cell), cell);
  return [...all.values()];
}

export function without(cells: readonly GridPos[], gone: readonly GridPos[]): GridPos[] {
  const keys = new Set(gone.map(keyOf));
  return cells.filter((cell) => !keys.has(keyOf(cell)));
}

/** Quem a zona revela, com mais estes, até o limite; quem já estava não sai. */
export const revealWith = (chosen: readonly string[], more: readonly string[], limit: number): string[] =>
  [...new Set([...chosen, ...more])].slice(0, Math.max(limit, chosen.length));

/** O servidor tira as casas de fora da moldura; a prévia já mostra assim. */
export const framed = (cells: readonly GridPos[], frame: MapConfig["frame"]): GridPos[] =>
  frame ? cells.filter((cell) => cellsInsideFrame(frame, [cell])) : [...cells];

export const zoneHas = (flat: readonly number[], { col, row }: GridPos): boolean => {
  for (let index = 0; index + 1 < flat.length; index += 2) if (flat[index] === col && flat[index + 1] === row) return true;
  return false;
};

/** As casas juntas em retângulos: no grid quadrado, bem menos o que pintar. */
export function blocksOf(cells: readonly GridPos[]): (GridPos & { cols: number; rows: number })[] {
  const strips: (GridPos & { cols: number; rows: number })[] = [];
  for (const { col, row } of [...cells].sort((one, other) => one.row - other.row || one.col - other.col)) {
    const last = strips.at(-1);
    if (last && last.row === row && last.col + last.cols === col) last.cols++;
    else strips.push({ col, row, cols: 1, rows: 1 });
  }
  const blocks: typeof strips = [];
  for (const strip of strips) {
    const above = blocks.find((block) => block.col === strip.col && block.cols === strip.cols && block.row + block.rows === strip.row);
    if (above) above.rows++;
    else blocks.push(strip);
  }
  return blocks;
}

/** As bordas de fora, em casas: o lado que só uma casa tem. */
export function borderOf(cells: readonly GridPos[], grid: GridKind | undefined): [number, number, number, number][] {
  const geometry = geometryOf(grid);
  const sides = new Map<string, [number, number, number, number] | null>();
  const mark = (x: number, y: number) => `${Math.round(x * 100)},${Math.round(y * 100)}`;
  for (const cell of cells) {
    const corners = geometry.polygon(cell);
    corners.forEach((start, index) => {
      const end = corners[(index + 1) % corners.length];
      const key = [mark(start.x, start.y), mark(end.x, end.y)].sort().join("|");
      sides.set(key, sides.has(key) ? null : [start.x, start.y, end.x, end.y]);
    });
  }
  return [...sides.values()].flatMap((side) => (side ? [side] : []));
}

/** O meio da zona, em casas, para levar a câmera. */
export function middleOf(flat: readonly number[], grid: GridKind | undefined): MapPoint {
  const { center } = geometryOf(grid);
  const centers = cellsOfFlat(flat).map((cell) => center(cell));
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  return { col: mean(centers.map(({ x }) => x)), row: mean(centers.map(({ y }) => y)) };
}

/** Lados seguidos na mesma reta viram uma linha só. */
export function linesOf(sides: readonly [number, number, number, number][]): [number, number, number, number][] {
  const lines: [number, number, number, number][] = [];
  const straight = (across: boolean) => {
    const along = across ? 0 : 1;
    const fixed = across ? 1 : 0;
    const runs = sides
      .filter((side) => side[fixed] === side[fixed + 2])
      .map((side) => ({ at: side[fixed], from: Math.min(side[along], side[along + 2]), to: Math.max(side[along], side[along + 2]) }))
      .sort((one, other) => one.at - other.at || one.from - other.from);
    const joinedRuns: typeof runs = [];
    for (const run of runs) {
      const last = joinedRuns.at(-1);
      if (last && last.at === run.at && last.to === run.from) last.to = run.to;
      else joinedRuns.push({ ...run });
    }
    for (const { at, from, to } of joinedRuns) lines.push(across ? [from, at, to, at] : [at, from, at, to]);
  };
  straight(true);
  straight(false);
  // os lados inclinados do hexágono nunca continuam na casa ao lado
  for (const side of sides) if (side[0] !== side[2] && side[1] !== side[3]) lines.push(side);
  return lines;
}

/** Onde fica a etiqueta: o canto de cima, à esquerda, da primeira casa da linha mais alta. */
export function tagSpot(cells: readonly GridPos[], grid: GridKind | undefined): { x: number; y: number } {
  const first = cells.reduce((best, cell) => (cell.row < best.row || (cell.row === best.row && cell.col < best.col) ? cell : best));
  const corners = geometryOf(grid).polygon(first);
  return { x: Math.min(...corners.map(({ x }) => x)), y: Math.min(...corners.map(({ y }) => y)) };
}
