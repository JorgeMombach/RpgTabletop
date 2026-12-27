// Página de teste do rastro do arraste (B-85, docs/design/movimento-com-rastro.md). O cálculo das casas e a conferência
// de quem está no efeito são os do app (`@rpg/shared`); o desenho fica em `rastro-desenho.ts`, que vai para o app.
// Aberta por `npm run paginas`, que compila este arquivo na hora.
import {
  combatantInEffect,
  endTrail,
  extendTrail,
  geometryOf,
  startTrail,
  type Area,
  type CellPoint,
  type GridKind,
  type GridPos,
  type MoveTrail,
  type Size,
} from "@rpg/shared";
import { drawTrail, drawWalkPlate, type TrailStyle } from "./rastro-desenho";

const CELL = 56;
const COLS = 21;
const ROWS = 11;
const FEET = 5;

interface Hazard {
  name: string;
  damage: string;
  color: string;
  area: Area;
}
const HAZARDS: Hazard[] = [
  { name: "Nuvem tóxica", damage: "2d6 veneno", color: "#8fd14f", area: { kind: "sphere", origin: { col: 9.5, row: 4.5 }, angle: 0, feet: 12.5 } },
  { name: "Fogo", damage: "1d6 fogo", color: "#ff6a1a", area: { kind: "sphere", origin: { col: 16.5, row: 7.5 }, angle: 0, feet: 7.5 } },
];
interface TokenLook {
  text: string;
  color: string;
  size: Size;
}
const TOKENS: TokenLook[] = [
  { text: "AR", color: "#5b9bf0", size: "medium" },
  { text: "LI", color: "#e2574c", size: "medium" },
  { text: "OG", color: "#4fbf8b", size: "large" },
];
const GROUNDS: Record<string, string> = { grama: "grass_01.webp", pedra: "stone_02.webp", neve: "" };
type Mode = TrailStyle | "hoje";

const state = { mode: "bronze" as Mode, ground: "grama", light: "dia", kind: "square" as GridKind, token: 0, turnSteps: 0 };
const canvas = document.querySelector<HTMLCanvasElement>("#board")!;
const context = canvas.getContext("2d")!;
const message = document.querySelector<HTMLElement>("#message")!;
const total = document.querySelector<HTMLElement>("#total")!;

let cell: GridPos = { col: 3, row: 4 };
/** Meio do token, em unidades de casa. */
let middle: CellPoint = { x: 0, y: 0 };
let trail: MoveTrail | null = null;
let grab: CellPoint | null = null;
let direct = false;
let ground: CanvasPattern | null = null;
let scale = 1;
/** Rastro que acabou de ser solto, sumindo. */
let fading: { cells: GridPos[]; from: number } | null = null;
const FADE_MS = 260;

const look = () => TOKENS[state.token];
/** Pixels de CSS por pixel do mapa. */
const cssScale = () => scale / (window.devicePixelRatio || 1);
const geometry = () => geometryOf(state.kind);
const restMiddle = () => geometry().shapeCenter(cell, look().size);

function cellUnder(point: CellPoint): GridPos {
  const origin = { col: 0, row: 0 };
  const shape = geometry().shapeCenter(origin, look().size);
  const center = geometry().center(origin);
  return geometry().cellAt({ x: point.x - shape.x + center.x, y: point.y - shape.y + center.y });
}

function hazardAt(pos: GridPos): Hazard | undefined {
  return HAZARDS.find((hazard) => combatantInEffect({ area: hazard.area }, { pos, size: look().size }, { feetPerCell: FEET, grid: state.kind }));
}

// --- Desenho ---

function drawGround() {
  context.fillStyle = ground ?? "#dfe6ee";
  context.fillRect(0, 0, COLS * CELL, ROWS * CELL);
  context.strokeStyle = state.ground === "neve" ? "rgb(40 50 70 / 0.28)" : "rgb(0 0 0 / 0.32)";
  context.lineWidth = 1;
  context.beginPath();
  for (let row = -1; row <= ROWS + 3; row++) {
    for (let col = -1; col <= COLS + 3; col++) {
      geometry()
        .polygon({ col, row })
        .forEach((corner, index) => (index === 0 ? context.moveTo(corner.x * CELL, corner.y * CELL) : context.lineTo(corner.x * CELL, corner.y * CELL)));
      context.closePath();
    }
  }
  context.stroke();
}

/** Nuvem e fogo: só o bastante para ver onde estão (no app, são os efeitos animados). */
function drawHazards() {
  for (const { area, color } of HAZARDS) {
    const x = area.origin.col * CELL;
    const y = area.origin.row * CELL;
    const radius = (area.feet / FEET) * CELL;
    const cloud = context.createRadialGradient(x, y, radius * 0.1, x, y, radius);
    cloud.addColorStop(0, `${color}99`);
    cloud.addColorStop(0.8, `${color}66`);
    cloud.addColorStop(1, `${color}22`);
    context.fillStyle = cloud;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
}

function drawToken(at: CellPoint, lifted: boolean) {
  const { color, text, size } = look();
  const radius = (geometry().drawSpan(size) * CELL * 0.8) / 2;
  context.save();
  context.translate(at.x * CELL, at.y * CELL);
  context.shadowColor = "rgb(0 0 0 / 0.7)";
  context.shadowBlur = lifted ? 18 : 6;
  context.shadowOffsetX = lifted ? 8 : 0;
  context.shadowOffsetY = lifted ? 12 : 3;
  const scaleUp = lifted ? 1.06 : 1;
  context.scale(scaleUp, scaleUp);
  context.fillStyle = "#c9a052";
  context.beginPath();
  context.arc(0, 0, radius, 0, Math.PI * 2);
  context.fill();
  context.shadowColor = "transparent";
  context.fillStyle = color;
  context.beginPath();
  context.arc(0, 0, radius * 0.86, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#221c26";
  context.beginPath();
  context.arc(0, 0, radius * 0.74, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#ece4d4";
  context.font = `700 ${radius * 0.62}px Cinzel, serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, 0, 0);
  context.restore();
}

/** O número em cima do token: a plaquinha nova ou, em *Hoje* e *Antes*, o texto solto do app. */
function drawLabel(at: CellPoint, steps: number) {
  const radius = (geometry().drawSpan(look().size) * CELL * 0.8) / 2;
  if (state.mode !== "hoje" && state.mode !== "antes") {
    const total = direct ? null : `turno ${(state.turnSteps + steps) * FEET} ft`;
    // no celular a página encolhe o mapa: a plaquinha não encolhe junto
    const unit = Math.max(CELL, 40 / cssScale());
    return drawWalkPlate(context, { x: at.x * CELL, y: at.y * CELL - radius * 1.06 - 7 }, unit, direct ? "sem caminho" : `${steps * FEET} ft`, total);
  }
  const label = labelNow(steps);
  context.save();
  context.font = '700 17px "Alegreya Sans", sans-serif';
  context.textAlign = "center";
  context.lineWidth = 5;
  context.lineJoin = "round";
  context.strokeStyle = "#000";
  context.fillStyle = "#fff";
  const y = at.y * CELL - radius - 14;
  context.strokeText(label, at.x * CELL, y);
  context.fillText(label, at.x * CELL, y);
  context.restore();
}

function labelNow(steps: number): string {
  if (state.mode === "hoje") return `${geometry().distance(cell, cellUnder(middle)) * FEET} ft`;
  if (direct) return "sem caminho";
  return `${steps * FEET} ft · turno ${(state.turnSteps + steps) * FEET} ft`;
}

function paintTrail(cells: GridPos[], alpha: number) {
  if (state.mode === "hoje") return;
  context.save();
  // o desenho inteiro some junto, sem mexer nas transparências de cada parte
  const layer = document.createElement("canvas");
  layer.width = canvas.width;
  layer.height = canvas.height;
  const layerContext = layer.getContext("2d")!;
  layerContext.setTransform(context.getTransform());
  drawTrail(layerContext, state.mode, {
    cells,
    size: look().size,
    kind: state.kind,
    cellPx: CELL,
    color: look().color,
    screenPx: 1 / cssScale(),
    harm: cells.map((position) => hazardAt(position) !== undefined),
  });
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalAlpha = alpha;
  context.drawImage(layer, 0, 0);
  context.restore();
}

/** Casas do rastro como ficariam se soltasse agora: a última é a do encaixe. */
const cellsNow = () => (trail ? endTrail(trail, cellUnder(middle), state.kind) : []);

function draw() {
  context.setTransform(scale, 0, 0, scale, 0, 0);
  drawGround();
  drawHazards();
  if (state.light === "noite") {
    context.fillStyle = "rgb(10 14 40 / 0.62)";
    context.fillRect(0, 0, COLS * CELL, ROWS * CELL);
  }
  const cells = cellsNow();
  if (trail && !direct) paintTrail(cells, 1);
  if (fading) {
    const left = 1 - (performance.now() - fading.from) / FADE_MS;
    if (left > 0) {
      paintTrail(fading.cells, left);
      requestAnimationFrame(draw);
    } else fading = null;
  }
  drawToken(middle, trail !== null);
  if (trail) drawLabel(middle, cells.length - 1);
  total.textContent = `${state.turnSteps * FEET} ft`;
}

// --- Arraste ---

function resize() {
  const width = Math.min(COLS * CELL, document.documentElement.clientWidth - 26);
  const ratio = window.devicePixelRatio || 1;
  scale = (width * ratio) / (COLS * CELL);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${(width * ROWS) / COLS}px`;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round((width * ratio * ROWS) / COLS);
  draw();
}

function place(to: GridPos) {
  cell = to;
  middle = restMiddle();
  trail = grab = null;
}

function begin() {
  trail = startTrail(cell, look().size, state.kind);
  fading = null;
  message.textContent = "";
  message.className = "";
}

function moveTo(point: CellPoint) {
  if (!trail) return;
  middle = point;
  trail = extendTrail(trail, point, look().size, state.kind);
  draw();
}

function release() {
  if (!trail) return;
  const cells = cellsNow();
  const to = cells[cells.length - 1];
  const from = cell;
  // Entrar em qualquer passo avisa; hoje, e sem caminho, só valem a saída e a chegada.
  const path = state.mode === "hoje" || direct ? [from, to] : cells;
  const entered = new Set<Hazard>();
  path.forEach((position, index) => {
    const hazard = hazardAt(position);
    if (hazard && index > 0 && hazardAt(path[index - 1]) !== hazard) entered.add(hazard);
  });
  if (state.mode !== "hoje" && !direct) {
    state.turnSteps += cells.length - 1;
    fading = { cells, from: performance.now() };
  }
  place(to);
  message.className = entered.size > 0 ? "warn" : "";
  message.textContent =
    entered.size > 0 ? [...entered].map((hazard) => `Aviso: entrou em ${hazard.name} (${hazard.damage})`).join(" · ") : "Nenhum aviso de dano.";
  direct = false;
  draw();
}

function pointOf(event: PointerEvent): CellPoint {
  const box = canvas.getBoundingClientRect();
  return { x: ((event.clientX - box.left) / box.width) * COLS, y: ((event.clientY - box.top) / box.height) * ROWS };
}

canvas.addEventListener("pointerdown", (event) => {
  const point = pointOf(event);
  // folga para o dedo
  if (Math.hypot(point.x - middle.x, point.y - middle.y) > geometry().drawSpan(look().size) * 0.6) return;
  canvas.setPointerCapture(event.pointerId);
  grab = { x: point.x - middle.x, y: point.y - middle.y };
  direct = event.ctrlKey;
  begin();
  draw();
});
canvas.addEventListener("pointermove", (event) => {
  if (!grab) return;
  direct = event.ctrlKey;
  // todos os pontos do mouse entre dois quadros, como o navegador os guardou
  const moves = event.getCoalescedEvents?.() ?? [];
  for (const move of moves.length > 0 ? moves : [event]) {
    const point = pointOf(move);
    moveTo({ x: point.x - grab.x, y: point.y - grab.y });
  }
});
canvas.addEventListener("pointerup", () => release());
canvas.addEventListener("pointercancel", () => {
  place(cell);
  draw();
});
for (const type of ["keydown", "keyup"] as const) {
  window.addEventListener(type, (event) => {
    if (event.key !== "Control" || !trail) return;
    direct = type === "keydown";
    draw();
  });
}

// --- Demonstrações: a mão torta de verdade, com o tempo de um arraste ---

const DEMOS: Record<string, { from: GridPos; points: [number, number][] }> = {
  diagonal: {
    from: { col: 1, row: 1 },
    points: [
      [2.6, 2.3],
      [3.35, 3.7],
      [4.7, 4.35],
      [5.6, 5.7],
    ],
  },
  mistura: {
    from: { col: 1, row: 8 },
    points: [
      [4.5, 8.3],
      [4.6, 6.5],
      [6.6, 4.4],
      [6.5, 1.5],
    ],
  },
  atravessa: {
    from: { col: 5, row: 4 },
    points: [
      [9, 4.8],
      [13.5, 4.4],
      [15.5, 3.5],
    ],
  },
  contorna: {
    from: { col: 5, row: 4 },
    points: [
      [5.6, 7.4],
      [8.5, 8.6],
      [13.4, 7.5],
      [14.5, 3.5],
    ],
  },
  volta: {
    from: { col: 3, row: 4 },
    points: [
      [9.5, 4.5],
      [6.4, 4.6],
      [6.5, 9.4],
      [10.5, 9.5],
    ],
  },
};
let demoRun = 0;

async function demo(name: string, letGo: boolean) {
  const run = ++demoRun;
  const { from, points } = DEMOS[name];
  place(from);
  begin();
  for (const [x, y] of points) {
    const start = { ...middle };
    const steps = Math.ceil(Math.hypot(x - start.x, y - start.y) * 7);
    for (let step = 1; step <= steps; step++) {
      moveTo({ x: start.x + ((x - start.x) * step) / steps, y: start.y + ((y - start.y) * step) / steps });
      await new Promise((next) => setTimeout(next, 16));
      if (run !== demoRun) return;
    }
  }
  if (letGo) {
    await new Promise((next) => setTimeout(next, 900));
    if (run === demoRun) release();
  }
}
canvas.addEventListener("pointerdown", () => demoRun++, { capture: true });

// --- Botões ---

async function loadGround() {
  const name = GROUNDS[state.ground];
  ground = null;
  if (name) {
    const image = new Image();
    image.src = name;
    await image.decode();
    ground = context.createPattern(image, "repeat");
    ground?.setTransform(new DOMMatrix().scale((CELL * 4) / image.width));
  }
  draw();
}

function group(id: string, choose: (value: string) => void) {
  const box = document.querySelector<HTMLElement>(`#${id}`)!;
  for (const button of box.querySelectorAll<HTMLButtonElement>("button[data-v]")) {
    button.onclick = () => {
      for (const other of box.querySelectorAll("button")) other.classList.toggle("on", other === button);
      choose(button.dataset.v!);
      draw();
    };
  }
}
group("mode", (value) => (state.mode = value as Mode));
group("ground", (value) => {
  state.ground = value;
  void loadGround();
});
group("light", (value) => (state.light = value));
group("grid", (value) => {
  demoRun++;
  state.kind = value as GridKind;
  place(cell);
});
group("token", (value) => {
  demoRun++;
  state.token = Number(value);
  place(cell);
});
for (const button of document.querySelectorAll<HTMLButtonElement>("#demo button")) button.onclick = () => void demo(button.dataset.v!, true);
document.querySelector<HTMLButtonElement>("#zero")!.onclick = () => {
  state.turnSteps = 0;
  draw();
};
window.onresize = resize;

/** Para tirar foto: a demonstração parada no fim, sem soltar. */
Object.assign(window, { rastro: { demo, state, cells: () => cellsNow().map((one) => `${one.col},${one.row}`) } });

place(cell);
resize();
void loadGround();
void document.fonts.ready.then(draw);
