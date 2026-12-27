// Página de teste dos marcadores na cena (B-91, docs/design/marcadores-cena.md). O alfinete e o token são os do app; o
// chão, a névoa e o cartão são imitações. Aberta por `npm run paginas`, que compila este arquivo na hora.
import { WORLD_PIN_ICONS, type WorldPinIcon } from "@rpg/shared";
import { tokenArt, type FrameKind } from "../../client/src/map/tokenArt";
import { PIN_ICON_PATHS } from "../../client/src/map/world/pinIcons";
import { pinPicture, type PinPicture } from "../../client/src/map/world/pinPicture";

type Look = "pin" | "glow" | "seal";

interface Marker {
  id: number;
  x: number;
  y: number;
  icon: WorldPinIcon;
  name: string;
  text: string;
  secret: string;
  entry: string;
  hidden: boolean;
}

const ICONS = WORLD_PIN_ICONS.filter((icon) => icon !== "party");
const ICON_NAMES: Partial<Record<WorldPinIcon, string>> = {
  battle: "Batalha",
  dungeon: "Masmorra",
  cave: "Caverna",
  tavern: "Taverna",
  ship: "Navio",
  camp: "Fogueira",
  death: "Caveira",
  grave: "Túmulo",
  ghost: "Assombração",
  monster: "Fera",
  spider: "Aranha",
  treasure: "Tesouro",
  key: "Chave",
  throne: "Coroa",
  temple: "Templo",
  castle: "Castelo",
  bridge: "Ponte",
  magic: "Magia",
  danger: "Perigo",
  mystery: "Mistério",
  flag: "Bandeira",
  star: "Estrela",
};
const GROUNDS: Record<string, string> = { pedra: "stone_02.webp", grama: "grass_01.webp", terra: "dirt_01.webp", neve: "" };
/** Entradas de mentira do diário: título e se está liberada. */
const JOURNAL = new Map([
  ["O culto da cripta", false],
  ["Sessão 4: a queda da ponte", true],
]);
/** Daqui para a direita o grupo ainda não descobriu, em casas. */
const FOG_FROM = 12;

const markers: Marker[] = [
  {
    id: 1,
    x: 2.5,
    y: 3.5,
    icon: "temple",
    name: "Altar rachado",
    text: "Runas em dracônico cobrem a pedra. Uma delas ainda brilha.",
    secret: "Teste de Arcanismo CD 15: ler em voz alta abre a cripta.",
    entry: "O culto da cripta",
    hidden: false,
  },
  { id: 2, x: 5.5, y: 2.5, icon: "danger", name: "Fosso com estacas", text: "", secret: "CD 13 para notar. 2d6 perfurante.", entry: "", hidden: true },
  { id: 3, x: 7.5, y: 5.5, icon: "battle", name: "Marcas de luta", text: "Sangue seco, de uns dois dias.", secret: "", entry: "Sessão 4: a queda da ponte", hidden: false },
  { id: 4, x: 4.5, y: 6.5, icon: "treasure", name: "Baú do capitão", text: "", secret: "Só aparece se moverem o tapete.", entry: "", hidden: true },
  { id: 5, x: 10.3, y: 3.2, icon: "mystery", name: "", text: "O ar aqui é gelado.", secret: "", entry: "", hidden: false },
  { id: 6, x: 14.5, y: 4.5, icon: "ghost", name: "A noiva", text: "Uma mulher chora de costas para a porta.", secret: "É a filha do barão.", entry: "", hidden: false },
];
const TOKENS: { x: number; y: number; kind: FrameKind; color: string; initials: string }[] = [
  { x: 7.5, y: 5.5, kind: "ally", color: "#5b9bf0", initials: "AR" },
  { x: 3.5, y: 3.5, kind: "ally", color: "#4fbf8b", initials: "LI" },
  { x: 9.5, y: 6.5, kind: "mob", color: "#e2574c", initials: "GO" },
];

const state = { look: "pin" as Look, role: "gm", order: "behind", ground: "pedra", light: "dia", zoom: 58 };
const map = document.querySelector<HTMLElement>("#map")!;
const canvas = document.querySelector<HTMLCanvasElement>("#board")!;
const context = canvas.getContext("2d")!;
const tip = document.querySelector<HTMLElement>("#tip")!;
const card = document.querySelector<HTMLElement>("#card")!;
let pattern: CanvasPattern | null = null;
let pickedId: number | null = null;
let nextId = 100;

const isGm = () => state.role === "gm";
const nameOf = (marker: Marker) => marker.name || ICON_NAMES[marker.icon] || "";
/** O que esta pessoa recebe do servidor, de cima para baixo: o de baixo cobre o de cima. */
const received = () => markers.filter((marker) => isGm() || (!marker.hidden && marker.x < FOG_FROM)).sort((first, second) => first.y - second.y);

// --- Desenho do marcador ---

const ratio = () => Math.max(1, Math.min(2, window.devicePixelRatio || 1));

function blank(width: number, height: number): { canvas: HTMLCanvasElement; pen: CanvasRenderingContext2D } {
  const sheet = document.createElement("canvas");
  sheet.width = Math.ceil(width * ratio());
  sheet.height = Math.ceil(height * ratio());
  const pen = sheet.getContext("2d")!;
  pen.scale(ratio(), ratio());
  return { canvas: sheet, pen };
}

/** B: a forma do alfinete do app, com um fio claro em volta (solta do chão escuro) e metal cinza no que só o mestre vê. */
function outlinedPicture({ icon, hidden }: Marker, picked: boolean): PinPicture {
  const unit = 15;
  const margin = 4;
  const [wide, tall] = [unit * 2 + margin * 2, unit * 2.6 + margin * 2];
  const { canvas: sheet, pen } = blank(wide, tall);
  pen.translate(wide / 2, margin + unit * 2.4);
  pen.scale(unit, unit);
  pen.fillStyle = "rgb(0 0 0 / 0.35)";
  pen.beginPath();
  pen.ellipse(0, 0, 0.42, 0.16, 0, 0, Math.PI * 2);
  pen.fill();
  pen.translate(0, -1.42);
  const body = new Path2D("M0 1.4C-.2 .95 -.8 .62 -.8 0A.8 .8 0 0 1 .8 0C.8 .62 .2 .95 0 1.4Z");
  pen.lineJoin = "round";
  pen.lineWidth = picked ? 0.46 : 0.32;
  pen.strokeStyle = picked ? "#ffd98a" : "#f3e6c8";
  pen.stroke(body);
  pen.lineWidth = 0.12;
  pen.strokeStyle = "#1c1420";
  pen.stroke(body);
  const metal = pen.createLinearGradient(-0.6, -0.8, 0.5, 1);
  (hidden ? ["#a9a3b3", "#6d6678", "#443e4e"] : ["#e6c78f", "#a9844f", "#6d5130"]).forEach((color, index) => metal.addColorStop(index / 2, color));
  pen.fillStyle = metal;
  pen.fill(body);
  pen.fillStyle = "#1f1b25";
  pen.beginPath();
  pen.arc(0, 0, 0.6, 0, Math.PI * 2);
  pen.fill();
  if (hidden) {
    pen.setLineDash([0.2, 0.14]);
    pen.lineWidth = 0.08;
    pen.strokeStyle = "#ece4d4";
    pen.stroke();
    pen.setLineDash([]);
  }
  pen.scale(0.038, 0.038);
  pen.translate(-12, -12);
  pen.lineWidth = 2.2;
  pen.lineCap = "round";
  pen.strokeStyle = "#fbf3e2";
  pen.stroke(new Path2D(PIN_ICON_PATHS[icon]));
  return { canvas: sheet, left: -wide / 2, top: -margin - unit * 2.4, width: wide, height: tall };
}

/** C: selo de cera deitado no ponto, sem haste: menor, mas não aponta o lugar exato. */
function sealPicture({ icon, hidden }: Marker, picked: boolean): PinPicture {
  const size = 34;
  const { canvas: sheet, pen } = blank(size, size);
  pen.translate(size / 2, size / 2);
  pen.shadowColor = "rgb(0 0 0 / 0.6)";
  pen.shadowBlur = 4;
  pen.shadowOffsetY = 1.5;
  const wax = pen.createRadialGradient(-4, -5, 1, 0, 0, 14);
  (hidden ? ["#6b6374", "#3d3646", "#28222f"] : ["#d9604f", "#a02f28", "#6b1b18"]).forEach((color, index) => wax.addColorStop(index / 2, color));
  pen.fillStyle = wax;
  pen.beginPath();
  for (let step = 0; step <= 60; step++) {
    const angle = (step / 60) * Math.PI * 2;
    const radius = 13.2 + Math.sin(angle * 5 + 1) * 0.7 + Math.sin(angle * 9) * 0.4;
    pen.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  pen.closePath();
  pen.fill();
  pen.shadowColor = "transparent";
  pen.lineWidth = picked ? 2 : 1;
  pen.strokeStyle = picked ? "#fff1cf" : "#1c1420";
  pen.stroke();
  pen.beginPath();
  pen.arc(0, 0, 10.2, 0, Math.PI * 2);
  pen.lineWidth = 1;
  pen.strokeStyle = hidden ? "#d8b47a" : "rgb(255 220 200 / 0.45)";
  if (hidden) pen.setLineDash([3, 2]);
  pen.stroke();
  pen.setLineDash([]);
  pen.scale(0.6, 0.6);
  pen.translate(-12, -12);
  pen.lineWidth = 2;
  pen.lineCap = pen.lineJoin = "round";
  pen.strokeStyle = "#fbeee0";
  pen.stroke(new Path2D(PIN_ICON_PATHS[icon]));
  return { canvas: sheet, left: -size / 2, top: -size / 2, width: size, height: size };
}

const pictures = new Map<string, PinPicture>();
function pictureOf(marker: Marker): PinPicture | null {
  const picked = marker.id === pickedId;
  const key = [state.look, marker.icon, marker.hidden, picked, ratio()].join("|");
  const known = pictures.get(key);
  if (known) return known;
  const picture =
    state.look === "seal"
      ? sealPicture(marker, picked)
      : state.look === "glow"
        ? outlinedPicture(marker, picked)
        : pinPicture({ icon: marker.icon, image: null, hidden: marker.hidden, picked });
  if (!picture) return null;
  pictures.set(key, picture);
  return picture;
}

// --- Mapa ---

const width = () => map.clientWidth;
const height = () => map.clientHeight;

function drawGround() {
  const cell = state.zoom;
  context.fillStyle = "#dfe6ee";
  context.fillRect(0, 0, width(), height());
  if (pattern) {
    // a textura acompanha o zoom, como no mapa
    pattern.setTransform(new DOMMatrix().scale(cell / 90));
    context.fillStyle = pattern;
    context.fillRect(0, 0, width(), height());
  }
  context.strokeStyle = state.ground === "neve" ? "rgb(40 50 70 / 0.28)" : "rgb(0 0 0 / 0.32)";
  context.lineWidth = 1;
  context.beginPath();
  for (let x = 0; x <= width(); x += cell) {
    context.moveTo(x, 0);
    context.lineTo(x, height());
  }
  for (let y = 0; y <= height(); y += cell) {
    context.moveTo(0, y);
    context.lineTo(width(), y);
  }
  context.stroke();
  if (state.light === "noite") {
    context.fillStyle = "rgb(10 14 40 / 0.62)";
    context.fillRect(0, 0, width(), height());
  }
}

function drawTokens() {
  const radius = state.zoom * 0.42;
  for (const token of TOKENS) {
    const { canvas: art, extent } = tokenArt(
      { kind: token.kind, boss: false, r: radius, color: token.color, avatar: null, initials: token.initials, down: false, groundShadow: true },
      ratio(),
    );
    context.drawImage(art, token.x * state.zoom - extent, token.y * state.zoom - extent, extent * 2, extent * 2);
  }
}

function drawMarkers() {
  for (const marker of received()) {
    const picture = pictureOf(marker);
    if (picture) context.drawImage(picture.canvas, marker.x * state.zoom + picture.left, marker.y * state.zoom + picture.top, picture.width, picture.height);
  }
}

/** Parte não descoberta: fechada para o jogador, só escurecida para o mestre. */
function drawFog() {
  const from = FOG_FROM * state.zoom;
  context.fillStyle = isGm() ? "rgb(12 10 16 / 0.5)" : "#0e0c12";
  context.fillRect(from, 0, Math.max(0, width() - from), height());
}

function draw() {
  const pixels = window.devicePixelRatio || 1;
  canvas.style.width = `${width()}px`;
  canvas.style.height = `${height()}px`;
  canvas.width = Math.round(width() * pixels);
  canvas.height = Math.round(height() * pixels);
  context.setTransform(pixels, 0, 0, pixels, 0, 0);
  drawGround();
  drawFog();
  if (state.order === "behind") drawMarkers();
  drawTokens();
  if (state.order === "front") drawMarkers();
}

// --- Cartão ---

const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);
const iconSvg = (icon: WorldPinIcon) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${PIN_ICON_PATHS[icon]}"/></svg>`;

function gmCard(marker: Marker): string {
  const locked = !marker.hidden && marker.entry !== "" && JOURNAL.get(marker.entry) === false;
  return `
    <div class="head">Marcador<button class="close" data-do="close" aria-label="Fechar">×</button></div>
    <div><label for="name">Nome</label><input id="name" data-field="name" maxlength="60" value="${escapeHtml(marker.name)}" placeholder="${ICON_NAMES[marker.icon] ?? ""}"></div>
    <div><span class="label">Ícone</span><div class="icons">${ICONS.map(
      (icon) => `<button data-icon="${icon}" class="${icon === marker.icon ? "on" : ""}" title="${ICON_NAMES[icon] ?? ""}" aria-label="${ICON_NAMES[icon] ?? ""}">${iconSvg(icon)}</button>`,
    ).join("")}</div></div>
    <div><label for="text">Texto</label><textarea id="text" data-field="text">${escapeHtml(marker.text)}</textarea></div>
    <div class="secret"><label for="secret">🔒 Só você vê</label><textarea id="secret" data-field="secret">${escapeHtml(marker.secret)}</textarea></div>
    <div><label for="entry">Diário</label><select id="entry" data-field="entry"><option value="">Nenhuma entrada</option>${[...JOURNAL.keys()]
      .map((title) => `<option${title === marker.entry ? " selected" : ""}>${escapeHtml(title)}</option>`)
      .join("")}</select></div>
    <div><span class="label">Quem vê</span><div class="seen"><button data-do="hide" class="${marker.hidden ? "on" : ""}">Só eu</button><button data-do="show" class="${marker.hidden ? "" : "on"}">Todos</button></div></div>
    ${locked ? `<div class="warn">A entrada do diário ainda está fechada para os jogadores.<br><button data-do="release">Liberar a entrada</button></div>` : ""}
    <button class="remove" data-do="remove">Apagar</button>`;
}

function playerCard(marker: Marker): string {
  const open = marker.entry !== "" && JOURNAL.get(marker.entry) === true;
  return `
    <div class="head">${escapeHtml(nameOf(marker))}<button class="close" data-do="close" aria-label="Fechar">×</button></div>
    ${marker.text ? `<div class="text">${escapeHtml(marker.text)}</div>` : ""}
    ${open ? `<button>Ler no diário</button>` : ""}`;
}

function render() {
  const marker = received().find(({ id }) => id === pickedId);
  if (!marker) pickedId = null;
  card.hidden = !marker;
  if (marker) card.innerHTML = isGm() ? gmCard(marker) : playerCard(marker);
  draw();
}

card.addEventListener("input", (event) => {
  const field = event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
  const marker = markers.find(({ id }) => id === pickedId);
  const name = field.dataset.field;
  if (!marker) return;
  if (name === "name" || name === "text" || name === "secret") marker[name] = field.value;
  if (name === "entry") {
    marker.entry = field.value;
    render();
  }
});
card.addEventListener("click", (event) => {
  const button = event.target instanceof Element ? event.target.closest("button") : null;
  const marker = markers.find(({ id }) => id === pickedId);
  if (!button || !marker) return;
  const icon = ICONS.find((known) => known === button.dataset.icon);
  if (icon) marker.icon = icon;
  const action = button.dataset.do;
  if (action === "close") pickedId = null;
  if (action === "hide") marker.hidden = true;
  if (action === "show") marker.hidden = false;
  if (action === "release") JOURNAL.set(marker.entry, true);
  if (action === "remove") markers.splice(markers.indexOf(marker), 1);
  render();
});

// --- Mouse e toque ---

function pointOf(event: MouseEvent) {
  const box = canvas.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}

function markerAt(point: { x: number; y: number }): Marker | undefined {
  // o de baixo no mapa está por cima no desenho
  return received()
    .reverse()
    .find((marker) => {
      const picture = pictureOf(marker);
      if (!picture) return false;
      const [x, y] = [point.x - marker.x * state.zoom - picture.left, point.y - marker.y * state.zoom - picture.top];
      return x >= 0 && y >= 0 && x <= picture.width && y <= picture.height;
    });
}

function showTip(marker: Marker | undefined) {
  tip.hidden = !marker;
  canvas.style.cursor = marker ? "pointer" : "";
  const picture = marker && pictureOf(marker);
  if (!marker || !picture) return;
  tip.innerHTML = `${escapeHtml(nameOf(marker))}${marker.hidden ? "<small>só você vê</small>" : ""}`;
  tip.style.left = `${marker.x * state.zoom}px`;
  tip.style.top = `${marker.y * state.zoom + picture.top - 4}px`;
}

let grab: { marker: Marker; from: { x: number; y: number }; moved: boolean } | null = null;
canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  const point = pointOf(event);
  const marker = markerAt(point);
  if (!marker) {
    pickedId = null;
    return render();
  }
  canvas.setPointerCapture(event.pointerId);
  grab = { marker, from: point, moved: false };
});
canvas.addEventListener("pointermove", (event) => {
  const point = pointOf(event);
  if (!grab) return showTip(event.pointerType === "mouse" ? markerAt(point) : undefined);
  if (!isGm() || (!grab.moved && Math.hypot(point.x - grab.from.x, point.y - grab.from.y) < 4)) return;
  grab.moved = true;
  grab.marker.x += (point.x - grab.from.x) / state.zoom;
  grab.marker.y += (point.y - grab.from.y) / state.zoom;
  grab.from = point;
  showTip(undefined);
  draw();
});
canvas.addEventListener("pointerup", () => {
  if (grab && !grab.moved) {
    pickedId = grab.marker.id;
    showTip(undefined);
    render();
  }
  grab = null;
});
canvas.addEventListener("pointercancel", () => (grab = null));
canvas.addEventListener("pointerleave", () => showTip(undefined));
canvas.addEventListener("contextmenu", (event) => {
  event.preventDefault();
  if (!isGm()) return;
  const point = pointOf(event);
  const marker: Marker = { id: nextId++, x: point.x / state.zoom, y: point.y / state.zoom, icon: "flag", name: "", text: "", secret: "", entry: "", hidden: true };
  markers.push(marker);
  pickedId = marker.id;
  render();
  card.querySelector<HTMLInputElement>("#name")?.focus();
});

// --- Botões da página ---

async function loadGround() {
  const file = GROUNDS[state.ground];
  pattern = null;
  if (file) {
    const picture = new Image();
    picture.src = file;
    await picture.decode();
    pattern = context.createPattern(picture, "repeat");
  }
  render();
}

function choices(group: string, choose: (value: string) => void) {
  const box = document.querySelector<HTMLElement>(`#${group}`)!;
  box.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("button") : null;
    if (!button) return;
    for (const other of box.querySelectorAll("button")) other.classList.toggle("on", other === button);
    choose(button.dataset.v ?? "");
    render();
  });
}
choices("look", (value) => (state.look = value === "glow" || value === "seal" ? value : "pin"));
choices("role", (value) => (state.role = value));
choices("order", (value) => (state.order = value));
choices("light", (value) => (state.light = value));
choices("zoom", (value) => (state.zoom = Number(value)));
choices("ground", (value) => {
  state.ground = value;
  void loadGround();
});
window.addEventListener("resize", draw);
void Promise.all([document.fonts.load("700 16px Cinzel"), document.fonts.load('500 15px "Alegreya Sans"')]).then(loadGround);
