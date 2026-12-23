/** Traço de mapa antigo (B-36, docs/design/mundo.md): as peças que montanhas e lugares usam, em Canvas 2D. */

export type Pencil = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Spot = [number, number];
/** Sorteio curto, de 0 a 1. */
export type Wobble = () => number;

/** Sorteio curto por símbolo. */
export function wobble(seed: number): Wobble {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Linha quebrada à mão: parte cada trecho ao meio e o empurra de lado, cada vez menos. */
export function ragged(next: Wobble, corners: Spot[], rough: number, levels: number): Spot[] {
  let points = corners;
  let push = rough;
  for (let level = 0; level < levels; level++) {
    const finer: Spot[] = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1];
      const [bx, by] = points[i];
      const shift = (next() - 0.5) * push;
      finer.push([(ax + bx) / 2 - (by - ay) * shift, (ay + by) / 2 + (bx - ax) * shift], points[i]);
    }
    points = finer;
    push *= 0.82;
  }
  return points;
}

/** Traço de pena: uma fita que engrossa e afina entre `from`, `middle` e `to`. */
export function pen(context: Pencil, points: Spot[], from: number, middle: number, to: number) {
  const left: Spot[] = [];
  const right: Spot[] = [];
  const last = points.length - 1;
  points.forEach(([x, y], i) => {
    const [ax, ay] = points[Math.max(0, i - 1)];
    const [bx, by] = points[Math.min(last, i + 1)];
    const length = Math.hypot(bx - ax, by - ay) || 1;
    const t = i / last;
    const half = (t < 0.5 ? from + (middle - from) * t * 2 : middle + (to - middle) * (t * 2 - 1)) / 2;
    left.push([x - ((by - ay) / length) * half, y + ((bx - ax) / length) * half]);
    right.unshift([x + ((by - ay) / length) * half, y - ((bx - ax) / length) * half]);
  });
  context.beginPath();
  [...left, ...right].forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
  context.closePath();
  context.fill();
}

/** O contorno fechado, pronto para encher ou recortar. */
export function outline(context: Pencil, points: Spot[]) {
  context.beginPath();
  points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
  context.closePath();
}
