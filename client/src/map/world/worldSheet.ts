import { type WorldLabel, type WorldPlace, type WorldSize, type WorldStyle } from "@rpg/shared";
import { WORLD_PALETTES } from "./palettes";
import { requestInk } from "./worldClient";
import { paintGround, stripHeight } from "./worldGround";
import { drawInk } from "./worldInk";
import type { InkBand, PreparedWorld } from "./worldJobs";
import { crowding, drawNames, type NameBox } from "./worldLabels";
import { drawRivers } from "./worldTerrain";

// na prévia, que ainda não é uma cena, nada tem `id`
export type WorldName = Omit<WorldLabel, "id"> & { id?: string };
export type WorldSpot = Omit<WorldPlace, "id"> & { id?: string };

/** O pedaço do mundo que uma folha mostra. */
export interface SheetView {
  /** Canto de cima, à esquerda, em pontos do mundo. */
  x: number;
  y: number;
  /** Pixels da folha por ponto do mundo. */
  scale: number;
  /** Tamanho da folha, em pixels. */
  width: number;
  height: number;
  /** Pixels da folha por pixel de CSS: nomes e lugares têm tamanho de tela. */
  pixelRatio: number;
}

/** O que a folha mostra. Sem `names`, só a terra (a folha de fundo, que aparece durante o gesto). */
export interface SheetContent {
  world: PreparedWorld;
  style: WorldStyle;
  names: { labels: readonly WorldName[]; places: readonly WorldSpot[] } | null;
}

/** Lugar tem tamanho de símbolo: uma casa de 8 a 18 pixels de tela, quase sem seguir o zoom. Em pontos do mundo. */
export const placeUnit = (view: Pick<SheetView, "scale" | "pixelRatio">) => {
  const { scale, pixelRatio } = view;
  return (Math.max(8.5 * crowding(view), Math.min(18, (scale / pixelRatio) * 2.7)) * pixelRatio) / scale;
};

/**
 * O que um passo do desenho deixou: `"gpu"` = ocupou a placa e o resto fica para o quadro seguinte; `"wait"` = espera
 * o Worker; `"cpu"` = pode continuar neste quadro.
 */
type SheetStep = "gpu" | "cpu" | "wait";

/**
 * Desenha uma folha em passos curtos: refazer o mundo inteiro leva dezenas de milissegundos no notebook, e de uma vez só
 * travaria o quadro. Montanhas, mata e lugares vêm do Worker, em faixas prontas. No fim, devolve onde ficou cada nome.
 */
export function* paintSheet(canvas: HTMLCanvasElement, { world, style, names }: SheetContent, view: SheetView): Generator<SheetStep, NameBox[]> {
  if (canvas.width !== view.width) canvas.width = view.width;
  if (canvas.height !== view.height) canvas.height = view.height;
  const context = canvas.getContext("2d");
  if (!context) return [];
  const palette = WORLD_PALETTES[style];
  context.setTransform(1, 0, 0, 1, 0, 0);
  if (world.picture) yield* paintPicture(context, world.picture, world.size, view);
  else yield* paintGround(context, world, style, view);

  const toWorld = () => context.setTransform(view.scale, 0, 0, view.scale, -view.x * view.scale, -view.y * view.scale);
  context.save();
  toWorld();
  context.beginPath();
  context.rect(0, 0, world.size.cols, world.size.rows);
  context.clip();
  drawRivers(context, world, palette);
  yield "cpu";

  const places = names ? [...names.places].sort((first, second) => first.y - second.y) : [];
  const unit = placeUnit(view);
  /** Debaixo de uma cidade não tem montanha nem mata. */
  const underPlace = (glyph: { kind: string; x: number; y: number }) =>
    places.some(({ x, y }) => Math.abs(x - glyph.x) < unit * 2.9 && glyph.y > y - unit * 2.4 && glyph.y < y + unit * (glyph.kind === "peak" ? 3.4 : 1.7));
  context.restore();
  const glyphs = world.glyphs.filter((glyph) => !underPlace(glyph));
  const right = view.x + view.width / view.scale;
  const bands: InkBand[] = [];
  const bandHeight = stripHeight(view);
  for (let top = 0; top < view.height; top += bandHeight) {
    const height = Math.min(bandHeight, view.height - top);
    const y = view.y + top / view.scale;
    const bottom = y + height / view.scale;
    bands.push({
      style,
      x: view.x,
      y,
      scale: view.scale,
      width: view.width,
      height,
      glyphs: glyphs.filter((glyph) => glyph.x > view.x - 14 && glyph.x < right + 14 && glyph.y > y - 4 && glyph.y < bottom + 20),
      places: places.map(({ symbol, seed, x, y: foot, hidden }) => ({ symbol, seed, x, y: foot, hidden })),
      unit,
    });
  }
  yield* paintInk(context, bands);
  return names ? drawNames(context, names, world, view, palette) : [];
}

/** O mapa do mestre: o navegador reduz e amplia a imagem, sem nada desenhado por nós. */
function* paintPicture(context: CanvasRenderingContext2D, picture: ImageBitmap, { cols, rows }: WorldSize, view: SheetView): Generator<SheetStep> {
  context.imageSmoothingQuality = "high";
  context.drawImage(picture, -view.x * view.scale, -view.y * view.scale, cols * view.scale, rows * view.scale);
  yield "gpu";
}

/** Cola as faixas do Worker, uma por quadro, pedindo sempre a seguinte enquanto cola esta. */
function* paintInk(context: CanvasRenderingContext2D, bands: InkBand[]): Generator<SheetStep> {
  let next = bands.length ? requestInk(bands[0]) : null;
  try {
    let top = 0;
    for (const [index, band] of bands.entries()) {
      const request = next;
      if (!request) return;
      while (request.bitmap === undefined) yield "wait";
      const { bitmap } = request;
      next = index + 1 < bands.length ? requestInk(bands[index + 1]) : null;
      if (bitmap) {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.drawImage(bitmap, 0, top);
        bitmap.close();
      } else {
        // sem desenho no Worker: aqui mesmo, só dentro da faixa
        context.save();
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.beginPath();
        context.rect(0, top, band.width, band.height);
        context.clip();
        drawInk(context, { ...band, y: band.y - top / band.scale });
        context.restore();
      }
      top += band.height;
      yield "gpu";
    }
  } finally {
    next?.drop();
  }
}

/** Quanto do quadro o desenho pode ocupar. */
const STEP_BUDGET_MS = 5;

/** Roda o desenho um pouco por quadro; devolve como cancelar. */
export function runSheet(steps: Generator<SheetStep, NameBox[]>, onDone: (names: NameBox[]) => void): () => void {
  let frame = requestAnimationFrame(function advance() {
    const started = performance.now();
    while (performance.now() - started < STEP_BUDGET_MS) {
      const step = steps.next();
      if (step.done) return onDone(step.value);
      if (step.value !== "cpu") break;
    }
    frame = requestAnimationFrame(advance);
  });
  return () => {
    cancelAnimationFrame(frame);
    steps.return([]);
  };
}
