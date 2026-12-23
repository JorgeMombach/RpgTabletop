// Símbolos do mapa de mundo (B-36, docs/design/mundo.md): montanhas, morros e lugares, no traço de mapa antigo. Tudo em
// Canvas 2D, a partir de uma semente por símbolo: nenhum monte e nenhuma vila sai igual ao vizinho, e o mesmo sai igual
// em todo zoom.
(function (root) {
  "use strict";

  /** Sorteio curto por símbolo. */
  function wobble(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let mixed = Math.imul(state ^ (state >>> 15), state | 1);
      mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Linha quebrada à mão: parte cada trecho ao meio e o empurra de lado, cada vez menos. */
  function ragged(next, corners, rough, levels) {
    let points = corners;
    let push = rough;
    for (let level = 0; level < levels; level++) {
      const finer = [points[0]];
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
  function pen(context, points, from, middle, to) {
    const left = [];
    const right = [];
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

  const outline = (context, points) => {
    context.beginPath();
    points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
    context.closePath();
  };

  // --- montanhas

  /**
   * Um maciço: contorno torto com ombro, crista que desce serpenteando e se ramifica em esporões, face da sombra com
   * hachura fina que acompanha a encosta, e o pé que some no chão.
   */
  function drawPeak(context, glyph, palette, colored) {
    const next = wobble(glyph.seed);
    const { x, y, size } = glyph;
    const height = size * (0.82 + next() * 0.42);
    const left = size * (0.72 + next() * 0.3);
    const right = size * (0.72 + next() * 0.34);
    const top = [x + (next() - 0.5) * size * 0.24, y - height];
    // ombro: um segundo cume mais baixo, de um lado só
    const shoulder = next();
    const side = (reach, sign, bump) => [
      top,
      [top[0] + sign * reach * (bump ? 0.2 : 0.17), y - height * (bump ? 0.66 : 0.72)],
      ...(bump ? [[top[0] + sign * reach * 0.37, y - height * (0.68 + next() * 0.1)]] : []),
      [top[0] + sign * reach * (bump ? 0.58 : 0.45), y - height * (0.33 + next() * 0.08)],
      [x + sign * reach, y + height * 0.02 * next()],
    ];
    const west = ragged(next, side(left, -1, shoulder < 0.34), 0.34, 3);
    const east = ragged(next, side(right, 1, shoulder > 0.66), 0.34, 3);
    const sway = size * 0.085;
    const spine = ragged(
      next,
      [top, [top[0] + sway * (0.6 + next()), y - height * 0.76], [top[0] - sway * (0.3 + next()), y - height * 0.52], [top[0] + sway * (0.9 + next()), y - height * 0.27], [top[0] - sway * next(), y]],
      0.3,
      2,
    );
    const spineAt = (t) => spine[Math.min(spine.length - 1, Math.round(t * (spine.length - 1)))];
    const fade = (color, from = 0.5) => {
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
    const spurs = [];
    for (const t of [0.24, 0.46, 0.68]) {
      const [sx, sy] = spineAt(t + (next() - 0.5) * 0.08);
      const drop = height * (0.3 + next() * 0.16);
      const west2 = ragged(next, [[sx, sy], [sx - left * (0.12 + t * 0.16), sy + drop * 0.45], [sx - left * (0.22 + t * 0.42), sy + drop]], 0.4, 2);
      outline(context, [...west2, [sx - left * 0.04, sy + drop * 1.05]]);
      context.globalAlpha = colored ? 0.42 : 0.34;
      context.fillStyle = fade(palette.rockShade, 0.6);
      context.fill();
      const east2 = ragged(next, [[sx, sy + height * 0.06], [sx + right * (0.14 + t * 0.14), sy + drop * 0.5], [sx + right * (0.2 + t * 0.4), sy + drop * 1.05]], 0.4, 2);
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
      const teeth = [];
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
  function drawHill(context, glyph, palette) {
    const next = wobble(glyph.seed);
    const { x, y, size } = glyph;
    const height = size * (0.34 + next() * 0.2);
    const lean = (next() - 0.5) * size * 0.3;
    const back = [];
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

  // --- lugares: 1 = a altura de uma casinha; a origem é o chão, no meio

  function placeKit(context, colors, next) {
    const paint = (points, fill) => {
      outline(context, points);
      context.fillStyle = fill;
      context.fill();
      context.stroke();
    };
    const line = (...points) => {
      context.beginPath();
      points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
      context.stroke();
    };
    const thin = (draw) => {
      context.save();
      context.lineWidth = 0.045;
      context.globalAlpha *= 0.7;
      draw();
      context.restore();
    };
    /** Casa de três quartos: a frente com a empena, a parede do lado na sombra e a água do telhado com fiadas. */
    const house = (x, y, { w = 0.62, h = 0.46, d = 0.85, pitch = 0.62, roof = colors.roof, tall = 0 } = {}) => {
      const eave = y - h - tall;
      const apex = eave - w * pitch;
      const rise = d * 0.1;
      paint([[x + w, y], [x + w + d, y - rise], [x + w + d, eave - rise], [x + w, eave]], colors.wallShade);
      paint([[x, y], [x + w, y], [x + w, eave], [x + w / 2, apex], [x, eave]], colors.wall);
      paint([[x + w / 2, apex - 0.05], [x + w / 2 + d, apex - rise - 0.05], [x + w + d + 0.1, eave - rise + 0.09], [x + w + 0.09, eave + 0.09]], roof);
      thin(() => {
        for (const t of [0.36, 0.68]) line([x + w / 2 + (w / 2 + 0.05) * t, apex + (eave - apex) * t], [x + w / 2 + (w / 2 + 0.05) * t + d, apex + (eave - apex) * t - rise]);
      });
      context.save();
      context.lineWidth *= 1.7;
      line([x - 0.09, eave + 0.09], [x + w / 2, apex - 0.04]);
      context.restore();
      context.fillStyle = colors.ink;
      context.fillRect(x + w * 0.36, y - h * 0.56, w * 0.28, h * 0.56);
      context.fillRect(x + w + d * 0.42, y - rise - h * 0.68, d * 0.18, h * 0.26);
    };
    /** Torre redonda, com a sombra à direita; telhado em cone ou ameias. */
    const tower = (x, y, w, h, { top = "cone", roof = colors.roof, cap = 1.45 } = {}) => {
      const half = w / 2;
      const bow = w * 0.13;
      const barrel = (from, to, fill) => {
        context.beginPath();
        context.moveTo(x + from, y - h);
        context.lineTo(x + from, y);
        context.quadraticCurveTo(x + (from + to) / 2, y + bow, x + to, y);
        context.lineTo(x + to, y - h);
        context.closePath();
        context.fillStyle = fill;
        context.fill();
      };
      barrel(-half, half, colors.stone);
      barrel(half * 0.15, half, colors.stoneShade);
      barrel(-half, half, "rgba(0,0,0,0)");
      context.stroke();
      context.fillStyle = colors.ink;
      context.fillRect(x - half * 0.42, y - h * 0.7, w * 0.13, h * 0.16);
      if (top === "cone") {
        const over = half * 1.32;
        const peak = y - h - w * cap;
        const cone = (from, fill) => {
          context.beginPath();
          context.moveTo(x, peak);
          context.lineTo(x + from, y - h);
          context.quadraticCurveTo(x + (from + over) / 2, y - h + bow * 1.8, x + over, y - h);
          context.closePath();
          context.fillStyle = fill;
          context.fill();
        };
        cone(-over, roof);
        cone(over * 0.12, colors.roofShade);
        cone(-over, "rgba(0,0,0,0)");
        context.stroke();
      } else {
        const over = half * 1.22;
        const step = (over * 2) / 5;
        const rim = [[x - over, y - h + 0.16], [x - over, y - h - 0.24]];
        for (let k = 0; k < 5; k++) {
          const at = x - over + k * step;
          const crest = y - h - (k % 2 ? 0.08 : 0.24);
          rim.push([at, crest], [at + step, crest]);
        }
        rim.push([x + over, y - h + 0.16]);
        paint(rim, colors.stone);
      }
    };
    /** Muralha vista de fora, curvada para quem olha, com ameias, pedras soltas e portão. */
    const wall = (from, to, y, h, bulge, gate) => {
      const at = (t) => [from + (to - from) * t, y + bulge * 4 * t * (1 - t)];
      const base = [];
      const crest = [];
      const count = Math.round((to - from) / 0.24) | 1;
      for (let k = 0; k <= count; k++) base.push(at(k / count));
      for (let k = 0; k < count; k++) {
        const lift = h + (k % 2 ? 0 : 0.17);
        const [ax, ay] = at(k / count);
        const [bx, by] = at((k + 1) / count);
        crest.push([ax, ay - lift], [bx, by - lift]);
      }
      paint([...base.reverse(), ...crest], colors.stone);
      thin(() => {
        for (let k = 0; k < (to - from) * 3; k++) {
          const [px, py] = at(0.05 + next() * 0.9);
          const up = h * (0.18 + next() * 0.6);
          line([px, py - up], [px + 0.2, py - up + 0.01]);
        }
      });
      if (!gate) return;
      const [gx, gy] = at(0.5);
      context.beginPath();
      context.moveTo(gx - 0.24, gy + 0.02);
      context.lineTo(gx - 0.24, gy - 0.34);
      context.arc(gx, gy - 0.34, 0.24, Math.PI, 0);
      context.lineTo(gx + 0.24, gy + 0.02);
      context.closePath();
      context.fillStyle = colors.ink;
      context.fill();
    };
    const flag = (x, y, h) => {
      line([x, y], [x, y - h]);
      paint([[x, y - h], [x + 0.55, y - h + 0.13], [x, y - h + 0.3]], colors.flag);
    };
    const tree = (x, y, r) => {
      line([x, y], [x, y - r]);
      context.beginPath();
      context.arc(x, y - r * 1.7, r, 0, 7);
      context.fillStyle = colors.leaf;
      context.fill();
      context.stroke();
    };
    const boat = (x, y, s) => {
      paint([[x - 0.75 * s, y - 0.22 * s], [x + 0.8 * s, y - 0.26 * s], [x + 0.5 * s, y + 0.12 * s], [x - 0.5 * s, y + 0.12 * s]], colors.wood);
      line([x, y - 0.2 * s], [x, y - 1.6 * s]);
      context.beginPath();
      context.moveTo(x + 0.06 * s, y - 1.5 * s);
      context.quadraticCurveTo(x + 0.95 * s, y - 0.95 * s, x + 0.62 * s, y - 0.4 * s);
      context.lineTo(x + 0.06 * s, y - 0.4 * s);
      context.closePath();
      context.fillStyle = colors.wall;
      context.fill();
      context.stroke();
    };
    return { paint, line, thin, house, tower, wall, flag, tree, boat };
  }

  /** Cada lugar, do fundo para a frente. */
  const PLACES = {
    city: (kit, next) => {
      const turned = next() < 0.5;
      kit.house(-2.35, -0.5, { tall: 0.2 });
      kit.house(1.0, -0.55, { tall: 0.25, d: 0.95 });
      kit.tower(turned ? 0.75 : -0.75, -0.55, 0.62, 2.3, { cap: 1.7 });
      kit.tower(turned ? -0.1 : 0.12, -0.6, 0.95, 2.75, { top: "crenel" });
      kit.flag(turned ? -0.1 : 0.12, -3.5, 0.95);
      kit.house(-1.6, -0.15, { d: 0.8 });
      kit.house(-0.45, -0.05, { w: 0.7, d: 0.8 });
      kit.house(1.0, -0.1, { d: 0.75 });
      kit.wall(-2.7, 2.7, 0, 0.72, 0.42, true);
      kit.tower(-2.7, 0.06, 0.72, 1.25, { cap: 1.2 });
      kit.tower(2.7, 0.06, 0.72, 1.25, { cap: 1.2 });
      kit.tower(-0.72, 0.46, 0.5, 1.15, { cap: 1.2 });
      kit.tower(0.72, 0.46, 0.5, 1.15, { cap: 1.2 });
    },
    town: (kit, next) => {
      const shift = next() * 0.3;
      kit.house(-1.75, -0.5);
      kit.house(0.95, -0.52, { d: 0.75 });
      kit.house(-0.45, -0.28, { w: 0.74, h: 0.72, d: 1.15, pitch: 0.75 });
      kit.tower(-0.62, -0.2, 0.52, 1.55, { cap: 2.1 });
      kit.house(-2.0 + shift, 0.18, { d: 0.8 });
      kit.house(0.9 + shift, 0.14, { d: 0.9 });
      kit.house(-0.42, 0.42, { d: 0.72, h: 0.42 });
      kit.tree(2.55, 0.05, 0.26);
    },
    village: (kit, next) => {
      kit.house(-0.3, -0.42, { d: 0.75 });
      kit.tree(-1.35, -0.2, 0.3);
      kit.house(-1.3 + next() * 0.2, 0.2, { d: 0.8 });
      kit.house(0.42, 0.26, { d: 0.7, h: 0.4 });
    },
    port: (kit) => {
      kit.house(-2.1, -0.35, { d: 0.9 });
      kit.house(-0.5, -0.45, { tall: 0.3, d: 0.9 });
      kit.house(-1.4, 0.12, { d: 0.8 });
      kit.tower(0.98, -0.1, 0.46, 1.75, { cap: 1.1 });
      kit.line([0.1, 0.38], [2.4, 0.3]);
      kit.line([0.1, 0.5], [2.4, 0.42]);
      for (const x of [0.5, 1.1, 1.7, 2.3]) kit.line([x, 0.34], [x, 0.68]);
      kit.boat(2.35, 0.2, 0.85);
    },
    fortress: (kit) => {
      kit.paint([[-2.1, 0.5], [-1.75, -0.35], [-1.1, -0.6], [1.2, -0.62], [1.8, -0.25], [2.2, 0.5]], kit.colors.stoneShade);
      kit.thin(() => {
        for (const [x, y] of [[-1.5, 0], [-0.7, 0.1], [0.3, 0.05], [1.2, 0]]) kit.line([x, y - 0.3], [x - 0.15, y + 0.3]);
      });
      kit.tower(0, -0.6, 1.1, 2.1, { top: "crenel" });
      kit.flag(0, -2.95, 0.9);
      kit.tower(-1.25, -0.45, 0.7, 1.5, { top: "crenel" });
      kit.tower(1.25, -0.45, 0.7, 1.5, { top: "crenel" });
      kit.wall(-1.25, 1.25, -0.42, 0.7, 0.18, true);
    },
    tower: (kit) => {
      kit.paint([[-1, 0.35], [-0.6, -0.1], [0.6, -0.12], [1.05, 0.35]], kit.colors.stoneShade);
      kit.tower(0, 0, 0.72, 2.3, { cap: 1.5 });
      kit.tower(0.52, 0.05, 0.36, 1.15, { cap: 1.4 });
    },
    ruins: (kit) => {
      kit.paint([[-1.5, 0], [-1.5, -1.5], [-1.25, -1.35], [-1.1, -1.7], [-0.85, -1.2], [-0.6, -1.25], [-0.5, -0.7], [-0.5, 0]], kit.colors.stone);
      kit.paint([[-1.2, 0], [-1.2, -0.6], [-1.0, -0.8], [-0.8, -0.6], [-0.8, 0]], kit.colors.ink);
      for (const [x, h] of [[0.05, 1.25], [0.6, 0.6], [1.2, 1.5]]) {
        kit.paint([[x - 0.15, 0.1], [x - 0.15, -h], [x, -h - 0.12], [x + 0.15, -h + 0.08], [x + 0.15, 0.1]], kit.colors.stone);
        kit.paint([[x - 0.26, 0.22], [x - 0.26, 0.08], [x + 0.26, 0.08], [x + 0.26, 0.22]], kit.colors.stoneShade);
      }
      kit.paint([[-0.35, 0.45], [-0.3, 0.2], [0.4, 0.28], [0.45, 0.5]], kit.colors.stoneShade);
    },
    temple: (kit) => {
      kit.paint([[-1.55, 0.35], [-1.55, 0.18], [1.55, 0.18], [1.55, 0.35]], kit.colors.stoneShade);
      kit.paint([[-1.35, 0.18], [-1.35, 0.02], [1.35, 0.02], [1.35, 0.18]], kit.colors.stone);
      kit.paint([[-1.1, 0.02], [-1.1, -1.1], [1.1, -1.1], [1.1, 0.02]], kit.colors.ink);
      for (const x of [-1.05, -0.35, 0.35, 1.05]) kit.paint([[x - 0.14, 0.02], [x - 0.12, -1.1], [x + 0.12, -1.1], [x + 0.14, 0.02]], kit.colors.stone);
      kit.paint([[-1.45, -1.1], [-1.45, -1.3], [1.45, -1.3], [1.45, -1.1]], kit.colors.stone);
      kit.paint([[-1.5, -1.3], [0, -2.05], [1.5, -1.3]], kit.colors.roof);
      kit.paint([[-0.95, -1.38], [0, -1.86], [0.95, -1.38]], kit.colors.stone);
    },
    camp: (kit) => {
      const tent = (x, y, s) => {
        kit.paint([[x, y - s * 1.15], [x + s * 1.35, y - s * 0.95], [x + s * 1.75, y - 0.06], [x + s * 0.75, y]], kit.colors.roof);
        kit.paint([[x - s * 0.75, y], [x, y - s * 1.15], [x + s * 0.75, y]], kit.colors.wall);
        kit.paint([[x - s * 0.22, y], [x, y - s * 0.8], [x + s * 0.22, y]], kit.colors.ink);
      };
      tent(-1.15, -0.35, 0.8);
      tent(0.75, -0.1, 0.95);
      kit.line([-0.75, 0.4], [-0.2, 0.22]);
      kit.line([-0.75, 0.22], [-0.2, 0.4]);
      kit.paint([[-0.68, 0.24], [-0.6, -0.12], [-0.46, 0.02], [-0.36, -0.28], [-0.24, 0.24]], kit.colors.flag);
    },
    mine: (kit) => {
      kit.paint([[-1.9, 0.3], [-1.45, -0.7], [-0.75, -1.05], [-0.3, -1.6], [0.45, -1.25], [0.9, -0.75], [1.5, -0.5], [1.95, 0.3]], kit.colors.stoneShade);
      kit.paint([[-0.55, 0.3], [-0.5, -0.62], [0.5, -0.62], [0.55, 0.3]], kit.colors.ink);
      kit.paint([[-0.72, 0.32], [-0.62, -0.7], [-0.44, -0.7], [-0.5, 0.32]], kit.colors.wood);
      kit.paint([[0.5, 0.32], [0.44, -0.7], [0.62, -0.7], [0.72, 0.32]], kit.colors.wood);
      kit.paint([[-0.85, -0.62], [-0.85, -0.84], [0.85, -0.84], [0.85, -0.62]], kit.colors.wood);
      kit.line([-0.25, 0.3], [-0.5, 0.75]);
      kit.line([0.2, 0.3], [0.2, 0.75]);
    },
  };

  /** Desenha um lugar com o pé em (x, y); `unit` = tamanho de uma casinha, na medida do contexto. */
  function drawPlace(context, place, palette, unit) {
    const next = wobble(Math.round(place.seed ?? 1));
    context.save();
    context.translate(place.x, place.y);
    context.scale(unit, unit);
    // clareira: o chão some um pouco em volta, para o lugar não brigar com a mata
    const ground = context.createRadialGradient(0, -0.3, 0.4, 0, -0.3, 3);
    ground.addColorStop(0, palette.clearing);
    ground.addColorStop(1, palette.clearing.replace(/[\d.]+\)$/, "0)"));
    context.fillStyle = ground;
    context.scale(1, 0.62);
    context.fillRect(-3.2, -3.4, 6.4, 6.4);
    context.scale(1, 1 / 0.62);
    context.strokeStyle = palette.places.ink;
    context.lineWidth = 0.085;
    context.lineJoin = context.lineCap = "round";
    PLACES[place.symbol]({ ...placeKit(context, palette.places, next), colors: palette.places }, next);
    context.restore();
  }

  root.MUNDO_SIMBOLOS = { PLACES: Object.keys(PLACES), drawPeak, drawHill, drawPlace, wobble };
})(globalThis);
