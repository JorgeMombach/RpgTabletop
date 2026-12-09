import type { MapTorchColor, MapTorchStyle } from "@rpg/shared";
import { finishProgram, startProgram, uniformOf, type PendingProgram, type Program } from "./ground/glKit";
import { cachedIcon, rememberIcon, type IconImage } from "./iconCache";
import { GPU_PREFERENCE } from "./ground/gpuName";
import { GEOMETRY_VERTEX } from "./ground/lightShader";
import { torchFragment } from "./ground/torchShader";
import { TORCH_CELLS } from "./MapTorches";
import { torchColorIndex } from "./torchModels";

/** Lado do ícone, em pixels (mostrado com metade, nítido em tela de densidade 2). */
const ICON = 72;
/**
 * Enquadramento de cada modelo no ícone (1 = o desenho no tamanho dele): os pequenos (lanterna, lamparina, castiçal)
 * aparecem maiores, para todos terem mais ou menos o mesmo peso no painel.
 */
const ICON_ZOOM: Record<MapTorchStyle, number> = { stick: 1.1, iron: 1.1, brazier: 1.05, sconce: 1.5, campfire: 1, lantern: 1.7, candles: 1.45, candelabra: 1.1, oilLamp: 1.6, orb: 1.35 };
/** O corpo no ícone, mais claro que no mapa (ferro escuro sobre o painel escuro sumia). */
const ICON_BODY_LIFT = 1.8;

/**
 * Um contexto WebGL só para todos os ícones (B-23): antes cada ícone abria o seu e compilava o programa do modelo
 * esperando (0,6 a 1,8 s cada na placa integrada, ~11 s de tela travada ao abrir Tochas). Os programas compilam em
 * paralelo (`KHR_parallel_shader_compile`), um por modelo; a cor é só um valor passado ao programa.
 */
interface IconContext {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  parallel: KHR_parallel_shader_compile | null;
  buffer: WebGLBuffer;
  programs: Map<MapTorchStyle, { ready: Program } | { pending: PendingProgram } | { failed: true }>;
}

/** `null` = sem WebGL 2 (o painel usa o desenho de antes); `undefined` = ainda não aberto. */
let shared: IconContext | null | undefined;
/** Ícones já feitos nesta abertura (modelo|cor). */
const icons = new Map<string, IconImage>();

function context(): IconContext | null {
  if (shared && shared.gl.isContextLost()) shared = undefined;
  if (shared !== undefined) return shared;
  const canvas = document.createElement("canvas");
  canvas.width = ICON;
  canvas.height = ICON;
  const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: GPU_PREFERENCE });
  const buffer = gl?.createBuffer();
  shared = gl && buffer ? { canvas, gl, parallel: gl.getExtension("KHR_parallel_shader_compile"), buffer, programs: new Map() } : null;
  return shared;
}

/** O programa do modelo pronto, `undefined` enquanto compila, `null` se não compilou. */
function programOf(icon: IconContext, style: MapTorchStyle): Program | null | undefined {
  let entry = icon.programs.get(style);
  try {
    if (!entry) {
      entry = { pending: startProgram(icon.gl, GEOMETRY_VERTEX, torchFragment(style), "aCell") };
      icon.programs.set(style, entry);
    }
    if ("pending" in entry) {
      const ready = finishProgram(icon.gl, entry.pending, icon.parallel);
      if (!ready) return undefined;
      entry = { ready };
      icon.programs.set(style, entry);
    }
  } catch {
    entry = { failed: true };
    icon.programs.set(style, entry);
  }
  return "ready" in entry ? entry.ready : null;
}

/**
 * Ícone do painel de uma fonte de luz (docs/design/luzes.md), desenhado pelo mesmo shader do mapa, de dia, parado, e
 * guardado como imagem (também entre aberturas do app, B-23). `undefined` enquanto o programa do modelo compila (quem
 * pede tenta de novo); `null` sem WebGL 2 ou se o programa não compilou (o desenho de antes).
 */
export function torchIconImage(style: MapTorchStyle, color: MapTorchColor): IconImage | null | undefined {
  const key = `${style}|${color}`;
  const known = icons.get(key) ?? cachedIcon(`torch|${key}`);
  if (known) return known;
  const icon = context();
  if (!icon) return null;
  const program = programOf(icon, style);
  if (!program) return program;
  const made = drawTorchIcon(icon, program, style, color);
  if (!made) return null;
  icons.set(key, made);
  rememberIcon(`torch|${key}`, made);
  return made;
}

function drawTorchIcon({ canvas, gl, buffer }: IconContext, program: Program, style: MapTorchStyle, color: MapTorchColor): HTMLCanvasElement | null {
  const cells = TORCH_CELLS[style];
  // o desenho ocupa uns 80% do ícone, com a base um pouco abaixo do meio (as chamas sobem)
  const cellPx = ((ICON * 0.8) / cells) * ICON_ZOOM[style];
  const reach = (cells * 1.4) / ICON_ZOOM[style] + cells * 0.4;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-reach, -reach, reach, -reach, -reach, reach, -reach, reach, reach, -reach, reach, reach]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.viewport(0, 0, ICON, ICON);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(program.program);
  gl.uniform4f(uniformOf(gl, program, "uMapGrid"), 0, 0, cellPx, 0);
  gl.uniform3f(uniformOf(gl, program, "uStage"), ICON / 2, ICON * 0.56, 1);
  gl.uniform2f(uniformOf(gl, program, "uScreen"), ICON, ICON);
  gl.uniform4f(uniformOf(gl, program, "uTorch"), 0, 0, cells, style === "sconce" ? Math.PI / 2 : 0);
  gl.uniform1i(uniformOf(gl, program, "uColor"), torchColorIndex(color));
  gl.uniform1f(uniformOf(gl, program, "uSeed"), 2.2);
  gl.uniform1f(uniformOf(gl, program, "uTime"), 0.42);
  gl.uniform1f(uniformOf(gl, program, "uDevicePerCell"), cellPx);
  gl.uniform1f(uniformOf(gl, program, "uDpr"), 1.4);
  gl.uniform1f(uniformOf(gl, program, "uNight"), 0.5);
  gl.uniform2f(uniformOf(gl, program, "uLightFrom"), -0.55, -0.83);
  gl.uniform1f(uniformOf(gl, program, "uBodyLift"), ICON_BODY_LIFT);
  gl.enable(gl.BLEND);
  // corpo por cima do vazio; brilho somado ("tela")
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1f(uniformOf(gl, program, "uGlow"), 0);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
  gl.uniform1f(uniformOf(gl, program, "uGlow"), 1);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  gl.disable(gl.BLEND);
  // cópia numa imagem comum: o próximo ícone desenha por cima no mesmo contexto
  const copy = document.createElement("canvas");
  copy.width = ICON;
  copy.height = ICON;
  const copyContext = copy.getContext("2d");
  if (!copyContext) return null;
  copyContext.drawImage(canvas, 0, 0);
  return copy;
}
