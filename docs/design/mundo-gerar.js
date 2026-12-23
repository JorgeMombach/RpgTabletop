// Gerador de mundo (B-36, docs/design/mundo.md): protótipo da página de teste, no jeito do ADR-25, para passar ao
// `shared/` depois de aprovado. Função pura: mesma semente e mesmas opções, mesmo mundo, no Node e no navegador. Por
// isso nada de `Math.random` nem de função que pode diferir no último bit entre motores (`sin`, `cos`, `hypot`, `pow`,
// `exp`); só soma, produto, divisão e `Math.sqrt`.
//
// Medidas em pontos da grade do mundo (640 × 400). Ordem: contorno das terras → serras → altura → rios (descem sempre
// até o mar) → umidade e temperatura → biomas → lugares e nomes.
(function (root) {
  "use strict";

  const COLS = 640;
  const ROWS = 400;
  const SIZE = COLS * ROWS;

  const OPTIONS = {
    shape: ["continents", "single", "archipelago", "inland"],
    sea: ["low", "normal", "high"],
    mountains: ["low", "normal", "high"],
    climate: ["cold", "temperate", "hot"],
  };
  const DEFAULTS = { seed: 7, shape: "continents", sea: "normal", mountains: "normal", climate: "temperate" };

  /** Biomas, na ordem do número guardado em `world.biome`. */
  const BIOMES = ["sea", "ice", "tundra", "taiga", "forest", "grass", "savanna", "desert", "jungle", "swamp"];
  const BIOME = Object.fromEntries(BIOMES.map((name, index) => [name, index]));

  // --- sorteio e ruído (os mesmos de shared/src/sceneGen/random.ts e noise.ts)

  function createRandom(seed) {
    let state = seed >>> 0;
    const next = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let mixed = state;
      mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
      mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
    return {
      next,
      between: (min, max) => min + next() * (max - min),
      int: (min, max) => min + Math.floor(next() * (max - min + 1)),
      pick: (items) => items[Math.floor(next() * items.length)],
      chance: (probability) => next() < probability,
    };
  }

  function scramble(value) {
    let mixed = value >>> 0;
    mixed = Math.imul(mixed ^ (mixed >>> 16), 0x85ebca6b);
    mixed = Math.imul(mixed ^ (mixed >>> 13), 0xc2b2ae35);
    return (mixed ^ (mixed >>> 16)) >>> 0;
  }

  function createNoise(seed) {
    const seedMix = scramble(seed ^ 0x9e3779b9);
    const lattice = (x, y) => scramble(seedMix ^ Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1)) / 4294967296;
    return (x, y) => {
      const left = Math.floor(x);
      const top = Math.floor(y);
      const fx = x - left;
      const fy = y - top;
      const alongX = fx * fx * (3 - 2 * fx);
      const alongY = fy * fy * (3 - 2 * fy);
      const a = lattice(left, top);
      const c = lattice(left, top + 1);
      const upper = a + (lattice(left + 1, top) - a) * alongX;
      const lower = c + (lattice(left + 1, top + 1) - c) * alongX;
      return upper + (lower - upper) * alongY;
    };
  }

  /** Soma de oitavas em [0, 1]. */
  function fractal(noise, x, y, octaves, scale) {
    let total = 0;
    let weight = 0;
    let amplitude = 1;
    let frequency = scale;
    for (let octave = 0; octave < octaves; octave++) {
      total += noise(x * frequency + octave * 17.31, y * frequency - octave * 17.31) * amplitude;
      weight += amplitude;
      amplitude *= 0.5;
      frequency *= 2;
    }
    return total / weight;
  }

  const clamp = (value, min = 0, max = 1) => (value < min ? min : value > max ? max : value);
  const smooth = (from, to, value) => {
    const t = clamp((value - from) / (to - from));
    return t * t * (3 - 2 * t);
  };

  /** Ruído de manchas largas numa grade 4 vezes mais larga, com interpolação: quase igual ao ponto a ponto e bem mais barato. */
  function broadNoise(noise, octaves, scale, shiftX = 0, shiftY = 0) {
    const step = 4;
    const cols = COLS / step + 2;
    const rows = ROWS / step + 2;
    const coarse = new Float32Array(cols * rows);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) coarse[y * cols + x] = fractal(noise, x * step + shiftX, y * step + shiftY, octaves, scale);
    const result = new Float32Array(SIZE);
    for (let y = 0; y < ROWS; y++) {
      const row = Math.floor(y / step);
      const fy = y / step - row;
      for (let x = 0; x < COLS; x++) {
        const column = Math.floor(x / step);
        const fx = x / step - column;
        const at = row * cols + column;
        const upper = coarse[at] + (coarse[at + 1] - coarse[at]) * fx;
        const lower = coarse[at + cols] + (coarse[at + cols + 1] - coarse[at + cols]) * fx;
        result[y * COLS + x] = upper + (lower - upper) * fy;
      }
    }
    return result;
  }

  // --- contorno das terras

  /** Os lóbulos de cada continente: círculos que se encostam, para o contorno não sair redondo. */
  function placeLobes(random, shape) {
    const lobes = [];
    const grow = (continent, x, y, radius, count, spread) => {
      lobes.push({ continent, x, y, radius });
      for (let i = 0; i < count; i++) {
        const base = random.pick(lobes.filter((lobe) => lobe.continent === continent));
        lobes.push({
          continent,
          x: clamp(base.x + random.between(-1, 1) * spread, 60, COLS - 60),
          y: clamp(base.y + random.between(-1, 1) * spread * 0.85, 50, ROWS - 50),
          radius: radius * random.between(0.5, 0.85),
        });
      }
    };
    /** Centros longe uns dos outros: de 24 sorteados, fica o mais afastado dos que já existem. */
    const spreadCenters = (count, marginX, marginY) => {
      const centers = [];
      for (let i = 0; i < count; i++) {
        let best = null;
        let bestDistance = -1;
        for (let attempt = 0; attempt < 24; attempt++) {
          const x = random.between(marginX, COLS - marginX);
          const y = random.between(marginY, ROWS - marginY);
          let nearest = 1e9;
          for (const center of centers) nearest = Math.min(nearest, (x - center.x) * (x - center.x) + (y - center.y) * (y - center.y) * 1.6);
          if (nearest > bestDistance) {
            bestDistance = nearest;
            best = { x, y };
          }
        }
        centers.push(best);
      }
      return centers;
    };
    if (shape === "single") {
      grow(0, COLS * random.between(0.42, 0.58), ROWS * random.between(0.42, 0.58), 150, 6, 130);
      spreadCenters(4, 60, 50).forEach((center, index) => grow(index + 1, center.x, center.y, 26, 1, 24));
    } else if (shape === "archipelago") {
      spreadCenters(random.int(13, 17), 60, 50).forEach((center, index) => grow(index, center.x, center.y, random.between(30, 62), 2, 46));
    } else if (shape === "inland") {
      // Terras em volta de um mar no meio: lóbulos num anel (cantos de um octógono, sem seno nem cosseno).
      const ring = [[1, 0], [0.7, 0.72], [0, 1], [-0.7, 0.72], [-1, 0], [-0.7, -0.72], [0, -1], [0.7, -0.72]];
      const gap = random.int(0, 7);
      ring.forEach(([dx, dy], index) => {
        if (index === gap) return;
        lobes.push({ continent: 0, x: COLS / 2 + dx * 205 + random.between(-18, 18), y: ROWS / 2 + dy * 125 + random.between(-12, 12), radius: random.between(72, 100) });
      });
    } else {
      const count = random.int(3, 4);
      spreadCenters(count, 120, 95).forEach((center, index) => grow(index, center.x, center.y, random.between(76, 112), 4, 78));
      spreadCenters(3, 70, 60).forEach((center, index) => grow(count + index, center.x, center.y, 24, 1, 22));
    }
    return lobes;
  }

  /** Quanto do mapa é terra: o nível do mar sai do próprio mundo, então a mesma opção dá a mesma parcela em toda semente. */
  const LAND_SHARE = {
    continents: { low: 0.46, normal: 0.37, high: 0.27 },
    single: { low: 0.46, normal: 0.36, high: 0.26 },
    archipelago: { low: 0.33, normal: 0.24, high: 0.16 },
    inland: { low: 0.54, normal: 0.45, high: 0.34 },
  };

  function shapeLand(random, seed, options) {
    const lobes = placeLobes(random, options.shape);
    const warp = createNoise(seed + 101);
    const warpX = broadNoise(warp, 3, 0.011);
    const warpY = broadNoise(warp, 3, 0.011, 900, -700);
    const rough = createNoise(seed + 202);
    const inlets = broadNoise(createNoise(seed + 212), 3, 0.024);
    const field = new Float32Array(SIZE);
    const continents = lobes.reduce((most, lobe) => Math.max(most, lobe.continent + 1), 0);
    const nearest = new Float64Array(continents);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const wx = x + (warpX[y * COLS + x] - 0.5) * 120;
        const wy = y + (warpY[y * COLS + x] - 0.5) * 120;
        nearest.fill(-2);
        for (const lobe of lobes) {
          const dx = wx - lobe.x;
          const dy = wy - lobe.y;
          const value = 1 - Math.sqrt(dx * dx + dy * dy) / lobe.radius;
          if (value > nearest[lobe.continent]) nearest[lobe.continent] = value;
        }
        let first = -2;
        let second = -2;
        for (const value of nearest) {
          if (value > first) {
            second = first;
            first = value;
          } else if (value > second) second = value;
        }
        // Onde dois continentes disputam o ponto, abre-se um estreito.
        const strait = 0.7 * (1 - smooth(0, 0.32, first - second)) * smooth(-0.9, 0, second);
        const edge = Math.min(x, y, COLS - 1 - x, ROWS - 1 - y);
        // A borda do mapa afasta a terra, em distâncias que variam: com uma faixa igual, a costa saía reta ao longo dela.
        const pull = edge + (inlets[y * COLS + x] - 0.5) * 95;
        const border = 1.5 * (1 - smooth(8, 62, pull)) + 3 * (1 - smooth(3, 16, edge));
        field[y * COLS + x] = Math.max(first, -1.2) - strait - border + (fractal(rough, x, y, 6, 0.021) - 0.5) * 1.75;
      }
    }
    const sorted = Float32Array.from(field).sort();
    const level = sorted[Math.floor(SIZE * (1 - LAND_SHARE[options.shape][options.sea]))];
    const land = new Uint8Array(SIZE);
    for (let i = 0; i < SIZE; i++) land[i] = field[i] > level ? 1 : 0;
    dropSpecks(land);
    return land;
  }

  /** Grupos de pontos vizinhos com o mesmo valor de `of`: o número do grupo em cada ponto e a lista dos grupos. */
  function findGroups(of, accept) {
    const label = new Int32Array(SIZE).fill(-1);
    const groups = [];
    const stack = new Int32Array(SIZE);
    for (let start = 0; start < SIZE; start++) {
      if (label[start] >= 0 || !accept(of[start])) continue;
      const id = groups.length;
      const value = of[start];
      let top = 0;
      let area = 0;
      let sumX = 0;
      let sumY = 0;
      let touchesEdge = false;
      stack[top++] = start;
      label[start] = id;
      while (top > 0) {
        const at = stack[--top];
        const x = at % COLS;
        const y = (at - x) / COLS;
        area++;
        sumX += x;
        sumY += y;
        if (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1) touchesEdge = true;
        if (x > 0 && label[at - 1] < 0 && of[at - 1] === value) (label[at - 1] = id), (stack[top++] = at - 1);
        if (x < COLS - 1 && label[at + 1] < 0 && of[at + 1] === value) (label[at + 1] = id), (stack[top++] = at + 1);
        if (y > 0 && label[at - COLS] < 0 && of[at - COLS] === value) (label[at - COLS] = id), (stack[top++] = at - COLS);
        if (y < ROWS - 1 && label[at + COLS] < 0 && of[at + COLS] === value) (label[at + COLS] = id), (stack[top++] = at + COLS);
      }
      groups.push({ id, value, area, x: sumX / area, y: sumY / area, touchesEdge });
    }
    return { label, groups };
  }

  /** Tira a poeira: ilhota de poucos pontos vira mar e poça de mar dentro da terra vira terra. */
  function dropSpecks(land) {
    const { label, groups } = findGroups(land, () => true);
    for (let i = 0; i < SIZE; i++) {
      const group = groups[label[i]];
      if (group.value === 1 && group.area < 26) land[i] = 0;
      if (group.value === 0 && !group.touchesEdge && group.area < 220) land[i] = 1;
    }
  }

  /** Distância exata (em pontos) até o ponto marcado mais perto (Felzenszwalb e Huttenlocher: parábolas por linha). */
  function distanceTo(marked) {
    const far = 1e9;
    const grid = new Float64Array(SIZE);
    for (let i = 0; i < SIZE; i++) grid[i] = marked[i] ? 0 : far;
    const longest = Math.max(COLS, ROWS);
    const line = new Float64Array(longest);
    const hull = new Int32Array(longest);
    const cut = new Float64Array(longest + 1);
    const pass = (count, start, step) => {
      for (let q = 0; q < count; q++) line[q] = grid[start + q * step];
      let k = 0;
      hull[0] = 0;
      cut[0] = -far;
      cut[1] = far;
      for (let q = 1; q < count; q++) {
        let s = (line[q] + q * q - (line[hull[k]] + hull[k] * hull[k])) / (2 * q - 2 * hull[k]);
        while (s <= cut[k] && k > 0) {
          k--;
          s = (line[q] + q * q - (line[hull[k]] + hull[k] * hull[k])) / (2 * q - 2 * hull[k]);
        }
        k++;
        hull[k] = q;
        cut[k] = s;
        cut[k + 1] = far;
      }
      k = 0;
      for (let q = 0; q < count; q++) {
        while (cut[k + 1] < q) k++;
        grid[start + q * step] = (q - hull[k]) * (q - hull[k]) + line[hull[k]];
      }
    };
    for (let x = 0; x < COLS; x++) pass(ROWS, x, COLS);
    for (let y = 0; y < ROWS; y++) pass(COLS, y * COLS, 1);
    const distance = new Float32Array(SIZE);
    for (let i = 0; i < SIZE; i++) distance[i] = Math.sqrt(grid[i]);
    return distance;
  }

  /** Média numa janela quadrada, em duas passadas (linhas e colunas). */
  function blur(source, radius) {
    const middle = new Float32Array(SIZE);
    const result = new Float32Array(SIZE);
    const width = radius * 2 + 1;
    for (let y = 0; y < ROWS; y++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) sum += source[y * COLS + clamp(k, 0, COLS - 1)];
      for (let x = 0; x < COLS; x++) {
        middle[y * COLS + x] = sum / width;
        sum += source[y * COLS + Math.min(x + radius + 1, COLS - 1)] - source[y * COLS + Math.max(x - radius, 0)];
      }
    }
    for (let x = 0; x < COLS; x++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) sum += middle[clamp(k, 0, ROWS - 1) * COLS + x];
      for (let y = 0; y < ROWS; y++) {
        result[y * COLS + x] = sum / width;
        sum += middle[Math.min(y + radius + 1, ROWS - 1) * COLS + x] - middle[Math.max(y - radius, 0) * COLS + x];
      }
    }
    return result;
  }

  // --- serras

  const RANGE_DENSITY = { low: 0.5, normal: 1, high: 1.75 };

  /**
   * Serras como linhas que andam pela terra: cada passo vira um pouco e foge da costa. Devolve as linhas (para o nome
   * acompanhar a serra) e o quanto cada ponto é montanha (0 a 1).
   */
  function raiseRanges(random, seed, options, land, coast) {
    const { label, groups } = findGroups(land, (value) => value === 1);
    const amount = new Float32Array(SIZE);
    const ragged = createNoise(seed + 303);
    const ranges = [];
    const large = groups.filter((group) => group.area > 1100).sort((a, b) => b.area - a.area);
    const cellsOf = new Map(large.map((group) => [group.id, []]));
    for (let i = 0; i < SIZE; i += 7) if (coast[i] > 5 && cellsOf.has(label[i])) cellsOf.get(label[i]).push(i);
    for (const group of large) {
      const cells = cellsOf.get(group.id);
      if (cells.length === 0) continue;
      const side = Math.sqrt(group.area);
      const count = Math.max(1, Math.round((group.area / 11000) * RANGE_DENSITY[options.mountains]));
      for (let k = 0; k < count; k++) {
        // O começo mais longe das serras que já existem, entre alguns sorteados.
        let start = cells[0];
        let startScore = -1;
        for (let attempt = 0; attempt < 14; attempt++) {
          const cell = random.pick(cells);
          let nearest = 1e6;
          for (const range of ranges) for (const point of range.points) nearest = Math.min(nearest, Math.abs(point.x - (cell % COLS)) + Math.abs(point.y - Math.floor(cell / COLS)));
          if (nearest > startScore) {
            startScore = nearest;
            start = cell;
          }
        }
        if (startScore < 34) continue;
        const length = clamp(side * random.between(0.55, 1.05), 26, 170);
        const width = clamp(side * 0.085, 6, 13) * random.between(0.8, 1.25);
        const height = random.between(0.72, 1);
        const points = walkRange(random, start, length, land, coast);
        if (points.length < 5) continue;
        ranges.push({ points, width, group: group.id });
        for (let p = 0; p < points.length; p++) {
          const taper = smooth(-0.05, 0.22, Math.min(p, points.length - 1 - p) / points.length);
          const reach = width * (0.55 + 0.45 * taper) * 1.7;
          const { x: px, y: py } = points[p];
          for (let y = Math.max(0, Math.floor(py - reach)); y <= Math.min(ROWS - 1, py + reach); y++) {
            for (let x = Math.max(0, Math.floor(px - reach)); x <= Math.min(COLS - 1, px + reach); x++) {
              const at = y * COLS + x;
              if (!land[at]) continue;
              const distance = Math.sqrt((x - px) * (x - px) + (y - py) * (y - py)) + (fractal(ragged, x, y, 3, 0.09) - 0.5) * width * 1.1;
              const value = height * (0.6 + 0.4 * taper) * (1 - smooth(0, reach, distance)) * smooth(0, 7, coast[at]);
              if (value > amount[at]) amount[at] = value;
            }
          }
        }
      }
    }
    return { amount, ranges, landLabel: label, landGroups: groups };
  }

  function walkRange(random, start, length, land, coast) {
    let dx = random.between(-1, 1);
    let dy = random.between(-0.8, 0.8);
    const size = Math.sqrt(dx * dx + dy * dy) || 1;
    dx /= size;
    dy /= size;
    const origin = { x: start % COLS, y: Math.floor(start / COLS) };
    const half = (sign) => {
      const points = [];
      let { x, y } = origin;
      let hx = dx * sign;
      let hy = dy * sign;
      let bend = 0;
      for (let step = 0; step < length / 2; step += 2.5) {
        bend = bend * 0.8 + random.between(-0.09, 0.09);
        const tx = hx - hy * bend;
        const ty = hy + hx * bend;
        hx = tx;
        hy = ty;
        const column = clamp(Math.round(x), 2, COLS - 3);
        const row = clamp(Math.round(y), 2, ROWS - 3);
        const at = row * COLS + column;
        const push = 0.5 * (1 - smooth(5, 17, coast[at]));
        hx += (coast[at + 2] - coast[at - 2]) * 0.25 * push;
        hy += (coast[at + 2 * COLS] - coast[at - 2 * COLS]) * 0.25 * push;
        const norm = Math.sqrt(hx * hx + hy * hy) || 1;
        hx /= norm;
        hy /= norm;
        x += hx * 2.5;
        y += hy * 2.5;
        const next = Math.round(y) * COLS + Math.round(x);
        if (x < 3 || y < 3 || x > COLS - 4 || y > ROWS - 4 || !land[next] || coast[next] < 3) break;
        points.push({ x, y });
      }
      return points;
    };
    return [...half(-1).reverse(), origin, ...half(1)];
  }

  // --- altura e rios

  function buildElevation(seed, land, coast, ranges) {
    const hills = broadNoise(createNoise(seed + 404), 4, 0.03);
    const crags = createNoise(seed + 505);
    const elevation = new Float32Array(SIZE);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const at = y * COLS + x;
        if (!land[at]) continue;
        const inland = smooth(0, 70, coast[at]);
        const ridge = ranges[at] > 0 ? 1 - Math.abs(2 * fractal(crags, x, y, 4, 0.075) - 1) : 0;
        elevation[at] = 0.015 + 0.13 * inland + 0.3 * smooth(0.45, 0.85, hills[at]) * smooth(1, 16, coast[at]) + ranges[at] * (0.42 + 0.42 * ridge * ridge);
      }
    }
    return elevation;
  }

  /**
   * Para onde a água de cada ponto de terra escorre: a inundação parte do mar e sobe sempre pelo ponto mais baixo da
   * beira (priority-flood), e cada ponto aponta para o que o alcançou. Assim todo rio desce até o mar, sem poço.
   */
  function drain(seed, land, elevation) {
    const jitter = createNoise(seed + 606);
    const cost = new Float32Array(SIZE);
    for (let i = 0; i < SIZE; i++) cost[i] = elevation[i] + 0.09 * jitter((i % COLS) * 0.35, Math.floor(i / COLS) * 0.35);
    const parent = new Int32Array(SIZE).fill(-1);
    const seen = new Uint8Array(SIZE);
    const order = new Int32Array(SIZE);
    let ordered = 0;
    // Monte binário por (custo, índice): o empate pelo índice deixa a ordem igual em qualquer motor.
    const heap = new Int32Array(SIZE + 1);
    const key = new Float64Array(SIZE);
    let count = 0;
    const before = (a, b) => key[a] < key[b] || (key[a] === key[b] && a < b);
    const push = (item) => {
      let at = ++count;
      while (at > 1 && before(item, heap[at >> 1])) {
        heap[at] = heap[at >> 1];
        at >>= 1;
      }
      heap[at] = item;
    };
    const pop = () => {
      const top = heap[1];
      const last = heap[count--];
      let at = 1;
      while (at * 2 <= count) {
        let child = at * 2;
        if (child < count && before(heap[child + 1], heap[child])) child++;
        if (!before(heap[child], last)) break;
        heap[at] = heap[child];
        at = child;
      }
      heap[at] = last;
      return top;
    };
    const steps = [-1, 1, -COLS, COLS, -COLS - 1, -COLS + 1, COLS - 1, COLS + 1];
    const visit = (from, isSea) => {
      const x = from % COLS;
      for (let s = 0; s < 8; s++) {
        const to = from + steps[s];
        if (to < 0 || to >= SIZE || Math.abs((to % COLS) - x) > 1 || seen[to] || !land[to]) continue;
        // Do mar para a terra só pelos lados, para a foz não sair por uma quina.
        if (isSea && s > 3) continue;
        seen[to] = 1;
        parent[to] = from;
        key[to] = isSea ? cost[to] : Math.max(cost[to] + (s > 3 ? 0.0004 : 0), key[from] + 1e-6);
        push(to);
      }
    };
    for (let i = 0; i < SIZE; i++) if (!land[i]) visit(i, true);
    while (count > 0) {
      const at = pop();
      order[ordered++] = at;
      visit(at, false);
    }
    return { parent, order: order.subarray(0, ordered) };
  }

  /** Quanta água um rio precisa juntar para aparecer, e o menor comprimento (em pontos) de um rio desenhado. */
  const RIVER_MIN_FLOW = 210;
  const RIVER_MIN_LENGTH = 16;

  function traceRivers(seed, land, elevation, moisture, { parent, order }) {
    const flow = new Float32Array(SIZE);
    for (const at of order) flow[at] = 0.25 + moisture[at] * 1.1 + elevation[at] * 0.8;
    for (let i = order.length - 1; i >= 0; i--) if (land[parent[order[i]]]) flow[parent[order[i]]] += flow[order[i]];
    // O afluente mais forte de cada ponto continua o mesmo rio; os outros começam um rio que termina ali.
    const main = new Int32Array(SIZE).fill(-1);
    for (const at of order) {
      const into = parent[at];
      if (flow[at] >= RIVER_MIN_FLOW && land[into] && (main[into] < 0 || flow[at] > flow[main[into]])) main[into] = at;
    }
    const offset = createNoise(seed + 707);
    const pointOf = (at) => {
      const x = at % COLS;
      const y = Math.floor(at / COLS);
      return { x: x + 0.5 + (offset(x * 0.31, y * 0.31) - 0.5) * 2.6, y: y + 0.5 + (offset(x * 0.31 + 70, y * 0.31 - 40) - 0.5) * 2.6 };
    };
    const rivers = [];
    const near = new Uint8Array(SIZE);
    for (const at of order) {
      if (flow[at] < RIVER_MIN_FLOW) continue;
      const into = parent[at];
      const mouth = !land[into];
      if (!mouth && main[into] === at) continue;
      const cells = [];
      for (let cell = at; cell >= 0; cell = main[cell]) cells.push(cell);
      if (cells.length < RIVER_MIN_LENGTH) continue;
      for (const cell of cells) near[cell] = 1;
      // Da nascente para a foz, um ponto a cada 3; o último é a foz (entra um pouco no mar) ou o rio em que deságua.
      const points = [];
      for (let k = cells.length - 1; k >= 0; k -= 3) points.push({ ...pointOf(cells[k]), flow: flow[cells[k]] });
      const last = points[points.length - 1];
      const end = pointOf(into);
      if (mouth) {
        const dx = (into % COLS) - (at % COLS);
        const dy = Math.floor(into / COLS) - Math.floor(at / COLS);
        points.push({ x: end.x + dx * 1.2, y: end.y + dy * 1.2, flow: last.flow });
      } else points.push({ ...end, flow: last.flow });
      rivers.push({ points: roundOff(roundOff(points)), mouth, flow: flow[at], cells });
    }
    return { rivers, near };
  }

  /** Corta as quinas de uma linha (Chaikin), sem mexer nas pontas. */
  function roundOff(points) {
    const result = [points[0]];
    const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, flow: a.flow + (b.flow - a.flow) * t });
    for (let i = 0; i < points.length - 1; i++) {
      if (i > 0) result.push(mix(points[i], points[i + 1], 0.25));
      if (i < points.length - 2) result.push(mix(points[i], points[i + 1], 0.75));
    }
    result.push(points[points.length - 1]);
    return result;
  }

  // --- clima e biomas

  /** O vento sopra do oeste: carrega umidade no mar e a perde na terra, mais depressa subindo a serra (sombra de chuva). */
  function buildMoisture(seed, land, elevation) {
    const patches = broadNoise(createNoise(seed + 808), 4, 0.016);
    const carried = new Float32Array(SIZE);
    for (let y = 0; y < ROWS; y++) {
      let air = 0.75;
      for (let x = 0; x < COLS; x++) {
        const at = y * COLS + x;
        if (!land[at]) air += (1 - air) * 0.05;
        else {
          const climb = x > 0 ? Math.max(0, elevation[at] - elevation[at - 1]) : 0;
          air = Math.max(0.05, air - 0.0036 * air - climb * 0.32 * air);
        }
        carried[at] = air;
      }
    }
    const spread = blur(blur(carried, 6), 6);
    const moisture = new Float32Array(SIZE);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const at = y * COLS + x;
        moisture[at] = clamp(spread[at] * 0.62 + (patches[at] - 0.5) * 1.25 + 0.14);
      }
    }
    return moisture;
  }

  const CLIMATE_SHIFT = { cold: -0.17, temperate: 0, hot: 0.17 };

  /** Frio no norte e quente no sul (o jeito dos mapas de fantasia), e mais frio na altura. */
  function buildTemperature(seed, options, elevation) {
    const wobble = broadNoise(createNoise(seed + 909), 3, 0.012);
    const temperature = new Float32Array(SIZE);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const at = y * COLS + x;
        const latitude = y / ROWS + (wobble[at] - 0.5) * 0.4;
        temperature[at] = clamp(0.17 + latitude * 0.86 + CLIMATE_SHIFT[options.climate] - Math.max(0, elevation[at] - 0.2) * 0.35);
      }
    }
    return temperature;
  }

  function biomeAt(temperature, moisture, elevation, coast) {
    if (temperature < 0.13) return BIOME.ice;
    if (temperature < 0.25) return BIOME.tundra;
    if (temperature < 0.4) return moisture > 0.3 ? BIOME.taiga : BIOME.tundra;
    if (moisture > 0.78 && elevation < 0.12 && coast < 26) return BIOME.swamp;
    if (temperature < 0.68) return moisture > 0.52 ? BIOME.forest : moisture > 0.24 ? BIOME.grass : BIOME.savanna;
    if (moisture < 0.4) return BIOME.desert;
    return moisture < 0.5 ? BIOME.savanna : moisture < 0.58 ? BIOME.grass : BIOME.jungle;
  }

  // --- nomes e lugares (exemplos: no app, o mestre escreve ou aceita a sugestão)

  const STARTS = ["Al", "Bel", "Cor", "Dra", "El", "Fen", "Gal", "Har", "Is", "Kar", "Lor", "Mor", "Nar", "Or", "Pel", "Quen", "Ras", "Sil", "Tor", "Ul", "Val", "Vor", "Yl", "Zar", "Bran", "Cael", "Thal", "Mir"];
  const MIDDLES = ["a", "e", "i", "o", "an", "ar", "en", "or", "ad", "el", "im", "os"];
  const ENDS = ["dor", "mar", "ria", "nia", "th", "gard", "ven", "rim", "los", "ssa", "wen", "dal", "mor", "zar", "lia", "nor", "tis", "ras"];
  const KINDS = {
    sea: ["Mar de {n}", "Mar {a}", "Oceano de {n}", "Mar do {b}"],
    gulf: ["Golfo de {n}", "Baía de {n}", "Baía do {b}"],
    range: ["Serra de {n}", "Montes {n}", "Serra {f}", "Picos de {n}"],
    forest: ["Floresta de {n}", "Mata {f}", "Bosque de {n}"],
    jungle: ["Selva de {n}", "Selva {f}"],
    desert: ["Deserto de {n}", "Areias de {n}", "Ermo de {n}"],
    ice: ["Gelos de {n}", "Terras Brancas"],
    swamp: ["Pântano de {n}", "Brejo {a}"],
    isle: ["Ilha de {n}", "Ilha do {b}"],
  };
  const MALE = ["Cinzento", "Partido", "Perdido", "Sereno", "Rubro", "Profundo", "Antigo"];
  const FEMALE = ["Cinzenta", "Partida", "Perdida", "Velha", "Rubra", "Sombria", "Antiga"];
  const BEASTS = ["Corvo", "Lobo", "Dragão", "Enforcado", "Gigante", "Farol"];

  function createNamer(random) {
    const used = new Set();
    const word = () => {
      for (;;) {
        const name = random.pick(STARTS) + random.pick(MIDDLES) + random.pick(ENDS);
        if (used.has(name) || /(.)\1\1/.test(name.toLowerCase())) continue;
        used.add(name);
        return name;
      }
    };
    const of = (kind) => {
      for (;;) {
        const name = random.pick(KINDS[kind]).replace("{n}", word).replace("{a}", () => random.pick(MALE)).replace("{f}", () => random.pick(FEMALE)).replace("{b}", () => random.pick(BEASTS));
        if (used.has(name)) continue;
        used.add(name);
        return name;
      }
    };
    return { word, of };
  }

  /** Pontos de um conjunto, do mais para o menos fundo (`depth`), com distância mínima entre eles. */
  function deepest(depth, accept, count, spacing) {
    const found = [];
    const candidates = [];
    for (let y = 14; y < ROWS - 14; y += 3) for (let x = 30; x < COLS - 30; x += 3) if (accept(y * COLS + x)) candidates.push(y * COLS + x);
    candidates.sort((a, b) => depth[b] - depth[a] || a - b);
    for (const at of candidates) {
      const x = at % COLS;
      const y = Math.floor(at / COLS);
      if (found.every((other) => (other.x - x) * (other.x - x) + (other.y - y) * (other.y - y) > spacing * spacing)) found.push({ x, y, depth: depth[at] });
      if (found.length === count) break;
    }
    return found;
  }

  function placePlaces(random, world, ranges, landLabel, landGroups) {
    const { land, coast, biome, rivers, elevation } = world;
    const namer = createNamer(random);
    const labels = [];
    // Terras: continente no ponto mais longe da costa; ilha pequena com nome embaixo dela.
    const bigLands = landGroups.filter((group) => group.area > 420).sort((a, b) => b.area - a.area).slice(0, 9);
    for (const group of bigLands) {
      const [spot] = deepest(coast, (at) => landLabel[at] === group.id, 1, 1);
      if (!spot) continue;
      if (group.area > 5200) labels.push({ kind: "land", text: namer.word(), x: spot.x, y: spot.y, room: spot.depth, area: group.area });
      else labels.push({ kind: "isle", text: namer.of("isle"), x: spot.x, y: spot.y + spot.depth + 7, room: 20, area: group.area });
    }
    const seaDepth = new Float32Array(SIZE);
    for (let i = 0; i < SIZE; i++) {
      const x = i % COLS;
      const y = Math.floor(i / COLS);
      if (!land[i]) seaDepth[i] = Math.min(-coast[i], x * 0.62, y * 1.5, (COLS - 1 - x) * 0.62, (ROWS - 1 - y) * 1.5);
    }
    for (const spot of deepest(seaDepth, (at) => seaDepth[at] > 17, 5, 150)) labels.push({ kind: "sea", text: namer.of(spot.depth > 32 ? "sea" : "gulf"), x: spot.x, y: spot.y, room: spot.depth });
    for (const range of [...ranges].sort((a, b) => b.points.length - a.points.length).slice(0, 7)) {
      if (range.points.length < 11) continue;
      const path = range.points[0].x <= range.points[range.points.length - 1].x ? range.points : [...range.points].reverse();
      const middle = path[Math.floor(path.length / 2)];
      labels.push({ kind: "range", text: namer.of("range"), x: middle.x, y: middle.y, room: path.length * 1.25, path });
    }
    const wild = { forest: BIOME.forest, jungle: BIOME.jungle, desert: BIOME.desert, ice: BIOME.ice, swamp: BIOME.swamp, taiga: BIOME.taiga };
    const regions = findGroups(biome, (value) => value !== BIOME.sea && value !== BIOME.grass && value !== BIOME.savanna && value !== BIOME.tundra);
    const least = { [wild.swamp]: 260 };
    for (const group of regions.groups.filter((region) => region.area > (least[region.value] ?? 1300)).sort((a, b) => b.area - a.area).slice(0, 9)) {
      const kind = group.value === wild.taiga ? "forest" : BIOMES[group.value];
      const inside = distanceInside(regions.label, group.id);
      const [spot] = deepest(inside, (at) => regions.label[at] === group.id && elevation[at] < 0.45, 1, 1);
      if (spot) labels.push({ kind: "region", biome: kind, text: namer.of(kind), x: spot.x, y: spot.y, room: spot.depth });
    }
    // Cidades: as fozes dos rios maiores primeiro, depois a beira dos rios e a costa, longe umas das outras.
    const towns = [];
    const addTown = (x, y, spacing) => {
      const column = clamp(Math.floor(x), 1, COLS - 2);
      const row = clamp(Math.floor(y), 1, ROWS - 2);
      const at = row * COLS + column;
      if (!land[at] || elevation[at] > 0.42 || biome[at] === BIOME.ice) return;
      if (towns.some((town) => (town.x - x) * (town.x - x) + (town.y - y) * (town.y - y) < spacing * spacing)) return;
      towns.push({ x, y, symbol: towns.length < 3 ? "city" : towns.length < 7 ? "town" : "village", seed: random.int(1, 1e9), text: namer.word() });
    };
    const strongest = [...rivers].sort((a, b) => b.flow - a.flow || a.cells[0] - b.cells[0]);
    for (const river of strongest) {
      if (towns.length >= 8) break;
      const cell = river.cells[Math.min(river.mouth ? 3 : 1, river.cells.length - 1)];
      addTown((cell % COLS) + 3, Math.floor(cell / COLS) - 1.5, 62);
    }
    for (let attempt = 0; attempt < 400 && towns.length < 13; attempt++) {
      const at = random.int(0, SIZE - 1);
      if (land[at] && coast[at] > 2 && coast[at] < 5) addTown((at % COLS) + 0.5, Math.floor(at / COLS) + 0.5, 58);
    }
    return { labels, towns, pins: placePins(random, world, towns, strongest, ranges) };
  }

  /** Distância até sair do grupo (0 fora dele). */
  function distanceInside(label, id) {
    const outside = new Uint8Array(SIZE);
    for (let i = 0; i < SIZE; i++) outside[i] = label[i] === id ? 0 : 1;
    return distanceTo(outside);
  }

  /** Marcadores de exemplo, como os que o mestre poria. */
  function placePins(random, world, towns, rivers, ranges) {
    const pins = [];
    const free = (x, y) => pins.every((pin) => (pin.x - x) * (pin.x - x) + (pin.y - y) * (pin.y - y) > 900);
    const add = (pin) => pin.x > 0 && free(pin.x, pin.y) && pins.push(pin);
    const river = rivers.find((candidate) => candidate.cells.length > 40) ?? rivers[0];
    if (river) {
      const point = river.points[Math.floor(river.points.length * 0.55)];
      add({ icon: "battle", text: "A batalha da ponte", scene: "Ponte velha", journal: "Sessão 3: a queda da ponte", shared: true, x: point.x, y: point.y });
    }
    const range = [...ranges].sort((a, b) => b.points.length - a.points.length)[0];
    if (range) {
      const point = range.points[Math.floor(range.points.length * 0.2)];
      add({ icon: "cave", text: "Covil do dragão", scene: "Caverna 1", journal: "Boato na taverna", shared: false, x: point.x, y: point.y + 3 });
    }
    if (towns[1]) add({ icon: "tavern", text: "Taverna do Javali", scene: "Taverna 2", journal: "Sessão 1: o contrato", shared: true, x: towns[1].x + 9, y: towns[1].y - 1 });
    const last = towns[towns.length - 1];
    if (last) add({ icon: "ship", text: "Emboscada no porto", scene: "Costa 1", journal: null, shared: false, x: last.x + 2, y: last.y });
    return pins;
  }

  // --- tudo junto

  function generateWorld(input) {
    const options = { ...DEFAULTS, ...input };
    for (const [name, values] of Object.entries(OPTIONS)) if (!values.includes(options[name])) throw new Error(`Opção inválida: ${name}`);
    const seed = options.seed >>> 0;
    const random = createRandom(seed);
    const land = shapeLand(random, seed, options);
    const water = land.map((value) => 1 - value);
    const toSea = distanceTo(water);
    const toLand = distanceTo(land);
    const rawCoast = new Float32Array(SIZE);
    for (let i = 0; i < SIZE; i++) rawCoast[i] = land[i] ? toSea[i] - 0.5 : 0.5 - toLand[i];
    // A distância amaciada tira os degraus da grade do contorno desenhado.
    const coast = blur(rawCoast, 1);
    const { amount, ranges, landLabel, landGroups } = raiseRanges(random, seed, options, land, toSea);
    const elevation = buildElevation(seed, land, toSea, amount);
    const moisture = buildMoisture(seed, land, elevation);
    const temperature = buildTemperature(seed, options, elevation);
    const drainage = drain(seed, land, elevation);
    const { rivers, near } = traceRivers(seed, land, elevation, moisture, drainage);
    const biome = new Uint8Array(SIZE);
    for (let i = 0; i < SIZE; i++) biome[i] = land[i] ? biomeAt(temperature[i], moisture[i], elevation[i], toSea[i]) : BIOME.sea;
    const world = { cols: COLS, rows: ROWS, options, land, coast, elevation, mountain: amount, moisture, temperature, biome, rivers, riverNear: distanceTo(near) };
    // Nomes e lugares com sorteio próprio: mudar os nomes não mexe na terra.
    return { ...world, ...placePlaces(createRandom(seed ^ 0x5bd1e995), world, ranges, landLabel, landGroups) };
  }

  const api = { COLS, ROWS, OPTIONS, DEFAULTS, BIOMES, BIOME, generateWorld, createRandom, createNoise, fractal };
  root.MUNDO = api;
})(globalThis);
