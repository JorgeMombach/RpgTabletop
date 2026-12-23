import { bindTextures, createTexture, imageTexture, ProgramCache, uniformOf, useVertices, vertexBuffer, type GroundView, type Program } from "./glKit";
import { bakeFragment, MAX_ROCKS, WATER_FRAGMENT, WATER_VERTEX } from "./waterShader";
import type { WaterGpuField } from "./waterTypes";

/**
 * Passo da água animada (docs/design/agua.md) no renderizador do chão: usa o contexto WebGL 2 dele. Recebe os grupos
 * de água (texturas do Worker), a visão e o tempo, e desenha por cima do terreno (cor pré-multiplicada).
 *
 * Dois passos: quando a visão ou a água mudam, o barranco, o fundo, a luz, a sombra e a profundidade dos grupos na tela
 * são "assados" em texturas do tamanho da tela (`bakeView`, nítido em qualquer zoom); a cada quadro só a superfície da
 * água é calculada, por cima do assado.
 *
 * Os programas (os dois do assado e o da superfície) só compilam com água na cena, em paralelo (na placa integrada
 * pelo Direct3D, compilar trava a placa por ~1 a 2 s): até ficarem prontos, `prepare` devolve falso e o chão mostra a
 * água em aquarela.
 */

interface GpuGroup {
  field: WaterGpuField;
  sdfDeep: WebGLTexture;
  shore: WebGLTexture;
  river: WebGLTexture;
}

interface BakedWater {
  terrain: WebGLTexture;
  data: WebGLTexture;
  width: number;
  height: number;
  /** O que valia quando foi assado (visão, tamanho, grupos, terra): refaz só se mudar. */
  madeFor: string;
}

export class WaterPass {
  private readonly programs: ProgramCache<"bakeData" | "bakeTerrain" | "water">;
  private readonly framebuffer: WebGLFramebuffer | null;
  private readonly quad: WebGLBuffer;
  private groups: GpuGroup[] = [];
  private dirt: WebGLTexture | null = null;
  /** Assado do tamanho da tela: terreno (cor iluminada + borda) e dados (profundidade, sombra, distância da água). */
  private baked: BakedWater | null = null;
  /** O assado da visão em preparo (as faixas do chão, `bakeStrip`), trocado com o de cima. */
  private spare: BakedWater | null = null;
  /** Sobe a cada troca de grupos ou da terra. */
  private version = 0;
  /** Cena fechada: lago e rio bem mais escuros. */
  private indoor = false;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.programs = new ProgramCache(gl, WATER_VERTEX, "aCorner");
    this.framebuffer = gl.createFramebuffer();
    this.quad = vertexBuffer(gl, [0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]);
  }

  /**
   * Começo de cada desenho: com água na cena, pede os três programas (a primeira vez começa a compilar). Devolve se a
   * água animada pode ser desenhada; sem água, não há o que esperar.
   */
  prepare(): boolean {
    this.programs.beginDraw();
    if (this.groups.length === 0) return true;
    const bakeData = this.programs.get("bakeData", () => bakeFragment("data"));
    const bakeTerrain = this.programs.get("bakeTerrain", () => bakeFragment("terrain"));
    const water = this.programs.get("water", () => WATER_FRAGMENT);
    return bakeData !== null && bakeTerrain !== null && water !== null;
  }

  /** Começa a compilar a água animada antes da primeira água (pincel de água escolhido). */
  warm() {
    this.programs.warm("bakeData", () => bakeFragment("data"));
    this.programs.warm("bakeTerrain", () => bakeFragment("terrain"));
    this.programs.warm("water", () => WATER_FRAGMENT);
  }

  /** Algum programa da água ainda compilando. */
  get pending(): boolean {
    return this.programs.pending;
  }

  private halfTexture(data: Uint16Array, width: number, height: number): WebGLTexture {
    const { gl } = this;
    return createTexture(
      gl,
      () => {
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, data);
      },
      gl.LINEAR,
      gl.CLAMP_TO_EDGE,
    );
  }

  /** Coordenadas do rio em precisão cheia (sem filtro: o shader interpola). */
  private floatTexture(data: Float32Array, width: number, height: number): WebGLTexture {
    const { gl } = this;
    return createTexture(
      gl,
      () => {
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, data);
      },
      gl.NEAREST,
      gl.CLAMP_TO_EDGE,
    );
  }

  /** Tipo de costa do mar por pixel (0 a 3, lido sem filtro: `round(valor × 255)`). */
  private byteTexture(data: Uint8Array, width: number, height: number): WebGLTexture {
    const { gl } = this;
    return createTexture(
      gl,
      () => {
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, width, height, 0, gl.RED, gl.UNSIGNED_BYTE, data);
      },
      gl.NEAREST,
      gl.CLAMP_TO_EDGE,
    );
  }

  /** Aquarela de terra que vira o barranco e o fundo. */
  setDirt(image: TexImageSource) {
    if (this.dirt) this.gl.deleteTexture(this.dirt);
    this.dirt = imageTexture(this.gl, image);
    this.version++;
  }

  /** Cena fechada (masmorra, caverna): a água fica escura (B-35). Só a superfície muda: nada a assar de novo. */
  setIndoor(indoor: boolean) {
    this.indoor = indoor;
  }

  /** Troca os grupos de água (o que o Worker calculou) e assa o terreno de cada um. */
  setFields(fields: WaterGpuField[]) {
    this.release();
    this.groups = fields.map((field) => ({
      field,
      sdfDeep: this.halfTexture(field.sdfDeep, field.width, field.height),
      shore: this.byteTexture(field.shore, field.width, field.height),
      river: this.floatTexture(field.river, field.width, field.height),
    }));
    this.version++;
  }

  private release() {
    const { gl } = this;
    for (const group of this.groups) {
      for (const texture of [group.sdfDeep, group.shore, group.river]) gl.deleteTexture(texture);
    }
    this.groups = [];
  }

  private releaseBaked() {
    if (!this.baked) return;
    this.gl.deleteTexture(this.baked.terrain);
    this.gl.deleteTexture(this.baked.data);
    this.baked = null;
  }

  /** Troca o assado na tela pelo da visão em preparo (o chão troca as camadas dele junto). */
  swapBaked() {
    [this.baked, this.spare] = [this.spare, this.baked];
  }

  /** O assado atual não vale para visão nenhuma (um preparo que parou no meio); as texturas ficam. */
  forgetBaked() {
    if (this.baked) this.baked.madeFor = "";
  }

  /** Assa de novo só o recorte ligado (`scissor`), sem olhar se a visão mudou: uma faixa do preparo. */
  bakeStrip(view: GroundView, width: number, height: number) {
    this.forgetBaked();
    this.bakeView(view, width, height);
  }

  /**
   * Assa o barranco, o fundo, a luz, a sombra e a profundidade dos grupos na tela, na resolução da tela (precisa da
   * aquarela de terra). Só refaz quando a visão, o tamanho, os grupos ou a terra mudam.
   */
  bakeView(view: GroundView, width: number, height: number) {
    const { gl } = this;
    if (!this.dirt || !this.framebuffer) return;
    // sem água: nem compila o assado nem guarda as duas texturas do tamanho da tela
    if (this.groups.length === 0) {
      this.releaseBaked();
      return;
    }
    const bakeData = this.programs.get("bakeData", () => bakeFragment("data"));
    const bakeTerrain = this.programs.get("bakeTerrain", () => bakeFragment("terrain"));
    if (!bakeData || !bakeTerrain) return;
    const key = [view.offsetX, view.offsetY, view.cellPx, view.stageX, view.stageY, view.scale, view.width, view.height, width, height, this.version].join("|");
    if (key === this.baked?.madeFor) return;
    if (!this.baked || this.baked.width !== width || this.baked.height !== height) {
      this.releaseBaked();
      const target = () =>
        createTexture(gl, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null), gl.LINEAR, gl.CLAMP_TO_EDGE);
      this.baked = { terrain: target(), data: target(), width, height, madeFor: "" };
    }
    this.baked.madeFor = key;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.viewport(0, 0, width, height);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    useVertices(gl, this.quad);
    // Uma saída por programa (B-45): primeiro os dados, depois o terreno, que lê a sombra deles.
    this.bakeInto(bakeData, this.baked.data, view, width, []);
    this.bakeInto(bakeTerrain, this.baked.terrain, view, width, [["uBakedData", this.baked.data]]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Um passo do assado: limpa o alvo e desenha nele o retângulo de cada grupo na tela (o mesmo da superfície). */
  private bakeInto(program: Program, target: WebGLTexture, view: GroundView, width: number, extra: [string, WebGLTexture][]) {
    const { gl } = this;
    if (!this.dirt) return;
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program.program);
    gl.uniform1f(uniformOf(gl, program, "uBake"), 0);
    gl.uniform4f(uniformOf(gl, program, "uMapGrid"), view.offsetX, view.offsetY, view.cellPx, 0);
    gl.uniform3f(uniformOf(gl, program, "uStage"), view.stageX, view.stageY, view.scale);
    gl.uniform2f(uniformOf(gl, program, "uScreen"), view.width, view.height);
    gl.uniform1f(uniformOf(gl, program, "uPxUnits"), 48 / Math.max(1e-6, view.cellPx * view.scale * (width / view.width)));
    for (const group of this.groups) {
      if (!this.onScreen(group.field, view)) continue;
      const { rect } = group.field;
      gl.uniform4f(uniformOf(gl, program, "uRectCells"), rect.col, rect.row, rect.cols, rect.rows);
      gl.uniform1f(uniformOf(gl, program, "uPerCell"), group.field.perCell);
      bindTextures(gl, program, [["uSdfDeep", group.sdfDeep], ["uShore", group.shore], ["uRiver", group.river], ["uDirt", this.dirt], ...extra]);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
  }

  /** O retângulo do grupo aparece na tela. */
  private onScreen(field: WaterGpuField, view: GroundView): boolean {
    const left = (view.offsetX + field.rect.col * view.cellPx) * view.scale + view.stageX;
    const top = (view.offsetY + field.rect.row * view.cellPx) * view.scale + view.stageY;
    const right = left + field.rect.cols * view.cellPx * view.scale;
    const bottom = top + field.rect.rows * view.cellPx * view.scale;
    return right > 0 && bottom > 0 && left < view.width && top < view.height;
  }

  get empty(): boolean {
    return this.groups.length === 0;
  }

  /** O assado na tela (cobertura no alfa de `terrain`, distância da beira no azul de `data`); sem água, nada. */
  get bakedImages(): { terrain: WebGLTexture; data: WebGLTexture } | null {
    return this.groups.length > 0 && this.baked ? { terrain: this.baked.terrain, data: this.baked.data } : null;
  }

  /** Algum grupo de água aparece na tela agora (para não animar à toa). */
  visible(view: GroundView): boolean {
    return this.groups.some(({ field }) => this.onScreen(field, view));
  }

  /** Desenha a água no alvo ligado (viewport e mistura já postos pelo chão). */
  render(view: GroundView, time: number, width: number, height: number) {
    const { gl } = this;
    const baked = this.baked;
    if (!baked) return;
    const program = this.programs.get("water", () => WATER_FRAGMENT);
    if (!program) return;
    gl.useProgram(program.program);
    useVertices(gl, this.quad);
    gl.uniform1f(uniformOf(gl, program, "uBake"), 0);
    gl.uniform4f(uniformOf(gl, program, "uMapGrid"), view.offsetX, view.offsetY, view.cellPx, 0);
    gl.uniform3f(uniformOf(gl, program, "uStage"), view.stageX, view.stageY, view.scale);
    gl.uniform2f(uniformOf(gl, program, "uScreen"), view.width, view.height);
    gl.uniform1f(uniformOf(gl, program, "uTime"), time);
    gl.uniform2f(uniformOf(gl, program, "uCanvas"), width, height);
    gl.uniform1f(uniformOf(gl, program, "uCellDevice"), view.cellPx * view.scale * (width / view.width));
    gl.uniform1f(uniformOf(gl, program, "uIndoor"), this.indoor ? 1 : 0);
    for (const group of this.groups) {
      const { field } = group;
      if (!this.onScreen(field, view)) continue;
      bindTextures(gl, program, [
        ["uSdfDeep", group.sdfDeep],
        ["uShore", group.shore],
        ["uRiver", group.river],
        ["uBakedTerrain", baked.terrain],
        ["uBakedData", baked.data],
      ]);
      gl.uniform4f(uniformOf(gl, program, "uRectCells"), field.rect.col, field.rect.row, field.rect.cols, field.rect.rows);
      gl.uniform1f(uniformOf(gl, program, "uPerCell"), field.perCell);
      const rocks = new Float32Array(MAX_ROCKS * 3);
      field.rocks.slice(0, MAX_ROCKS).forEach((rock, index) => rocks.set([rock.col, rock.row, rock.radius], index * 3));
      gl.uniform3fv(uniformOf(gl, program, "uRocks[0]"), rocks);
      gl.uniform1i(uniformOf(gl, program, "uRockCount"), Math.min(field.rocks.length, MAX_ROCKS));
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
  }

  dispose() {
    this.release();
    this.releaseBaked();
    this.swapBaked();
    this.releaseBaked();
    this.programs.dispose();
    if (this.dirt) this.gl.deleteTexture(this.dirt);
  }
}
