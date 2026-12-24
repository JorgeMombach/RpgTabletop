import { FALL_FRAGMENT, FALL_VERTEX } from "./fallShader";
import { bindTextures, createTexture, ProgramCache, uniformOf, useVertices, vertexBuffer, type GroundView } from "./glKit";
import { faceLight, type SceneLight } from "./sceneLight";
import type { FallGpuField } from "./waterTypes";

/** O visual aprovado (2026-12-23, docs/design/cachoeira.md): o meio entre o véu e a queda forte. */
export const FALL_STYLE = { white: 1, mist: 0.9 };

/** Lado da textura de ruído (o shader divide por ele). */
const NOISE_SIDE = 256;

/**
 * Ruído pronto para o shader ler em três eixos com uma leitura só: o verde é o vermelho da "fatia" seguinte (37, 239
 * pontos adiante). Calculado no shader, custava de 5 a 35 ms por quadro na placa integrada.
 */
export function fallNoiseTexture(gl: WebGL2RenderingContext): WebGLTexture {
  const values = new Uint8Array(NOISE_SIDE * NOISE_SIDE);
  let seed = 20251;
  for (let index = 0; index < values.length; index++) {
    // mulberry32: com o gerador linear simples as linhas da textura saíam parecidas, e a espuma, quadriculada
    seed = (seed + 0x6d2b79f5) | 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    values[index] = (mixed ^ (mixed >>> 14)) >>> 24;
  }
  const pixels = new Uint8Array(NOISE_SIDE * NOISE_SIDE * 2);
  for (let y = 0; y < NOISE_SIDE; y++) {
    for (let x = 0; x < NOISE_SIDE; x++) {
      const index = y * NOISE_SIDE + x;
      pixels[index * 2] = values[index];
      pixels[index * 2 + 1] = values[((y + 239) % NOISE_SIDE) * NOISE_SIDE + ((x + 37) % NOISE_SIDE)];
    }
  }
  return createTexture(gl, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, NOISE_SIDE, NOISE_SIDE, 0, gl.RG, gl.UNSIGNED_BYTE, pixels), gl.LINEAR, gl.REPEAT);
}

interface GpuFall {
  field: FallGpuField;
  texture: WebGLTexture;
}

/**
 * Cachoeiras (B-79, docs/design/cachoeira.md): onde a água cruza uma escarpa. Desenha por cima do relevo e por baixo de
 * navios, pontes e escadas, só no retângulo de cada queda. Sem queda na cena não há programa, textura nem desenho.
 */
export class FallPass {
  private readonly programs: ProgramCache<"fall">;
  private readonly quad: WebGLBuffer;
  private noise: WebGLTexture | null = null;
  private falls: GpuFall[] = [];
  private indoor = false;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.programs = new ProgramCache(gl, FALL_VERTEX, "aCorner");
    this.quad = vertexBuffer(gl, [0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]);
  }

  /** O programa da queda ainda compilando. */
  get pending(): boolean {
    return this.programs.pending;
  }

  /** Quedas novas (do Worker da água). */
  setFalls(fields: FallGpuField[]) {
    const { gl } = this;
    this.releaseFalls();
    this.falls = fields.map((field) => ({
      field,
      texture: createTexture(
        gl,
        () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, field.width, field.height, 0, gl.RGBA, gl.HALF_FLOAT, field.data),
        gl.LINEAR,
        gl.CLAMP_TO_EDGE,
      ),
    }));
  }

  /** Cena fechada: a queda escurece com a água (B-35). */
  setIndoor(indoor: boolean) {
    this.indoor = indoor;
  }

  /**
   * Desenha as quedas da tela no alvo ligado (viewport e mistura já postos pelo chão). `waterData`: o assado da água
   * desta visão (distância da margem no azul).
   */
  draw(view: GroundView, width: number, height: number, time: number, scene: SceneLight, waterData: WebGLTexture | null) {
    this.programs.beginDraw();
    if (!waterData || this.falls.length === 0) return;
    const { gl } = this;
    const program = this.programs.get("fall", () => FALL_FRAGMENT);
    if (!program) return;
    const shown = this.falls.filter(({ field }) => onScreen(field, view));
    if (shown.length === 0) return;
    this.noise ??= fallNoiseTexture(gl);
    gl.useProgram(program.program);
    useVertices(gl, this.quad);
    gl.uniform4f(uniformOf(gl, program, "uMapGrid"), view.offsetX, view.offsetY, view.cellPx, 0);
    gl.uniform3f(uniformOf(gl, program, "uStage"), view.stageX, view.stageY, view.scale);
    gl.uniform2f(uniformOf(gl, program, "uScreen"), view.width, view.height);
    gl.uniform2f(uniformOf(gl, program, "uCanvas"), width, height);
    gl.uniform1f(uniformOf(gl, program, "uCellDevice"), view.cellPx * view.scale * (width / view.width));
    gl.uniform1f(uniformOf(gl, program, "uTime"), time);
    // a mesma direção de luz da face da rocha
    const { direction } = faceLight(scene);
    gl.uniform3f(uniformOf(gl, program, "uLightDir"), direction[0], direction[1], direction[2]);
    gl.uniform1f(uniformOf(gl, program, "uIndoor"), this.indoor ? 1 : 0);
    gl.uniform1f(uniformOf(gl, program, "uWhite"), FALL_STYLE.white);
    gl.uniform1f(uniformOf(gl, program, "uMist"), FALL_STYLE.mist);
    for (const { field, texture } of shown) {
      bindTextures(gl, program, [
        ["uFall", texture],
        ["uBakedData", waterData],
        ["uNoise", this.noise],
      ]);
      gl.uniform2f(uniformOf(gl, program, "uFlow"), field.flow[0], field.flow[1]);
      gl.uniform1f(uniformOf(gl, program, "uHalfWidth"), field.halfWidth);
      gl.uniform4f(uniformOf(gl, program, "uRectCells"), field.col, field.row, field.cols, field.rows);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
  }

  private releaseFalls() {
    for (const { texture } of this.falls) this.gl.deleteTexture(texture);
    this.falls = [];
  }

  dispose() {
    this.releaseFalls();
    if (this.noise) this.gl.deleteTexture(this.noise);
    this.gl.deleteBuffer(this.quad);
    this.programs.dispose();
  }
}

function onScreen(field: FallGpuField, view: GroundView): boolean {
  const cellOnScreen = view.cellPx * view.scale;
  const left = (view.offsetX + field.col * view.cellPx) * view.scale + view.stageX;
  const top = (view.offsetY + field.row * view.cellPx) * view.scale + view.stageY;
  return left < view.width && top < view.height && left + field.cols * cellOnScreen > 0 && top + field.rows * cellOnScreen > 0;
}
