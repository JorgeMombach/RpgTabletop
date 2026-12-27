import type { Point } from "./geometry";

/**
 * Desenho do rastro do arraste (B-85): o *fio de bronze* que o dono escolheu na página de teste
 * (docs/design/rastro-teste.html), um filete com relevo e um losango por casa, como nas placas do app. Dentro de efeito
 * com dano, sangue e rubis: a cor do efeito sumia nele (verde na nuvem verde).
 */

// Cores do guia visual (docs/design/guia-visual.md).
const INK = "20 18 24";
const LEATHER = "#1f1b25";
const BRONZE = "#a9844f";
const BRONZE_LIGHT = "#d8b47a";
const BRONZE_SHINE = "#f0d6a4";
const PARCHMENT = "#ece4d4";
/** Sangue, claro o bastante para ler no chão escuro. */
const BLOOD = "#d8434b";
const BLOOD_LIGHT = "#ff9c94";
const BLOOD_DARK = "#a8323a";

/** Quanto antes do meio da casa a curva começa (parte da distância até a casa vizinha). */
const BEND = 0.3;

/** O fio pronto para desenhar: só refaz quando o rastro muda de casa. */
export interface TrailThread {
  whole: Path2D;
  safe: Path2D;
  harmful: Path2D;
  start: Point;
  /** Fim do fio: o meio da última casa. */
  end: Point;
  endHarmful: boolean;
  /** Um losango por casa depois da saída. */
  studs: { at: Point; harmful: boolean }[];
}

const between = (a: Point, b: Point, along: number): Point => ({ x: a.x + (b.x - a.x) * along, y: a.y + (b.y - a.y) * along });

/** Fio pelos `centers` (o meio do token em cada casa, da saída à atual). `harmful`: ali ele está num efeito com dano. */
export function trailThread(centers: Point[], harmful: boolean[]): TrailThread {
  const thread: TrailThread = {
    whole: new Path2D(),
    safe: new Path2D(),
    harmful: new Path2D(),
    start: centers[0],
    end: centers[centers.length - 1],
    endHarmful: harmful[harmful.length - 1],
    studs: [],
  };
  centers.forEach((center, index) => {
    // Em cada casa, o fio vai do meio do lado de entrada ao do lado de saída.
    const piece = new Path2D();
    const before = centers[index - 1];
    const after = centers[index + 1];
    let at = center;
    if (before && after) {
      const start = between(center, before, 0.5);
      const bendStart = between(center, before, BEND);
      const bendEnd = between(center, after, BEND);
      const end = between(center, after, 0.5);
      piece.moveTo(start.x, start.y);
      piece.lineTo(bendStart.x, bendStart.y);
      piece.quadraticCurveTo(center.x, center.y, bendEnd.x, bendEnd.y);
      piece.lineTo(end.x, end.y);
      // Na curva o fio corta caminho: o losango acompanha.
      at = between(between(bendStart, bendEnd, 0.5), center, 0.5);
    } else if (before ?? after) {
      const middle = between(center, before ?? after, 0.5);
      piece.moveTo(middle.x, middle.y);
      piece.lineTo(center.x, center.y);
    }
    thread.whole.addPath(piece);
    (harmful[index] ? thread.harmful : thread.safe).addPath(piece);
    if (index > 0) thread.studs.push({ at, harmful: harmful[index] });
  });
  return thread;
}

function strokeWith(ctx: CanvasRenderingContext2D, path: Path2D, width: number, color: string) {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke(path);
}

function diamond(ctx: CanvasRenderingContext2D, at: Point, reach: number) {
  ctx.beginPath();
  ctx.moveTo(at.x, at.y - reach);
  ctx.lineTo(at.x + reach, at.y);
  ctx.lineTo(at.x, at.y + reach);
  ctx.lineTo(at.x - reach, at.y);
  ctx.closePath();
}

/** Losango lapidado (o das placas do app): metade de cima clara, a de baixo escura, engastado em couro. */
function drawStud(ctx: CanvasRenderingContext2D, at: Point, reach: number, light: string, dark: string, rim: string) {
  diamond(ctx, at, reach * 1.6);
  ctx.fillStyle = LEATHER;
  ctx.fill();
  ctx.lineWidth = reach * 0.22;
  ctx.strokeStyle = rim;
  ctx.stroke();
  diamond(ctx, at, reach);
  ctx.fillStyle = dark;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(at.x - reach, at.y);
  ctx.lineTo(at.x, at.y - reach);
  ctx.lineTo(at.x + reach, at.y);
  ctx.closePath();
  ctx.fillStyle = light;
  ctx.fill();
}

/** A saída: medalhão pequeno de couro com aro de bronze e a cor do token no meio. */
function drawMedallion(ctx: CanvasRenderingContext2D, at: Point, radius: number, color: string) {
  const circle = (size: number) => {
    ctx.beginPath();
    ctx.arc(at.x, at.y, size, 0, Math.PI * 2);
  };
  circle(radius * 1.3);
  ctx.fillStyle = `rgb(${INK} / 0.35)`;
  ctx.fill();
  circle(radius);
  ctx.fillStyle = LEATHER;
  ctx.fill();
  const metal = ctx.createLinearGradient(at.x, at.y - radius, at.x, at.y + radius);
  metal.addColorStop(0, BRONZE_SHINE);
  metal.addColorStop(0.5, BRONZE);
  metal.addColorStop(1, "#6e5331");
  ctx.lineWidth = radius * 0.2;
  ctx.strokeStyle = metal;
  ctx.stroke();
  circle(radius * 0.42);
  ctx.fillStyle = color;
  ctx.fill();
}

/**
 * Desenha o fio até a mão. `hand`: onde o meio do token está agora; `cellPx`: a casa, em pixels do mapa; `screenPx`: um
 * pixel da tela em pixels do mapa (de longe, o fio não fica fino demais para ver).
 */
export function drawTrail(ctx: CanvasRenderingContext2D, thread: TrailThread, hand: Point, color: string, cellPx: number, screenPx: number) {
  const sized = (cells: number, atLeast: number) => Math.max(cellPx * cells, screenPx * atLeast);
  const width = sized(0.052, 1.8);
  // Da última casa contada até a mão.
  const tail = new Path2D();
  tail.moveTo(thread.end.x, thread.end.y);
  tail.lineTo(hand.x, hand.y);
  ctx.save();
  ctx.lineJoin = "round";
  const under = new Path2D(thread.whole);
  under.addPath(tail);
  strokeWith(ctx, under, width * 3.6, `rgb(${INK} / 0.22)`);
  strokeWith(ctx, under, width * 2.1, `rgb(${INK} / 0.75)`);
  const drawMetal = (path: Path2D, body: string, shine: string) => {
    strokeWith(ctx, path, width, body);
    // o brilho do metal, um risco claro no meio do fio
    strokeWith(ctx, path, width * 0.36, shine);
  };
  drawMetal(thread.safe, BRONZE, BRONZE_SHINE);
  drawMetal(thread.harmful, BLOOD, BLOOD_LIGHT);
  if (thread.endHarmful) drawMetal(tail, BLOOD, BLOOD_LIGHT);
  else drawMetal(tail, BRONZE, BRONZE_SHINE);
  const reach = sized(0.064, 2.4);
  for (const { at, harmful } of thread.studs) {
    if (harmful) drawStud(ctx, at, reach * 1.25, BLOOD_LIGHT, BLOOD_DARK, BRONZE_LIGHT);
    else drawStud(ctx, at, reach, BRONZE_SHINE, BRONZE, "rgb(169 132 79 / 0.7)");
  }
  drawMedallion(ctx, thread.start, sized(0.15, 5), color);
  ctx.restore();
}

/**
 * O contador em cima do token: plaquinha de couro com aro de bronze, como a da altura (`drawHeightPill`). O caminho de
 * agora vem em destaque; o total da vez, menor, depois de um losango. `at`: o meio da borda de baixo; `visible`: de
 * onde até onde (no x do mapa) a tela mostra.
 */
export function drawWalkPlate(
  ctx: CanvasRenderingContext2D,
  at: Point,
  unit: number,
  now: string,
  total: string | null,
  visible: { from: number; to: number },
) {
  ctx.save();
  const big = `700 ${unit * 0.32}px "Alegreya Sans", sans-serif`;
  const small = `500 ${unit * 0.26}px "Alegreya Sans", sans-serif`;
  ctx.font = big;
  const nowWidth = ctx.measureText(now).width;
  ctx.font = small;
  const totalWidth = total ? ctx.measureText(total).width : 0;
  const gap = total ? unit * 0.34 : 0;
  const padding = unit * 0.2;
  const width = padding * 2 + nowWidth + gap + totalWidth;
  const height = unit * 0.46;
  const left = Math.max(visible.from, Math.min(at.x - width / 2, visible.to - width));
  const top = at.y - height;
  const middle = at.y - height / 2;
  ctx.beginPath();
  ctx.roundRect(left, top, width, height, unit * 0.08);
  ctx.fillStyle = `rgb(${INK} / 0.92)`;
  ctx.fill();
  ctx.lineWidth = unit * 0.03;
  ctx.strokeStyle = BRONZE;
  ctx.stroke();
  // cantoneiras, como nas placas
  const corner = unit * 0.13;
  ctx.lineWidth = unit * 0.05;
  ctx.strokeStyle = BRONZE_LIGHT;
  ctx.beginPath();
  ctx.moveTo(left, top + corner);
  ctx.lineTo(left, top);
  ctx.lineTo(left + corner, top);
  ctx.moveTo(left + width, at.y - corner);
  ctx.lineTo(left + width, at.y);
  ctx.lineTo(left + width - corner, at.y);
  ctx.stroke();
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = big;
  ctx.fillStyle = PARCHMENT;
  ctx.fillText(now, left + padding, middle + unit * 0.02);
  if (total) {
    diamond(ctx, { x: left + padding + nowWidth + gap / 2, y: middle }, unit * 0.055);
    ctx.fillStyle = BRONZE_LIGHT;
    ctx.fill();
    ctx.font = small;
    ctx.fillStyle = "#b9ae9c";
    ctx.fillText(total, left + padding + nowWidth + gap, middle + unit * 0.02);
  }
  ctx.restore();
}
