import { WORLD_COLS, WORLD_ROWS, type WorldStyle } from "@rpg/shared";
import { hexToRgb, WORLD_PALETTES } from "./palettes";
import type { PreparedWorld } from "./worldJobs";
import type { SheetView } from "./worldSheet";
import { WORLD_FRAGMENT, WORLD_VERTEX } from "./worldShader";

/** O chão do mundo na placa de vídeo. Um só para o app: mapa, janela e prévia desenham por ele, um de cada vez. */
class WorldGroundGl {
  readonly canvas = document.createElement("canvas");
  private readonly gl: WebGL2RenderingContext;
  private readonly uniforms: Record<"uOrigin" | "uScale" | "uTop" | "uWorld" | "uSeed" | "uColored" | "uShape" | "uTint", WebGLUniformLocation | null>;
  private readonly textures: WebGLTexture[];
  private loaded: { world: PreparedWorld; style: WorldStyle } | null = null;

  constructor() {
    const gl = this.canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false });
    if (!gl) throw new Error("WebGL 2 indisponível");
    this.gl = gl;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, WORLD_VERTEX],
      [gl.FRAGMENT_SHADER, WORLD_FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("Shader do mundo não criado");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "Shader do mundo inválido");
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const locate = (name: string) => gl.getUniformLocation(program, name);
    this.uniforms = {
      uOrigin: locate("uOrigin"),
      uScale: locate("uScale"),
      uTop: locate("uTop"),
      uWorld: locate("uWorld"),
      uSeed: locate("uSeed"),
      uColored: locate("uColored"),
      uShape: locate("uShape"),
      uTint: locate("uTint"),
    };
    this.textures = [this.uniforms.uShape, this.uniforms.uTint].map((sampler, unit) => {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(sampler, unit);
      return texture;
    });
    gl.uniform2f(this.uniforms.uWorld, WORLD_COLS, WORLD_ROWS);
  }

  get lost(): boolean {
    return this.gl.isContextLost();
  }

  private load(world: PreparedWorld, style: WorldStyle) {
    if (this.loaded?.world === world && this.loaded.style === style) return;
    const { gl, uniforms, textures } = this;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (this.loaded?.world !== world) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textures[0]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, WORLD_COLS, WORLD_ROWS, 0, gl.RG, gl.HALF_FLOAT, world.shape);
      gl.uniform1f(uniforms.uSeed, world.seed % 97);
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, textures[1]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, WORLD_COLS, WORLD_ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, tintPixels(world, style, false));
    gl.uniform1i(uniforms.uColored, style === "illustrated" ? 1 : 0);
    this.loaded = { world, style };
  }

  /** Desenha uma faixa da folha no canto de cima do próprio canvas, para copiar em seguida. */
  drawStrip(world: PreparedWorld, style: WorldStyle, view: SheetView, top: number, height: number) {
    const { gl, uniforms, canvas } = this;
    if (canvas.width < view.width || canvas.height < height) {
      canvas.width = Math.max(canvas.width, view.width);
      canvas.height = Math.max(canvas.height, height);
    }
    this.load(world, style);
    // o canvas pode ser maior que a faixa: o canto de cima fica no alto do eixo y da placa
    const bottom = canvas.height - height;
    gl.viewport(0, bottom, view.width, height);
    gl.uniform2f(uniforms.uOrigin, view.x, view.y);
    gl.uniform1f(uniforms.uScale, view.scale);
    gl.uniform1f(uniforms.uTop, top + height + bottom);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/** Cor de cada ponto do mundo; com `flat`, o mar já sai na cor dele. */
function tintPixels(world: PreparedWorld, style: WorldStyle, flat: boolean): Uint8Array<ArrayBuffer> {
  const palette = WORLD_PALETTES[style];
  const colors = palette.biomes.map(hexToRgb);
  const sea = hexToRgb(palette.sea);
  const pixels = new Uint8Array(world.tint.length * 4);
  for (let at = 0; at < world.tint.length; at++) {
    const [red, green, blue] = flat && world.coast[at] < 0 ? sea : colors[world.tint[at]];
    pixels[at * 4] = red;
    pixels[at * 4 + 1] = green;
    pixels[at * 4 + 2] = blue;
    pixels[at * 4 + 3] = 255;
  }
  return pixels;
}

let ground: WorldGroundGl | null = null;
/** A placa não abriu o desenho do mundo: cores chapadas daqui em diante. */
let unavailable = false;

function groundGl(): WorldGroundGl | null {
  if (unavailable) return null;
  if (ground?.lost) ground = null;
  try {
    ground ??= new WorldGroundGl();
  } catch {
    unavailable = true;
  }
  return ground;
}

/** Pixels de cada faixa: na placa integrada do notebook, uma faixa cabe num quadro com folga. */
const STRIP_PIXELS = 330_000;

/** Altura das faixas de uma folha, em pixels. */
export const stripHeight = ({ width }: SheetView) => Math.max(32, Math.ceil(STRIP_PIXELS / width));

/** O chão da folha, uma faixa por passo; sem WebGL 2, cores chapadas de uma vez. */
export function* paintGround(context: CanvasRenderingContext2D, world: PreparedWorld, style: WorldStyle, view: SheetView): Generator<"gpu"> {
  const fullHeight = stripHeight(view);
  for (let top = 0; top < view.height; top += fullHeight) {
    const renderer = groundGl();
    if (!renderer) return paintFlat(context, world, style, view);
    const height = Math.min(fullHeight, view.height - top);
    renderer.drawStrip(world, style, view, top, height);
    context.drawImage(renderer.canvas, 0, 0, view.width, height, 0, top, view.width, height);
    yield "gpu";
  }
}

function paintFlat(context: CanvasRenderingContext2D, world: PreparedWorld, style: WorldStyle, view: SheetView) {
  const small = document.createElement("canvas");
  small.width = WORLD_COLS;
  small.height = WORLD_ROWS;
  small.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(tintPixels(world, style, true).buffer), WORLD_COLS, WORLD_ROWS), 0, 0);
  context.drawImage(small, -view.x * view.scale, -view.y * view.scale, WORLD_COLS * view.scale, WORLD_ROWS * view.scale);
}
