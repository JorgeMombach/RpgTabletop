import type { SceneFrame, TableStyle } from "@rpg/shared";
import { TILE_CELLS, tableTile } from "../tableArt";
import { createTexture, ProgramCache, uniformOf, useVertices, vertexBuffer, type GroundView } from "./glKit";
import { FRAME_FRAGMENT } from "./frameShader";
import { FULLSCREEN_VERTEX } from "./terrainShader";

/**
 * Moldura da cena (docs/design/moldura.md): numa imagem só, a mesa fora da cena, a moldura (por pixel) e a sombra
 * dela sobre a cena. Desenhada a cada desenho completo do chão (muda com a visão); parada, não pesa nada. O programa
 * compila em paralelo (B-26: compilar esperando travava a página ~4 s ao ligar a moldura): enquanto compila, a
 * moldura não aparece e `pending` pede mais quadros; `warm` adianta a compilação.
 */

/** A moldura da cena e a mesa em volta. */
export interface FrameInput {
  frame: SceneFrame;
  tableStyle: TableStyle;
}

/** Espessura da moldura, em casas. */
const FRAME_CELLS = 0.75;

const STYLE_INDEX: Record<SceneFrame["style"], number> = { wood: 0, iron: 1, stone: 2, bronze: 3 };

export class FramePass {
  private input: FrameInput | null = null;
  private readonly programs: ProgramCache<"frame">;
  private table: { style: TableStyle; texture: WebGLTexture } | null = null;
  private readonly triangle: WebGLBuffer;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.triangle = vertexBuffer(gl, [-1, -1, 3, -1, -1, 3]);
    this.programs = new ProgramCache(gl, FULLSCREEN_VERTEX);
  }

  /** O programa da moldura ainda compilando (precisa de mais quadros). */
  get pending(): boolean {
    return this.active && this.programs.pending;
  }

  /** Começa a compilar o programa antes de a moldura ser ligada (sem a compilação em paralelo, não faz nada). */
  warm() {
    this.programs.warm("frame", () => FRAME_FRAGMENT);
  }

  /** Há moldura na cena. */
  get active(): boolean {
    return this.input !== null;
  }

  set(input: FrameInput | null) {
    this.input = input;
  }

  /** A mesa, a moldura e a sombra no alvo ligado (tela inteira, cor pré-multiplicada). */
  draw(view: GroundView, width: number, height: number) {
    const { gl } = this;
    const input = this.input;
    this.programs.beginDraw();
    if (!input) return;
    const program = this.programs.get("frame", () => FRAME_FRAGMENT);
    if (!program) return;
    const texture = this.tableTexture(input.tableStyle);
    // a cena (da casa 0, 0 até cols × rows) em px do canvas, com o y para baixo
    const ratio = width / view.width;
    const toCanvas = (mapPx: number, stage: number) => (stage + mapPx * view.scale) * ratio;
    const x = toCanvas(view.offsetX, view.stageX);
    const y = toCanvas(view.offsetY, view.stageY);
    const side = view.cellPx * view.scale * ratio;
    gl.viewport(0, 0, width, height);
    gl.disable(gl.BLEND);
    gl.useProgram(program.program);
    useVertices(gl, this.triangle);
    gl.uniform2f(uniformOf(gl, program, "uSize"), width, height);
    gl.uniform4f(uniformOf(gl, program, "uRect"), x, y, input.frame.cols * side, input.frame.rows * side);
    gl.uniform1f(uniformOf(gl, program, "uT"), FRAME_CELLS * side);
    gl.uniform1i(uniformOf(gl, program, "uStyle"), STYLE_INDEX[input.frame.style]);
    gl.uniform3f(uniformOf(gl, program, "uTableMap"), view.offsetX, view.offsetY, TILE_CELLS[input.tableStyle] * view.cellPx);
    gl.uniform3f(uniformOf(gl, program, "uStage"), view.stageX, view.stageY, view.scale);
    gl.uniform2f(uniformOf(gl, program, "uScreen"), view.width, view.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(uniformOf(gl, program, "uTable"), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /**
   * Amostra para o painel (como as do B-13): o canto de cima à esquerda da moldura, perto do meio da faixa, por cima do
   * que já está no alvo. `false` enquanto o programa não está pronto.
   */
  drawSample(style: SceneFrame["style"], width: number, height: number): boolean {
    const { gl } = this;
    const program = this.programs.get("frame", () => FRAME_FRAGMENT);
    if (!program) return false;
    const thickness = height * 0.44;
    const tableStyle = this.input?.tableStyle ?? "leather";
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(program.program);
    useVertices(gl, this.triangle);
    gl.uniform2f(uniformOf(gl, program, "uSize"), width, height);
    // os outros lados ficam fora da faixa
    gl.uniform4f(uniformOf(gl, program, "uRect"), width / 2 - height * 0.75, height * 0.58, width * 2, width * 2);
    gl.uniform1f(uniformOf(gl, program, "uT"), thickness);
    gl.uniform1i(uniformOf(gl, program, "uStyle"), STYLE_INDEX[style]);
    gl.uniform3f(uniformOf(gl, program, "uTableMap"), 0, 0, (TILE_CELLS[tableStyle] * thickness) / FRAME_CELLS);
    gl.uniform3f(uniformOf(gl, program, "uStage"), 0, 0, 1);
    gl.uniform2f(uniformOf(gl, program, "uScreen"), width, height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tableTexture(tableStyle));
    gl.uniform1i(uniformOf(gl, program, "uTable"), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
    return true;
  }

  /** O ladrilho da mesa (o mesmo do Konva), enviado uma vez por estilo; repete em volta. */
  private tableTexture(style: TableStyle): WebGLTexture {
    const { gl } = this;
    if (this.table?.style === style) return this.table.texture;
    if (this.table) gl.deleteTexture(this.table.texture);
    const tile = tableTile(style);
    const texture = createTexture(gl, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tile), gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.table = { style, texture };
    return texture;
  }

  dispose() {
    const { gl } = this;
    this.programs.dispose();
    if (this.table) gl.deleteTexture(this.table.texture);
    gl.deleteBuffer(this.triangle);
  }
}
