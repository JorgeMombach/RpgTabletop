/** Silhuetas dos dados (B-106), num quadro de 100 × 100: só dado, sem React. Cada faceta tem um tom: 1 = na luz, 5 = na sombra. */
export interface DieShape {
  /** Um contorno, ou dois no d100 (o de trás primeiro). */
  outlines: string[];
  facets: { points: string; tone: 1 | 2 | 3 | 4 | 5 }[];
  /** Onde fica o número que saiu, e a altura dele. */
  label: { x: number; y: number; size: number };
}

type Point = [number, number];
const text = (points: Point[]) => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
/** Ponto a `angle` graus (0 = em cima, sentido horário) do centro. */
const around = (angle: number, r: number, cy = 50): Point => [50 + r * Math.sin((angle * Math.PI) / 180), cy - r * Math.cos((angle * Math.PI) / 180)];

function d12(): DieShape {
  const rim = Array.from({ length: 10 }, (_, i) => around(i * 36, 47));
  const face = Array.from({ length: 5 }, (_, i) => around(i * 72, 29));
  const tones = [2, 4, 5, 4, 3] as const;
  return {
    outlines: [text(rim)],
    facets: [
      { points: text(face), tone: 1 },
      ...face.map((corner, i) => ({
        points: text([corner, rim[i * 2], rim[i * 2 + 1], rim[(i * 2 + 2) % 10], face[(i + 1) % 5]]),
        tone: tones[i],
      })),
    ],
    label: { x: 50, y: 51, size: 44 },
  };
}

function d20(): DieShape {
  const rim = Array.from({ length: 6 }, (_, i) => around(i * 60, 47));
  const face = [0, 120, 240].map((angle) => around(angle, 29, 53));
  const [top, right, left] = face;
  return {
    outlines: [text(rim)],
    facets: [
      { points: text([rim[0], rim[1], top]), tone: 3 },
      { points: text([rim[0], rim[5], top]), tone: 2 },
      { points: text([rim[1], right, top]), tone: 4 },
      { points: text([rim[5], left, top]), tone: 2 },
      { points: text([rim[1], rim[2], right]), tone: 5 },
      { points: text([rim[5], rim[4], left]), tone: 3 },
      { points: text([rim[2], rim[3], right]), tone: 5 },
      { points: text([rim[4], rim[3], left]), tone: 4 },
      { points: text([left, right, rim[3]]), tone: 4 },
      { points: text(face), tone: 1 },
    ],
    label: { x: 50, y: 52, size: 44 },
  };
}

/** Um d10 com o centro em `cx`, na escala `k`. */
function kite(cx: number, k: number, cy = 50) {
  const at = (points: Point[]) => text(points.map(([x, y]) => [cx + (x - 50) * k, cy + (y - 50) * k]));
  return {
    outlines: [
      at([
        [50, 3],
        [94, 42],
        [94, 58],
        [50, 97],
        [6, 58],
        [6, 42],
      ]),
    ],
    facets: [
      {
        points: at([
          [50, 3],
          [76, 56],
          [50, 70],
          [24, 56],
        ]),
        tone: 1 as const,
      },
      {
        points: at([
          [50, 3],
          [94, 42],
          [94, 58],
          [76, 56],
        ]),
        tone: 4 as const,
      },
      {
        points: at([
          [50, 3],
          [6, 42],
          [6, 58],
          [24, 56],
        ]),
        tone: 2 as const,
      },
      {
        points: at([
          [94, 58],
          [76, 56],
          [50, 70],
          [50, 97],
        ]),
        tone: 5 as const,
      },
      {
        points: at([
          [6, 58],
          [24, 56],
          [50, 70],
          [50, 97],
        ]),
        tone: 4 as const,
      },
    ],
  };
}

const front = kite(66, 0.68, 56);
const back = kite(32, 0.62, 40);

export const DIE_SHAPES: Record<number, DieShape> = {
  4: {
    outlines: ["47,5 5,80 66,95 95,68"],
    facets: [
      { points: "47,5 5,80 66,95", tone: 1 },
      { points: "47,5 66,95 95,68", tone: 4 },
    ],
    label: { x: 41, y: 67, size: 40 },
  },
  6: {
    outlines: ["26,6 95,6 95,72 74,95 5,95 5,28"],
    facets: [
      { points: "5,28 74,28 74,95 5,95", tone: 1 },
      { points: "5,28 26,6 95,6 74,28", tone: 2 },
      { points: "74,28 95,6 95,72 74,95", tone: 5 },
    ],
    label: { x: 39.5, y: 62, size: 52 },
  },
  8: {
    outlines: ["50,3 91,60 50,97 9,60"],
    facets: [
      { points: "50,3 91,60 9,60", tone: 1 },
      { points: "9,60 91,60 50,97", tone: 4 },
    ],
    label: { x: 50, y: 45, size: 42 },
  },
  10: { ...kite(50, 1), label: { x: 50, y: 47, size: 44 } },
  12: d12(),
  20: d20(),
  // O d100 é um par de d10: o das dezenas e o das unidades.
  100: { outlines: [...back.outlines, ...front.outlines], facets: [...back.facets, ...front.facets], label: { x: 50, y: 50, size: 40 } },
};

/** A forma de um dado qualquer: a do próprio, ou a do primeiro com faces que bastem (d3 → d4, d30 → d100). */
export function dieShapeOf(faces: number): number {
  return [4, 6, 8, 10, 12, 20].find((known) => faces <= known) ?? 100;
}

/** O dado que representa uma fórmula: o de mais faces ("1d8+2d6+3" → 8). `null` sem dado nenhum. */
export function mainDie(expr: string): number | null {
  const faces = [...expr.matchAll(/d\s*(\d+|%|F)/gi)].map((m) => (m[1] === "%" ? 100 : /f/i.test(m[1]) ? 6 : Number(m[1])));
  return faces.length ? Math.max(...faces) : null;
}
