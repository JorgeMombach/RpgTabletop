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

  // --- lugares, como as vistinhas gravadas dos mapas antigos: traço de pena, sombra em riscos, cor de aguada.
  // A luz vem da esquerda, como nas montanhas. 1 = a altura de uma casa; a origem é o chão, no meio.

  /** `pixel` = um pixel da tela, na medida do desenho: o traço não fica mais fino que ele nem os riscos mais juntos. */
  function engraver(context, colors, next, pixel) {
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const shaky = (amount) => (next() - 0.5) * amount;
    /** Risco de pena: começa cheio, termina fino e passa um tico do ponto. */
    const stroke = (points, weight = 1, alpha = 1) => {
      const wide = Math.max(pixel * 0.9, 0.048) * weight;
      const line = points.length > 2 ? points : ragged(next, points, 0.045, 2);
      context.globalAlpha = alpha;
      context.fillStyle = colors.ink;
      pen(context, line, wide * 0.8, wide * (0.95 + next() * 0.4), wide * 0.5);
      context.globalAlpha = 1;
    };
    const edges = (points, weight, open) => {
      for (let i = open ? 1 : 0; i < points.length; i++) stroke([points[(i || points.length) - 1], points[i]], weight);
    };
    /** Cor de aguada em cima do papel: cobre o que está atrás, mais rala em cima. */
    const wash = (points, color, strength = 1) => {
      outline(context, points);
      context.fillStyle = colors.paper;
      context.fill();
      const ys = points.map((point) => point[1]);
      const gradient = context.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys) + 0.01);
      const tone = 0.5 + next() * 0.36;
      const veil = (alpha) => `${color}${Math.round(Math.min(1, alpha) * 255).toString(16).padStart(2, "0")}`;
      gradient.addColorStop(0, veil(tone * 0.72 * strength));
      gradient.addColorStop(1, veil(tone * strength));
      context.fillStyle = gradient;
      context.fill();
    };
    /** Riscos paralelos a `from`→`to`, andando até `end`: quatro cantos de uma face. */
    const hatch = ([a, b, c, d], gap, alpha = 0.75, reach = 1) => {
      const span = Math.hypot(d[0] - a[0], d[1] - a[1]);
      const count = Math.max(1, Math.floor(span / Math.max(gap, pixel * 2.1)));
      for (let k = 0; k < count; k++) {
        const t = (k + 0.6 + shaky(0.3)) / count;
        const from = mix(a, d, t);
        const to = mix(b, c, t);
        stroke([from, mix(from, to, reach * (0.8 + next() * 0.2))], 0.62, alpha);
      }
    };
    /** Face na sombra: aguada escura e riscos. */
    const shaded = (points, color, gap = 0.11) => {
      wash(points, color);
      outline(context, points);
      context.fillStyle = colors.shade;
      context.fill();
      if (points.length === 4) hatch(points, gap);
    };
    const slit = (x, y, w, h) => {
      context.fillStyle = colors.ink;
      context.globalAlpha = 0.85;
      context.fillRect(x - w / 2, y - h, w, h);
      context.globalAlpha = 1;
    };
    /** Sombra no chão e capim: prende o desenho no papel. */
    const ground = (from, to, y, count = 7) => {
      for (let k = 0; k < count; k++) {
        const x = from + (to - from) * next();
        const length = 0.25 + next() * 0.5;
        const at = y + shaky(0.24);
        stroke([[x, at], [x + length, at + shaky(0.05)]], 0.6, 0.55);
      }
    };

    /** Casa comprida: parede e telhado na luz, empena da direita na sombra. */
    const house = (x, y, { long = 0.72, deep = 0.42, h = 0.3, rise = 0.36, roof = colors.roof } = {}) => {
      const lift = deep * 0.32;
      const eave = y - h;
      const ridge = eave - lift / 2 - rise;
      const right = x + long;
      const gable = [[right, y], [right, eave], [right + deep / 2, ridge], [right + deep, eave - lift], [right + deep, y - lift]];
      shaded(gable, colors.wall);
      hatch([gable[1], gable[0], gable[4], gable[3]], 0.1);
      edges(gable, 0.8);
      const front = [[x, y], [x, eave], [right, eave], [right, y]];
      wash(front, colors.wall, 0.8);
      edges(front, 0.8);
      const slope = [[x - 0.04, eave + 0.03], [x + deep / 2, ridge], [right + deep / 2, ridge], [right + 0.02, eave + 0.03]];
      wash(slope, roof);
      hatch([slope[1], slope[0], slope[3], slope[2]], 0.17, 0.42, 0.75);
      edges(slope, 1);
      slit(x + long * (0.25 + next() * 0.12), y, 0.1, h * 0.62);
      if (long > 0.6) slit(x + long * 0.72, y - h * 0.34, 0.08, h * 0.3);
    };
    /** Torre quadrada com agulha; `cross` põe a cruz. */
    const spire = (x, y, w, h, point, cross) => {
      const half = w * 0.58;
      const top = y - h;
      wash([[x - half, y], [x - half, top], [x + w * 0.1, top + 0.05], [x + w * 0.1, y + 0.05]], colors.stone, 0.8);
      const dark = [[x + w * 0.1, top + 0.05], [x + w * 0.1, y + 0.05], [x + half, y], [x + half, top]];
      shaded(dark, colors.stone, 0.09);
      edges([[x - half, y], [x - half, top]], 0.9, true);
      edges([[x + half, y], [x + half, top]], 1.1, true);
      stroke([[x + w * 0.1, top], [x + w * 0.1, y]], 0.6, 0.7);
      const tip = [x + shaky(0.03), top - point];
      const over = half * 1.14;
      wash([[x - over, top + 0.03], tip, [x + w * 0.1, top + 0.09]], colors.roof);
      shaded([[x + w * 0.1, top + 0.09], tip, [x + over, top + 0.03]], colors.roof);
      hatch([[x + w * 0.1, top + 0.09], tip, tip, [x + over, top + 0.03]], 0.08, 0.7, 0.8);
      edges([[x - over, top + 0.03], tip, [x + over, top + 0.03], [x + w * 0.1, top + 0.09], [x - over, top + 0.03]], 1, true);
      slit(x - w * 0.2, top + h * 0.34, w * 0.18, Math.min(0.24, h * 0.2));
      if (!cross) return;
      stroke([tip, [tip[0], tip[1] - 0.36]], 0.8);
      stroke([[tip[0] - 0.11, tip[1] - 0.22], [tip[0] + 0.11, tip[1] - 0.22]], 0.8);
    };
    const crenels = (x, y, half) => {
      const count = Math.max(3, Math.min(5, Math.round((half * 2) / Math.max(0.2, pixel * 2.4)))) | 1;
      const step = (half * 2) / count;
      const rim = [[x - half, y + 0.16], [x - half, y - 0.14]];
      for (let k = 0; k < count; k++) {
        const at = x - half + k * step;
        const crest = y - (k % 2 ? 0 : 0.14);
        rim.push([at, crest], [at + step, crest]);
      }
      rim.push([x + half, y + 0.16]);
      wash(rim, colors.stone, 0.8);
      edges(rim, 0.8);
    };
    /** Torre redonda: os riscos se apertam para a direita. */
    const round = (x, y, w, h, top = "crenel", point = 0.8) => {
      const half = w / 2;
      const body = [[x - half, y - h], [x - half, y], [x, y + w * 0.12], [x + half, y], [x + half, y - h]];
      wash(body, colors.stone, 0.85);
      outline(context, [[x + half * 0.2, y - h], [x + half * 0.2, y + w * 0.1], [x + half, y], [x + half, y - h]]);
      context.fillStyle = colors.shade;
      context.fill();
      const lines = Math.max(2, Math.floor((half * 0.9) / Math.max(0.07, pixel * 2)));
      for (let k = 0; k < lines; k++) {
        const at = x + half * (0.95 - 0.9 * ((k + 0.3) / lines) ** 1.3);
        stroke([[at, y - h + 0.08], [at, y - h * (0.05 + next() * 0.2)]], 0.6, 0.8 - (k / lines) * 0.4);
      }
      edges(body, 0.95, true);
      slit(x - half * 0.3, y - h * 0.56, 0.08, 0.2);
      if (top === "crenel") return crenels(x, y - h, half * 1.2);
      const over = half * 1.25;
      const tip = [x, y - h - point];
      const base = y - h;
      wash([[x - over, base], tip, [x + over, base], [x, base + w * 0.16]], colors.roof);
      outline(context, [[x + half * 0.15, base + w * 0.14], tip, [x + over, base]]);
      context.fillStyle = colors.shade;
      context.fill();
      hatch([tip, [x + half * 0.2, base + w * 0.12], [x + over, base], tip], 0.07, 0.7);
      edges([[x - over, base], tip, [x + over, base], [x, base + w * 0.16], [x - over, base]], 0.95, true);
    };
    /** Muro com ameias e pedras soltas, barriga para quem olha. */
    const wall = (from, to, y, h, bulge, gate) => {
      const at = (t) => [from + (to - from) * t, y + bulge * 4 * t * (1 - t)];
      const count = Math.max(5, Math.floor((to - from) / Math.max(0.2, pixel * 2.6))) | 1;
      const foot = [];
      const crest = [];
      for (let k = 0; k <= count; k++) foot.push(at(k / count));
      for (let k = 0; k < count; k++) {
        const lift = h + (k % 2 ? 0 : 0.13);
        const [ax, ay] = at(k / count);
        const [bx, by] = at((k + 1) / count);
        crest.push([ax, ay - lift], [bx, by - lift]);
      }
      wash([...foot.slice().reverse(), ...crest], colors.stone, 0.85);
      // o lado direito vira para longe da luz
      hatch([[at(0.6)[0], at(0.6)[1] - h], at(0.6), at(1), [at(1)[0], at(1)[1] - h]], 0.13, 0.55, 0.9);
      for (let k = 0; k < (to - from) * 2.4; k++) {
        const [px, py] = at(0.04 + next() * 0.56);
        const up = h * (0.15 + next() * 0.65);
        stroke([[px, py - up], [px + 0.16, py - up]], 0.5, 0.55);
      }
      stroke(crest, 0.85);
      stroke(foot, 1.15);
      if (!gate) return;
      const [gx, gy] = at(0.5);
      context.beginPath();
      context.moveTo(gx - 0.17, gy + 0.02);
      context.lineTo(gx - 0.17, gy - h * 0.42);
      context.quadraticCurveTo(gx, gy - h * 0.95, gx + 0.17, gy - h * 0.42);
      context.lineTo(gx + 0.17, gy + 0.02);
      context.fillStyle = colors.ink;
      context.fill();
    };
    const pennant = (x, y, h) => {
      stroke([[x, y], [x, y - h]], 0.8);
      wash([[x, y - h], [x + 0.22, y - h + 0.02], [x + 0.46, y - h + 0.12], [x + 0.2, y - h + 0.17], [x, y - h + 0.23]], colors.flag);
      stroke([[x, y - h], [x + 0.22, y - h + 0.02], [x + 0.46, y - h + 0.12], [x + 0.2, y - h + 0.17], [x, y - h + 0.23]], 0.7);
    };
    /** Copa rabiscada, com a sombra riscada à direita. */
    const tree = (x, y, r) => {
      stroke([[x, y], [x, y - r]], 1);
      const lobes = 7 + Math.floor(next() * 3);
      const rim = Array.from({ length: lobes }, (_, k) => {
        const angle = ((k + shaky(0.3)) / lobes) * Math.PI * 2;
        return [x + Math.cos(angle) * r * 0.86, y - r * 1.7 + Math.sin(angle) * r * 0.92];
      });
      // cada gomo da copa é um arco para fora
      const crown = [];
      rim.forEach(([ax, ay], k) => {
        const [bx, by] = rim[(k + 1) % lobes];
        const out = 0.42 + next() * 0.14;
        for (let i = 0; i < 6; i++) {
          const t = i / 6;
          const bow = 4 * t * (1 - t) * out * r * 0.62;
          const mx = ax + (bx - ax) * t;
          const my = ay + (by - ay) * t;
          const far = Math.hypot(mx - x, my - (y - r * 1.7)) || 1;
          crown.push([mx + ((mx - x) / far) * bow, my + ((my - (y - r * 1.7)) / far) * bow]);
        }
      });
      crown.push(crown[0]);
      wash(crown, colors.leaf);
      stroke(crown, 0.85);
      hatch([[x + r * 0.15, y - r * 1.9], [x + r * 0.35, y - r * 0.95], [x + r * 0.75, y - r * 1.1], [x + r * 0.7, y - r * 2]], 0.09, 0.6);
    };
    /** Rocha: contorno quebrado, esporões, riscos encosta abaixo na direita, e o pé que some no papel. */
    const rock = (points, split, spurs = []) => {
      const line = ragged(next, points, 0.34, 3);
      const ys = points.map((point) => point[1]);
      const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
      const end = points[points.length - 1][0];
      const fade = (color, alpha) => {
        const gradient = context.createLinearGradient(0, top, 0, bottom);
        const tint = (value) => `${color}${Math.round(value * 255).toString(16).padStart(2, "0")}`;
        gradient.addColorStop(0, tint(alpha));
        gradient.addColorStop(0.5, tint(alpha));
        gradient.addColorStop(1, tint(0));
        return gradient;
      };
      context.save();
      outline(context, line);
      context.fillStyle = fade(colors.paper, 1);
      context.fill();
      context.fillStyle = fade(colors.rock, 0.75);
      context.fill();
      context.clip();
      // face da direita na sombra, com beirada torta
      outline(context, [...ragged(next, [[split, top - 0.1], [split + 0.16, (top + bottom) / 2], [split - 0.05, bottom]], 0.4, 3), [end, bottom], [end, top - 0.1]]);
      context.fillStyle = fade(colors.ink, 0.26);
      context.fill();
      const count = Math.floor((end - split) / Math.max(0.11, pixel * 2.2));
      for (let k = 0; k < count; k++) {
        const t = (k + next() * 0.7) / count;
        const x = split + (end - split) * t * 0.9;
        const from = top + (bottom - top) * (0.12 + next() * 0.3 + t * 0.35);
        const length = (bottom - top) * (0.2 + next() * 0.28);
        stroke(ragged(next, [[x, from], [x + length * 0.42, from + length]], 0.2, 2), 0.65, 0.75);
      }
      for (const spur of spurs) stroke(ragged(next, spur, 0.36, 3), 0.9, 0.85);
      context.restore();
      stroke(line, 1.2);
    };
    /** Navio de dois mastros, vela redonda enfunada. */
    const ship = (x, y, s) => {
      const at = (px, py) => [x + px * s, y + py * s];
      for (const [mast, h] of [[-0.3, 1.25], [0.28, 1.45]]) {
        stroke([at(mast, -0.15), at(mast, -h)], 0.9);
        const sail = [at(mast - 0.24, -h + 0.14), at(mast + 0.24, -h + 0.14), at(mast + 0.36, -h * 0.62), at(mast + 0.27, -0.36), at(mast - 0.2, -0.36), at(mast - 0.08, -h * 0.62)];
        wash(sail, colors.wall, 0.45);
        edges(sail, 0.8);
        hatch([at(mast + 0.12, -h + 0.18), at(mast + 0.12, -0.4), at(mast + 0.27, -0.4), at(mast + 0.24, -h + 0.18)], 0.08, 0.5);
      }
      const hull = [at(-0.85, -0.34), at(-0.5, -0.2), at(0.5, -0.2), at(0.95, -0.42), at(0.62, 0.12), at(-0.55, 0.12)];
      wash(hull, colors.wood);
      hatch([at(-0.72, -0.12), at(0.72, -0.12), at(0.6, 0.1), at(-0.56, 0.1)], 0.09, 0.65);
      edges(hull, 1);
    };
    const waves = (x, y, count) => {
      for (let k = 0; k < count; k++) {
        const wx = x + next() * 1.7;
        const wy = y + next() * 0.42;
        stroke([[wx, wy], [wx + 0.1, wy - 0.05], [wx + 0.2, wy], [wx + 0.3, wy - 0.05], [wx + 0.42, wy]], 0.6, 0.6);
      }
    };
    /** Casario: do fundo para a frente, cada casa um pouco fora do lugar. */
    const cluster = (rows) => {
      for (const [y, ...columns] of rows) {
        for (const x of columns) {
          const size = 0.88 + next() * 0.26;
          house(x + shaky(0.12), y + shaky(0.08), { long: 0.5 * size + next() * 0.16, deep: 0.36 * size, h: 0.27 * size, rise: 0.33 * size });
        }
      }
    };
    return { stroke, edges, wash, hatch, shaded, slit, ground, house, spire, round, wall, pennant, tree, rock, ship, waves, cluster, crenels, colors, next };
  }

  /** Cada lugar, do fundo para a frente. */
  const PLACES = {
    city: (kit) => {
      const side = kit.next() < 0.5 ? 1 : -1;
      kit.ground(1.6, 2.9, 0.35, 8);
      kit.wall(-2.35, 2.35, -0.95, 0.42, -0.24, false);
      kit.round(side * 1.35, -0.95, 0.42, 1.0, "cone", 0.75);
      kit.cluster([[-0.98, -1.75, -0.95, 0.75, 1.4]]);
      kit.round(side * 0.62, -0.85, 0.72, 1.75);
      kit.round(side * 0.62 + 0.38, -0.78, 0.34, 1.35, "cone", 0.7);
      kit.pennant(side * 0.62, -2.72, 0.7);
      kit.cluster([[-0.7, -2.05, -1.3, 1.2, 1.7]]);
      kit.house(-side * 0.6 - 0.2, -0.55, { long: 0.95, deep: 0.5, h: 0.52, rise: 0.5 });
      kit.spire(-side * 0.6 - 0.36, -0.52, 0.42, 1.25, 1.25, true);
      kit.cluster([
        [-0.4, -2.1, -1.4, 0.35, 1.05, 1.75],
        [-0.1, -1.75, -1.0, -0.25, 0.5, 1.2],
      ]);
      kit.wall(-2.45, 2.45, 0.02, 0.5, 0.4, true);
      for (const [x, y] of [[-2.45, 0.05], [2.45, 0.05], [-1.35, 0.36], [1.35, 0.36]]) kit.round(x, y, 0.44, 0.92, x * side > 2 ? "crenel" : "cone", 0.55);
      for (const x of [-0.36, 0.36]) kit.round(x, 0.46, 0.32, 0.85);
    },
    town: (kit) => {
      const side = kit.next() < 0.5 ? 1 : -1;
      kit.ground(1.2, 2.4, 0.25, 7);
      kit.tree(-2.15, -0.35, 0.24);
      kit.cluster([
        [-0.75, -1.2, 0.75],
        [-0.45, -1.8, 0.95, 1.5],
      ]);
      kit.house(-0.35, -0.3, { long: 0.95, deep: 0.5, h: 0.48, rise: 0.5 });
      kit.spire(side > 0 ? -0.5 : 0.62, -0.26, 0.42, 1.1, 1.3, true);
      kit.cluster([
        [-0.02, -1.95, -1.2, 0.95, 1.6],
        [0.32, -1.45, -0.65, 0.15, 0.95],
      ]);
      kit.tree(2.3, 0.15, 0.26);
    },
    village: (kit) => {
      kit.ground(0.7, 1.9, 0.25, 5);
      kit.tree(-1.3, -0.3, 0.28);
      kit.cluster([[-0.42, -0.75, 0.3]]);
      kit.tree(1.25, -0.2, 0.24);
      kit.cluster([[0.05, -1.25, 0.55]]);
      kit.cluster([[0.32, -0.45]]);
      // roça ao lado
      for (let k = 0; k < 4; k++) kit.stroke([[-2.1 + k * 0.17, 0.4], [-1.75 + k * 0.14, 0.05]], 0.6, 0.6);
    },
    port: (kit) => {
      kit.cluster([[-0.7, -1.9, -1.15, -0.4]]);
      kit.spire(-1.5, -0.42, 0.36, 0.85, 0.95, true);
      kit.cluster([
        [-0.35, -2.25, -1.2, -0.5],
        [0.02, -1.95, -1.2, -0.45],
      ]);
      kit.round(0.5, 0.02, 0.4, 1.5, "cone", 0.42);
      kit.stroke([[-2.3, 0.26], [-0.9, 0.3], [0.75, 0.22]], 1.2);
      kit.hatch([[-2.2, 0.28], [-2.2, 0.46], [0.7, 0.42], [0.7, 0.24]], 0.16, 0.7);
      kit.ship(1.95, 0.12, 0.92);
      const pier = [[0.1, 0.4], [0.2, 0.28], [1.5, 0.52], [1.4, 0.64]];
      kit.wash(pier, kit.colors.wood);
      kit.edges(pier, 0.9);
      for (const t of [0.3, 0.75, 1.2]) kit.stroke([[t, 0.48 + t * 0.12], [t, 0.72 + t * 0.12]], 1);
      kit.waves(1.1, 0.35, 6);
    },
    fortress: (kit) => {
      kit.rock([[-2.45, 0.62], [-2.0, 0.2], [-1.85, -0.25], [-1.4, -0.62], [0, -0.75], [1.35, -0.6], [1.7, -0.15], [1.95, 0.1], [2.5, 0.62]], 0.35, [[[-1.2, -0.4], [-1.32, -0.05], [-1.7, 0.4]], [[-0.4, -0.3], [-0.5, 0.05], [-0.85, 0.5]], [[0.4, -0.3], [0.5, 0.1], [0.3, 0.5]]]);
      kit.wall(-1.3, 1.3, -1.0, 0.4, -0.16, false);
      kit.round(0.15, -0.85, 0.85, 1.6);
      kit.round(-0.42, -0.8, 0.4, 1.15, "cone", 0.75);
      kit.pennant(0.15, -2.55, 0.75);
      kit.wall(-1.35, 1.35, -0.55, 0.52, 0.2, true);
      kit.round(-1.35, -0.5, 0.5, 1.0);
      kit.round(1.35, -0.5, 0.5, 1.0);
      kit.ground(1.7, 2.6, 0.5, 5);
    },
    tower: (kit) => {
      kit.rock([[-1.7, 0.55], [-1.15, 0.2], [-0.95, -0.12], [-0.45, -0.32], [0.5, -0.34], [0.95, -0.02], [1.1, 0.22], [1.75, 0.55]], 0.25, [[[-0.5, -0.1], [-0.55, 0.12], [-0.9, 0.42]], [[0.1, -0.02], [0.2, 0.2], [0.02, 0.48]]]);
      kit.round(0.42, -0.18, 0.36, 1.0, "cone", 0.6);
      kit.round(0, -0.15, 0.62, 2.1);
      kit.round(0.04, -2.3, 0.34, 0.35, "cone", 0.75);
      kit.slit(-0.06, -0.13, 0.16, 0.32);
      kit.ground(1.0, 1.9, 0.4, 4);
    },
    ruins: (kit) => {
      const { colors, next } = kit;
      kit.rock([[-2.15, 0.5], [-1.8, 0.12], [-1.0, -0.12], [0.6, -0.1], [1.7, 0.1], [2.2, 0.5]], 0.6);
      const block = (points) => {
        kit.wash(points, colors.stone, 1.1);
        kit.stroke([...points, points[0]], 1.05);
      };
      const courses = (left, right, top, bottom, count) => {
        for (let k = 0; k < count; k++) {
          const x = left + next() * Math.max(0.05, right - left - 0.2);
          const y = top + (bottom - top) * next();
          kit.stroke([[x, y], [x + 0.18, y]], 0.55, 0.65);
        }
      };
      // torre partida, com a parede de dentro na sombra
      const inside = [[-1.05, 0], [-1.05, -1.5], [-0.82, -1.72], [-0.62, -1.2], [-0.42, -1.05], [-0.38, 0]];
      kit.shaded(inside, colors.stone);
      kit.hatch([[-1.02, -1.4], [-1.02, -0.05], [-0.42, -0.05], [-0.45, -1.05]], 0.09, 0.8);
      kit.stroke(inside, 1);
      block([[-1.85, 0.08], [-1.85, -1.75], [-1.66, -1.62], [-1.52, -2.0], [-1.3, -1.55], [-1.12, -1.62], [-1.02, -1.05], [-0.88, -0.6], [-0.82, 0.08]]);
      courses(-1.8, -1.05, -1.3, -0.1, 9);
      kit.slit(-1.45, -0.85, 0.2, 0.44);
      // arco de pé, com o fecho caído
      block([[-0.05, 0.18], [-0.05, -1.05], [0.08, -1.45], [0.36, -1.74], [0.62, -1.78], [0.6, -1.5], [0.4, -1.4], [0.27, -1.15], [0.24, -0.95], [0.24, 0.18]]);
      kit.hatch([[0.12, -1.1], [0.12, 0.1], [0.22, 0.1], [0.22, -1.0]], 0.05, 0.75);
      block([[1.0, 0.18], [1.0, -1.3], [0.86, -1.52], [1.08, -1.62], [1.26, -1.2], [1.28, 0.18]]);
      kit.hatch([[1.14, -1.2], [1.14, 0.1], [1.26, 0.1], [1.26, -1.15]], 0.05, 0.75);
      block([[1.6, 0.22], [1.61, -0.62], [1.74, -0.76], [1.86, -0.58], [1.86, 0.22]]);
      kit.hatch([[1.74, -0.6], [1.74, 0.16], [1.85, 0.16], [1.85, -0.55]], 0.05, 0.75);
      for (const [x, y, w] of [[-0.45, 0.35, 0.34], [0.5, 0.4, 0.42], [0.75, 0.2, 0.24], [1.35, 0.46, 0.3], [-1.2, 0.42, 0.28]]) {
        const stone = [[x, y], [x + 0.04, y - 0.16], [x + w * 0.8, y - 0.2], [x + w, y - 0.03], [x + w * 0.9, y + 0.05]];
        kit.wash(stone, colors.stone, 1.1);
        kit.hatch([[x + w * 0.5, y - 0.16], [x + w * 0.5, y], [x + w * 0.9, y], [x + w * 0.85, y - 0.15]], 0.07, 0.75);
        kit.stroke([...stone, stone[0]], 0.9);
      }
    },
    temple: (kit) => {
      const { colors } = kit;
      kit.ground(1.5, 2.5, 0.35, 5);
      const side = [[0.95, 0.02], [0.95, -1.02], [1.75, -1.26], [1.75, -0.22]];
      kit.shaded(side, colors.stone, 0.1);
      kit.edges(side, 0.9);
      const slope = [[0.98, -1.2], [-0.2, -1.88], [0.6, -2.1], [1.85, -1.4]];
      kit.shaded(slope, colors.roof, 0.14);
      kit.edges(slope, 1);
      const cella = [[-1.25, 0.02], [-1.25, -1.02], [0.95, -1.02], [0.95, 0.02]];
      kit.wash(cella, colors.stone, 0.9);
      kit.hatch([[-1.2, -1.0], [-1.2, 0], [0.92, 0], [0.92, -1.0]], 0.085, 0.8);
      for (const x of [-1.2, -0.67, -0.14, 0.39, 0.92]) {
        const column = [[x - 0.11, 0.03], [x - 0.09, -1.02], [x + 0.09, -1.02], [x + 0.11, 0.03]];
        kit.wash(column, colors.wall, 0.5);
        kit.edges(column, 0.85);
        kit.stroke([[x + 0.05, -0.98], [x + 0.05, 0]], 0.5, 0.6);
      }
      const beam = [[-1.4, -1.02], [-1.4, -1.2], [1.1, -1.2], [1.1, -1.02]];
      kit.wash(beam, colors.stone, 0.7);
      kit.edges(beam, 0.9);
      const pediment = [[-1.45, -1.2], [-0.16, -1.9], [1.14, -1.2]];
      kit.wash(pediment, colors.stone, 0.7);
      kit.edges(pediment, 1.05);
      kit.hatch([[-0.1, -1.72], [0.05, -1.26], [0.85, -1.26], [0.1, -1.68]], 0.1, 0.55);
      for (let k = 0; k < 3; k++) {
        const y = 0.03 + k * 0.12;
        const step = [[-1.42 - k * 0.12, y + 0.12], [-1.42 - k * 0.12, y], [1.12 + k * 0.12, y], [1.12 + k * 0.12, y + 0.12]];
        kit.wash(step, colors.stone, 0.6);
        kit.edges(step, 0.8);
      }
    },
    camp: (kit) => {
      const { colors } = kit;
      const tent = (x, y, s) => {
        const at = (px, py) => [x + px * s, y + py * s];
        const cloth = [at(0, -1.05), at(1.0, -0.92), at(1.5, -0.06), at(0.62, 0.02)];
        kit.shaded(cloth, colors.roof, 0.13);
        kit.edges(cloth, 0.95);
        const front = [at(-0.66, 0), at(0, -1.05), at(0.62, 0.02)];
        kit.wash(front, colors.wall, 0.7);
        kit.edges(front, 1);
        const flap = [at(-0.16, 0), at(0, -0.78), at(0.2, 0)];
        kit.wash(flap, colors.ink);
        kit.stroke([at(0, -0.78), at(0.3, -0.1)], 0.7);
        kit.stroke([at(0, -1.0), at(0.03, -1.28)], 0.8);
        kit.stroke([at(-0.62, 0), at(-0.88, 0.06)], 0.6);
      };
      kit.ground(-1.2, 2.2, 0.35, 8);
      tent(-0.35, -0.5, 0.72);
      tent(-1.55, -0.1, 0.8);
      tent(0.7, 0, 0.95);
      kit.pennant(0.73, -1.2, 0.55);
      kit.stroke([[-0.5, 0.42], [-0.02, 0.24]], 1.3);
      kit.stroke([[-0.48, 0.24], [0, 0.42]], 1.3);
      const flame = [[-0.38, 0.27], [-0.34, 0.02], [-0.26, 0.1], [-0.2, -0.16], [-0.1, 0.08], [-0.1, 0.27]];
      kit.wash(flame, colors.flag);
      kit.stroke(flame, 0.8);
      kit.stroke([[-0.2, -0.24], [-0.1, -0.42], [-0.22, -0.62], [-0.08, -0.85]], 0.6, 0.6);
    },
    mine: (kit) => {
      const { colors } = kit;
      kit.rock([[-2.4, 0.4], [-1.75, -0.35], [-1.5, -0.95], [-1.15, -1.15], [-0.75, -1.85], [-0.45, -2.15], [-0.1, -1.7], [0.3, -1.5], [0.7, -0.95], [1.15, -0.75], [1.5, -0.2], [2.4, 0.4]], -0.2, [[[-0.45, -2.1], [-0.3, -1.6], [-0.5, -1.2], [-0.35, -0.7]], [[-0.45, -1.35], [-0.95, -0.95], [-1.15, -0.4], [-1.6, 0.15]], [[0.05, -1.1], [0.5, -0.75], [0.8, -0.2]]]);
      const mouth = [[-0.45, 0.34], [-0.38, -0.42], [0.38, -0.42], [0.45, 0.34]];
      kit.wash(mouth, colors.ink, 1.6);
      for (const [a, b] of [[[-0.55, 0.36], [-0.44, -0.48]], [[0.44, -0.48], [0.55, 0.36]]]) {
        const post = [[a[0] - 0.07, a[1]], [b[0] - 0.07, b[1]], [b[0] + 0.07, b[1]], [a[0] + 0.07, a[1]]];
        kit.wash(post, colors.wood);
        kit.edges(post, 0.9);
      }
      const lintel = [[-0.68, -0.42], [-0.66, -0.6], [0.66, -0.63], [0.68, -0.45]];
      kit.wash(lintel, colors.wood);
      kit.edges(lintel, 1);
      for (const x of [-0.18, 0.2]) kit.stroke([[x, 0.3], [x * 2.2 - 0.18, 0.82]], 0.9);
      for (let k = 0; k < 4; k++) kit.stroke([[-0.34 - k * 0.07, 0.42 + k * 0.12], [0.3 + k * 0.02, 0.42 + k * 0.12]], 0.7);
      const cart = [[0.75, 0.2], [0.85, 0.52], [1.35, 0.52], [1.45, 0.2]];
      kit.rock([[0.8, 0.22], [0.95, 0.02], [1.2, 0.0], [1.4, 0.22]], 1.1);
      kit.wash(cart, colors.wood);
      kit.hatch([[1.1, 0.22], [1.1, 0.5], [1.34, 0.5], [1.42, 0.22]], 0.08, 0.7);
      kit.edges(cart, 1);
      kit.ground(1.5, 2.4, 0.4, 4);
    },
  };

  /** Lugar pronto por símbolo, semente, estilo e tamanho: arrastar só cola a imagem de novo. */
  const engraved = new Map();
  /** Lugar pequeno sai um pouco maior, para não sumir com o mapa inteiro na tela. */
  const GROW = { village: 1.25, tower: 1.1, ruins: 1.12, camp: 1.2, mine: 1.08 };
  const REACH = { left: 3.2, right: 3.2, top: 3.9, bottom: 1.2 };

  /** Desenha um lugar com o pé em (x, y); `unit` = tamanho de uma casa, na medida do contexto. */
  function drawPlace(context, place, palette, unit) {
    const zoom = context.getTransform();
    const scale = Math.max(1, Math.round(unit * zoom.a * 4) / 4);
    const key = [place.symbol, place.seed, palette.places.ink, palette.places.roof, scale].join();
    let sheet = engraved.get(key);
    if (!sheet) {
      sheet = document.createElement("canvas");
      sheet.width = Math.ceil((REACH.left + REACH.right) * scale);
      sheet.height = Math.ceil((REACH.top + REACH.bottom) * scale);
      const drawing = sheet.getContext("2d");
      drawing.scale(scale, scale);
      drawing.translate(REACH.left, REACH.top);
      const next = wobble(Math.round(place.seed ?? 1));
      const grow = GROW[place.symbol] ?? 1;
      drawing.scale(grow, grow);
      PLACES[place.symbol](engraver(drawing, palette.places, next, 1 / scale / grow));
      if (engraved.size > 300) engraved.clear();
      engraved.set(key, sheet);
    }
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.drawImage(sheet, Math.round(place.x * zoom.a + zoom.e - REACH.left * scale), Math.round(place.y * zoom.d + zoom.f - REACH.top * scale));
    context.restore();
  }

  root.MUNDO_SIMBOLOS = { PLACES: Object.keys(PLACES), drawPeak, drawHill, drawPlace, wobble };
})(globalThis);
