import { BRIDGE_KINDS, reliefAt, TERRAIN_FINE, type Bridge, type BridgeKind, type ReliefChunks } from "@rpg/shared";
import { bindTextures, ProgramCache, uniformOf, useVertices, vertexBuffer, type GroundView, type Program } from "./glKit";
import { bridgeFragment, bridgeHeightFragment, MAX_BRIDGES, type BridgeOutput } from "./bridgeShader";
import { faceLight, type SceneLight } from "./sceneLight";
import { FULLSCREEN_VERTEX } from "./terrainShader";

/** Sombra de um nível de relevo, em casas, por casa de sombra da cena (a mesma conta do relevo). */
const LEVEL_SHADOW = 1.6;

/** O que está embaixo das pontes, vindo do resto do renderizador. */
export interface BridgeGround {
  /** Textura vazia para os samplers sem o que ler (sem terreno, sem relevo): cada sampler na sua unidade. */
  blank: WebGLTexture;
  /** Pesos da água (segunda textura, canal a) e da água funda (terceira, canal r), com a origem e o tamanho. */
  water: { second: WebGLTexture; third: WebGLTexture; origin: [number, number]; size: [number, number] } | null;
  /** Liga o atlas de altura do relevo ao programa (devolve se há relevo); sem relevo, o chão é o nível 0. */
  bindRelief: (program: Program, extra: [string, WebGLTexture][]) => boolean;
}

/** Uma lista de pontes pronta para os uniforms: pontas, largura/níveis/tipo e os tipos presentes. */
interface BridgeList {
  ends: Float32Array;
  info: Float32Array;
  count: number;
  present: Set<BridgeKind>;
}

const EMPTY_LIST: BridgeList = { ends: new Float32Array(MAX_BRIDGES * 4), info: new Float32Array(MAX_BRIDGES * 4), count: 0, present: new Set() };

/** As pontes nos uniforms, com o nível do relevo em cada ponta (o ponto fino mais perto). */
function bridgeList(bridges: Omit<Bridge, "id">[], relief: ReliefChunks): BridgeList {
  const levelAt = (x: number, y: number) => reliefAt(relief, Math.round(x * TERRAIN_FINE), Math.round(y * TERRAIN_FINE)).level;
  const list = bridges.slice(0, MAX_BRIDGES);
  const ends = new Float32Array(MAX_BRIDGES * 4);
  const info = new Float32Array(MAX_BRIDGES * 4);
  const present = new Set<BridgeKind>();
  list.forEach((bridge, index) => {
    ends.set([bridge.from.x, bridge.from.y, bridge.to.x, bridge.to.y], index * 4);
    info.set([bridge.width, levelAt(bridge.from.x, bridge.from.y), levelAt(bridge.to.x, bridge.to.y), BRIDGE_KINDS.indexOf(bridge.kind)], index * 4);
    present.add(bridge.kind);
  });
  return { ends, info, count: list.length, present };
}

/**
 * Passo das pontes do renderizador do chão (docs/design/pontes.md): a lista vai em uniforms (até `MAX_BRIDGES`), com o
 * nível do relevo em cada ponta (lido aqui, no processador); um programa por tipo presente, desenhados em ordem no alvo
 * ligado (cor pré-multiplicada). Os programas compilam em paralelo; enquanto um compila, `pending` pede mais quadros.
 * O rascunho (a ponte sendo arrastada, B-12) usa os mesmos programas, numa lista à parte desenhada meio transparente.
 */
export class BridgePass {
  private readonly triangle: WebGLBuffer;
  /** Dois por tipo: a cor e a máscara do tabuleiro (B-45). */
  private readonly programs: ProgramCache<`${BridgeKind}:${BridgeOutput}`>;
  private scene: BridgeList = EMPTY_LIST;
  private draft: BridgeList = EMPTY_LIST;
  /** O programa da altura no mapa da luz (B-16), à parte: ele desenha em outro momento do quadro. */
  private readonly heightPrograms: ProgramCache<"height">;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.triangle = vertexBuffer(gl, [-1, -1, 3, -1, -1, 3]);
    this.programs = new ProgramCache(gl, FULLSCREEN_VERTEX);
    this.heightPrograms = new ProgramCache(gl, FULLSCREEN_VERTEX);
  }

  get empty(): boolean {
    return this.scene.count === 0;
  }

  /** Há rascunho para desenhar. */
  get hasDraft(): boolean {
    return this.draft.count > 0;
  }

  /** Algum programa em uso (pela cena ou pelo rascunho, ou o da altura) ainda compilando. */
  get pending(): boolean {
    return ((!this.empty || this.hasDraft) && this.programs.pending) || (!this.empty && this.heightPrograms.pending);
  }

  /**
   * O tabuleiro no mapa de alturas da luz (alvo ligado, `width × height`, cobrindo `view`), em casas (`levelHeight`
   * por nível). A mistura (pela maior; pela menor no A) já vem ligada por quem chama.
   */
  drawHeights(view: GroundView, width: number, height: number, levelHeight: number, water: BridgeGround["water"], blank: WebGLTexture) {
    const { gl } = this;
    this.heightPrograms.beginDraw();
    if (this.empty) return;
    const program = this.heightPrograms.get("height", bridgeHeightFragment);
    if (!program) return;
    gl.useProgram(program.program);
    useVertices(gl, this.triangle);
    bindTextures(gl, program, [
      ["uWaterA", water ? water.second : blank],
      ["uWaterB", water ? water.third : blank],
    ]);
    gl.uniform4f(uniformOf(gl, program, "uMapGrid"), view.offsetX, view.offsetY, view.cellPx, 0);
    gl.uniform3f(uniformOf(gl, program, "uStage"), view.stageX, view.stageY, view.scale);
    gl.uniform2f(uniformOf(gl, program, "uScreen"), view.width, view.height);
    gl.uniform2f(uniformOf(gl, program, "uCanvas"), width, height);
    gl.uniform1f(uniformOf(gl, program, "uHasWater"), water ? 1 : 0);
    if (water) {
      gl.uniform2f(uniformOf(gl, program, "uWeightsOrigin"), ...water.origin);
      gl.uniform2f(uniformOf(gl, program, "uWeightsSize"), ...water.size);
    }
    gl.uniform4fv(uniformOf(gl, program, "uBridgeEnds[0]"), this.scene.ends);
    gl.uniform4fv(uniformOf(gl, program, "uBridgeInfo[0]"), this.scene.info);
    gl.uniform1i(uniformOf(gl, program, "uBridgeCount"), this.scene.count);
    gl.uniform1f(uniformOf(gl, program, "uLevelHeight"), levelHeight);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Começa a compilar o tipo escolhido na ferramenta, antes da primeira ponte dele. */
  warm(kind: BridgeKind) {
    this.warmColor(kind);
    this.programs.warm(`${kind}:deck`, () => bridgeFragment(kind, "deck"));
  }

  /** Só o que a amostra do painel usa. */
  warmColor(kind: BridgeKind) {
    this.programs.warm(`${kind}:color`, () => bridgeFragment(kind, "color"));
  }

  /** Pontes da cena e o relevo (o nível de cada ponta sai do ponto fino mais perto). */
  setBridges(bridges: Bridge[], relief: ReliefChunks) {
    this.scene = bridgeList(bridges, relief);
  }

  /** A ponte sendo arrastada (`null` = nenhuma), com o relevo para o nível das pontas. */
  setDraft(draft: Omit<Bridge, "id"> | null, relief: ReliefChunks) {
    this.draft = draft ? bridgeList([draft], relief) : EMPTY_LIST;
  }

  /**
   * Desenha as pontes no alvo ligado (já limpo), na tela inteira: a cor (pré-multiplicada) ou a máscara do tabuleiro.
   * A máscara vem antes, num desenho à parte (`beginDraw` só nela, para o `pending` valer pelos dois).
   */
  draw(output: BridgeOutput, view: GroundView, width: number, height: number, scene: SceneLight, ground: BridgeGround) {
    if (output === "deck") this.programs.beginDraw();
    this.drawList(this.scene, 1, view, width, height, scene, ground, output);
  }

  /**
   * Desenha o rascunho por cima do que já está no alvo ligado, com a opacidade pedida. Programa ainda compilando: nada,
   * e `pending` pede o próximo quadro (sem ponte na cena, ninguém mais pediria). Vem depois do desenho das pontes da
   * cena, cujo `pending` já foi lido.
   */
  drawDraft(opacity: number, view: GroundView, width: number, height: number, scene: SceneLight, ground: BridgeGround) {
    this.programs.beginDraw();
    this.drawList(this.draft, opacity, view, width, height, scene, ground);
  }

  /**
   * Amostra do tipo para o painel (B-13): uma ponte de largura 1 atravessando o alvo ligado na horizontal, com as
   * pontas fora dele, no chão plano. `false` enquanto o programa compila.
   */
  drawSample(kind: BridgeKind, view: GroundView, width: number, height: number, scene: SceneLight, ground: BridgeGround): boolean {
    if (!this.programs.get(`${kind}:color`, () => bridgeFragment(kind, "color"))) return false;
    const reach = width / view.cellPx;
    const sample = bridgeList([{ kind, width: 1, from: { x: -reach, y: 0 }, to: { x: reach, y: 0 } }], {});
    this.drawList(sample, 1, view, width, height, scene, ground);
    return true;
  }

  private drawList(
    list: BridgeList,
    opacity: number,
    view: GroundView,
    width: number,
    height: number,
    scene: SceneLight,
    ground: BridgeGround,
    output: BridgeOutput = "color",
  ) {
    const { gl } = this;
    if (list.count === 0) return;
    const light = faceLight(scene);
    const sunny = scene.shadowCells > 0.01;
    const shift = sunny ? scene.shadowCells * LEVEL_SHADOW : 0;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const kind of BRIDGE_KINDS) {
      if (!list.present.has(kind)) continue;
      const program = this.programs.get(`${kind}:${output}`, () => bridgeFragment(kind, output));
      if (!program) continue;
      const water = ground.water;
      const extra: [string, WebGLTexture][] = [
        ["uWaterA", water ? water.second : ground.blank],
        ["uWaterB", water ? water.third : ground.blank],
      ];
      const relief = ground.bindRelief(program, extra);
      if (!relief) {
        gl.useProgram(program.program);
        useVertices(gl, this.triangle);
        // sem relevo: os samplers dele também na textura vazia (senão caem na unidade 0, com a imagem desenhada)
        bindTextures(gl, program, [
          ...extra,
          ["uReliefIndex", ground.blank],
          ["uReliefA", ground.blank],
          ["uReliefB", ground.blank],
          ["uReliefShadow", ground.blank],
          ["uReliefShadowPrevious", ground.blank],
        ]);
        gl.uniform4f(uniformOf(gl, program, "uMapGrid"), view.offsetX, view.offsetY, view.cellPx, 0);
        gl.uniform3f(uniformOf(gl, program, "uStage"), view.stageX, view.stageY, view.scale);
        gl.uniform2f(uniformOf(gl, program, "uScreen"), view.width, view.height);
        gl.uniform2f(uniformOf(gl, program, "uCanvas"), width, height);
      }
      gl.uniform1f(uniformOf(gl, program, "uHasRelief"), relief ? 1 : 0);
      gl.uniform1f(uniformOf(gl, program, "uHasWater"), water ? 1 : 0);
      if (water) {
        gl.uniform2f(uniformOf(gl, program, "uWeightsOrigin"), ...water.origin);
        gl.uniform2f(uniformOf(gl, program, "uWeightsSize"), ...water.size);
      }
      gl.uniform4fv(uniformOf(gl, program, "uBridgeEnds[0]"), list.ends);
      gl.uniform4fv(uniformOf(gl, program, "uBridgeInfo[0]"), list.info);
      gl.uniform1i(uniformOf(gl, program, "uBridgeCount"), list.count);
      gl.uniform2f(uniformOf(gl, program, "uSunShift"), scene.sunDirection[0] * shift, scene.sunDirection[1] * shift);
      gl.uniform3f(uniformOf(gl, program, "uLightDir"), ...light.direction);
      gl.uniform1f(uniformOf(gl, program, "uLightAmount"), light.amount);
      gl.uniform1f(uniformOf(gl, program, "uAmbientLum"), light.ambientLum);
      gl.uniform1f(uniformOf(gl, program, "uSunLum"), light.sunLum);
      gl.uniform1f(uniformOf(gl, program, "uOpacity"), opacity);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
  }

  dispose() {
    this.programs.dispose();
    this.heightPrograms.dispose();
    this.gl.deleteBuffer(this.triangle);
  }
}
