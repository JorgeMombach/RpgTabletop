import { doorLayouts, wallChains, WALL_THICKNESS, type ClientState, type DoorLayout, type MapConfig, type Stair, type Wall, type WallChain } from "@rpg/shared";
import { drawFlatStairs, outline } from "../stair/StairLayer";
import { drawDoor, drawWindow } from "../wallArt";
import { chainArt, type StripImage } from "../wallChainArt";

export type Under = NonNullable<ClientState["battle"]["under"]>;

/** O cinza do contorno (página de teste aprovada em 2026-12-29: docs/design/andares-teste.html). */
const GRAY = "grayscale(1) brightness(1.5)";
/** Até este tamanho (pixels), a imagem guarda o andar inteiro, e arrastar o mapa nunca a refaz. */
const WHOLE_PIXELS = 8_000_000;
/** Passou disso (mapa grande visto de perto): só o que está na tela mais esta folga de cada lado (fração da tela). */
const MARGIN = 0.5;
/** Mapa parado há este tempo (ms) para o contorno ser pintado; até lá, a imagem de outra resolução estica. */
const CALM_MS = 140;
/** Intervalo entre dois pedaços da pintura (ms): cada parede nova custa ~17 ms da placa, e 60 de uma vez travavam 1 s. */
const PIECE_GAP_MS = 16;
/** Portas e janelas pintadas por pedaço. */
const OPENINGS_PER_PIECE = 5;
/** Quantas resoluções ficam guardadas. */
const KEPT = 3;

/** Retângulo em pixels do mapa. */
interface Area {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Um desenho pronto: que parte do mapa ele cobre e em que resolução (pixels do aparelho por pixel do mapa). */
export interface GhostSheet {
  canvas: HTMLCanvasElement;
  area: Area;
  step: number;
}

/** Desenho em andamento: os pedaços que faltam, na ordem. */
interface Job extends GhostSheet {
  pieces: (() => void)[];
}

const overlap = (one: Area, other: Area): Area => ({
  left: Math.max(one.left, other.left),
  top: Math.max(one.top, other.top),
  right: Math.min(one.right, other.right),
  bottom: Math.min(one.bottom, other.bottom),
});
const isEmpty = (area: Area) => area.right <= area.left || area.bottom <= area.top;
const covers = (outer: Area, inner: Area) => outer.left <= inner.left && outer.top <= inner.top && outer.right >= inner.right && outer.bottom >= inner.bottom;

/** O retângulo em volta dos pontos (pixels do mapa), com a folga dada. */
function around(points: number[][], pad: number): Area {
  const area = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const [x, y] of points) {
    area.left = Math.min(area.left, x - pad);
    area.top = Math.min(area.top, y - pad);
    area.right = Math.max(area.right, x + pad);
    area.bottom = Math.max(area.bottom, y + pad);
  }
  return area;
}

function blank(area: Area, step: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil((area.right - area.left) * step);
  canvas.height = Math.ceil((area.bottom - area.top) * step);
  return canvas;
}

/** Pincel que desenha em pixels do mapa numa imagem que cobre `area`. */
function penFor(canvas: HTMLCanvasElement, area: Area, step: number): CanvasRenderingContext2D | null {
  const pen = canvas.getContext("2d");
  pen?.setTransform(step, 0, 0, step, -area.left * step, -area.top * step);
  return pen;
}

function cornersOf(stair: Stair, grid: MapConfig): number[][] {
  const flat = outline(stair, grid);
  return Array.from({ length: flat.length / 2 }, (_, index) => [flat[index * 2], flat[index * 2 + 1]]);
}

/**
 * As imagens do contorno do andar de baixo (B-88), pintadas aos poucos e só com o mapa parado, em resoluções de dobro em
 * dobro. Quem desenha pede com `sheetFor` a cada quadro e recebe a melhor que houver; quando sai uma nova, `redraw` avisa.
 */
export class GhostSheets {
  private readonly chains: WallChain[];
  private readonly doors: Map<string, DoorLayout>;
  private readonly extent: Area;
  private sheets: GhostSheet[] = [];
  private job: Job | null = null;
  private timer = 0;
  private view = "";
  private movedAt = -Infinity;

  constructor(
    private readonly under: Under,
    private readonly grid: MapConfig,
    private readonly redraw: () => void,
  ) {
    this.chains = wallChains(under.walls, under.wallStyle ?? "stone");
    this.doors = doorLayouts(under.walls);
    const ends = under.walls.flatMap(({ from, to }) => [this.toMap(from.col, from.row), this.toMap(to.col, to.row)]);
    // Uma casa de sobra: portas abertas e a grossura das paredes.
    this.extent = around([...ends, ...under.stairs.flatMap((stair) => cornersOf(stair, grid))], grid.cellPx);
  }

  dispose() {
    window.clearTimeout(this.timer);
    this.job = null;
    this.sheets = [];
  }

  /** A melhor imagem para a visão deste quadro (`null` = ainda nenhuma, ou nada à vista). */
  sheetFor(target: CanvasRenderingContext2D): GhostSheet | null {
    const { a: scale, e: x, f: y } = target.getTransform();
    const { width, height } = target.canvas;
    const view = [scale, x, y].join();
    if (view !== this.view) {
      // O primeiro desenho não é movimento: o contorno começa a sair na hora.
      if (this.view) this.movedAt = performance.now();
      this.view = view;
    }
    const visible = overlap(this.extent, { left: -x / scale, top: -y / scale, right: (width - x) / scale, bottom: (height - y) / scale });
    if (isEmpty(visible)) return null;
    const step = Math.pow(2, Math.ceil(Math.log2(Math.max(0.25, scale))));
    const fits = (sheet: GhostSheet) => sheet.step === step && covers(sheet.area, visible);
    const ready = this.sheets.find(fits);
    if (ready) {
      // A usada por último fica na frente (sai a que não se usa há mais tempo).
      this.sheets = [ready, ...this.sheets.filter((sheet) => sheet !== ready)];
      return ready;
    }
    if (!this.job || !fits(this.job)) this.start(visible, step);
    return this.sheets.find((sheet) => covers(sheet.area, visible)) ?? this.sheets[0] ?? null;
  }

  private toMap(col: number, row: number): number[] {
    return [this.grid.offsetX + col * this.grid.cellPx, this.grid.offsetY + row * this.grid.cellPx];
  }

  private start(visible: Area, step: number) {
    const { extent } = this;
    const [padX, padY] = [(visible.right - visible.left) * MARGIN, (visible.bottom - visible.top) * MARGIN];
    const near = { left: visible.left - padX, top: visible.top - padY, right: visible.right + padX, bottom: visible.bottom + padY };
    const whole = (extent.right - extent.left) * (extent.bottom - extent.top) * step * step <= WHOLE_PIXELS;
    const area = whole ? extent : overlap(extent, near);
    const canvas = blank(area, step);
    const pen = penFor(canvas, area, step);
    this.job = pen && { canvas, area, step, pieces: this.pieces(pen, area, step) };
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(this.work, 0);
  }

  /** Um pedaço por vez, e nenhum com o mapa em movimento. */
  private readonly work = () => {
    const { job } = this;
    if (!job) return;
    const calmIn = this.movedAt + CALM_MS - performance.now();
    if (calmIn > 0) {
      this.timer = window.setTimeout(this.work, calmIn);
      return;
    }
    const piece = job.pieces.shift();
    if (piece) {
      piece();
      this.timer = window.setTimeout(this.work, PIECE_GAP_MS);
      return;
    }
    this.job = null;
    const canvas = blank(job.area, job.step);
    const pen = canvas.getContext("2d");
    if (!pen) return;
    pen.filter = GRAY;
    pen.drawImage(job.canvas, 0, 0);
    this.sheets = [{ canvas, area: job.area, step: job.step }, ...this.sheets.filter(({ step }) => step !== job.step)].slice(0, KEPT);
    this.redraw();
  };

  /** Escadas, tinta das paredes, corpo das paredes e, por cima, portas e janelas: a mesma ordem do mapa. */
  private pieces(pen: CanvasRenderingContext2D, area: Area, step: number): (() => void)[] {
    const { under, grid } = this;
    const near = this.chains.filter((chain) => {
      const box = around(
        chain.points.map((point) => this.toMap(point.x, point.y)),
        grid.cellPx,
      );
      return !isEmpty(overlap(box, area));
    });
    const strip = (image: StripImage) => {
      pen.save();
      pen.translate(image.x, image.y);
      pen.rotate(image.angle);
      pen.drawImage(image.canvas, image.left, image.top, image.width, image.height);
      pen.restore();
    };
    const arts = new Map<WallChain, ReturnType<typeof chainArt>>();
    const artOf = (chain: WallChain) => {
      const art = arts.get(chain) ?? chainArt(chain, grid, step);
      arts.set(chain, art);
      return art;
    };
    const openings = under.walls.filter((wall) => wall.door || wall.window);
    const groups = Array.from({ length: Math.ceil(openings.length / OPENINGS_PER_PIECE) }, (_, index) =>
      openings.slice(index * OPENINGS_PER_PIECE, (index + 1) * OPENINGS_PER_PIECE),
    );
    return [
      ...(under.stairs.length ? [() => drawFlatStairs(pen, under.stairs, grid, 1 / step)] : []),
      ...near.map((chain) => () => artOf(chain).ink.forEach(strip)),
      ...near.map((chain) => () => artOf(chain).body.forEach(strip)),
      ...groups.map((group) => () => group.forEach((wall) => this.opening(pen, wall))),
    ];
  }

  private opening(pen: CanvasRenderingContext2D, wall: Wall) {
    const layout = this.doors.get(wall.id);
    const [from, to] = layout?.hingeAtTo ? [wall.to, wall.from] : [wall.from, wall.to];
    const length = Math.hypot(to.col - from.col, to.row - from.row) * this.grid.cellPx;
    if (length < 0.5) return;
    const thick = this.grid.cellPx * (wall.thickness ?? WALL_THICKNESS.default);
    const look = { selected: false, style: wall.style ?? this.under.wallStyle ?? "stone" };
    const [x, y] = this.toMap(from.col, from.row);
    pen.save();
    pen.translate(x, y);
    pen.rotate(Math.atan2(to.row - from.row, to.col - from.col));
    if (wall.window) drawWindow(pen, length, thick, { ...look, closed: !!wall.window.closed });
    else if (wall.door) drawDoor(pen, length, thick, 1, { ...look, open: wall.door.open, locked: false, secret: false, swing: layout?.swing ?? 1 });
    pen.restore();
  }
}

/** O contorno sem as paredes e as escadas deste andar, que ficam por cima dele e aparecem inteiras. */
export function cutOut({ canvas, area, step }: GhostSheet, walls: readonly Wall[], stairs: readonly Stair[], grid: MapConfig): HTMLCanvasElement {
  if (walls.length === 0 && stairs.length === 0) return canvas;
  const cut = document.createElement("canvas");
  Object.assign(cut, { width: canvas.width, height: canvas.height });
  cut.getContext("2d")?.drawImage(canvas, 0, 0);
  const pen = penFor(cut, area, step);
  if (!pen) return canvas;
  pen.globalCompositeOperation = "destination-out";
  for (const stair of stairs) {
    pen.beginPath();
    for (const [x, y] of cornersOf(stair, grid)) pen.lineTo(x, y);
    pen.fill();
  }
  pen.lineCap = "round";
  for (const { from, to, thickness } of walls) {
    pen.lineWidth = grid.cellPx * (thickness ?? WALL_THICKNESS.default);
    pen.beginPath();
    pen.moveTo(grid.offsetX + from.col * grid.cellPx, grid.offsetY + from.row * grid.cellPx);
    pen.lineTo(grid.offsetX + to.col * grid.cellPx, grid.offsetY + to.row * grid.cellPx);
    pen.stroke();
  }
  return cut;
}
