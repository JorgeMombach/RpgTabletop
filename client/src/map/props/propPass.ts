import { ReliefHeights, type MapProp, type PropKind, type ReliefChunks, type TerrainChunks } from "@rpg/shared";
import {
  bindTextures,
  drawToImage,
  finishImageRead,
  forgetImageRead,
  ProgramCache,
  startImageRead,
  type PendingImage,
  uniformOf,
  useVertices,
  vertexBuffer,
  type GroundView,
  type Program,
} from "../ground/glKit";
import { faceLight, SCENE_LIGHT, type SceneLight } from "../ground/sceneLight";
import { FULLSCREEN_VERTEX } from "../ground/terrainShader";
import type { ReliefWindow } from "../ground/reliefTypes";
import { CANOPY_BOTTOM } from "../ground/shadowCasters";
import {
  leanVector,
  PROP_EXTENT,
  PROP_TIERS,
  PropAtlas,
  propBounds,
  propRow,
  PROP_ROW_FLOATS,
  propSlotKey,
  propSlotSide,
  slotClassOf,
  type PropDrag,
  type PropSlot,
} from "./propLayout";
import { PROP_DETAIL_NAMES, type PropDetailImage } from "./propDetails";
import {
  BAKE_SHAPE,
  BAKE_SLOPE,
  FLOATING_KINDS,
  PROP_DRAW_FRAGMENT,
  PROP_DRAW_VERTEX,
  PROP_EXTENTS,
  PROP_HEIGHT_FRAGMENT,
  propBakeFragment,
  SHAPED_KINDS,
  SWAYING_KINDS,
} from "./propShader";
import { waterProbe } from "../terrain/drownedPlants";

/** Tipos que saem da placa de vídeo (todos; o desenho do Konva fica só sem WebGL 2). */
export const GPU_PROP_KINDS: ReadonlySet<PropKind> = SHAPED_KINDS;

/** Lado do atlas e camadas: 1 de lugares pequenos e 2 de grandes (2 × 4 bytes por ponto ≈ 96 MB na placa). */
const ATLAS = 2048;
const ATLAS_LAYERS = { small: 1, large: 2 };
/**
 * Pontos assados por quadro (lado²): uma floresta inteira aparece em poucos quadros, sem travar. Com o acabamento da
 * 2.18 (B-28) uma forma grande a 96 pontos por casa leva ~1,6 ms na integrada do notebook: o orçamento são duas dessas
 * (~3 ms); a 48 cabem 8, e o teto continua 6 por quadro. Sempre sai ao menos uma.
 */
const BAKE_POINTS_PER_FRAME = 2 * propSlotSide("large", 0) ** 2;
const BAKE_PER_FRAME = 6;
/** Na troca de resolução, pedidos de lugar por quadro (cada um procura entre os livres um que não apague forma velha). */
const SLOT_TRIES_PER_FRAME = 2 * BAKE_PER_FRAME;
/** Unidade da primeira foto de detalhe (as aquarelas ficam nas 0 a 2 e o atlas nas 3 e 4). */
const DETAIL_UNIT = 5;
/** Nomes dos samplers das fotos, na ordem de `PROP_DETAIL_NAMES`. */
const DETAIL_UNIFORMS = ["uWoodLight", "uWoodDark", "uIronTex", "uClayTex", "uStrawTex"] as const;
/** Semente dos ícones do painel (a mesma de sempre: o ícone não muda). */
const ICON_SEED = 17;
/**
 * Ícone visto de perto (B-76). A louça ocupa o lugar de uma mesa comprida, com peças pequenas: de longe, o ícone saía
 * quase vazio. `down`: quanto desce, em lados do quadrado (ela fica na altura do tampo, acima do centro).
 */
const ICON_CLOSE_UP: Partial<Record<PropKind, { seed: number; zoom: number; down: number }>> = { tableware: { seed: 21, zoom: 3, down: 0.36 } };
/** Um nível do relevo tem 1,4 casa de altura (a mesma conta do relevo). */
const LEVEL_HEIGHT = 1.4;

/** Aquarelas que o desenho lê (do renderizador do chão). */
export interface PropArt {
  leaves: WebGLTexture;
  stone: WebGLTexture;
  dirt: WebGLTexture;
}

interface Placed {
  prop: MapProp;
  base: number;
  /** Barco ou destroços com o centro na água: balança (B-28). */
  floating: boolean;
}

/**
 * Passo dos objetos do renderizador do chão (docs/design/objetos.md): a forma de cada tipo e semente é assada uma vez
 * num atlas (`TEXTURE_2D_ARRAY`, forma e inclinação), algumas por quadro, as da tela primeiro. A cada desenho, um
 * retângulo por objeto na tela lê o atlas e pinta, na ordem da lista, os de baixo ou os de cima dos tokens.
 */
export class PropPass {
  private readonly bakes: ProgramCache<PropKind>;
  private readonly draws: ProgramCache<"draw">;
  private readonly heights: ProgramCache<"height">;
  private readonly shapeTexture: WebGLTexture;
  private readonly slopeTexture: WebGLTexture;
  private readonly framebuffer: WebGLFramebuffer | null;
  private readonly atlas = new PropAtlas(ATLAS, ATLAS_LAYERS);
  private readonly corners: WebGLBuffer;
  private readonly instances: WebGLBuffer;
  /** Triângulo da tela inteira, para assar (com o viewport no lugar). */
  private readonly triangle: WebGLBuffer;
  private readonly vertexArray: WebGLVertexArrayObject | null;
  /** Fotos de detalhe (B-28), na ordem de `PROP_DETAIL_NAMES`; vazio até chegarem (os objetos saem sem a foto). */
  private details: WebGLTexture[] = [];
  private placed: Placed[] = [];
  private faded: ReadonlySet<string> = new Set();
  private drag: { id: string; drag: PropDrag } | null = null;
  private wind: { strength: number; direction: [number, number] } | null = null;
  /** Relevo já amostrado: mudar só os objetos não refaz a conta do relevo. */
  private ground: { relief: ReliefChunks; groundAt: (x: number, y: number) => number } | null = null;
  /** Alturas do relevo guardadas entre traços: só os pedaços perto do que mudou são refeitos (docs/design/desempenho.md). */
  private readonly reliefHeights = new ReliefHeights();
  /** Os últimos objetos e relevo recebidos (para reassentar quando as alturas do Worker chegam). */
  private lastSet: { props: MapProp[]; relief: ReliefChunks; terrain: TerrainChunks } | null = null;
  private frame = 0;
  /** Ícones do painel já desenhados (tipo|lado). */
  private readonly icons = new Map<string, HTMLCanvasElement>();
  /** A imagem do objeto que vai ser posto (B-12): uma vaga só, trocada a cada variação ou tamanho novo. */
  private ghostIcon: { key: string; canvas: HTMLCanvasElement } | null = null;
  /** Ícones do catálogo pedidos à placa e ainda a caminho (B-23: lidos sem esperar por ela). */
  private readonly iconReads = new Map<string, PendingImage>();
  /** Ficou forma da tela sem assar (precisa de mais quadros). */
  private waiting = false;
  /** Faixa em volta da tela (casas) de onde a sombra pode cair dentro: a última pedida pelo mapa de alturas. */
  private shadowMargin = 0;
  /** Sobe a cada mudança que muda o desenho (objetos, arrasto, transparência, forma assada). */
  version = 0;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.bakes = new ProgramCache(gl, FULLSCREEN_VERTEX);
    this.draws = new ProgramCache(gl, PROP_DRAW_VERTEX, "aCorner");
    this.heights = new ProgramCache(gl, PROP_DRAW_VERTEX, "aCorner");
    const layers = ATLAS_LAYERS.small + ATLAS_LAYERS.large;
    const arrayTexture = () => {
      const texture = gl.createTexture();
      if (!texture) throw new Error("textura");
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, ATLAS, ATLAS, layers);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return texture;
    };
    this.shapeTexture = arrayTexture();
    this.slopeTexture = arrayTexture();
    this.framebuffer = gl.createFramebuffer();
    this.triangle = vertexBuffer(gl, [-1, -1, 3, -1, -1, 3]);
    const corners = gl.createBuffer();
    const instances = gl.createBuffer();
    if (!corners || !instances) throw new Error("buffer");
    this.corners = corners;
    this.instances = instances;
    // Estado dos atributos num objeto próprio: os outros passos usam o padrão (só o atributo 0, sem instâncias).
    this.vertexArray = gl.createVertexArray();
    gl.bindVertexArray(this.vertexArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    for (let attribute = 1; attribute <= 3; attribute++) {
      gl.enableVertexAttribArray(attribute);
      gl.vertexAttribPointer(attribute, 4, gl.FLOAT, false, PROP_ROW_FLOATS * 4, (attribute - 1) * 16);
      gl.vertexAttribDivisor(attribute, 1);
    }
    gl.bindVertexArray(null);
  }

  get empty(): boolean {
    return this.placed.length === 0;
  }

  /** Programa compilando ou forma da tela ainda por assar. */
  get pending(): boolean {
    return !this.empty && (this.bakes.pending || this.draws.pending || this.heights.pending || this.waiting);
  }

  /** Começa a compilar o desenho e as formas dos tipos da placa (ferramenta Objetos aberta, cena com objetos). */
  warm() {
    this.draws.warm("draw", () => PROP_DRAW_FRAGMENT);
    this.heights.warm("height", () => PROP_HEIGHT_FRAGMENT);
    for (const kind of GPU_PROP_KINDS) this.bakes.warm(kind, () => propBakeFragment(kind));
  }

  /** Fotos de detalhe juntadas (propDetails.ts): viram texturas que repetem, com mipmap. */
  setDetails(images: PropDetailImage[]) {
    const { gl } = this;
    for (const texture of this.details) gl.deleteTexture(texture);
    this.details = images.map(({ size, pixels }) => {
      const texture = gl.createTexture();
      if (!texture) throw new Error("textura");
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      return texture;
    });
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.version++;
  }

  /** Objetos da cena (só os tipos da placa), o relevo (a base de cada um) e o terreno (o que boia está na água?). */
  setProps(props: MapProp[], relief: ReliefChunks, terrain: TerrainChunks) {
    this.lastSet = { props, relief, terrain };
    const onWater = props.some((prop) => FLOATING_KINDS.has(prop.kind)) ? waterProbe(terrain) : null;
    if (this.ground?.relief !== relief) this.ground = { relief, groundAt: this.reliefHeights.sampler(relief) };
    const { groundAt } = this.ground;
    this.placed = props
      .filter((prop) => GPU_PROP_KINDS.has(prop.kind))
      .map((prop) => {
        const level = groundAt(prop.col, prop.row);
        const deck = this.deckHeight(prop.col, prop.row);
        return {
          prop,
          base: (Number.isFinite(level) ? level * LEVEL_HEIGHT : 0) + deck,
          floating: onWater !== null && deck === 0 && FLOATING_KINDS.has(prop.kind) && onWater(prop.col, prop.row),
        };
      });
    this.version++;
  }

  /** Altura do convés do navio no ponto, em casas acima do relevo (0 fora dos navios): quem está nele sobe junto. */
  deckHeight: (x: number, y: number) => number = () => 0;

  /** Altura do chão (casas) no ponto, com o convés dos navios: a base de tokens, tochas e efeitos no mapa de alturas. */
  groundHeight(x: number, y: number): number {
    return this.reliefHeight(x, y) + this.deckHeight(x, y);
  }

  /** Navio posto, mexido ou tirado: os objetos assentam no convés novo (e o barco posto nele deixa de boiar). */
  settle() {
    if (this.lastSet) this.setProps(this.lastSet.props, this.lastSet.relief, this.lastSet.terrain);
  }

  /** As fotos de madeira e ferro (o navio usa as mesmas); `null` enquanto não chegam. */
  get woodAndIron(): { woodLight: WebGLTexture; woodDark: WebGLTexture; iron: WebGLTexture } | null {
    const [woodLight, woodDark, iron] = this.details;
    return iron ? { woodLight, woodDark, iron } : null;
  }

  /** As fotos dos telhados das casas (madeira, barro e palha); `null` enquanto não chegam. */
  get roofPhotos(): { wood: WebGLTexture; clay: WebGLTexture; straw: WebGLTexture } | null {
    const [wood, , , clay, straw] = this.details;
    return straw ? { wood, clay, straw } : null;
  }

  /** Altura só do chão do relevo (casas) no ponto. */
  reliefHeight(x: number, y: number): number {
    const relief = this.lastSet?.relief;
    if (!relief) return 0;
    if (this.ground?.relief !== relief) this.ground = { relief, groundAt: this.reliefHeights.sampler(relief) };
    const level = this.ground.groundAt(x, y);
    return Number.isFinite(level) ? level * LEVEL_HEIGHT : 0;
  }

  /** Alturas do relevo que o Worker entregou: os objetos assentam na altura nova (docs/design/desempenho.md). */
  acceptReliefHeights(windows: ReliefWindow[]) {
    for (const window of windows) this.reliefHeights.accept(window.key, window.heights);
    this.ground = null;
    this.settle();
  }

  /** Relevo inteiro novo (troca de cena, relevo apagado): as alturas guardadas não valem mais. */
  forgetReliefHeights() {
    this.reliefHeights.clear();
    this.ground = null;
  }

  /** Copas com token embaixo: meio transparentes e paradas. */
  setFaded(ids: ReadonlySet<string>) {
    this.faded = ids;
    this.version++;
  }

  /** Objeto sendo arrastado ou mexido pelas alças (o desenho acompanha). */
  setDrag(id: string | null, drag: PropDrag | null) {
    this.drag = id && drag ? { id, drag } : null;
    this.version++;
  }

  /** Vento do clima (`null` = parado). */
  setWind(wind: { strength: number; direction: [number, number] } | null) {
    this.wind = wind;
    this.version++;
  }

  /** Há planta balançando ou barco boiando (o chão precisa de quadros e os objetos são redesenhados a cada um). */
  get swaying(): boolean {
    if (this.placed.some(({ floating }) => floating)) return true;
    return this.wind !== null && this.wind.strength > 0 && this.placed.some(({ prop }) => SWAYING_KINDS.has(prop.kind));
  }

  private onScreen(view: GroundView, margin = 0): Placed[] {
    const left = (-view.stageX / view.scale - view.offsetX) / view.cellPx - margin;
    const top = (-view.stageY / view.scale - view.offsetY) / view.cellPx - margin;
    const right = left + view.width / view.scale / view.cellPx + margin * 2;
    const bottom = top + view.height / view.scale / view.cellPx + margin * 2;
    return this.placed.filter(({ prop }) => {
      const box = propBounds(prop, this.drag?.id === prop.id ? this.drag.drag : null);
      return box.right >= left && box.left <= right && box.bottom >= top && box.top <= bottom;
    });
  }

  /**
   * Algum objeto (com a caixa de desenho inteira, já com o arrasto) chega a menos de `radius` casas do ponto: a luz de
   * uma tocha ali pode ter sombra de objeto (B-08; sem nenhum, a luz pula a marcha no mapa de alturas).
   */
  anyNear(x: number, y: number, radius: number): boolean {
    return this.placed.some(({ prop }) => {
      const box = propBounds(prop, this.drag?.id === prop.id ? this.drag.drag : null);
      const nearestX = Math.max(box.left, Math.min(x, box.right));
      const nearestY = Math.max(box.top, Math.min(y, box.bottom));
      return Math.hypot(nearestX - x, nearestY - y) <= radius;
    });
  }

  /** Assa formas da tela até o orçamento do quadro (`BAKE_POINTS_PER_FRAME`, `BAKE_PER_FRAME`); devolve se assou alguma (o desenho precisa ser refeito). */
  bake(view: GroundView): boolean {
    const { gl } = this;
    this.frame++;
    this.bakes.beginDraw();
    const visible = this.onScreen(view);
    this.atlas.tierFor(
      {
        small: visible.filter(({ prop }) => slotClassOf(prop.kind) === "small").length,
        large: visible.filter(({ prop }) => slotClassOf(prop.kind) === "large").length,
      },
      this.frame,
    );
    let baked = 0;
    let bakedPoints = 0;
    let tries = 0;
    this.waiting = false;
    // Os da tela primeiro; depois os de fora cuja sombra cai na tela (só esses não deixam o passo "esperando").
    const shown = new Set(visible);
    const nearby = this.onScreen(view, this.shadowMargin).filter((placed) => !shown.has(placed));
    // em cada grupo, marca antes as formas prontas como usadas neste quadro: o atlas cheio não tira uma da tela para
    // assar outra da tela; as de fora só são marcadas depois (com o atlas cheio, cedem o lugar às da tela)
    for (const group of [visible, nearby]) {
      const missing = group.filter(({ prop }) => !this.atlas.touch(propSlotKey(prop.kind, prop.seed, prop.rotation), this.frame));
      // na troca, quem tem forma velha primeiro: acha lugar na própria região e, assado, libera a dela para os outros
      if (this.atlas.settling) missing.sort((first, second) => Number(this.hasStale(second)) - Number(this.hasStale(first)));
      for (const { prop } of missing) {
        const slotClass = slotClassOf(prop.kind);
        const side = this.atlas.sideOf(slotClass);
        if (baked >= BAKE_PER_FRAME || tries >= SLOT_TRIES_PER_FRAME || (baked > 0 && bakedPoints + side * side > BAKE_POINTS_PER_FRAME)) {
          // sem vez neste quadro: assa num dos próximos
          this.waiting = true;
          continue;
        }
        // programa compilando: `pending` já pede quadros pelo cache de programas
        const program = this.bakes.get(prop.kind, () => propBakeFragment(prop.kind));
        if (!program) continue;
        const key = propSlotKey(prop.kind, prop.seed, prop.rotation);
        if (this.atlas.settling) tries++;
        const found = this.atlas.slotFor(key, slotClass, this.frame);
        if (!found) {
          // na troca de resolução, esperando lugar que não apague forma velha da tela
          if (this.atlas.settling) this.waiting = true;
          continue;
        }
        this.bakeOne(program, found.slot, prop.seed, prop.rotation);
        this.atlas.baked(key);
        baked++;
        bakedPoints += side * side;
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (baked > 0) this.version++;
    return baked > 0;
  }

  private hasStale({ prop }: Placed): boolean {
    return this.atlas.hasStale(propSlotKey(prop.kind, prop.seed, prop.rotation));
  }

  private bakeOne(program: Program, slot: PropSlot, seed: number, rotation: number) {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.viewport(slot.x, slot.y, slot.side, slot.side);
    gl.disable(gl.BLEND);
    gl.useProgram(program.program);
    const reach = slot.side / (2 * PROP_TIERS[this.atlas.currentTier]);
    gl.uniform3f(uniformOf(gl, program, "uSlot"), slot.x, slot.y, slot.side);
    gl.uniform1f(uniformOf(gl, program, "uReach"), reach);
    gl.uniform1f(uniformOf(gl, program, "uSeed"), (seed % 997) + 0.5);
    // em pé: a subida da tela no espaço do objeto (só os programas dos tipos em pé usam)
    gl.uniform2f(uniformOf(gl, program, "uLeanVec"), ...leanVector(rotation));
    // o triângulo da tela inteira, no lugar (o vertex padrão lê o atributo 0)
    gl.bindVertexArray(null);
    useVertices(gl, this.triangle);
    // um desenho para cada textura: os dois num só paravam a tela no primeiro objeto de cada tipo (propShader.ts)
    for (const [output, texture] of [
      [BAKE_SHAPE, this.shapeTexture],
      [BAKE_SLOPE, this.slopeTexture],
    ] as const) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, texture, 0, slot.layer);
      gl.uniform1i(uniformOf(gl, program, "uOutput"), output);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  /**
   * Desenha os objetos de uma camada no alvo ligado (tela inteira, cor pré-multiplicada), na ordem da lista. Só os
   * que já têm forma no atlas; os outros aparecem nos próximos quadros.
   */
  draw(layer: "below" | "above", view: GroundView, width: number, height: number, scene: SceneLight, time: number, art: PropArt) {
    this.draws.beginDraw();
    const rows = this.readyRows(this.onScreen(view).filter(({ prop }) => prop.above === (layer === "above")));
    if (rows.length === 0) return;
    const program = this.draws.get("draw", () => PROP_DRAW_FRAGMENT);
    if (!program) return;
    this.upload(rows);
    this.drawRows(program, rows.length, view, width, height, scene, time, art, layer === "below");
  }

  /** Desenha as linhas já enviadas no alvo ligado (tela inteira ou o ícone). */
  private drawRows(
    program: Program,
    count: number,
    view: GroundView,
    width: number,
    height: number,
    scene: SceneLight,
    time: number,
    art: PropArt,
    contact: boolean,
  ) {
    const { gl } = this;
    gl.useProgram(program.program);
    gl.viewport(0, 0, width, height);
    gl.uniform4f(uniformOf(gl, program, "uMapGrid"), view.offsetX, view.offsetY, view.cellPx, 0);
    gl.uniform3f(uniformOf(gl, program, "uStage"), view.stageX, view.stageY, view.scale);
    gl.uniform2f(uniformOf(gl, program, "uScreen"), view.width, view.height);
    gl.uniform2f(uniformOf(gl, program, "uCanvas"), width, height);
    gl.uniform1fv(uniformOf(gl, program, "uExtents"), PROP_EXTENTS);
    gl.uniform1f(uniformOf(gl, program, "uAtlas"), ATLAS);
    const light = faceLight(scene);
    gl.uniform3f(uniformOf(gl, program, "uLightDir"), ...light.direction);
    gl.uniform1f(uniformOf(gl, program, "uLightAmount"), light.amount);
    gl.uniform1f(uniformOf(gl, program, "uAmbientLum"), light.ambientLum);
    gl.uniform1f(uniformOf(gl, program, "uSunLum"), light.sunLum);
    gl.uniform1f(uniformOf(gl, program, "uTime"), time);
    gl.uniform1f(uniformOf(gl, program, "uWind"), this.wind?.strength ?? 0);
    gl.uniform2f(uniformOf(gl, program, "uWindDir"), ...(this.wind?.direction ?? [1, 0]));
    // aquarelas nas unidades 0 a 2; o atlas (de outro tipo) nas 3 e 4
    bindTextures(gl, program, [
      ["uLeaves", art.leaves],
      ["uStone", art.stone],
      ["uDirt", art.dirt],
    ]);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.shapeTexture);
    gl.uniform1i(uniformOf(gl, program, "uShape"), 3);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.slopeTexture);
    gl.uniform1i(uniformOf(gl, program, "uSlope"), 4);
    // fotos de detalhe nas 5 a 9 (todas ou nenhuma: sem elas o desenho não lê as unidades)
    const detailsReady = this.details.length === PROP_DETAIL_NAMES.length;
    gl.uniform1i(uniformOf(gl, program, "uDetailOn"), detailsReady ? 1 : 0);
    DETAIL_UNIFORMS.forEach((name, index) => {
      gl.activeTexture(gl.TEXTURE0 + DETAIL_UNIT + index);
      gl.bindTexture(gl.TEXTURE_2D, detailsReady ? this.details[index] : null);
      gl.uniform1i(uniformOf(gl, program, name), DETAIL_UNIT + index);
    });
    gl.activeTexture(gl.TEXTURE0);
    // sombra de contato só na camada de baixo dos tokens (nunca nos ícones nem por cima dos tokens)
    gl.uniform1i(uniformOf(gl, program, "uContact"), contact ? 1 : 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.vertexArray);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }

  /**
   * Ícone do tipo para o painel Objetos (docs/design/objetos.md): a forma de uma semente fixa, desenhada de dia num
   * alvo pequeno e copiada para uma imagem guardada. `null` enquanto um programa compila e, no catálogo, enquanto a placa
   * desenha (a imagem é lida sem esperar por ela, B-23): quem pede tenta de novo.
   * Com `seed` (o objeto que vai ser posto, B-12): a forma dessa variação, numa vaga só (a próxima troca a anterior).
   */
  iconOf(kind: PropKind, side: number, art: PropArt, chosenSeed?: number): HTMLCanvasElement | null {
    const { gl } = this;
    // sem semente é o ícone do catálogo; com ela, a prévia de pôr, no tamanho certo
    const catalog = chosenSeed === undefined;
    const closeUp = catalog ? ICON_CLOSE_UP[kind] : undefined;
    const seed = chosenSeed ?? closeUp?.seed ?? ICON_SEED;
    const iconKey = `${kind}|${side}|${seed}`;
    const cached = catalog ? this.icons.get(iconKey) : this.ghostIcon?.key === iconKey ? this.ghostIcon.canvas : undefined;
    if (cached) return cached;
    // ícone do catálogo já pedido à placa (B-23): pega se chegou, sem esperar por ela
    const asked = catalog ? this.iconReads.get(iconKey) : undefined;
    if (asked) {
      const image = finishImageRead(gl, asked);
      if (image === undefined) return null;
      this.iconReads.delete(iconKey);
      if (image) this.icons.set(iconKey, image);
      return image;
    }
    const draw = this.draws.get("draw", () => PROP_DRAW_FRAGMENT);
    const bake = this.bakes.get(kind, () => propBakeFragment(kind));
    if (!draw || !bake) return null;
    const key = propSlotKey(kind, seed, 0);
    const found = this.atlas.slotFor(key, slotClassOf(kind), this.frame);
    if (!found) return null;
    if (found.fresh) {
      this.bakeOne(bake, found.slot, seed, 0);
      this.atlas.baked(key);
    }
    const drawIcon = () => {
      const prop: MapProp = { id: "icon", kind, col: 0, row: 0, size: 1, rotation: 0, seed, above: false, blocks: false };
      this.upload([propRow({ prop, base: 0, faded: false, floating: false, drag: null }, found.slot)]);
      // o objeto inteiro no quadrado: o alcance do tipo vai de uma borda à outra
      const view: GroundView = {
        offsetX: 0,
        offsetY: 0,
        cellPx: ((closeUp?.zoom ?? 1) * side) / (2 * PROP_EXTENT[kind]),
        stageX: side / 2,
        stageY: side * (0.5 + (closeUp?.down ?? 0)),
        scale: 1,
        width: side,
        height: side,
        pixelRatio: 1,
      };
      const wind = this.wind;
      this.wind = null;
      this.drawRows(draw, 1, view, side, side, SCENE_LIGHT.day, 0, art, false);
      this.wind = wind;
      return true;
    };
    if (catalog) {
      // a imagem sai num dos próximos pedidos (quem pede já tenta de novo)
      const pending = startImageRead(gl, side, side, drawIcon);
      if (pending) this.iconReads.set(iconKey, pending);
      return null;
    }
    // a prévia que segue o mouse precisa da imagem já (senão pisca o desenho 2D a cada variação)
    const canvas = drawToImage(gl, side, side, drawIcon);
    if (canvas) this.ghostIcon = { key: iconKey, canvas };
    return canvas;
  }

  /**
   * Linhas dos objetos que já têm forma no atlas (na troca de resolução, a velha até a nova ficar pronta: B-46); os
   * que ainda não têm esperam o próximo quadro (quem pede os quadros é o `bake`, que sabe o que falta assar).
   */
  private readyRows(list: Placed[], onScreen = true): Float32Array[] {
    const rows: Float32Array[] = [];
    for (const { prop, base, floating } of list) {
      const slot = this.atlas.drawable(propSlotKey(prop.kind, prop.seed, prop.rotation), this.frame, onScreen);
      if (!slot) continue;
      const drag = this.drag?.id === prop.id ? this.drag.drag : null;
      rows.push(propRow({ prop, base, faded: this.faded.has(prop.id), floating, drag }, slot));
    }
    return rows;
  }

  private upload(rows: Float32Array[]) {
    const { gl } = this;
    const data = new Float32Array(rows.length * PROP_ROW_FLOATS);
    rows.forEach((row, index) => data.set(row, index * PROP_ROW_FLOATS));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
  }

  /**
   * Os objetos no mapa de alturas (docs/design/sombras.md), no alvo já ligado: topo pela maior, começo pela menor. `view` já é a
   * tela com a faixa em volta; `margin` (casas) fica para o próximo `bake` assar as formas dessa faixa.
   */
  drawHeights(view: GroundView, width: number, height: number, time: number, margin: number) {
    const { gl } = this;
    this.heights.beginDraw();
    this.shadowMargin = margin;
    if (this.empty) return;
    const placed = this.onScreen(view);
    if (placed.length === 0) return;
    const program = this.heights.get("height", () => PROP_HEIGHT_FRAGMENT);
    if (!program) return;
    gl.useProgram(program.program);
    gl.viewport(0, 0, width, height);
    gl.uniform4f(uniformOf(gl, program, "uMapGrid"), view.offsetX, view.offsetY, view.cellPx, 0);
    gl.uniform3f(uniformOf(gl, program, "uStage"), view.stageX, view.stageY, view.scale);
    gl.uniform2f(uniformOf(gl, program, "uScreen"), view.width, view.height);
    gl.uniform1fv(uniformOf(gl, program, "uExtents"), PROP_EXTENTS);
    gl.uniform1f(uniformOf(gl, program, "uAtlas"), ATLAS);
    gl.uniform1f(uniformOf(gl, program, "uTime"), time);
    gl.uniform1f(uniformOf(gl, program, "uWind"), this.wind?.strength ?? 0);
    gl.uniform2f(uniformOf(gl, program, "uWindDir"), ...(this.wind?.direction ?? [1, 0]));
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.shapeTexture);
    gl.uniform1i(uniformOf(gl, program, "uShape"), 3);
    // os em pé leem a altura da coluna em pé no A da inclinação
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.slopeTexture);
    gl.uniform1i(uniformOf(gl, program, "uSlope"), 4);
    gl.activeTexture(gl.TEXTURE0);
    // topo pela maior (R) e começo pela menor (A): as copas num desenho à parte, com o começo acima das tochas baixas
    gl.enable(gl.BLEND);
    gl.blendEquationSeparate(gl.MAX, gl.MIN);
    for (const canopy of [false, true]) {
      const rows = this.readyRows(
        placed.filter(({ prop }) => prop.above === canopy),
        false,
      );
      if (rows.length === 0) continue;
      this.upload(rows);
      gl.uniform1f(uniformOf(gl, program, "uCanopyBottom"), canopy ? CANOPY_BOTTOM : 0);
      gl.bindVertexArray(this.vertexArray);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, rows.length);
      gl.bindVertexArray(null);
    }
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);
  }

  dispose() {
    const { gl } = this;
    for (const pending of this.iconReads.values()) forgetImageRead(gl, pending);
    this.iconReads.clear();
    this.bakes.dispose();
    this.draws.dispose();
    this.heights.dispose();
    gl.deleteTexture(this.shapeTexture);
    gl.deleteTexture(this.slopeTexture);
    for (const texture of this.details) gl.deleteTexture(texture);
    gl.deleteFramebuffer(this.framebuffer);
    gl.deleteBuffer(this.corners);
    gl.deleteBuffer(this.instances);
    gl.deleteBuffer(this.triangle);
    gl.deleteVertexArray(this.vertexArray);
  }
}
