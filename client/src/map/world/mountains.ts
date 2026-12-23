import type { WorldPalette } from "./palettes";
import { outline, pen, ragged, wobble, type Pencil, type Spot } from "./pen";
import type { WorldGlyph } from "./worldJobs";

// Montanhas e morros do mapa do mundo: a partir de uma semente cada, nenhum sai igual ao vizinho, e o mesmo sai igual em
// todo zoom. A luz vem da esquerda.

/**
 * Um maciço: contorno torto com ombro, crista que desce serpenteando e se ramifica em esporões, face da sombra com
 * hachura fina que acompanha a encosta, e o pé que some no chão.
 */
export function drawPeak(context: Pencil, glyph: WorldGlyph, palette: WorldPalette, colored: boolean) {
  const next = wobble(glyph.seed);
  const { x, y, size } = glyph;
  const height = size * (0.82 + next() * 0.42);
  const left = size * (0.72 + next() * 0.3);
  const right = size * (0.72 + next() * 0.34);
  const top: Spot = [x + (next() - 0.5) * size * 0.24, y - height];
  // ombro: um segundo cume mais baixo, de um lado só
  const shoulder = next();
  const side = (reach: number, sign: 1 | -1, bump: boolean): Spot[] => [
    top,
    [top[0] + sign * reach * (bump ? 0.2 : 0.17), y - height * (bump ? 0.66 : 0.72)],
    ...(bump ? [[top[0] + sign * reach * 0.37, y - height * (0.68 + next() * 0.1)] satisfies Spot] : []),
    [top[0] + sign * reach * (bump ? 0.58 : 0.45), y - height * (0.33 + next() * 0.08)],
    [x + sign * reach, y + height * 0.02 * next()],
  ];
  const west = ragged(next, side(left, -1, shoulder < 0.34), 0.34, 3);
  const east = ragged(next, side(right, 1, shoulder > 0.66), 0.34, 3);
  const sway = size * 0.085;
  const spine = ragged(
    next,
    [
      top,
      [top[0] + sway * (0.6 + next()), y - height * 0.76],
      [top[0] - sway * (0.3 + next()), y - height * 0.52],
      [top[0] + sway * (0.9 + next()), y - height * 0.27],
      [top[0] - sway * next(), y],
    ],
    0.3,
    2,
  );
  const spineAt = (t: number) => spine[Math.min(spine.length - 1, Math.round(t * (spine.length - 1)))];
  const fade = (color: string, from = 0.5) => {
    const gradient = context.createLinearGradient(0, y - height, 0, y);
    gradient.addColorStop(0, color);
    gradient.addColorStop(from, color);
    gradient.addColorStop(1, `${color}00`);
    return gradient;
  };
  const body = [...west.slice().reverse(), ...east.slice(1)];

  outline(context, body);
  context.fillStyle = fade(palette.rock, 0.45);
  context.fill();
  context.save();
  context.clip();

  outline(context, [...spine, ...east.slice().reverse()]);
  context.fillStyle = fade(palette.rockShade, 0.4);
  context.fill();
  // esporões: cada um joga uma sombra curta na face clara e pega um pouco de luz na escura
  const spurs: [Spot[], number][] = [];
  for (const t of [0.24, 0.46, 0.68]) {
    const [sx, sy] = spineAt(t + (next() - 0.5) * 0.08);
    const drop = height * (0.3 + next() * 0.16);
    const west2 = ragged(
      next,
      [
        [sx, sy],
        [sx - left * (0.12 + t * 0.16), sy + drop * 0.45],
        [sx - left * (0.22 + t * 0.42), sy + drop],
      ],
      0.4,
      2,
    );
    outline(context, [...west2, [sx - left * 0.04, sy + drop * 1.05]]);
    context.globalAlpha = colored ? 0.42 : 0.34;
    context.fillStyle = fade(palette.rockShade, 0.6);
    context.fill();
    const east2 = ragged(
      next,
      [
        [sx, sy + height * 0.06],
        [sx + right * (0.14 + t * 0.14), sy + drop * 0.5],
        [sx + right * (0.2 + t * 0.4), sy + drop * 1.05],
      ],
      0.4,
      2,
    );
    outline(context, [...east2, [sx + right * (0.34 + t * 0.4), sy + drop * 0.75]]);
    context.globalAlpha = colored ? 0.34 : 0.3;
    context.fillStyle = fade(palette.rock, 0.6);
    context.fill();
    context.globalAlpha = 1;
    spurs.push([west2, 0.5], [east2, 0.8]);
  }
  if (colored && glyph.cold) {
    // neve: desce mais pelas ravinas, com a parte da sombra azulada
    const line = y - height * (0.6 - next() * 0.08);
    const teeth: Spot[] = [];
    for (let k = 0; k <= 10; k++) teeth.push([x + left * 0.75 - ((left + right) * 0.75 * k) / 10, line + (k % 2 ? -1 : 1) * height * (0.04 + next() * 0.09)]);
    outline(context, [[x - left, y - height * 1.1], [x + right, y - height * 1.1], ...teeth]);
    context.fillStyle = palette.snow;
    context.fill();
    context.save();
    context.clip();
    outline(context, [...spine, ...east.slice().reverse()]);
    context.fillStyle = "#a9b6c4";
    context.fill();
    context.restore();
  }
  // hachura fina na sombra, no rumo da encosta
  context.strokeStyle = palette.stroke;
  context.lineCap = "round";
  const lines = colored ? 9 : 15;
  for (let k = 0; k < lines; k++) {
    const t = 0.06 + (k / lines) * 0.8;
    const [sx, sy] = spineAt(t);
    const startX = sx + size * (0.03 + next() * 0.05);
    const length = size * (0.13 + t * 0.26) * (0.6 + next() * 0.7);
    context.globalAlpha = (colored ? 0.5 : 0.72) * (1 - t * 0.45);
    context.lineWidth = size * (0.011 + next() * 0.008);
    context.beginPath();
    context.moveTo(startX, sy + size * 0.03);
    context.quadraticCurveTo(startX + length * 0.35, sy + length * 0.75, startX + length * (0.75 + next() * 0.2), sy + length * 1.2);
    context.stroke();
  }
  context.globalAlpha = 1;
  context.fillStyle = palette.stroke;
  for (const [line, strength] of spurs) pen(context, line, size * 0.022 * strength, size * 0.026 * strength, size * 0.004);
  pen(context, spine.slice(0, Math.ceil(spine.length * 0.8)), size * 0.03, size * 0.024, size * 0.004);
  context.restore();
  // contorno: leve do lado da luz, pesado do lado da sombra
  context.fillStyle = palette.stroke;
  pen(context, west, size * 0.03, size * 0.034, size * 0.006);
  pen(context, east, size * 0.036, size * 0.056, size * 0.01);
}

/** Morro: dorso baixo e torto, com uma sombra de lado e capim no pé. */
export function drawHill(context: Pencil, glyph: WorldGlyph, palette: WorldPalette) {
  const next = wobble(glyph.seed);
  const { x, y, size } = glyph;
  const height = size * (0.34 + next() * 0.2);
  const lean = (next() - 0.5) * size * 0.3;
  const back: Spot[] = [];
  for (let k = 0; k <= 12; k++) {
    const t = k / 12;
    const bow = 4 * t * (1 - t);
    back.push([x + size * (t - 0.5) * 1.3 + lean * bow, y - height * Math.sqrt(bow) * (0.93 + next() * 0.1)]);
  }
  outline(context, back);
  const gradient = context.createLinearGradient(x - size * 0.5, y - height, x + size * 0.55, y);
  gradient.addColorStop(0, `${palette.rock}d0`);
  gradient.addColorStop(0.55, `${palette.rock}70`);
  gradient.addColorStop(1, `${palette.rockShade}40`);
  context.fillStyle = gradient;
  context.fill();
  context.fillStyle = palette.stroke;
  pen(context, back, size * 0.008, size * 0.045, size * 0.012);
  context.strokeStyle = palette.stroke;
  context.lineWidth = size * 0.016;
  context.globalAlpha = 0.65;
  context.beginPath();
  for (let k = 0; k < 5; k++) {
    const [px, py] = back[7 + k];
    context.moveTo(px - size * 0.02, py + height * 0.14);
    context.quadraticCurveTo(px + size * 0.02, py + height * 0.3, px + size * 0.05, py + height * (0.34 + next() * 0.2));
  }
  context.stroke();
  context.globalAlpha = 1;
}
