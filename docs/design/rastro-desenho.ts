// Desenho do rastro do arraste (B-85, docs/design/movimento-com-rastro.md), no formato que vai para o app: recebe as
// casas já calculadas (`shared/src/moveTrail.ts`) e desenha num canvas, em pixels do mapa. O dono escolheu a linha pelo
// meio das casas (2026-12-26); aqui estão três acabamentos dela, com as cores do guia visual (guia-visual.md).
import { geometryOf, type GridKind, type GridPos, type Size } from "@rpg/shared";

export type TrailStyle = "bronze" | "rota" | "luz" | "antes";

export interface TrailDrawing {
  /** Casas do caminho, da saída até a atual. */
  cells: GridPos[];
  size: Size | undefined;
  kind: GridKind | undefined;
  cellPx: number;
  /** Cor do token. */
  color: string;
  /** Em cada casa do caminho, na mesma ordem: o token está dentro de um efeito com dano. */
  harm: boolean[];
  /** Quanto um pixel da tela mede no mapa: de longe, o fio não fica mais fino que isso permite ver. */
  screenPx: number;
}

interface Point {
  x: number;
  y: number;
}

// Cores do guia visual.
const INK = "20 18 24";
const LEATHER = "#1f1b25";
const BRONZE = "#a9844f";
const BRONZE_LIGHT = "#d8b47a";
const PARCHMENT = "#ece4d4";
/** Sangue, claro o bastante para ler no chão escuro. Não é a cor do efeito: verde na nuvem verde sumia. */
const BLOOD = "#d8434b";
const BLOOD_LIGHT = "#ff9c94";

/** Trecho do fio numa casa: do meio do lado de entrada ao do lado de saída, com a curva arredondada. */
interface Piece {
  path: Path2D;
  /** Onde o fio passa mais perto do meio da casa: o lugar do enfeite. */
  at: Point;
  harm: boolean;
}

const between = (a: Point, b: Point, along: number): Point => ({ x: a.x + (b.x - a.x) * along, y: a.y + (b.y - a.y) * along });

function centersOf(trail: TrailDrawing): Point[] {
  const geometry = geometryOf(trail.kind);
  return trail.cells.map((cell) => {
    const center = geometry.shapeCenter(cell, trail.size);
    return { x: center.x * trail.cellPx, y: center.y * trail.cellPx };
  });
}

/** Quanto antes do meio da casa a curva começa (parte da distância até a casa vizinha). */
const BEND = 0.3;

function piecesOf(trail: TrailDrawing): Piece[] {
  const centers = centersOf(trail);
  return centers.map((center, index) => {
    const path = new Path2D();
    const before = centers[index - 1];
    const after = centers[index + 1];
    const harm = trail.harm[index];
    if (!before || !after) {
      const neighbor = before ?? after;
      const middle = between(center, neighbor, 0.5);
      path.moveTo(middle.x, middle.y);
      path.lineTo(center.x, center.y);
      return { path, at: center, harm };
    }
    const start = between(center, before, 0.5);
    const bendStart = between(center, before, BEND);
    const bendEnd = between(center, after, BEND);
    const end = between(center, after, 0.5);
    path.moveTo(start.x, start.y);
    path.lineTo(bendStart.x, bendStart.y);
    path.quadraticCurveTo(center.x, center.y, bendEnd.x, bendEnd.y);
    path.lineTo(end.x, end.y);
    return { path, at: between(between(bendStart, bendEnd, 0.5), center, 0.5), harm };
  });
}

/** O fio inteiro num traço só: por baixo, as emendas não escurecem. */
function joined(pieces: Piece[]): Path2D {
  const whole = new Path2D();
  for (const piece of pieces) whole.addPath(piece.path);
  return whole;
}

/** Largura no mapa, sem ficar abaixo de `atLeast` pixels na tela. */
const widthOf = (trail: TrailDrawing, cells: number, atLeast: number) => Math.max(trail.cellPx * cells, trail.screenPx * atLeast);

function strokePath(ctx: CanvasRenderingContext2D, path: Path2D, width: number, style: string) {
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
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
function stud(ctx: CanvasRenderingContext2D, at: Point, reach: number, light: string, dark: string, rim: string) {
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
function medallion(ctx: CanvasRenderingContext2D, trail: TrailDrawing, at: Point) {
  const radius = widthOf(trail, 0.15, 5);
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
  metal.addColorStop(0, "#f0d6a4");
  metal.addColorStop(0.5, BRONZE);
  metal.addColorStop(1, "#6e5331");
  ctx.lineWidth = radius * 0.2;
  ctx.strokeStyle = metal;
  ctx.stroke();
  circle(radius * 0.42);
  ctx.fillStyle = trail.color;
  ctx.fill();
}

/** A. Fio de bronze: filete fino com relevo e um losango por casa, como nas placas; no perigo, sangue e rubis. */
function drawBronze(ctx: CanvasRenderingContext2D, trail: TrailDrawing) {
  const pieces = piecesOf(trail);
  const whole = joined(pieces);
  const width = widthOf(trail, 0.052, 1.8);
  strokePath(ctx, whole, width * 3.6, `rgb(${INK} / 0.22)`);
  strokePath(ctx, whole, width * 2.1, `rgb(${INK} / 0.75)`);
  for (const { path, harm } of pieces) strokePath(ctx, path, width, harm ? BLOOD : BRONZE);
  // o brilho do metal, um risco claro no meio do fio
  for (const { path, harm } of pieces) strokePath(ctx, path, width * 0.36, harm ? BLOOD_LIGHT : "#f0d6a4");
  const reach = widthOf(trail, 0.064, 2.4);
  pieces.forEach(({ at, harm }, index) => {
    if (index === 0 || index === pieces.length - 1) return;
    if (harm) stud(ctx, at, reach * 1.25, BLOOD_LIGHT, "#a8323a", BRONZE_LIGHT);
    else stud(ctx, at, reach, "#f0d6a4", BRONZE, `rgb(169 132 79 / 0.7)`);
  });
  medallion(ctx, trail, pieces[0].at);
}

/** B. Rota de mapa: tracejado de pergaminho, como caminho em mapa antigo; no perigo, sangue. */
function drawRoute(ctx: CanvasRenderingContext2D, trail: TrailDrawing) {
  const pieces = piecesOf(trail);
  const width = widthOf(trail, 0.05, 1.8);
  const dot = widthOf(trail, 0.065, 2.4);
  ctx.lineCap = "round";
  // Dois traços entre uma casa e outra; o ponto fica no meio da casa. O comprimento segue o de cada trecho.
  const centers = centersOf(trail);
  const dashes: { from: Point; to: Point; harm: boolean }[] = [];
  for (let index = 1; index < centers.length; index++) {
    for (const [from, to] of [
      [0.24, 0.42],
      [0.58, 0.76],
    ]) {
      const harm = pieces[from < 0.5 ? index - 1 : index].harm;
      dashes.push({ from: between(centers[index - 1], centers[index], from), to: between(centers[index - 1], centers[index], to), harm });
    }
  }
  const all = new Path2D();
  const line = ({ from, to }: { from: Point; to: Point }) => {
    const path = new Path2D();
    path.moveTo(from.x, from.y);
    path.lineTo(to.x, to.y);
    return path;
  };
  for (const dash of dashes) all.addPath(line(dash));
  strokePath(ctx, all, width * 2.2, `rgb(${INK} / 0.7)`);
  for (const dash of dashes) strokePath(ctx, line(dash), width, dash.harm ? BLOOD : PARCHMENT);
  centers.forEach((at, index) => {
    if (index === 0 || index === centers.length - 1) return;
    if (trail.harm[index]) return stud(ctx, at, dot * 0.9, BLOOD_LIGHT, "#a8323a", BRONZE_LIGHT);
    ctx.beginPath();
    ctx.arc(at.x, at.y, dot, 0, Math.PI * 2);
    ctx.fillStyle = PARCHMENT;
    ctx.strokeStyle = `rgb(${INK} / 0.75)`;
    ctx.lineWidth = width * 0.7;
    ctx.stroke();
    ctx.fill();
  });
  medallion(ctx, trail, pieces[0].at);
}

/** C. Fio de luz: um brilho fino na cor do token, que nasce fraco na saída e chega forte à mão; no perigo, brasa. */
function drawLight(ctx: CanvasRenderingContext2D, trail: TrailDrawing) {
  const pieces = piecesOf(trail);
  const width = widthOf(trail, 0.04, 1.5);
  strokePath(ctx, joined(pieces), width * 3, `rgb(${INK} / 0.4)`);
  pieces.forEach(({ path, harm }, index) => {
    const strength = 0.55 + 0.45 * (index / (pieces.length - 1));
    const glow = harm ? BLOOD : trail.color;
    // O halo é de traços largos e fracos: desfocar pesa na placa integrada.
    ctx.globalAlpha = 0.16 * strength;
    strokePath(ctx, path, width * 7, glow);
    ctx.globalAlpha = 0.3 * strength;
    strokePath(ctx, path, width * 4, glow);
    ctx.globalAlpha = strength;
    strokePath(ctx, path, width * 1.7, glow);
    strokePath(ctx, path, width * 0.7, "#fff6e4");
  });
  pieces.forEach(({ at, harm }, index) => {
    if (index === pieces.length - 1) return;
    const reach = widthOf(trail, harm ? 0.12 : 0.085, 3) * (index === 0 ? 1.4 : 1);
    const spark = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, reach * 1.6);
    spark.addColorStop(0, "#fff6e4");
    spark.addColorStop(0.3, harm ? BLOOD_LIGHT : trail.color);
    spark.addColorStop(1, "rgb(0 0 0 / 0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = spark;
    ctx.beginPath();
    ctx.arc(at.x, at.y, reach * 1.6, 0, Math.PI * 2);
    ctx.fill();
    if (harm) {
      diamond(ctx, at, reach * 0.75);
      ctx.fillStyle = "#a8323a";
      ctx.fill();
      ctx.lineWidth = width * 0.8;
      ctx.strokeStyle = "#ffe0d0";
      ctx.stroke();
    }
  });
}

/** A primeira versão da linha, só para comparar na página de teste. */
function drawBefore(ctx: CanvasRenderingContext2D, trail: TrailDrawing) {
  const centers = centersOf(trail);
  const width = trail.cellPx * 0.07;
  ctx.lineCap = "round";
  const whole = new Path2D();
  centers.forEach((point, index) => (index === 0 ? whole.moveTo(point.x, point.y) : whole.lineTo(point.x, point.y)));
  strokePath(ctx, whole, width * 2, "rgb(18 12 8 / 0.7)");
  for (let index = 1; index < centers.length; index++) {
    const part = new Path2D();
    part.moveTo(centers[index - 1].x, centers[index - 1].y);
    part.lineTo(centers[index].x, centers[index].y);
    strokePath(ctx, part, width, trail.harm[index] ? "#ff4438" : trail.color);
  }
  centers.forEach((point, index) => {
    if (index > 0 && trail.harm[index]) {
      const reach = trail.cellPx * 0.14;
      const cross = new Path2D();
      cross.moveTo(point.x - reach, point.y - reach);
      cross.lineTo(point.x + reach, point.y + reach);
      cross.moveTo(point.x + reach, point.y - reach);
      cross.lineTo(point.x - reach, point.y + reach);
      strokePath(ctx, cross, reach * 1.05, "rgb(18 12 8 / 0.7)");
      return strokePath(ctx, cross, reach * 0.55, "#ff4438");
    }
    ctx.beginPath();
    ctx.arc(point.x, point.y, trail.cellPx * (index === 0 ? 0.17 : 0.11), 0, Math.PI * 2);
    ctx.fillStyle = index === 0 ? "rgb(18 12 8 / 0.7)" : trail.color;
    ctx.fill();
    ctx.lineWidth = trail.cellPx * (index === 0 ? 0.06 : 0.035);
    ctx.strokeStyle = index === 0 ? trail.color : "rgb(18 12 8 / 0.7)";
    ctx.stroke();
  });
}

const DRAWERS = { bronze: drawBronze, rota: drawRoute, luz: drawLight, antes: drawBefore };

export function drawTrail(ctx: CanvasRenderingContext2D, style: TrailStyle, trail: TrailDrawing) {
  if (trail.cells.length < 2) return;
  ctx.save();
  ctx.lineJoin = "round";
  DRAWERS[style](ctx, trail);
  ctx.restore();
}

/**
 * O contador em cima do token: plaquinha de couro com aro de bronze, como a da altura (`drawHeightPill`). O caminho de
 * agora vem em destaque; o total da vez, menor, depois de um losango. `at` é o meio da borda de baixo.
 */
export function drawWalkPlate(ctx: CanvasRenderingContext2D, at: Point, unit: number, now: string, total: string | null) {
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
  const left = at.x - width / 2;
  const middle = at.y - height / 2;
  ctx.beginPath();
  ctx.roundRect(left, at.y - height, width, height, unit * 0.08);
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
  ctx.moveTo(left, at.y - height + corner);
  ctx.lineTo(left, at.y - height);
  ctx.lineTo(left + corner, at.y - height);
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
