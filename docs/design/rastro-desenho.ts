// Desenho do rastro do arraste (B-85, docs/design/movimento-com-rastro.md), no formato que vai para o app: recebe as
// casas já calculadas (`shared/src/moveTrail.ts`) e desenha num canvas, em pixels do mapa.
import { geometryOf, type GridKind, type GridPos, type Size } from "@rpg/shared";

export type TrailStyle = "casas" | "linha" | "pegadas";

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
}

interface Point {
  x: number;
  y: number;
}

/** Contorno escuro por baixo de tudo: o rastro aparece na neve, na grama e na pedra escura. */
const INK = "rgb(18 12 8 / 0.7)";
/** Trecho dentro de efeito com dano. Não é a cor do efeito: verde na nuvem verde sumia. A forma também muda, por causa do token vermelho. */
const DANGER = "#ff4438";

function centersOf(trail: TrailDrawing): Point[] {
  const geometry = geometryOf(trail.kind);
  return trail.cells.map((cell) => {
    const center = geometry.shapeCenter(cell, trail.size);
    return { x: center.x * trail.cellPx, y: center.y * trail.cellPx };
  });
}

/** Marca do trecho com dano: um X com contorno. `reach` = do meio à ponta. */
function drawCross(ctx: CanvasRenderingContext2D, at: Point, reach: number) {
  const cross = new Path2D();
  cross.moveTo(at.x - reach, at.y - reach);
  cross.lineTo(at.x + reach, at.y + reach);
  cross.moveTo(at.x + reach, at.y - reach);
  cross.lineTo(at.x - reach, at.y + reach);
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = reach * 1.05;
  ctx.stroke(cross);
  ctx.strokeStyle = DANGER;
  ctx.lineWidth = reach * 0.55;
  ctx.stroke(cross);
}

/** 1. Casas: cada casa por onde passou fica tingida, com um contorno por dentro. */
function drawCells(ctx: CanvasRenderingContext2D, trail: TrailDrawing) {
  const geometry = geometryOf(trail.kind);
  // Criatura grande passa por várias casas de uma vez: cada uma é pintada uma vez só.
  const painted = new Map<string, { cell: GridPos; harm: boolean }>();
  trail.cells.forEach((position, index) => {
    for (const cell of geometry.footprint(position, trail.size)) {
      const key = `${cell.col},${cell.row}`;
      painted.set(key, { cell, harm: trail.harm[index] || !!painted.get(key)?.harm });
    }
  });
  for (const { cell, harm } of painted.values()) {
    const center = geometry.center(cell);
    ctx.beginPath();
    geometry.polygon(cell).forEach((corner, index) => {
      // encolhe um pouco para dentro da casa: a linha do grid continua à vista
      const x = (center.x + (corner.x - center.x) * 0.9) * trail.cellPx;
      const y = (center.y + (corner.y - center.y) * 0.9) * trail.cellPx;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.globalAlpha = harm ? 0.45 : 0.34;
    ctx.fillStyle = harm ? DANGER : trail.color;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = trail.cellPx * 0.085;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = trail.cellPx * 0.04;
    ctx.strokeStyle = harm ? DANGER : trail.color;
    ctx.stroke();
    if (harm) drawCross(ctx, { x: center.x * trail.cellPx, y: center.y * trail.cellPx }, trail.cellPx * 0.13);
  }
}

/** 2. Linha: um traço pelo meio das casas, com um ponto em cada uma; no efeito, vermelho e com um X no lugar do ponto. */
function drawLine(ctx: CanvasRenderingContext2D, trail: TrailDrawing) {
  const centers = centersOf(trail);
  const width = trail.cellPx * 0.07;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = width * 2;
  ctx.beginPath();
  centers.forEach((point, index) => (index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)));
  ctx.stroke();
  for (let index = 1; index < centers.length; index++) {
    const harm = trail.harm[index];
    ctx.strokeStyle = harm ? DANGER : trail.color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(centers[index - 1].x, centers[index - 1].y);
    ctx.lineTo(centers[index].x, centers[index].y);
    ctx.stroke();
  }
  centers.forEach((point, index) => {
    if (index > 0 && trail.harm[index]) return drawCross(ctx, point, trail.cellPx * 0.14);
    ctx.beginPath();
    // a saída é um anel; as outras, pontos
    ctx.arc(point.x, point.y, trail.cellPx * (index === 0 ? 0.17 : 0.11), 0, Math.PI * 2);
    ctx.fillStyle = index === 0 ? INK : trail.color;
    ctx.strokeStyle = index === 0 ? trail.color : INK;
    ctx.lineWidth = trail.cellPx * (index === 0 ? 0.06 : 0.035);
    ctx.fill();
    ctx.stroke();
  });
}

/** Uma pegada de bota no ponto, virada para `angle`. `side` é o pé: -1 esquerdo, 1 direito. */
function footprint(ctx: CanvasRenderingContext2D, at: Point, angle: number, side: number, length: number, color: string) {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(angle);
  ctx.translate(0, side * length * 0.34);
  ctx.rotate(side * 0.12);
  const shape = new Path2D();
  // Sola: larga na frente, fina no meio do pé; o salto fica logo atrás.
  shape.moveTo(-length * 0.1, -length * 0.13);
  shape.bezierCurveTo(length * 0.08, -length * 0.14, length * 0.1, -length * 0.23, length * 0.3, -length * 0.22);
  shape.bezierCurveTo(length * 0.58, -length * 0.2, length * 0.58, length * 0.2, length * 0.3, length * 0.21);
  shape.bezierCurveTo(length * 0.1, length * 0.2, length * 0.08, length * 0.14, -length * 0.1, length * 0.13);
  shape.closePath();
  shape.moveTo(-length * 0.2, -length * 0.14);
  shape.lineTo(-length * 0.2, length * 0.14);
  shape.bezierCurveTo(-length * 0.54, length * 0.18, -length * 0.54, -length * 0.18, -length * 0.2, -length * 0.14);
  shape.closePath();
  ctx.strokeStyle = INK;
  ctx.lineWidth = length * 0.13;
  ctx.stroke(shape);
  ctx.fillStyle = color;
  ctx.fill(shape);
  ctx.restore();
}

/** 3. Pegadas: dois passos por casa andada, na direção do movimento; dentro do efeito, vermelhas. */
function drawFootprints(ctx: CanvasRenderingContext2D, trail: TrailDrawing) {
  const centers = centersOf(trail);
  const length = trail.cellPx * 0.42;
  ctx.beginPath();
  if (centers.length > 1) {
    ctx.arc(centers[0].x, centers[0].y, trail.cellPx * 0.3, 0, Math.PI * 2);
    ctx.setLineDash([trail.cellPx * 0.1, trail.cellPx * 0.08]);
    ctx.strokeStyle = trail.color;
    ctx.lineWidth = trail.cellPx * 0.045;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (let index = 1; index < centers.length; index++) {
    const from = centers[index - 1];
    const to = centers[index];
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    [0.42, 0.92].forEach((along, foot) => {
      const at = { x: from.x + (to.x - from.x) * along, y: from.y + (to.y - from.y) * along };
      // o primeiro passo ainda sai da casa anterior
      const harm = trail.harm[foot === 0 ? index - 1 : index];
      footprint(ctx, at, angle, foot === 0 ? -1 : 1, length, harm ? DANGER : "#efe3c8");
    });
  }
}

const DRAWERS = { casas: drawCells, linha: drawLine, pegadas: drawFootprints };

export function drawTrail(ctx: CanvasRenderingContext2D, style: TrailStyle, trail: TrailDrawing) {
  if (trail.cells.length < 2) return;
  ctx.save();
  DRAWERS[style](ctx, trail);
  ctx.restore();
}
