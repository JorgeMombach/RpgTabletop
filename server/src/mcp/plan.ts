import {
  EFFECT_PRESETS,
  FLOOR_MATERIALS,
  houseCorners,
  PROP_CATEGORY,
  PROP_DEFAULTS,
  RELIEF_FACE,
  seeThrough,
  shipOutline,
  TERRAIN_FINE,
  TERRAINS,
  type FloorMaterial,
  type MapProp,
  type PropCategory,
  type TerrainId,
} from "@rpg/shared";
import type { StoreyScene } from "../storey";
import { fallsIn, sampleGround, type CellArea, type GroundSample } from "./ground";
import { encodePng } from "./png";

/**
 * Planta da cena em PNG (B-69, docs/design/mcp.md): o que a IA vê para conferir o que montou, e a prévia do mestre na
 * conversa. É um esquema visto de cima, feito no servidor (sem placa de vídeo), com réguas numeradas em casas.
 */

type Rgb = readonly [number, number, number];
interface Point {
  x: number;
  y: number;
}

/** Couro da mesa: onde nada foi pintado. */
const TABLE: Rgb = [58, 46, 38];
const TERRAIN_COLOR: Record<TerrainId, Rgb> = {
  grass: [96, 138, 70],
  grassDry: [160, 150, 88],
  dirt: [134, 104, 70],
  dirtDark: [96, 72, 50],
  stone: [120, 120, 118],
  stoneLight: [165, 163, 156],
  sand: [214, 190, 138],
  water: [70, 130, 170],
  waterDark: [40, 84, 124],
  packedEarth: [168, 134, 94],
  snow: [235, 240, 245],
  sea: [36, 96, 140],
};
const FLOOR_COLOR: Record<FloorMaterial, Rgb> = {
  plank: [150, 112, 74],
  plankWide: [138, 100, 64],
  flagstone: [140, 136, 128],
  tile: [176, 150, 128],
  mosaic: [150, 128, 150],
  carpet: [130, 50, 56],
  sett: [128, 124, 120],
  cobble: [148, 140, 126],
};
const CATEGORY_COLOR: Record<PropCategory, Rgb> = {
  nature: [70, 104, 52],
  farm: [226, 196, 92],
  home: [206, 160, 110],
  city: [200, 190, 214],
  travel: [190, 134, 78],
  dungeon: [214, 210, 200],
  battle: [200, 96, 84],
};
const CANOPY: Rgb = [44, 92, 44];
const PINE: Rgb = [30, 70, 48];
const ROOF: Rgb = [176, 84, 54];
const HULL: Rgb = [120, 82, 50];
const BRIDGE: Rgb = [186, 148, 100];
const STAIR: Rgb = [224, 214, 190];
const WALL: Rgb = [26, 23, 21];
/** Cerca, grade, sebe: marcam o limite e deixam ver. */
const FENCE: Rgb = [104, 74, 48];
const DOOR: Rgb = [236, 170, 60];
const WINDOW: Rgb = [140, 206, 226];
const LIGHT: Rgb = [255, 214, 84];
const CHEST: Rgb = [250, 196, 40];
const CURRENT: Rgb = [170, 214, 236];
/** Água caindo: uma faixa branca do tamanho da face do penhasco. */
const FALL: Rgb = [240, 248, 250];
const EDGE: Rgb = [40, 26, 18];
const MARGIN: Rgb = [24, 21, 20];
const INK: Rgb = [226, 218, 200];
const WHITE: Rgb = [255, 255, 255];

/** Lado maior do mapa na imagem, em pixels: dá para ler sem pesar na conversa. */
const MAX_PIXELS = 960;
const MAX_CELL_PIXELS = 32;
/** Margem das réguas, em pixels. */
const RULER = 22;
/** Uma linha do grid a cada tantas casas; a numerada é a cada duas dessas. */
const GRID_STEP = 5;
/** Quanto cada nível do relevo clareia ou escurece o chão. */
const LEVEL_SHADE = 0.1;
/** Raio da copa das árvores no tamanho 1, em casas. */
const CANOPY_RADIUS = 0.8;

/** Algarismos de 3 × 5 pontos (e o sinal de menos), linha a linha. */
const GLYPHS: Record<string, string> = {
  "0": "111101101101111",
  "1": "010110010010111",
  "2": "111001111100111",
  "3": "111001111001111",
  "4": "101101111001001",
  "5": "111100111001111",
  "6": "111100111101111",
  "7": "111001001001001",
  "8": "111101111101111",
  "9": "111101111001111",
  "-": "000000111000000",
};
const GLYPH_SCALE = 2;

/** Tela de pixels com o que a planta desenha; as coordenadas são da imagem, já com a margem. */
class Canvas {
  readonly pixels: Uint8Array;

  constructor(
    readonly width: number,
    readonly height: number,
    background: Rgb,
  ) {
    this.pixels = new Uint8Array(width * height * 3);
    for (let index = 0; index < this.pixels.length; index++) this.pixels[index] = background[index % 3];
  }

  set(x: number, y: number, color: Rgb, alpha = 1) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const index = (y * this.width + x) * 3;
    for (let channel = 0; channel < 3; channel++) {
      this.pixels[index + channel] = this.pixels[index + channel] * (1 - alpha) + color[channel] * alpha;
    }
  }

  /** Quadrado cheio que cabe inteiro na imagem: o chão são dezenas de milhares deles, então vai direto nos bytes. */
  square(x: number, y: number, side: number, [red, green, blue]: Rgb) {
    for (let line = y; line < y + side; line++) {
      let index = (line * this.width + x) * 3;
      for (let column = 0; column < side; column++) {
        this.pixels[index++] = red;
        this.pixels[index++] = green;
        this.pixels[index++] = blue;
      }
    }
  }

  rect(x: number, y: number, width: number, height: number, color: Rgb, alpha = 1) {
    for (let line = 0; line < height; line++) for (let column = 0; column < width; column++) this.set(x + column, y + line, color, alpha);
  }

  disc(center: Point, radius: number, color: Rgb, alpha = 1) {
    for (let y = Math.floor(center.y - radius); y <= center.y + radius; y++) {
      for (let x = Math.floor(center.x - radius); x <= center.x + radius; x++) {
        if (Math.hypot(x + 0.5 - center.x, y + 0.5 - center.y) <= radius) this.set(x, y, color, alpha);
      }
    }
  }

  /** Traço reto com pontas quadradas. */
  line(from: Point, to: Point, thickness: number, color: Rgb, alpha = 1) {
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const acrossX = (-(to.y - from.y) / length) * (thickness / 2);
    const acrossY = ((to.x - from.x) / length) * (thickness / 2);
    this.polygon(
      [
        { x: from.x + acrossX, y: from.y + acrossY },
        { x: to.x + acrossX, y: to.y + acrossY },
        { x: to.x - acrossX, y: to.y - acrossY },
        { x: from.x - acrossX, y: from.y - acrossY },
      ],
      color,
      alpha,
    );
  }

  /** Polígono cheio (regra par-ímpar), linha a linha. */
  polygon(points: readonly Point[], color: Rgb, alpha = 1) {
    const top = Math.max(0, Math.floor(Math.min(...points.map((point) => point.y))));
    const bottom = Math.min(this.height - 1, Math.ceil(Math.max(...points.map((point) => point.y))));
    for (let y = top; y <= bottom; y++) {
      const crossings: number[] = [];
      points.forEach((point, index) => {
        const next = points[(index + 1) % points.length];
        const middle = y + 0.5;
        if (point.y > middle !== next.y > middle) crossings.push(point.x + ((middle - point.y) / (next.y - point.y)) * (next.x - point.x));
      });
      crossings.sort((first, second) => first - second);
      for (let pair = 0; pair + 1 < crossings.length; pair += 2) {
        for (let x = Math.max(0, Math.round(crossings[pair])); x < Math.min(this.width, Math.round(crossings[pair + 1])); x++) this.set(x, y, color, alpha);
      }
    }
  }

  /** Número centrado em `center`. */
  number(value: number, center: Point) {
    const digits = [...String(value)];
    const left = Math.round(center.x - (digits.length * 4 - 1) * (GLYPH_SCALE / 2));
    const top = Math.round(center.y - 5 * (GLYPH_SCALE / 2));
    digits.forEach((digit, position) => {
      [...GLYPHS[digit]].forEach((dot, index) => {
        if (dot === "1") this.rect(left + (position * 4 + (index % 3)) * GLYPH_SCALE, top + Math.floor(index / 3) * GLYPH_SCALE, GLYPH_SCALE, GLYPH_SCALE, INK);
      });
    });
  }
}

function hexColor(hex: string): Rgb {
  const channel = (start: number) => parseInt(hex.slice(start, start + 2), 16);
  return [channel(1), channel(3), channel(5)];
}

/** A cor do chão em cada ponto fino: terrenos misturados pelo peso, piso por cima, relevo clareando e a borda do degrau escura. */
function groundColor(ground: GroundSample, point: number): Rgb {
  const mixed: [number, number, number] = [0, 0, 0];
  let painted = 0;
  TERRAINS.forEach((terrain, index) => {
    const weight = ground.terrain[index]?.[point] ?? 0;
    if (weight === 0) return;
    painted += weight;
    for (let channel = 0; channel < 3; channel++) mixed[channel] += TERRAIN_COLOR[terrain][channel] * weight;
  });
  const floor = ground.floor[point];
  const { width } = ground;
  const level = ground.level[point];
  const column = point % width;
  const step =
    (column > 0 && ground.level[point - 1] > level) ||
    (column < width - 1 && ground.level[point + 1] > level) ||
    (point >= width && ground.level[point - width] > level) ||
    (point + width < ground.level.length && ground.level[point + width] > level);
  // dunas: listras finas, para não parecerem areia lisa
  const ripple = ground.dune[point] > 0 && (Math.floor(point / width) + column) % 6 < 2 ? 0.86 : 1;
  const shade = (1 + level * LEVEL_SHADE) * (step ? 0.55 : 1) * ripple;
  const color = (channel: 0 | 1 | 2) => {
    const base = floor > 0 ? FLOOR_COLOR[FLOOR_MATERIALS[floor - 1]][channel] : (TABLE[channel] * Math.max(0, 255 - painted) + mixed[channel]) / 255;
    return Math.min(255, base * shade);
  };
  return [color(0), color(1), color(2)];
}

/** Desenha a cena (ou só `area`) e devolve o PNG. */
export function drawPlan(content: StoreyScene, area: CellArea): { png: Buffer; width: number; height: number } {
  // múltiplo da grade fina: cada ponto do chão vira um quadrado exato de pixels
  const wanted = Math.min(MAX_CELL_PIXELS, MAX_PIXELS / Math.max(area.cols, area.rows));
  const cell = Math.max(1, Math.floor(wanted / TERRAIN_FINE)) * TERRAIN_FINE;
  const canvas = new Canvas(area.cols * cell + RULER, area.rows * cell + RULER, MARGIN);
  const at = (x: number, y: number): Point => ({ x: (x - area.col) * cell + RULER, y: (y - area.row) * cell + RULER });

  const ground = sampleGround(content, area);
  const dot = cell / TERRAIN_FINE;
  for (let point = 0; point < ground.main.length; point++) {
    canvas.square(RULER + (point % ground.width) * dot, RULER + Math.floor(point / ground.width) * dot, dot, groundColor(ground, point));
  }

  // a beira molhada inteira, como no mapa: com rio atravessado, a queda é mais larga que o trecho contado
  for (const { wet } of fallsIn(content, area)) {
    for (const { i, j, dx, dy } of wet) {
      const [col, row] = [(i + 0.5) / TERRAIN_FINE, (j + 0.5) / TERRAIN_FINE];
      // um pouco mais larga que o ponto: numa beira curva ou diagonal não ficam frestas
      canvas.line(at(col, row), at(col + dx * RELIEF_FACE.cliff, row + dy * RELIEF_FACE.cliff), dot * 1.6, FALL);
    }
  }

  // só a pintura do mapa; magia de personagem é da mesa
  for (const { cells = [], preset } of content.effects) {
    const color = hexColor(EFFECT_PRESETS[preset].color);
    for (let index = 0; index + 1 < cells.length; index += 2) {
      const corner = at(cells[index], cells[index + 1]);
      canvas.rect(corner.x, corner.y, cell, cell, color, 0.6);
    }
  }
  for (const { points } of content.currents) {
    for (let index = 0; index + 3 < points.length; index += 2) {
      canvas.line(at(points[index], points[index + 1]), at(points[index + 2], points[index + 3]), 2, CURRENT, 0.7);
    }
    // a bolinha marca a ponta para onde a água corre
    if (points.length >= 4) canvas.disc(at(points[points.length - 2], points[points.length - 1]), cell * 0.3, CURRENT);
  }
  for (const bridge of content.bridges) canvas.line(at(bridge.from.x, bridge.from.y), at(bridge.to.x, bridge.to.y), bridge.width * cell, BRIDGE);
  for (const stair of content.stairs) {
    const [first, ...rest] = stair.points;
    if (stair.shape === "spiral") {
      canvas.disc(at(first.x, first.y), (stair.width * cell) / 2, STAIR, 0.9);
      canvas.disc(at(first.x, first.y), Math.max(2, cell * 0.12), EDGE);
      continue;
    }
    let previous = first;
    for (const next of rest) {
      canvas.line(at(previous.x, previous.y), at(next.x, next.y), stair.width * cell, STAIR, 0.9);
      previous = next;
    }
    // o ponto escuro marca o topo
    canvas.disc(at(previous.x, previous.y), Math.max(2, cell * 0.2), EDGE);
  }
  for (const ship of content.ships) {
    canvas.polygon(
      shipOutline(ship).map((corner) => at(corner.x, corner.y)),
      HULL,
    );
  }

  const canopies: MapProp[] = [];
  for (const prop of content.props) {
    const { above, foot } = PROP_DEFAULTS[prop.kind];
    if (above) canopies.push(prop);
    else canvas.disc(at(prop.col, prop.row), Math.max(2, foot * prop.size * cell), CATEGORY_COLOR[PROP_CATEGORY[prop.kind]]);
  }
  for (const wall of content.walls) {
    const color = wall.door ? DOOR : wall.window ? WINDOW : seeThrough(wall.style) ? FENCE : WALL;
    canvas.line(at(wall.from.col, wall.from.row), at(wall.to.col, wall.to.row), Math.max(3, cell * 0.22), color);
  }
  for (const chest of content.chests) {
    const side = Math.max(4, Math.round(cell * 0.7));
    const corner = at(chest.col + 0.5, chest.row + 0.5);
    const [left, top] = [Math.round(corner.x - side / 2), Math.round(corner.y - side / 2)];
    canvas.rect(left, top, side, side, EDGE);
    canvas.rect(left + 1, top + 1, side - 2, side - 2, CHEST);
  }
  for (const torch of content.torches) canvas.disc(at(torch.col, torch.row), Math.max(3, cell * 0.2), LIGHT);
  for (const house of content.houses) {
    const corners = houseCorners(house).map((corner) => at(corner.x, corner.y));
    canvas.polygon(corners, ROOF);
    corners.forEach((corner, index) => canvas.line(corner, corners[(index + 1) % corners.length], 2, EDGE));
  }
  for (const tree of canopies) canvas.disc(at(tree.col, tree.row), CANOPY_RADIUS * tree.size * cell, tree.kind === "pine" ? PINE : CANOPY, 0.85);

  drawRulers(canvas, area, cell, at);
  return { png: encodePng(canvas.pixels, canvas.width, canvas.height), width: canvas.width, height: canvas.height };
}

/** Linhas do grid e a numeração das casas: é por ela que a IA e o mestre falam do mesmo lugar. */
function drawRulers(canvas: Canvas, area: CellArea, cell: number, at: (x: number, y: number) => Point) {
  const numbered = GRID_STEP * 2;
  const first = (start: number) => Math.ceil(start / GRID_STEP) * GRID_STEP;
  // área pequena: a linha de 5 em 5 deixa poucos números, então todas são numeradas
  const labelEvery = Math.max(area.cols, area.rows) <= numbered * 2 ? GRID_STEP : numbered;
  for (let col = first(area.col); col <= area.col + area.cols; col += GRID_STEP) {
    const strong = col % numbered === 0;
    const { x } = at(col, 0);
    canvas.rect(x, RULER, 1, area.rows * cell, WHITE, strong ? 0.35 : 0.14);
    if (col % labelEvery === 0) canvas.number(col, { x: Math.min(x, canvas.width - 14), y: RULER / 2 });
  }
  for (let row = first(area.row); row <= area.row + area.rows; row += GRID_STEP) {
    const strong = row % numbered === 0;
    const { y } = at(0, row);
    canvas.rect(RULER, y, area.cols * cell, 1, WHITE, strong ? 0.35 : 0.14);
    if (row % labelEvery === 0) canvas.number(row, { x: RULER / 2, y: Math.min(y, canvas.height - 7) });
  }
}
