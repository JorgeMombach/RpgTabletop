// Página de teste do seletor de andares e do contorno do andar de baixo (B-88, docs/design/andares.md). Paredes, portas e
// tokens são os do app; o chão, a barra e os painéis em volta são imitações. Aberta por `npm run paginas`.
import { tokenArt, type FrameKind } from "../../client/src/map/tokenArt";
import { drawDoor, wallArt } from "../../client/src/map/wallArt";

type Look = "none" | "stack" | "bar" | "lift";
type Guide = "line" | "plan" | "ghost";
type Around = "none" | "combat" | "build" | "card";

interface Point {
  x: number;
  y: number;
}
interface Wall {
  from: Point;
  to: Point;
  door?: "closed" | "open" | "locked";
}
interface Room {
  x: number;
  y: number;
  width: number;
  height: number;
  floor: string;
}
interface Token extends Point {
  kind: FrameKind;
  name: string;
  color: string;
}
interface Stairs extends Point {
  width: number;
  height: number;
}
interface Storey {
  id: string;
  name: string;
  ground: string | null;
  rooms: Room[];
  walls: Wall[];
  stairs: Stairs[];
  tokens: Token[];
  indoor?: boolean;
  entry?: boolean;
}

/** Contornos do Tabler (MIT), 24 × 24. */
const ICONS = {
  "stack-2": "M12 4l-8 4l8 4l8 -4l-8 -4M4 12l8 4l8 -4M4 16l8 4l8 -4",
  "plus": "M12 5l0 14M5 12l14 0",
  "dots": "M4 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M18 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
  "chevron-up": "M6 15l6 -6l6 6",
  "chevron-down": "M6 9l6 6l6 -6",
  "copy": "M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667l0 -8.666M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1",
  "trash": "M4 7l16 0M10 11l0 6M14 11l0 6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3",
  "pencil": "M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4M13.5 6.5l4 4",
  "arrow-up": "M12 5l0 14M18 11l-6 -6M6 11l6 -6",
  "arrow-down": "M12 5l0 14M18 13l-6 6M6 13l6 6",
  "home": "M5 12l-2 0l9 -9l9 9l-2 0M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6",
  "moon": "M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454l0 .008",
  "swords": "M21 3v5l-11 9l-4 4l-3 -3l4 -4l9 -11l5 0M5 13l6 6M14.32 17.32l3.68 3.68l3 -3l-3.365 -3.365M10 5.5l-2 -2.5h-5v5l3 2.5",
  "layers-subtract": "M8 6a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2l0 -8M16 16v2a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2v-8a2 2 0 0 1 2 -2h2",
  "hand-stop": "M8 13v-7.5a1.5 1.5 0 0 1 3 0v6.5M11 5.5v-2a1.5 1.5 0 1 1 3 0v8.5M14 5.5a1.5 1.5 0 0 1 3 0v6.5M17 7.5a1.5 1.5 0 0 1 3 0v8.5a6 6 0 0 1 -6 6h-2h.208a6 6 0 0 1 -5.012 -2.7a69.74 69.74 0 0 1 -.196 -.3c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.5 1.5 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.28 .28l1.47 1.47",
  "ruler-2": "M17 3l4 4l-14 14l-4 -4l14 -14M16 7l-1.5 -1.5M13 10l-1.5 -1.5M10 13l-1.5 -1.5M7 16l-1.5 -1.5",
  "sparkles": "M16 18a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2m0 -12a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2m-7 12a6 6 0 0 1 6 -6a6 6 0 0 1 -6 -6a6 6 0 0 1 -6 6a6 6 0 0 1 6 6",
  "hand-finger": "M8 13v-8.5a1.5 1.5 0 0 1 3 0v7.5M11 11.5v-2a1.5 1.5 0 1 1 3 0v2.5M14 10.5a1.5 1.5 0 0 1 3 0v1.5M17 11.5a1.5 1.5 0 0 1 3 0v4.5a6 6 0 0 1 -6 6h-2h.208a6 6 0 0 1 -5.012 -2.7a69.74 69.74 0 0 1 -.196 -.3c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.5 1.5 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.28 .28l1.47 1.47",
  "cloud-fog": "M7 16a4.6 4.4 0 0 1 0 -9a5 4.5 0 0 1 11 2h1a3.5 3.5 0 0 1 0 7h-12M5 20l14 0",
  "hammer": "M11.414 10l-7.383 7.418a2.091 2.091 0 0 0 0 2.967a2.11 2.11 0 0 0 2.976 0l7.407 -7.385M18.121 15.293l2.586 -2.586a1 1 0 0 0 0 -1.414l-7.586 -7.586a1 1 0 0 0 -1.414 0l-2.586 2.586a1 1 0 0 0 0 1.414l7.586 7.586a1 1 0 0 0 1.414 0",
  "minus": "M5 12l14 0",
  "focus-centered": "M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M4 8v-2a2 2 0 0 1 2 -2h2M4 16v2a2 2 0 0 0 2 2h2M16 4h2a2 2 0 0 1 2 2v2M16 20h2a2 2 0 0 0 2 -2v-2",
  "player-pause": "M6 6a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -12M14 6a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -12",
  "x": "M18 6l-12 12M6 6l12 12",
  "check": "M5 12l5 5l10 -10",
};
type Icon = keyof typeof ICONS;

const LIMIT = 5;
const CELL = 46;
const HEIGHT = 680;
const WALL_THICK = 0.26 * CELL;
/** Azul frio: o bronze já é a marca do que está coberto pela névoa, neste andar. */
const BLUE = "150, 205, 242";

const side = (x1: number, y1: number, x2: number, y2: number, door?: Wall["door"]): Wall => ({ from: { x: x1, y: y1 }, to: { x: x2, y: y2 }, door });

const HALL: Storey = {
  id: "hall",
  name: "Térreo",
  ground: "grass_01.webp",
  entry: true,
  rooms: [{ x: 5, y: 3, width: 15, height: 10, floor: "madeira_gasta_cor.jpg" }],
  walls: [
    side(5, 3, 20, 3),
    side(20, 3, 20, 13),
    side(5, 13, 10, 13),
    side(10, 13, 11, 13, "closed"),
    side(11, 13, 20, 13),
    side(5, 3, 5, 13),
    side(14, 3, 14, 6),
    side(14, 6, 14, 7, "open"),
    side(14, 7, 14, 9),
    side(14, 9, 20, 9),
  ],
  stairs: [{ x: 17, y: 10, width: 2, height: 1 }],
  tokens: [
    { kind: "ally", name: "Thorin", color: "#5ba3e6", x: 9.5, y: 7.5 },
    { kind: "ally", name: "Pip", color: "#d88a4a", x: 10.5, y: 9.5 },
  ],
};
const CELLAR: Storey = {
  id: "cellar",
  name: "Porão",
  ground: null,
  indoor: true,
  rooms: [
    { x: 11, y: 7, width: 9, height: 6, floor: "stone_02.webp" },
    { x: 7, y: 9, width: 4, height: 2, floor: "stone_02.webp" },
  ],
  walls: [
    side(11, 7, 20, 7),
    side(20, 7, 20, 13),
    side(11, 13, 20, 13),
    side(11, 7, 11, 9),
    side(11, 9, 11, 10, "locked"),
    side(11, 10, 11, 11),
    side(11, 11, 11, 13),
    side(7, 9, 11, 9),
    side(7, 11, 11, 11),
    side(7, 9, 7, 11),
  ],
  stairs: [{ x: 17, y: 10, width: 2, height: 1 }],
  tokens: [
    { kind: "ally", name: "Lia", color: "#6fc08a", x: 16.5, y: 11.5 },
    { kind: "mob", name: "Rato", color: "#b0525a", x: 13.5, y: 9.5 },
    { kind: "mob", name: "Rato", color: "#b0525a", x: 14.5, y: 8.5 },
  ],
};
const ATTIC: Storey = {
  id: "attic",
  name: "Sótão",
  ground: null,
  rooms: [{ x: 5, y: 3, width: 9, height: 7, floor: "madeira_escura_cor.jpg" }],
  // A da direita, uma casa para dentro: é o erro que o contorno tem que mostrar.
  walls: [side(5, 3, 13, 3), side(13, 3, 13, 10), side(5, 10, 13, 10), side(5, 3, 5, 10)],
  stairs: [{ x: 7, y: 7, width: 1, height: 2 }],
  tokens: [],
};
const ROOF: Storey = { ...structuredClone(ATTIC), id: "roof", name: "Telhado e campanário", rooms: [{ x: 8, y: 5, width: 3, height: 3, floor: "stone_01.webp" }], stairs: [] };
ROOF.walls = [side(8, 5, 11, 5), side(11, 5, 11, 8), side(8, 8, 11, 8), side(8, 5, 8, 8)];
const CRYPT: Storey = {
  ...structuredClone(CELLAR),
  id: "crypt",
  name: "Cripta",
  tokens: ["Brok", "Nim", "Sira", "Odo", "Vex"].map((name, index) => ({
    kind: "ally" as const,
    name,
    color: ["#c9a0e0", "#e0c45a", "#6fd0c8", "#e08aa8", "#a8b86a"][index],
    x: 12.5 + index,
    y: 11.5,
  })),
};
/** De baixo para cima. */
const BY_COUNT: Record<string, Storey[]> = { "1": [HALL], "2": [CELLAR, HALL], "3": [CELLAR, HALL, ATTIC], "5": [CRYPT, CELLAR, HALL, ATTIC, ROOF] };

const state = {
  look: "stack" as Look,
  guide: "line" as Guide,
  force: 1,
  around: "none" as Around,
  night: false,
  narrow: false,
  guideOn: true,
  storeys: structuredClone(BY_COUNT["3"]),
  seen: "hall",
  listOpen: false,
  folded: false,
  menu: null as string | null,
  renaming: null as string | null,
  tracing: null as Wall | null,
};

function find<Kind extends Element>(selector: string, kind: new () => Kind): Kind {
  const element = document.querySelector(selector);
  if (!(element instanceof kind)) throw new Error(`Falta ${selector}`);
  return element;
}
const map = find("#map", HTMLDivElement);
const board = find("#board", HTMLCanvasElement);
const ui = find("#ui", HTMLDivElement);
const said = find("#said", HTMLDivElement);
const pen = board.getContext("2d") ?? (() => { throw new Error("Sem canvas"); })();

const storeyNow = () => state.storeys.find(({ id }) => id === state.seen) ?? state.storeys[0];
const below = () => state.storeys[state.storeys.indexOf(storeyNow()) - 1];
const originX = () => (map.clientWidth - 25 * CELL) / 2;
const originY = 20;
const ratio = () => window.devicePixelRatio || 1;

// ---------- mapa ----------

const pictures = new Map<string, HTMLImageElement>();
function picture(name: string): HTMLImageElement | null {
  let image = pictures.get(name);
  if (!image) {
    image = new Image();
    image.onload = draw;
    image.src = name;
    pictures.set(name, image);
  }
  return image.complete && image.naturalWidth > 0 ? image : null;
}

function fill(name: string, x: number, y: number, width: number, height: number) {
  const image = picture(name);
  if (!image) return;
  const pattern = pen.createPattern(image, "repeat");
  if (!pattern) return;
  const scale = (CELL * 5) / image.naturalWidth;
  pattern.setTransform(new DOMMatrix().scale(scale));
  pen.fillStyle = pattern;
  pen.fillRect(x, y, width, height);
}

function alongWall({ from, to }: Wall, work: (length: number) => void) {
  pen.save();
  pen.translate(from.x * CELL, from.y * CELL);
  pen.rotate(Math.atan2(to.y - from.y, to.x - from.x));
  work(Math.hypot(to.x - from.x, to.y - from.y) * CELL);
  pen.restore();
}

function drawWalls(walls: Wall[]) {
  for (const wall of walls)
    alongWall(wall, (length) => {
      const seed = Math.round(wall.from.x * 31 + wall.from.y * 17 + wall.to.x);
      if (wall.door)
        drawDoor(pen, length, WALL_THICK, seed, { open: wall.door === "open", locked: wall.door === "locked", secret: false, selected: false, swing: 1, style: "stone" });
      else {
        const { canvas, pad } = wallArt("stone", length, WALL_THICK, seed, ratio(), CELL);
        pen.drawImage(canvas, -pad, -pad, length + pad * 2, pad * 2);
      }
    });
}

function drawStairs({ x, y, width, height }: Stairs) {
  const flat = width >= height;
  const steps = Math.max(width, height) * 4;
  for (let step = 0; step < steps; step++) {
    const shade = 150 - step * (80 / steps);
    pen.fillStyle = `rgb(${shade}, ${shade - 8}, ${shade - 20})`;
    const at = (step * Math.max(width, height) * CELL) / steps;
    const deep = (Math.max(width, height) * CELL) / steps - 1.5;
    if (flat) pen.fillRect(x * CELL + at, y * CELL, deep, height * CELL);
    else pen.fillRect(x * CELL, y * CELL + at, width * CELL, deep);
  }
}

/** O contorno do andar de baixo. As linhas têm sempre a mesma grossura na tela; aqui o zoom é fixo. */
function drawGuide(storey: Storey) {
  const alpha = (base: number) => Math.min(1, base * state.force);
  const path = (walls: Wall[]) => {
    pen.beginPath();
    for (const { from, to } of walls) {
      pen.moveTo(from.x * CELL, from.y * CELL);
      pen.lineTo(to.x * CELL, to.y * CELL);
    }
  };
  const solid = storey.walls.filter(({ door }) => !door);
  const doors = storey.walls.filter(({ door }) => door);
  const outlineStairs = () => {
    for (const { x, y, width, height } of storey.stairs) {
      pen.strokeRect(x * CELL, y * CELL, width * CELL, height * CELL);
      pen.beginPath();
      const long = Math.max(width, height);
      for (let step = 1; step < long * 3; step++) {
        const at = (step / 3) * CELL;
        if (width >= height) {
          pen.moveTo(x * CELL + at, y * CELL);
          pen.lineTo(x * CELL + at, (y + height) * CELL);
        } else {
          pen.moveTo(x * CELL, y * CELL + at);
          pen.lineTo((x + width) * CELL, y * CELL + at);
        }
      }
      pen.stroke();
    }
  };
  pen.save();
  if (state.guide === "ghost") {
    // As próprias paredes, sem cor e transparentes: numa folha à parte, para a junta de duas não ficar mais forte.
    pen.globalAlpha = alpha(0.38);
    pen.filter = "grayscale(1) brightness(1.5)";
    drawWalls(storey.walls);
    for (const stairs of storey.stairs) drawStairs(stairs);
    pen.restore();
    return;
  }
  const strokeTwice = (width: number, color: string, dash: number[]) => {
    pen.setLineDash(dash);
    // Um halo escuro por baixo: o azul some na pedra clara sem ele.
    pen.strokeStyle = `rgba(10, 14, 20, ${alpha(0.45)})`;
    pen.lineWidth = width + 2;
    pen.stroke();
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.stroke();
  };
  if (state.guide === "plan") {
    pen.fillStyle = `rgba(${BLUE}, ${alpha(0.12)})`;
    for (const { x, y, width, height } of storey.rooms) pen.fillRect(x * CELL, y * CELL, width * CELL, height * CELL);
    path(solid);
    pen.lineCap = "square";
    pen.strokeStyle = `rgba(${BLUE}, ${alpha(0.55)})`;
    pen.lineWidth = WALL_THICK * 0.7;
    pen.stroke();
  } else {
    path(solid);
    strokeTwice(2.5, `rgba(${BLUE}, ${alpha(0.9)})`, [9, 6]);
  }
  path(doors);
  pen.lineCap = "butt";
  strokeTwice(state.guide === "plan" ? 3 : 4, `rgba(232, 246, 255, ${alpha(0.65)})`, []);
  pen.setLineDash([]);
  pen.lineWidth = 1.2;
  pen.strokeStyle = `rgba(${BLUE}, ${alpha(0.5)})`;
  outlineStairs();
  pen.restore();
}

function draw() {
  const width = map.clientWidth;
  board.width = width * ratio();
  board.height = HEIGHT * ratio();
  board.style.width = `${width}px`;
  board.style.height = `${HEIGHT}px`;
  pen.setTransform(ratio(), 0, 0, ratio(), 0, 0);
  const storey = storeyNow();
  // Fora do piso, o andar de cima fica vazio: é a mesa, como numa cena sem imagem.
  pen.fillStyle = "#2b1d14";
  pen.fillRect(0, 0, width, HEIGHT);
  if (storey.ground) fill(storey.ground, 0, 0, width, HEIGHT);
  pen.translate(originX(), originY);
  for (const room of storey.rooms) fill(room.floor, room.x * CELL, room.y * CELL, room.width * CELL, room.height * CELL);
  pen.strokeStyle = "rgba(0, 0, 0, .22)";
  pen.lineWidth = 1;
  pen.beginPath();
  for (let line = -20; line < 50; line++) {
    pen.moveTo(line * CELL, -CELL);
    pen.lineTo(line * CELL, HEIGHT);
    pen.moveTo(-20 * CELL, line * CELL);
    pen.lineTo(50 * CELL, line * CELL);
  }
  pen.stroke();
  for (const stairs of storey.stairs) drawStairs(stairs);
  const under = state.guideOn && state.look !== "none" ? below() : undefined;
  // O fantasma fica por baixo das paredes deste andar; as linhas, por cima, para confirmar as que casam.
  if (under && state.guide === "ghost") drawGuide(under);
  drawWalls(storey.walls);
  if (state.night || storey.indoor) {
    pen.fillStyle = storey.indoor ? "rgba(8, 8, 16, .5)" : "rgba(10, 14, 38, .58)";
    pen.fillRect(-20 * CELL, -CELL, 70 * CELL, HEIGHT + CELL);
  }
  if (under && state.guide !== "ghost") drawGuide(under);
  if (state.tracing) drawWalls([state.tracing]);
  const radius = CELL * 0.42;
  for (const { kind, color, name, x, y } of storey.tokens) {
    const { canvas, extent } = tokenArt({ kind, boss: false, r: radius, color, avatar: null, initials: name.slice(0, 2).toUpperCase(), down: false, groundShadow: true }, ratio());
    pen.drawImage(canvas, x * CELL - extent, y * CELL - extent, extent * 2, extent * 2);
  }
}

// ---------- seletor ----------

const icon = (name: Icon, size = 16) => `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
const safe = (text: string) => text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);
const characters = ({ tokens }: Storey) => tokens.filter(({ kind }) => kind === "ally");
/** Na página, a vez é sempre de alguém do andar mais baixo com personagem. */
const onTurn = (storey: Storey) => state.around === "combat" && storey === state.storeys.find((other) => characters(other).length > 0);

function faces(storey: Storey): string {
  const inside = characters(storey);
  const shown = inside.length > 3 ? inside.slice(0, 2) : inside;
  const more = inside.length - shown.length;
  if (inside.length === 0) return "";
  return `<span class="faces" title="${safe(inside.map(({ name }) => name).join(", "))}">${shown.map(({ name, color }) => `<span style="background:${color}">${safe(name[0])}</span>`).join("")}${more > 0 ? `<span class="more">+${more}</span>` : ""}</span>`;
}

function row(storey: Storey): string {
  const seen = storey === storeyNow();
  if (state.renaming === storey.id) return `<div class="storey on"><input id="rename" maxlength="40" value="${safe(storey.name)}" aria-label="Nome do andar"></div>`;
  const marks = [
    onTurn(storey) ? `<span class="turn" title="A vez é de alguém deste andar">${icon("swords", 14)}</span>` : "",
    storey.entry && state.storeys.length > 1 ? `<span class="mark" title="Entrada: o que vê quem está sem personagem no mapa">${icon("home", 13)}</span>` : "",
    storey.indoor ? `<span class="mark" title="Lugar fechado: sem luz do dia nem clima">${icon("moon", 13)}</span>` : "",
  ].join("");
  return `<div class="storey ${seen ? "on" : ""}"><button class="go" data-go="${storey.id}" aria-current="${seen}"><span class="name" title="${safe(storey.name)}">${safe(storey.name)}</span>${marks}${faces(storey)}</button><button class="square" data-menu="${storey.id}" aria-label="Opções de ${safe(storey.name)}" title="Opções">${icon("dots")}</button></div>`;
}

function list(place: string): string {
  const full = state.storeys.length >= LIMIT;
  const under = below();
  const tip = under ? `Contorno de ${under.name}` : "Não há andar embaixo deste";
  return `<section class="storeys plate ${place}" aria-label="Andares">${[...state.storeys].reverse().map(row).join("")}
    <div class="foot"><button class="add" data-do="add" ${full ? "disabled" : ""} title="${full ? `Até ${LIMIT} andares por cena` : "Novo andar, em cima deste"}">${icon("plus", 14)}Andar</button>
    <button class="square ${state.guideOn && under ? "on" : ""}" data-do="guide" ${under ? "" : "disabled"} aria-pressed="${state.guideOn && !!under}" aria-label="${safe(tip)}" title="${safe(tip)}">${icon("layers-subtract")}</button>
    ${place === "corner" ? `<button class="square" data-do="fold" aria-label="Recolher" title="Recolher">${icon("chevron-down")}</button>` : ""}</div></section>`;
}

function menuOf(storey: Storey): string {
  const place = state.storeys.indexOf(storey);
  const inside = storey.tokens.length;
  const last = state.storeys.length === 1;
  const why = last ? "É o único andar" : inside > 0 ? (inside === 1 ? "Há alguém nele" : `Há ${inside} nele`) : "";
  const full = state.storeys.length >= LIMIT;
  const item = (action: string, name: Icon, text: string, off = "", extra = "") =>
    `<button role="menuitem" data-act="${action}" ${off ? "disabled" : ""}>${icon(name)}<span>${text}${off && off !== "-" ? `<small>${off}</small>` : ""}</span>${extra}</button>`;
  const check = (on?: boolean) => (on ? `<span class="state">${icon("check")}</span>` : "");
  return `<div class="menu plate" id="menu" role="menu">${item("rename", "pencil", "Renomear")}${item("copy", "copy", "Duplicar", full ? `Até ${LIMIT} andares por cena` : "")}${item("up", "arrow-up", "Mover para cima", place === state.storeys.length - 1 ? "-" : "")}${item("down", "arrow-down", "Mover para baixo", place === 0 ? "-" : "")}<hr>${item("indoor", "moon", "Lugar fechado", "", check(storey.indoor))}${item("entry", "home", "Entrada do grupo", "", check(storey.entry))}<hr>${item("remove", "trash", "Apagar", why).replace('role="menuitem"', 'role="menuitem" class="danger"')}</div>`;
}

function toolbar(): string {
  const tools: [Icon, string][] = [["hand-stop", "Mover"], ["ruler-2", "Régua"], ["sparkles", "Área"], ["hand-finger", "Ping"], ["pencil", "Desenho"], ["cloud-fog", "Névoa"], ["hammer", "Construir"]];
  const button = ([name, text]: [Icon, string]) => {
    const on = state.around === "build" ? text === "Construir" : text === "Mover";
    return `<button tabindex="-1" class="${on ? "on" : ""}" aria-label="${text}">${icon(name)}<span>${text}</span></button>`;
  };
  const floors = state.look === "bar" ? `<i></i><button class="storey-button ${state.listOpen ? "on" : ""}" data-do="open" aria-expanded="${state.listOpen}">${icon("stack-2")}<span>${state.storeys.length > 1 ? safe(storeyNow().name) : "Andares"}</span>${icon("chevron-down", 14)}</button>` : "";
  const zoom: [Icon, string][] = [["minus", "Afastar"], ["plus", "Aproximar"], ["focus-centered", "Enquadrar"], ["player-pause", "Pausa"]];
  return `<div class="toolbar plate">${tools.map(button).join("")}${floors}<i></i>${zoom.map(([name, text]) => `<button tabindex="-1" aria-label="${text}">${icon(name)}</button>`).join("")}</div>`;
}

function picker(): string {
  const { look, storeys, listOpen, folded } = state;
  const single = storeys.length === 1;
  if (look === "bar") return listOpen ? list("under") : "";
  if (look === "none") return "";
  if (single && !listOpen) return `<button class="lone plate" data-do="open">${icon("stack-2")}Andares</button>`;
  if (look === "stack") {
    if (!folded || single) return list("corner");
    return `<button class="lone plate" data-do="fold" aria-label="Abrir os andares">${icon("stack-2")}${safe(storeyNow().name)}${icon("chevron-up", 14)}</button>`;
  }
  if (single) return list("corner");
  const at = storeys.indexOf(storeyNow());
  return `${listOpen ? list("beside") : ""}<div class="lift plate"><button class="square" data-do="up" ${at === storeys.length - 1 ? "disabled" : ""} aria-label="Subir">${icon("chevron-up", 20)}</button><button class="here" data-do="open" title="Ver todos os andares"><strong>${safe(storeyNow().name)}</strong><small>${at + 1} de ${storeys.length}</small></button><button class="square" data-do="down" ${at === 0 ? "disabled" : ""} aria-label="Descer">${icon("chevron-down", 20)}</button></div>`;
}

function surroundings(): string {
  const dark = state.night || storeyNow().indoor;
  const parts = [`<div class="clock ${dark ? "night" : ""}"></div>`];
  if (state.around === "combat") {
    const acting = state.storeys.find((storey) => characters(storey).length > 0);
    const everyone = state.storeys.flatMap((storey) => characters(storey).map((token) => ({ token, turn: storey === acting && token === characters(storey)[0] })));
    everyone.sort((one, other) => Number(other.turn) - Number(one.turn));
    parts.push(`<div class="track plate">${everyone.slice(0, 5).map(({ token, turn }) => `<b class="${turn ? "on" : ""}" style="background:${token.color}">${safe(token.name.slice(0, 2).toUpperCase())}</b>`).join("")}</div>`);
  }
  if (state.around === "build") parts.push(`<div class="rail plate">${"<span></span>".repeat(9)}</div>`);
  if (state.around === "card") parts.push(`<div class="card plate" id="card"><strong>Marcador</strong><div></div><div class="tall"></div><div></div><div class="tall"></div><div></div><div></div><div></div></div>`);
  return parts.join("");
}

function render() {
  map.classList.toggle("narrow", state.narrow);
  const menued = state.storeys.find(({ id }) => id === state.menu);
  ui.innerHTML = surroundings() + toolbar() + picker() + (menued ? menuOf(menued) : "");
  const under = ui.querySelector<HTMLElement>(".storeys.under");
  const opener = ui.querySelector<HTMLElement>(".storey-button");
  const box = map.getBoundingClientRect();
  if (under && opener) under.style.left = `${Math.max(8, Math.min(opener.getBoundingClientRect().left - box.left, map.clientWidth - under.offsetWidth - 8))}px`;
  // O cartão da direita encolhe para o seletor continuar à mão.
  const card = ui.querySelector<HTMLElement>("#card");
  const corner = ui.querySelector<HTMLElement>(".storeys.corner, .lift, .lone");
  if (card) card.style.maxHeight = `${HEIGHT - 76 - (corner ? corner.offsetHeight + 8 : 0)}px`;
  const menu = ui.querySelector<HTMLElement>("#menu");
  const dots = ui.querySelector<HTMLElement>(`[data-menu="${state.menu}"]`);
  if (menu && dots) {
    const at = dots.getBoundingClientRect();
    // Ao lado da lista, para não cobrir o nome dos andares; sem lugar, embaixo dos três pontos.
    const edge = dots.closest(".storeys")?.getBoundingClientRect() ?? at;
    const left = edge.left - box.left - menu.offsetWidth - 4;
    menu.style.left = `${left >= 8 && state.look !== "bar" ? left : Math.max(8, Math.min(at.right - box.left - menu.offsetWidth, map.clientWidth - menu.offsetWidth - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(at.top - box.top + (state.look === "bar" ? 32 : 0), HEIGHT - menu.offsetHeight - 12))}px`;
    menu.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
  }
  const input = ui.querySelector<HTMLInputElement>("#rename");
  input?.focus();
  input?.select();
  draw();
}

let hush = 0;
function say(text: string) {
  said.textContent = text;
  said.hidden = false;
  clearTimeout(hush);
  hush = window.setTimeout(() => (said.hidden = true), 2500);
}

function go(id: string) {
  state.seen = id;
  // Na barra, escolher fecha a lista, como em qualquer menu.
  if (state.look === "bar") state.listOpen = false;
}

function step(by: number) {
  const next = state.storeys[state.storeys.indexOf(storeyNow()) + by];
  if (next) go(next.id);
}

let made = 0;
function add(source?: Storey) {
  if (state.storeys.length >= LIMIT) return;
  const at = state.storeys.indexOf(source ?? storeyNow());
  const fresh: Storey = source
    ? { ...structuredClone(source), id: `new-${++made}`, name: `${source.name} (cópia)`, tokens: [], entry: false }
    : { id: `new-${++made}`, name: `Andar ${state.storeys.length + 1}`, ground: null, rooms: [], walls: [], stairs: [], tokens: [] };
  state.storeys.splice(at + 1, 0, fresh);
  go(fresh.id);
  state.listOpen = true;
  state.folded = false;
  state.renaming = fresh.id;
}

function onStorey(action: string, storey: Storey) {
  const at = state.storeys.indexOf(storey);
  const move = (to: number) => {
    state.storeys.splice(at, 1);
    state.storeys.splice(to, 0, storey);
  };
  if (action === "rename") state.renaming = storey.id;
  else if (action === "copy") add(storey);
  else if (action === "up") move(at + 1);
  else if (action === "down") move(at - 1);
  else if (action === "indoor") storey.indoor = !storey.indoor;
  else if (action === "entry") for (const other of state.storeys) other.entry = other === storey;
  else if (action === "remove") {
    state.storeys.splice(at, 1);
    if (storey.entry) state.storeys[0].entry = true;
    if (state.seen === storey.id) state.seen = state.storeys[Math.max(0, at - 1)].id;
    say(`${storey.name} apagado (no app, pede confirmação antes)`);
  }
}

function finishRename(keep: boolean) {
  const storey = state.storeys.find(({ id }) => id === state.renaming);
  const text = ui.querySelector<HTMLInputElement>("#rename")?.value.trim();
  state.renaming = null;
  if (keep && storey && text) storey.name = text;
}

ui.addEventListener("mousedown", (event) => {
  // Clicar em outra coisa guarda o nome antes de a lista se refazer.
  if (state.renaming && event.target instanceof Element && !event.target.closest("#rename")) finishRename(true);
});
ui.addEventListener("click", (event) => {
  const button = event.target instanceof Element ? event.target.closest("button") : null;
  if (!button) return;
  const { go: storeyId, menu, act, do: deed } = button.dataset;
  const menued = state.storeys.find(({ id }) => id === state.menu);
  state.menu = null;
  if (storeyId) go(storeyId);
  else if (menu) state.menu = menued?.id === menu ? null : menu;
  else if (act && menued) onStorey(act, menued);
  else if (deed === "add") add();
  else if (deed === "guide") state.guideOn = !state.guideOn;
  else if (deed === "fold") state.folded = !state.folded;
  else if (deed === "open") state.listOpen = !state.listOpen;
  else if (deed === "up") step(1);
  else if (deed === "down") step(-1);
  render();
});
window.addEventListener("keydown", (event) => {
  if (state.renaming) {
    if (event.key !== "Enter" && event.key !== "Escape") return;
    finishRename(event.key === "Enter");
  } else if (event.key === "Escape" && (state.menu || state.listOpen)) {
    if (state.menu) state.menu = null;
    else state.listOpen = false;
  } else if (event.shiftKey && (event.key === "PageUp" || event.key === "PageDown")) {
    event.preventDefault();
    step(event.key === "PageUp" ? 1 : -1);
  } else return;
  render();
});

// Traçar parede, com encaixe no canto da casa.
const cornerAt = (event: PointerEvent): Point => {
  const box = board.getBoundingClientRect();
  return { x: Math.round((event.clientX - box.left - originX()) / CELL), y: Math.round((event.clientY - box.top - originY) / CELL) };
};
board.addEventListener("pointerdown", (event) => {
  if (state.renaming) finishRename(true);
  state.menu = null;
  if (state.look !== "stack") state.listOpen = false;
  if (state.around === "build") {
    const at = cornerAt(event);
    state.tracing = { from: at, to: at };
    board.setPointerCapture(event.pointerId);
  }
  render();
});
board.addEventListener("pointermove", (event) => {
  if (!state.tracing) return;
  state.tracing.to = cornerAt(event);
  draw();
});
board.addEventListener("pointerup", () => {
  const { tracing } = state;
  state.tracing = null;
  if (tracing && (tracing.from.x !== tracing.to.x || tracing.from.y !== tracing.to.y)) storeyNow().walls.push(tracing);
  draw();
});

// ---------- opções da página ----------

function options(id: string, choose: (value: string) => void) {
  const group = find(`#${id}`, HTMLDivElement);
  group.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("button") : null;
    if (!button?.dataset.v) return;
    for (const other of group.querySelectorAll("button")) other.classList.toggle("on", other === button);
    state.menu = null;
    state.renaming = null;
    choose(button.dataset.v);
    render();
  });
}
const LOOKS: readonly Look[] = ["none", "stack", "bar", "lift"];
const GUIDES: readonly Guide[] = ["line", "plan", "ghost"];
const AROUNDS: readonly Around[] = ["none", "combat", "build", "card"];
options("look", (value) => {
  state.look = LOOKS.find((look) => look === value) ?? "stack";
  state.listOpen = false;
});
options("guide", (value) => {
  state.guide = GUIDES.find((guide) => guide === value) ?? "line";
  state.guideOn = true;
});
options("force", (value) => (state.force = Number(value)));
options("count", (value) => {
  state.storeys = structuredClone(BY_COUNT[value]);
  state.seen = "hall";
  state.listOpen = false;
});
options("around", (value) => (state.around = AROUNDS.find((around) => around === value) ?? "none"));
options("light", (value) => (state.night = value === "night"));
options("size", (value) => {
  state.narrow = value === "narrow";
  state.folded = state.narrow;
});
window.addEventListener("resize", render);
// O endereço abre já numa combinação: `#look=bar&guide=plan&seen=attic&menu=cellar&open=1`.
const asked = new URLSearchParams(location.hash.slice(1));
for (const [id, value] of asked) document.querySelector<HTMLButtonElement>(`#${id} [data-v="${value}"]`)?.click();
state.seen = asked.get("seen") ?? state.seen;
state.menu = asked.get("menu");
state.listOpen = asked.has("open");
void document.fonts.load('700 14px "Alegreya Sans"').then(render);
render();
