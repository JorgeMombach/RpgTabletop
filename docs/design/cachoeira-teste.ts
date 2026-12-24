// Página de teste da cachoeira (B-79, docs/design/cachoeira.md). O chão, a água, o relevo, as pontes, os objetos, a luz e
// o clima são os do app (`GroundRenderer`); só o passo da queda é novo, num gancho logo depois do relevo
// (`cachoeira-gerar.mjs`). "Hoje" desliga o passo: é o app de agora.
import {
  fieldScale,
  LIGHT_PRESETS,
  paintRelief,
  paintTerrain,
  reliefAffected,
  reliefFields,
  riverField,
  TERRAINS,
  toHalfFloat,
  waterBounds,
  waterField,
  waterHalfWidth,
  type Bridge,
  type LightId,
  type MapProp,
  type PropKind,
  type ReliefChunks,
  type TerrainChunks,
  type TerrainId,
  type WaterCurrent,
} from "@rpg/shared";
import { GROUND_BANDS } from "../../client/src/map/ground/groundBands";
import { bindTextures, createTexture, linkProgram, uniformOf, useVertices, vertexBuffer, type GroundView, type Program } from "../../client/src/map/ground/glKit";
import { GroundRenderer } from "../../client/src/map/ground/GroundRenderer";
import type { LightSource } from "../../client/src/map/ground/lightPass";
import { packReliefWindow } from "../../client/src/map/ground/reliefPack";
import type { SceneLight } from "../../client/src/map/ground/sceneLight";
import type { WaterGpuField } from "../../client/src/map/ground/waterTypes";
import { filteredWatercolor, TERRAIN_ART } from "../../client/src/map/terrain/terrainArt";
import { FALL_FRAGMENT, FALL_VERTEX } from "./cachoeira-glsl";
import { fallField, findWaterfalls, type FallField } from "./cachoeira-regra";

const COLS = 24;
const ROWS = 16;
const CELL = 48;

type Style = "hoje" | "veu" | "rochas" | "forte";
/** Rocha à mostra, branco e névoa de cada variação. */
const STYLES: Record<Exclude<Style, "hoje">, { rocks: number; white: number; mist: number }> = {
  veu: { rocks: 0, white: 0.55, mist: 0.6 },
  rochas: { rocks: 1, white: 0.9, mist: 0.8 },
  forte: { rocks: 0, white: 1.5, mist: 1.25 },
};

interface Scene {
  terrain: TerrainChunks;
  relief: ReliefChunks;
  currents: WaterCurrent[];
  bridges: Bridge[];
  props: MapProp[];
  torches: [number, number][];
  snow: boolean;
  indoor: boolean;
}

type Path = [number, number][];

/** Pincel de cena: as mesmas pinturas do app. */
class Painter {
  readonly scene: Scene = { terrain: {}, relief: {}, currents: [], bridges: [], props: [], torches: [], snow: false, indoor: false };

  ground(terrain: TerrainId, from: [number, number] = [0, 0], to: [number, number] = [COLS, ROWS]) {
    paintTerrain(this.scene.terrain, { terrain, radius: 1, strength: 1, points: [], rect: { from: { x: from[0], y: from[1] }, to: { x: to[0], y: to[1] } } });
    return this;
  }
  brush(terrain: TerrainId, path: Path, width: number) {
    const points: Path = [path[0]];
    for (let k = 0; k + 1 < path.length; k++) {
      const [[ax, ay], [bx, by]] = [path[k], path[k + 1]];
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 4);
      for (let step = 1; step <= steps; step++) points.push([ax + ((bx - ax) * step) / steps, ay + ((by - ay) * step) / steps]);
    }
    paintTerrain(this.scene.terrain, { terrain, radius: width / 2, strength: 1, points: points.flat() });
    return this;
  }
  /** Relevo por conta: `inside` diz quais pontos ficam no nível. */
  level(level: number, inside: (x: number, y: number) => boolean, soft = false) {
    for (let y = -3; y <= ROWS + 3; y += 0.25)
      for (let x = -3; x <= COLS + 3; x += 0.25) if (inside(x, y)) paintRelief(this.scene.relief, { level, soft, radius: 0.13, points: [x, y] });
    return this;
  }
  current(path: Path) {
    this.scene.currents.push({ id: `c${this.scene.currents.length}`, points: path.flat() });
    return this;
  }
  prop(kind: PropKind, col: number, row: number, size = 1) {
    const seed = this.scene.props.length * 7 + 3;
    this.scene.props.push({ id: `p${seed}`, kind, col, row, size, rotation: (seed * 37) % 360, seed, above: false, blocks: false });
    return this;
  }
}

/** Curva macia pelos pontos (para rio e correnteza). */
function smooth(points: Path): Path {
  const out: Path = [];
  for (let k = 0; k + 1 < points.length; k++) {
    const [a, b, c, d] = [points[Math.max(0, k - 1)], points[k], points[k + 1], points[Math.min(points.length - 1, k + 2)]];
    for (let step = 0; step < 12; step++) {
      const t = step / 12;
      const at = (axis: 0 | 1) =>
        0.5 * (2 * b[axis] + (c[axis] - a[axis]) * t + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t + (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t ** 3);
      out.push([at(0), at(1)]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

const wave = (x: number) => Math.sin(x * 0.55) * 0.5 + Math.sin(x * 1.3 + 1) * 0.22;

const SCENES: Record<string, () => Scene> = {
  "Rio no bosque": () => {
    const river = smooth([[13, -2], [12, 3], [12.4, 6.5], [11.4, 10], [8, 13], [6, 18]]);
    const painter = new Painter().ground("grass").brush("grassDry", smooth([[4, 4], [6, 3]]), 5).brush("packedEarth", smooth([[17, 9], [20, 10], [25, 10]]), 1.8);
    painter.level(1, (x, y) => y < 6.5 + wave(x)).brush("water", river, 3.4).brush("water", [[11.4, 10.2]], 6).brush("waterDark", [[11.4, 10.4]], 2.6).current(river);
    const plants: [PropKind, number, number, number][] = [["tree", 3, 3, 1.2], ["tree", 6.5, 1.8, 1], ["pine", 18.5, 2.6, 1.1], ["tree", 21.5, 4, 1.2], ["bush", 9, 4.8, 1], ["bush", 15.6, 9.2, 1], ["tree", 18.5, 13, 1.2], ["pine", 2.6, 10.6, 1.1], ["boulder", 8.3, 9.5, 0.8], ["stones", 14.4, 12.2, 1], ["tree", 13.5, 14.6, 1]];
    for (const plant of plants) painter.prop(...plant);
    return painter.scene;
  },
  "Larga e estreita": () => {
    const painter = new Painter().ground("grass").level(1, (x, y) => y < 6 + wave(x) * 0.8);
    painter.ground("water", [6, 0], [16, 16]).brush("water", [[2.5, -1], [2.7, 17]], 1.4).brush("water", [[20.5, -1], [20.5, 17]], 2.4).brush("waterDark", [[11, 11], [11, 13]], 5);
    return painter.current([[11, -1], [11, 17]]).current([[2.5, -1], [2.7, 17]]).current([[20.5, -1], [20.5, 17]]).scene;
  },
  "Vários níveis": () => {
    const painter = new Painter().ground("grass").ground("stone", [0, 0], [24, 4]);
    painter.level(1, (x, y) => y < 10.5 + wave(x) || x > 12.5).level(2, (x, y) => y < 6.8 + wave(x + 2) || (x > 12.5 && y < 7)).level(3, (x, y) => y < 3 + wave(x + 4) || (x > 12.5 && y < 7 + wave(x))).level(0, (x, y) => x > 12.5 && y >= 7 + wave(x));
    painter.brush("water", [[6, -1], [6.4, 6], [6, 17]], 3).brush("water", [[18, -1], [18, 17]], 3.6);
    return painter.current([[6, -1], [6.4, 6], [6, 17]]).current([[18, -1], [18, 17]]).scene;
  },
  "Diagonal e curva": () => {
    const river = smooth([[2, -2], [6, 3], [11, 7], [15, 12], [22, 18]]);
    const painter = new Painter().ground("grass").level(1, (x, y) => x + y < 16.5 + wave(x - y) * 1.3).brush("water", river, 3.6).current(river);
    // penhasco redondo com um lago em cima, caindo para todo lado de uma ponta
    painter.level(1, (x, y) => Math.hypot(x - 18.5, y - 3.6) < 3.4).brush("water", [[18.5, 2.6], [17.6, 9]], 3.2);
    return painter.scene;
  },
  "Sem queda": () => {
    // rampa suave; lago encostado no penhasco; água que para na beira; buraco com sobra de pincel
    const painter = new Painter().ground("grass").level(1, (x, y) => x < 7 && y < 7, true).level(1, (x, y) => x >= 8 && y < 6);
    painter.brush("water", [[3.5, -1], [3.5, 17]], 2.6).ground("water", [8.5, 6.2], [13, 12]).ground("water", [15, 0], [18, 6]);
    painter.level(-1, (x, y) => Math.hypot(x - 20, y - 11) < 2.7).brush("water", [[20, 11]], 6.3);
    return painter.current([[3.5, -1], [3.5, 17]]).scene;
  },
  "Mar e água funda": () => {
    const painter = new Painter().ground("grass").ground("sea", [0, 8], [24, 16]).level(1, (x, y) => y < 7.6 + wave(x));
    painter.brush("water", [[6, -1], [6, 8.2]], 2.8).brush("waterDark", [[15, -1], [15, 7.6]], 4).ground("sea", [0, 8.6], [24, 16]);
    return painter.current([[6, -1], [6, 10]]).current([[15, -1], [15, 10]]).scene;
  },
  "Correnteza contrária": () => {
    const painter = new Painter().ground("grass").level(1, (x, y) => y < 6.5 + wave(x) * 0.7);
    for (const col of [4, 12, 20]) painter.brush("water", [[col, -1], [col, 17]], 3);
    return painter.current([[4, -1], [4, 17]]).current([[20, 17], [20, -1]]).scene;
  },
  "Ponte e pedras": () => {
    const painter = new Painter().ground("grass").level(1, (x, y) => y < 6.5 + wave(x) * 0.6).brush("water", [[7, -1], [7, 17]], 4).brush("water", [[17.5, -1], [17.5, 17]], 4);
    painter.scene.bridges.push({ id: "b1", from: { x: 4, y: 8.6 }, to: { x: 10, y: 8.6 }, width: 2, kind: "plank" });
    painter.scene.bridges.push({ id: "b2", from: { x: 14.5, y: 4.5 }, to: { x: 20.5, y: 4.5 }, width: 1, kind: "rope" });
    painter.prop("boulder", 17, 9, 0.8).prop("stones", 18.4, 10.4, 1).prop("log", 16.6, 6.9, 1);
    return painter.current([[7, -1], [7, 17]]).current([[17.5, -1], [17.5, 17]]).scene;
  },
  Neve: () => {
    const painter = new Painter().ground("snow").level(1, (x, y) => y < 6.5 + wave(x)).brush("water", [[12, -1], [12, 17]], 4).brush("water", [[12, 11]], 7);
    painter.prop("pine", 4, 3, 1.2).prop("pine", 19, 4, 1.1).prop("pine", 5, 12, 1.2);
    painter.scene.snow = true;
    return painter.current([[12, -1], [12, 17]]).scene;
  },
  Caverna: () => {
    const painter = new Painter().ground("stone").level(1, (x, y) => y < 6.5 + wave(x)).brush("water", [[12, -1], [12, 17]], 3.4).brush("water", [[12, 11]], 6);
    painter.scene.torches.push([8.4, 9.4], [15.8, 8.8]);
    painter.scene.indoor = true;
    return painter.current([[12, -1], [12, 17]]).scene;
  },
};

// ---------- contas que no app são do Worker ----------

function waterFieldsOf(scene: Scene): WaterGpuField[] {
  return waterBounds(scene.terrain, 2).map((rect) => {
    const perCell = fieldScale(rect, 24, 2048);
    const field = waterField(scene.terrain, rect, perCell, scene.relief, { cols: COLS, rows: ROWS });
    const river = riverField(field, scene.currents);
    for (let index = 0; index < field.rock.length; index++) river[index * 4 + 3] = field.rock[index];
    const halfWidth = waterHalfWidth(field.sdf, field.width, field.height, 2 * perCell);
    const sdfDeep = new Uint16Array(field.width * field.height * 4);
    for (let index = 0; index < field.sdf.length; index++) {
      sdfDeep[index * 4] = toHalfFloat(field.sdf[index]);
      sdfDeep[index * 4 + 1] = toHalfFloat(field.deep[index]);
      sdfDeep[index * 4 + 2] = toHalfFloat(halfWidth[index] / perCell);
      sdfDeep[index * 4 + 3] = toHalfFloat(field.sea[index]);
    }
    const rocks = scene.props.filter((prop) => prop.kind === "boulder" || prop.kind === "stones").map((prop) => ({ col: prop.col, row: prop.row, radius: 0.35 * prop.size }));
    return { rect, perCell, width: field.width, height: field.height, sdfDeep, shore: new Uint8Array(field.shore), river, rocks };
  });
}

// ---------- o passo da queda ----------

interface HookInput {
  gl: WebGL2RenderingContext;
  view: GroundView;
  width: number;
  height: number;
  time: number;
  data: WebGLTexture | null;
  light: SceneLight;
}

declare global {
  // o gancho que `cachoeira-gerar.mjs` põe na cópia do renderizador
  var fallHook: ((input: HookInput) => void) | undefined;
  interface Window {
    cachoeira: { set: (change: Partial<typeof settings>) => Promise<void>; photo: (name: string) => Promise<string>; cost: () => Promise<string>; scenes: string[]; settings: typeof settings };
  }
}

/** Ruído pronto para a placa: vermelho = sorteio do ponto; verde = o da fatia seguinte (o ponto 37, 239 adiante). */
function noiseTexture(gl: WebGL2RenderingContext): WebGLTexture {
  const side = 256;
  const values = new Uint8Array(side * side);
  let seed = 20251;
  for (let index = 0; index < values.length; index++) {
    // (mulberry32: o gerador linear simples deixava as linhas da textura parecidas, e a espuma saía quadriculada)
    seed = (seed + 0x6d2b79f5) | 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    values[index] = (mixed ^ (mixed >>> 14)) >>> 24;
  }
  const pixels = new Uint8Array(side * side * 2);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      pixels[(y * side + x) * 2] = values[y * side + x];
      pixels[(y * side + x) * 2 + 1] = values[((y + 239) % side) * side + ((x + 37) % side)];
    }
  }
  return createTexture(gl, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, side, side, 0, gl.RG, gl.UNSIGNED_BYTE, pixels), gl.LINEAR, gl.REPEAT);
}

class FallPass {
  private readonly noise: WebGLTexture;
  private readonly program: Program;
  private readonly quad: WebGLBuffer;
  /** Tempo de compilar esperando a placa (no app compila em paralelo). */
  readonly compileMs: number;
  private falls: { field: FallField; texture: WebGLTexture }[] = [];

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.noise = noiseTexture(gl);
    const started = performance.now();
    this.program = linkProgram(gl, FALL_VERTEX, FALL_FRAGMENT, "aCorner");
    this.compileMs = performance.now() - started;
    this.quad = vertexBuffer(gl, [0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]);
  }

  setFalls(fields: FallField[]) {
    const { gl } = this;
    for (const fall of this.falls) gl.deleteTexture(fall.texture);
    this.falls = fields.map((field) => ({
      field,
      texture: createTexture(
        gl,
        () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, field.width, field.height, 0, gl.RGBA, gl.FLOAT, field.data),
        gl.LINEAR,
        gl.CLAMP_TO_EDGE,
      ),
    }));
  }

  draw({ gl, view, width, height, time, data, light }: HookInput, style: { rocks: number; white: number; mist: number }, indoor: boolean) {
    if (!data || this.falls.length === 0) return;
    const { program } = this;
    gl.useProgram(program.program);
    useVertices(gl, this.quad);
    gl.uniform4f(uniformOf(gl, program, "uMapGrid"), view.offsetX, view.offsetY, view.cellPx, 0);
    gl.uniform3f(uniformOf(gl, program, "uStage"), view.stageX, view.stageY, view.scale);
    gl.uniform2f(uniformOf(gl, program, "uScreen"), view.width, view.height);
    gl.uniform2f(uniformOf(gl, program, "uCanvas"), width, height);
    gl.uniform1f(uniformOf(gl, program, "uCellDevice"), view.cellPx * view.scale * (width / view.width));
    gl.uniform1f(uniformOf(gl, program, "uTime"), time);
    // a mesma direção de luz da face da rocha (`ReliefPass.drawLayer`)
    const sunny = light.shadowCells > 0.01;
    const [dx, dy] = sunny ? light.sunDirection : [0.6, 0.8];
    const lift = sunny ? (1 / (light.shadowCells * 1.6)) * 1.4 : 1;
    const length = Math.hypot(dx, dy, lift);
    gl.uniform3f(uniformOf(gl, program, "uLightDir"), -dx / length, -dy / length, lift / length);
    gl.uniform1f(uniformOf(gl, program, "uIndoor"), indoor ? 1 : 0);
    gl.uniform1f(uniformOf(gl, program, "uRocks"), style.rocks);
    gl.uniform1f(uniformOf(gl, program, "uWhite"), style.white);
    gl.uniform1f(uniformOf(gl, program, "uMist"), style.mist);
    for (const { field, texture } of this.falls) {
      bindTextures(gl, program, [["uFall", texture], ["uBakedData", data], ["uNoise", this.noise]]);
      gl.uniform2f(uniformOf(gl, program, "uFlow"), field.flow[0], field.flow[1]);
      gl.uniform4f(uniformOf(gl, program, "uRectCells"), field.col, field.row, field.cols, field.rows);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
  }
}

// ---------- a página ----------

const settings = { scene: "Rio no bosque", style: "rochas" as Style, light: "day" as LightId, zoom: 1, col: COLS / 2, row: ROWS / 2, still: false };

const stage = document.querySelector<HTMLDivElement>("#stage");
const info = document.querySelector<HTMLSpanElement>("#info");
if (!stage || !info) throw new Error("página incompleta");
const renderer = new GroundRenderer(new OffscreenCanvas(1, 1));
const screens = new Map(
  GROUND_BANDS.map((band) => {
    const element = document.createElement("canvas");
    element.style.mixBlendMode = band === "light" ? "multiply" : band === "glow" ? "screen" : band === "fogTint" ? "saturation" : "normal";
    stage.append(element);
    return [band, element] as const;
  }),
);

/** O contexto do renderizador (chega pelo gancho). */
let hookGl: WebGL2RenderingContext | null = null;
let pass: FallPass | null = null;
let current: Scene = SCENES[settings.scene]();
let fields: FallField[] = [];
let fieldsFor: FallPass | null = null;

globalThis.fallHook = (input) => {
  hookGl = input.gl;
  if (settings.style === "hoje") return;
  pass ??= new FallPass(input.gl);
  if (fieldsFor !== pass) {
    pass.setFalls(fields);
    fieldsFor = pass;
  }
  pass.draw(input, STYLES[settings.style], current.indoor);
};

function loadScene() {
  const make = SCENES[settings.scene];
  if (!make) throw new Error(`Cenas: ${Object.keys(SCENES).join(", ")}`);
  current = make();
  renderer.setTerrain(current.terrain, "all");
  renderer.forgetRelief("all");
  const keys = reliefAffected(Object.keys(current.relief));
  if (keys.length > 0) {
    renderer.setReliefWindows(
      keys.map((key) => {
        const { heights, soft } = reliefFields(current.relief, key);
        return packReliefWindow(key, heights, soft);
      }),
    );
  }
  renderer.setBridges(current.bridges, current.relief);
  renderer.setProps(current.props, current.relief, current.terrain);
  renderer.setWaterFields(waterFieldsOf(current));
  renderer.setIndoorWater(current.indoor);
  const started = performance.now();
  const falls = findWaterfalls(current.terrain, current.relief);
  fields = falls.map(fallField);
  fieldsFor = null;
  const elapsed = performance.now() - started;
  info!.textContent = `${falls.length} queda(s), conta em ${elapsed.toFixed(0)} ms: ${falls.map((fall) => `${fall.width.toFixed(1)} casas × ${fall.drop} nível(is)`).join("; ")}`;
  setWeather();
}

function setWeather() {
  renderer.setWeather(current.snow ? { kind: "snow", intensity: 1, wind: 10, startedAt: Date.now() - 600_000, reduce: false, rooms: [] } : null);
}

function setLight() {
  const light = current.indoor ? LIGHT_PRESETS.night : LIGHT_PRESETS[settings.light];
  const night = current.indoor || settings.light === "night";
  const torches: [number, number][] = current.torches.length > 0 ? current.torches : night ? [[8.6, 9], [15.4, 8.6]] : [];
  const sources: LightSource[] = torches.map(([x, y], index) => ({ id: `t${index}`, x, y, reach: 7, kind: "held", height: 1, skip: 0, color: null, flicker: "fire" }));
  renderer.setLighting({ blockers: [], volumes: { houses: [], circles: [] }, sources, minutes: light.minutes, moon: light.moon, floor: null, rooms: [], windows: [], frame: null }, false);
}

function viewNow(): GroundView {
  const width = stage!.clientWidth;
  const height = stage!.clientHeight;
  const scale = (width / (COLS * CELL)) * settings.zoom;
  const clampAt = (value: number, size: number, shown: number) => Math.min(0, Math.max(shown - size, value));
  return {
    offsetX: 0,
    offsetY: 0,
    cellPx: CELL,
    stageX: clampAt(width / 2 - settings.col * CELL * scale, COLS * CELL * scale, width),
    stageY: clampAt(height / 2 - settings.row * CELL * scale, ROWS * CELL * scale, height),
    scale,
    width,
    height,
    pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
  };
}

let paused = false;
function frame() {
  if (!paused) paint(settings.still ? 40 : performance.now() / 1000);
  requestAnimationFrame(frame);
}

function paint(time: number) {
  setLight();
  const view = viewNow();
  renderer.render(view, time, { waterDraft: false });
  for (const band of renderer.takeBands()) {
    const element = screens.get(band.band);
    if (!element) continue;
    element.style.display = band.bitmap ? "block" : "none";
    if (!band.bitmap) continue;
    element.width = band.width;
    element.height = band.height;
    element.getContext("2d")?.drawImage(band.bitmap, 0, band.bitmap.height - band.height, band.width, band.height, 0, 0, band.width, band.height);
    band.bitmap.close();
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Espera os programas do app compilarem e o desenho assentar. */
async function settle() {
  await wait(300);
  for (let tries = 0; tries < 240 && (renderer.busy || renderer.layersStale); tries++) await wait(100);
  await wait(400);
}

/** A imagem da tela, com as misturas da página. */
function picture(): HTMLCanvasElement {
  const ground = screens.get("ground");
  const canvas = document.createElement("canvas");
  canvas.width = ground?.width ?? 1;
  canvas.height = ground?.height ?? 1;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas 2D");
  for (const [band, element] of screens) {
    if (element.style.display === "none" || element.width <= 1) continue;
    context.globalCompositeOperation = band === "light" ? "multiply" : band === "glow" ? "screen" : band === "fogTint" ? "saturation" : "source-over";
    context.drawImage(element, 0, 0, canvas.width, canvas.height);
  }
  return canvas;
}

function buttons(group: string, options: [string, string][], key: "scene" | "style" | "light") {
  const element = document.querySelector<HTMLDivElement>(`#${group}`);
  for (const [value, label] of options) {
    const button = document.createElement("button");
    button.textContent = label;
    button.dataset.value = value;
    button.onclick = () => void window.cachoeira.set({ [key]: value });
    element?.append(button);
  }
}

function refreshButtons() {
  for (const key of ["scene", "style", "light"] as const)
    for (const button of document.querySelectorAll<HTMLButtonElement>(`#${key} button`)) button.classList.toggle("on", button.dataset.value === settings[key]);
}

buttons("style", [["hoje", "Hoje"], ["veu", "A. Véu"], ["rochas", "B. Entre rochas"], ["forte", "C. Forte"]], "style");
buttons("light", [["day", "Dia"], ["dusk", "Entardecer"], ["moon", "Luar"], ["night", "Noite com tochas"]], "light");
buttons("scene", Object.keys(SCENES).map((name) => [name, name]), "scene");
document.querySelector<HTMLInputElement>("#still")?.addEventListener("change", (event) => {
  settings.still = event.target instanceof HTMLInputElement && event.target.checked;
});
stage.addEventListener("wheel", (event) => {
  event.preventDefault();
  settings.zoom = Math.min(6, Math.max(1, settings.zoom * (event.deltaY < 0 ? 1.15 : 1 / 1.15)));
});
stage.addEventListener("pointermove", (event) => {
  if (event.buttons !== 1) return;
  const { scale } = viewNow();
  settings.col -= event.movementX / (CELL * scale);
  settings.row -= event.movementY / (CELL * scale);
});

window.cachoeira = {
  scenes: Object.keys(SCENES),
  settings,
  async set(change) {
    const other = change.scene !== undefined && change.scene !== settings.scene;
    Object.assign(settings, change);
    if (other) loadScene();
    refreshButtons();
    await settle();
  },
  /** Manda a imagem ao servidor de fotos da sessão (só para quem está desenhando). */
  async photo(name) {
    paused = true;
    paint(40);
    const blob = await new Promise<Blob | null>((resolve) => picture().toBlob(resolve, "image/png"));
    paused = false;
    if (!blob) throw new Error("sem imagem");
    return (await fetch(`http://127.0.0.1:5296/${name}.png`, { method: "POST", body: new Blob([blob], { type: "text/plain" }) })).text();
  },
  /** Custo de um quadro parado com e sem o passo (esperando a placa), intercalando. */
  async cost() {
    paused = true;
    const gl = hookGl;
    if (!gl) throw new Error("nada desenhado ainda");
    const pixel = new Uint8Array(4);
    const chosen = settings.style;
    const times: Record<"com" | "sem", number[]> = { com: [], sem: [] };
    const rounds = 40;
    for (let round = 0; round < rounds * 2; round++) {
      const on = round % 2 === 0;
      settings.style = on ? chosen : "hoje";
      const started = performance.now();
      renderer.render(viewNow(), 40 + round / 30, { waterDraft: false });
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      times[on ? "com" : "sem"].push(performance.now() - started);
      if (round % 10 === 9) await wait(0);
    }
    settings.style = chosen;
    paused = false;
    const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1].toFixed(2);
    const difference = times.com.map((value, index) => value - times.sem[index]);
    return `com ${median(times.com)} ms, sem ${median(times.sem)} ms, diferença ${median(difference)} ms; compilar ${pass?.compileMs.toFixed(0)} ms`;
  },
};

void Promise.all(
  [...new Set(Object.values(TERRAIN_ART).map((art) => art.image))].map(async (name) => {
    const image = new Image();
    image.src = `${name}.webp`;
    await image.decode();
    return [name, image] as const;
  }),
).then((pairs) => {
  const images = new Map(pairs);
  const imageOf = (name: string) => {
    const image = images.get(name);
    if (!image) throw new Error(name);
    return image;
  };
  renderer.setArt(TERRAINS.map((terrain) => filteredWatercolor(terrain, imageOf(TERRAIN_ART[terrain].image))), imageOf("dirt_01"));
  loadScene();
  refreshButtons();
  frame();
});
