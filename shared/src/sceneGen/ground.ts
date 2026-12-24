/**
 * Retrato do chão por casa (docs/design/gerador.md): o que cada casa é (rocha, laje, tábua, água rasa, grama…),
 * decidido na planta, barato. A prévia da janela pinta este retrato em cores chapadas; a pintura cara da cena
 * criada (terreno e piso, só no `"full"`) parte dele.
 */
export const GROUND_KINDS = [
  "rock",
  "stone",
  "stoneLight",
  "flagstone",
  "plank",
  "carpet",
  "packedEarth",
  "waterShallow",
  "waterDeep",
  "sand",
  "grass",
  "grassDry",
  "dirt",
  // Fase 4: o mar (no fim, para os índices dos outros não mudarem).
  "sea",
  // Fazenda (B-68): a terra das plantações.
  "dirtDark",
  // Portões (B-68): a rua calçada de pedra.
  "cobble",
] as const;
export type GroundKind = (typeof GROUND_KINDS)[number];

/** Chão onde se anda (docs/design/gerador.md, *Chão andável*): tudo, menos a rocha, a água funda e o mar. */
export const GROUND_WALKABLE: Record<GroundKind, boolean> = {
  rock: false,
  stone: true,
  stoneLight: true,
  flagstone: true,
  plank: true,
  carpet: true,
  packedEarth: true,
  waterShallow: true,
  waterDeep: false,
  sand: true,
  grass: true,
  grassDry: true,
  dirt: true,
  sea: false,
  dirtDark: true,
  cobble: true,
};

/** Um tipo de chão por casa, numa área de `cols` × `rows`; começa tudo rocha, e fora da área é rocha. */
export class GroundGrid {
  readonly cols: number;
  readonly rows: number;
  private readonly cells: Uint8Array;

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.cells = new Uint8Array(cols * rows);
  }

  get(col: number, row: number): GroundKind {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return "rock";
    return GROUND_KINDS[this.cells[row * this.cols + col]];
  }

  set(col: number, row: number, kind: GroundKind): void {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return;
    this.cells[row * this.cols + col] = GROUND_KINDS.indexOf(kind);
  }

  fillRect(col: number, row: number, width: number, height: number, kind: GroundKind): void {
    for (let y = row; y < row + height; y++) for (let x = col; x < col + width; x++) this.set(x, y, kind);
  }

  count(kind: GroundKind): number {
    const index = GROUND_KINDS.indexOf(kind);
    let total = 0;
    for (const cell of this.cells) if (cell === index) total++;
    return total;
  }
}

/**
 * Trechos seguidos do mesmo chão em cada linha, de cima para baixo e da esquerda para a direita: `visit` recebe o
 * tipo, a linha e as colunas `[fromCol, toCol)`. A pintura do `"full"` faz uma passada retangular por trecho.
 */
export function groundRuns(ground: GroundGrid, visit: (kind: GroundKind, row: number, fromCol: number, toCol: number) => void): void {
  for (let row = 0; row < ground.rows; row++) {
    let start = 0;
    for (let col = 1; col <= ground.cols; col++) {
      if (col < ground.cols && ground.get(col, row) === ground.get(start, row)) continue;
      visit(ground.get(start, row), row, start, col);
      start = col;
    }
  }
}
