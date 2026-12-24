import { HOUSE_COVERS, type House, type HousePlace, type MapQuality } from "@rpg/shared";
import {
  bindTextures,
  createTexture,
  finishImageRead,
  forgetImageRead,
  ProgramCache,
  startImageRead,
  uniformOf,
  useVertices,
  vertexBuffer,
  type GroundView,
  type PendingImage,
  type Program,
} from "../ground/glKit";
import { faceLight, SCENE_LIGHT, type SceneLight } from "../ground/sceneLight";
import { FULLSCREEN_VERTEX } from "../ground/terrainShader";
import {
  HOUSE_FAR_POINTS,
  HOUSE_LEVELS,
  HOUSE_TINTS,
  houseBakeSize,
  houseBounds,
  houseLookKey,
  houseNear,
  housePointsFor,
  houseReach,
  houseShapeBytes,
  houseShapeKey,
  houseTint,
  houseVariant,
  type HouseLook,
  roofHeight,
} from "./houseLayout";
import { HOUSE_BAKE_FRAGMENT, HOUSE_DRAW_FRAGMENT, HOUSE_HEIGHT_FRAGMENT, HOUSE_MASK_FRAGMENT, HOUSE_VERTEX } from "./houseShader";
import { HOUSE_PARTS } from "./houseShapes";

/** Casas em volta da tela em que o telhado ainda conta (a sombra dele pode cair dentro). */
const SHADOW_MARGIN = 6;
/** Pontos assados por quadro (a cor lê cada ponto quatro vezes). */
const BAKE_POINTS_PER_FRAME = 45_000;
/** Memória das formas guardadas; passou disso, saem as que não aparecem há mais tempo. */
const SHAPE_BUDGET = 96 * 1024 * 1024;
/** Quadros entre dois avisos de forma pronta com outras ainda por assar: cada aviso refaz a camada das casas. */
const READY_EVERY = 10;
/** Imagens guardadas da prévia e dos botões do painel. */
const MAX_PICTURES = 32;

/** O que o preparo lê do resto do renderizador. */
export interface HouseArt {
  stone: WebGLTexture;
  /** Fotos de detalhe dos objetos (madeira, barro e palha); `null` enquanto não chegam. */
  photos: { wood: WebGLTexture; clay: WebGLTexture; straw: WebGLTexture } | null;
}

/** Um telhado assado (ou sendo assado, em faixas). */
interface BakedRoof {
  color: WebGLTexture;
  slope: WebGLTexture;
  width: number;
  height: number;
  points: number;
  /** Linhas prontas; vale para desenhar quando chega a `height`. */
  rows: number;
  look: HouseLook;
  /** Último preparo em que apareceu ou foi pedido. */
  used: number;
}

interface ReadyHouse {
  place: HousePlace;
  tint: number;
  baked: BakedRoof;
}

const DRAW_KEYS = ["color", "height", "mask"] as const;
type DrawKey = (typeof DRAW_KEYS)[number];
const DRAW_FRAGMENTS: Record<DrawKey, string> = { color: HOUSE_DRAW_FRAGMENT, height: HOUSE_HEIGHT_FRAGMENT, mask: HOUSE_MASK_FRAGMENT };

/** Listas de peças em `count` vetores de 4 (o que falta fica 0). */
function packed(rows: (readonly number[])[], count: number): Float32Array {
  const flat = new Float32Array(count * 4);
  rows.forEach((row, index) => flat.set(row, index * 4));
  return flat;
}

/**
 * Passo das casas de telhado do renderizador do chão (docs/design/gerador.md, ADR-26). Cada telhado é assado numa
 * textura própria, em faixas por quadro, e as casas iguais dividem a mesma. Sai na camada das pontes (no chão, embaixo do
 * grid: só refeita quando algo muda) e no mapa de alturas da luz, que faz a sombra.
 */
export class HousePass {
  private readonly bakes: ProgramCache<"roof">;
  private readonly draws: ProgramCache<DrawKey>;
  private readonly triangle: WebGLBuffer;
  private readonly quad: WebGLBuffer;
  private readonly framebuffer: WebGLFramebuffer | null;
  /** Foto neutra (cinza médio): os telhados saem sem o detalhe se as fotos não carregarem. */
  private readonly neutral: WebGLTexture;
  private houses: House[] = [];
  private readonly shapes = new Map<string, BakedRoof>();
  /** A forma que cada casa mostra (fica até a nova ficar pronta: *Variar* não pisca). */
  private readonly shown = new Map<string, string>();
  private readonly pictures = new Map<string, HTMLCanvasElement>();
  private asked: { key: string; image: PendingImage } | null = null;
  private frame = 0;
  private lastReady = 0;
  private waiting = false;
  private readyKey = "";

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.bakes = new ProgramCache(gl, FULLSCREEN_VERTEX);
    this.draws = new ProgramCache(gl, HOUSE_VERTEX, "aCorner");
    this.triangle = vertexBuffer(gl, [-1, -1, 3, -1, -1, 3]);
    this.quad = vertexBuffer(gl, [-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
    this.framebuffer = gl.createFramebuffer();
    this.neutral = createTexture(
      gl,
      () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 0])),
      gl.NEAREST,
      gl.CLAMP_TO_EDGE,
    );
  }

  get empty(): boolean {
    return this.houses.length === 0;
  }

  /** Altura do telhado no ponto (casas), 0 fora das casas: a chama de uma tocha em cima dele conta daí. */
  heightAt(x: number, y: number): number {
    return roofHeight(this.houses, x, y);
  }

  /** Programa compilando ou telhado da tela ainda por assar (precisa de mais quadros). */
  get pending(): boolean {
    return !this.empty && this.waiting;
  }

  /** Começa a compilar tudo o que as casas usam (ao abrir a ferramenta, antes da primeira). */
  warm() {
    this.bakes.warm("roof", () => HOUSE_BAKE_FRAGMENT);
    for (const key of DRAW_KEYS) this.draws.warm(key, () => DRAW_FRAGMENTS[key]);
  }

  setHouses(houses: House[]) {
    this.houses = houses;
    const ids = new Set(houses.map((house) => house.id));
    for (const id of this.shown.keys()) if (!ids.has(id)) this.shown.delete(id);
  }

  /** As fotos chegaram (ou mudaram): os telhados são assados de novo. */
  resetArt() {
    for (const key of [...this.shapes.keys()]) this.dropShape(key);
    this.pictures.clear();
    // a imagem a caminho ainda é da arte de antes
    if (this.asked) forgetImageRead(this.gl, this.asked.image);
    this.asked = null;
    this.readyKey = "";
  }

  /** Alguma casa chega a menos de `radius` casas do ponto. */
  anyNear(x: number, y: number, radius: number): boolean {
    return this.houses.some((house) => houseNear(house, x, y, radius));
  }

  private onScreen(view: GroundView, margin: number): House[] {
    const left = (-view.stageX / view.scale - view.offsetX) / view.cellPx;
    const top = (-view.stageY / view.scale - view.offsetY) / view.cellPx;
    const right = left + view.width / view.scale / view.cellPx;
    const bottom = top + view.height / view.scale / view.cellPx;
    return this.houses.filter((house) => {
      const box = houseBounds(house, margin);
      return box.right >= left && box.left <= right && box.bottom >= top && box.top <= bottom;
    });
  }

  private dropShape(key: string) {
    const baked = this.shapes.get(key);
    if (!baked) return;
    this.gl.deleteTexture(baked.color);
    this.gl.deleteTexture(baked.slope);
    this.shapes.delete(key);
  }

  /** Passou da memória: saem as formas que não aparecem há mais tempo (as deste quadro ficam). */
  private trim() {
    let bytes = 0;
    for (const { look, points } of this.shapes.values()) bytes += houseShapeBytes(look.model, points);
    if (bytes <= SHAPE_BUDGET) return;
    for (const [key, baked] of [...this.shapes].sort(([, first], [, second]) => first.used - second.used)) {
      if (bytes <= SHAPE_BUDGET || baked.used === this.frame) return;
      bytes -= houseShapeBytes(baked.look.model, baked.points);
      this.dropShape(key);
    }
  }

  /**
   * Antes de cada desenho: pede os programas, assa uma faixa do que falta na tela e escolhe a forma de cada casa. Devolve
   * se algo ficou pronto (a camada das casas precisa ser refeita).
   */
  prepare(view: GroundView, width: number, quality: MapQuality, art: HouseArt | null): boolean {
    this.waiting = false;
    if (this.empty || !art) return false;
    const houses = this.onScreen(view, SHADOW_MARGIN);
    if (houses.length === 0) return false;
    this.frame++;
    this.bakes.beginDraw();
    this.draws.beginDraw();
    const points = housePointsFor(view.cellPx * view.scale * (width / view.width), quality);
    const target = this.nextBake(houses, points);
    if (target) {
      this.waiting = true;
      this.bakeRows(target, art);
    }
    const ready = DRAW_KEYS.filter((key) => this.draws.get(key, () => DRAW_FRAGMENTS[key]) !== null);
    if (ready.length < DRAW_KEYS.length) this.waiting = true;
    for (const house of houses) {
      const best = [...points].reverse().find((value) => this.complete(houseShapeKey(house, value)));
      if (best !== undefined) this.shown.set(house.id, houseShapeKey(house, best));
      const baked = this.shapes.get(this.shown.get(house.id) ?? "");
      if (baked) baked.used = this.frame;
    }
    this.trim();
    const readyKey = [...ready, ...[...this.shown].map((entry) => entry.join())].join(";");
    if (readyKey === this.readyKey || (target && this.frame - this.lastReady < READY_EVERY)) return false;
    this.readyKey = readyKey;
    this.lastReady = this.frame;
    return true;
  }

  private complete(key: string): boolean {
    const baked = this.shapes.get(key);
    return baked !== undefined && baked.rows >= baked.height;
  }

  /** O próximo telhado a assar: em todas as casas o de longe antes do de perto. */
  private nextBake(looks: HouseLook[], points: number[]): BakedRoof | null {
    const { gl } = this;
    for (const value of points) {
      for (const { model, cover, seed } of looks) {
        const key = houseShapeKey({ model, cover, seed }, value);
        if (this.complete(key)) continue;
        const started = this.shapes.get(key);
        if (started) {
          started.used = this.frame;
          return started;
        }
        const { width, height } = houseBakeSize(model, value);
        const texture = () =>
          createTexture(gl, () => gl.texStorage2D(gl.TEXTURE_2D, HOUSE_LEVELS, gl.RGBA8, width, height), gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
        const baked: BakedRoof = { color: texture(), slope: texture(), width, height, points: value, rows: 0, look: { model, cover, seed }, used: this.frame };
        this.shapes.set(key, baked);
        return baked;
      }
    }
    return null;
  }

  /** Assa a próxima faixa de um telhado (nada enquanto o programa compila). */
  private bakeRows(baked: BakedRoof, art: HouseArt) {
    const { gl } = this;
    const program = this.bakes.get("roof", () => HOUSE_BAKE_FRAGMENT);
    if (!program) return;
    const { model, cover, seed } = baked.look;
    const rows = Math.min(baked.height - baked.rows, Math.max(1, Math.floor(BAKE_POINTS_PER_FRAME / baked.width)));
    const { reachX, reachY } = houseReach(model);
    const { wings, chimneys, dormers } = HOUSE_PARTS[model];
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.viewport(0, 0, baked.width, baked.height);
    gl.disable(gl.BLEND);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, baked.rows, baked.width, rows);
    gl.useProgram(program.program);
    useVertices(gl, this.triangle);
    bindTextures(gl, program, [
      ["uRoofClay", art.photos?.clay ?? this.neutral],
      ["uRoofStraw", art.photos?.straw ?? this.neutral],
      ["uRoofWood", art.photos?.wood ?? this.neutral],
      ["uRoofStone", art.stone],
    ]);
    // as fotos têm 512 pontos e repetem a cada ~1,5 casa
    gl.uniform1f(uniformOf(gl, program, "uPhotoLod"), Math.max(0, Math.log2(340 / baked.points)));
    gl.uniform2f(uniformOf(gl, program, "uReach"), reachX, reachY);
    gl.uniform2f(uniformOf(gl, program, "uResolution"), baked.width, baked.height);
    gl.uniform1i(uniformOf(gl, program, "uWings"), wings.length);
    gl.uniform4fv(
      uniformOf(gl, program, "uWingBox[0]"),
      packed(
        wings.map((wing) => wing.slice(0, 4)),
        3,
      ),
    );
    gl.uniform4fv(
      uniformOf(gl, program, "uWingRoof[0]"),
      packed(
        wings.map((wing) => wing.slice(4)),
        3,
      ),
    );
    gl.uniform4fv(
      uniformOf(gl, program, "uChimneys[0]"),
      packed(
        chimneys.map(([x, y]) => [x, y, 0.3, 1]),
        2,
      ),
    );
    gl.uniform4fv(
      uniformOf(gl, program, "uDormers[0]"),
      packed(
        dormers.map((dormer) => [...dormer, 1]),
        2,
      ),
    );
    gl.uniform1i(uniformOf(gl, program, "uCover"), HOUSE_COVERS.indexOf(cover));
    gl.uniform1f(uniformOf(gl, program, "uHouseSeed"), houseVariant(seed) * 17 + 3.5);
    // o tom de cada casa entra no desenho
    gl.uniform3f(uniformOf(gl, program, "uTint"), 1, 1, 1);
    [baked.color, baked.slope].forEach((texture, output) => {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      gl.uniform1i(uniformOf(gl, program, "uOutput"), output);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    gl.disable(gl.SCISSOR_TEST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    baked.rows += rows;
    if (baked.rows < baked.height) return;
    gl.activeTexture(gl.TEXTURE0);
    for (const texture of [baked.color, baked.slope]) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
  }

  /**
   * A imagem de uma casa sem giro, de dia, para a prévia que o Konva move e para os botões do painel. Cada pedido adianta
   * uma faixa do telhado ou a leitura da imagem; `null` enquanto não fica pronta: quem pede tenta de novo.
   */
  pictureOf(look: HouseLook, art: HouseArt, blank: WebGLTexture): HTMLCanvasElement | null {
    const { gl } = this;
    const key = houseLookKey(look);
    const known = this.pictures.get(key);
    if (known) return known;
    if (this.asked) {
      const canvas = finishImageRead(gl, this.asked.image);
      if (canvas === undefined) return null;
      const askedKey = this.asked.key;
      this.asked = null;
      if (canvas) {
        this.pictures.set(askedKey, canvas);
        if (this.pictures.size > MAX_PICTURES) for (const oldest of [...this.pictures.keys()].slice(0, 1)) this.pictures.delete(oldest);
      }
      if (askedKey === key) return canvas;
    }
    this.frame++;
    this.bakes.beginDraw();
    this.draws.beginDraw();
    const target = this.nextBake([look], [HOUSE_FAR_POINTS]);
    if (target) this.bakeRows(target, art);
    const baked = this.shapes.get(houseShapeKey(look, HOUSE_FAR_POINTS));
    if (!baked || baked.rows < baked.height || !this.draws.get("color", () => DRAW_FRAGMENTS.color)) return null;
    baked.used = this.frame;
    const { width, height } = baked;
    const { reachX, reachY } = houseReach(look.model);
    const view: GroundView = {
      offsetX: 0,
      offsetY: 0,
      cellPx: HOUSE_FAR_POINTS,
      stageX: reachX * HOUSE_FAR_POINTS,
      stageY: reachY * HOUSE_FAR_POINTS,
      scale: 1,
      width,
      height,
      pixelRatio: 1,
    };
    const image = startImageRead(gl, width, height, () => {
      const house = { place: { model: look.model, col: 0, row: 0, rotation: 0 }, tint: houseTint(look.seed), baked };
      this.drawColor([house], view, width, height, SCENE_LIGHT.day, blank);
      return true;
    });
    if (image) this.asked = { key, image };
    this.trim();
    return null;
  }

  /** As casas da tela com o telhado pronto, na ordem da lista. */
  private readyHouses(view: GroundView, margin: number): ReadyHouse[] {
    return this.onScreen(view, margin).flatMap((house) => {
      const baked = this.shapes.get(this.shown.get(house.id) ?? "");
      // a forma guardada enquanto a nova é assada só serve no mesmo formato
      return baked && baked.look.model === house.model ? [{ place: house, tint: houseTint(house.seed), baked }] : [];
    });
  }

  /** Desenha cada casa de `list` no alvo ligado com o programa dado; `setup` põe os uniforms dele e `each`, os de cada casa. */
  private drawHouses(
    key: DrawKey,
    list: ReadyHouse[],
    view: GroundView,
    width: number,
    height: number,
    blank: WebGLTexture,
    setup?: (program: Program) => void,
    each?: (program: Program, house: ReadyHouse) => void,
  ) {
    const { gl } = this;
    if (list.length === 0) return;
    const program = this.draws.get(key, () => DRAW_FRAGMENTS[key]);
    if (!program) return;
    gl.useProgram(program.program);
    gl.viewport(0, 0, width, height);
    useVertices(gl, this.quad);
    bindTextures(gl, program, [
      ["uSlope", blank],
      ["uColor", blank],
    ]);
    setup?.(program);
    gl.uniform4f(uniformOf(gl, program, "uMapGrid"), view.offsetX, view.offsetY, view.cellPx, 0);
    gl.uniform3f(uniformOf(gl, program, "uStage"), view.stageX, view.stageY, view.scale);
    gl.uniform2f(uniformOf(gl, program, "uScreen"), view.width, view.height);
    for (const house of list) {
      const { reachX, reachY } = houseReach(house.place.model);
      gl.uniform3f(uniformOf(gl, program, "uPlace"), house.place.col, house.place.row, (house.place.rotation * Math.PI) / 180);
      gl.uniform2f(uniformOf(gl, program, "uReach"), reachX, reachY);
      each?.(program, house);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, house.baked.slope);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, house.baked.color);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
  }

  /** As casas por cima do que está no alvo ligado (cor pré-multiplicada). */
  draw(view: GroundView, width: number, height: number, scene: SceneLight, blank: WebGLTexture) {
    this.drawColor(this.readyHouses(view, 0), view, width, height, scene, blank);
  }

  private drawColor(list: ReadyHouse[], view: GroundView, width: number, height: number, scene: SceneLight, blank: WebGLTexture) {
    const { gl } = this;
    const light = faceLight(scene);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.drawHouses(
      "color",
      list,
      view,
      width,
      height,
      blank,
      (program) => {
        gl.uniform3f(uniformOf(gl, program, "uLightDir"), ...light.direction);
        gl.uniform1f(uniformOf(gl, program, "uLightAmount"), light.amount);
        gl.uniform1f(uniformOf(gl, program, "uAmbientLum"), light.ambientLum);
        gl.uniform1f(uniformOf(gl, program, "uSunLum"), light.sunLum);
      },
      (program, house) => gl.uniform3fv(uniformOf(gl, program, "uTone"), HOUSE_TINTS[house.tint]),
    );
    gl.disable(gl.BLEND);
  }

  /** Os telhados na máscara do clima (a neve pousa; poça não). */
  drawMask(view: GroundView, width: number, height: number, blank: WebGLTexture) {
    this.gl.disable(this.gl.BLEND);
    this.drawHouses("mask", this.readyHouses(view, 0), view, width, height, blank);
  }

  /** As casas no mapa de alturas da luz (alvo e mistura já ligados), na altura do chão do relevo embaixo de cada uma. */
  drawHeights(view: GroundView, width: number, height: number, blank: WebGLTexture, groundAt: (x: number, y: number) => number) {
    const { gl } = this;
    this.drawHouses("height", this.readyHouses(view, 0), view, width, height, blank, undefined, (program, { place }) =>
      gl.uniform1f(uniformOf(gl, program, "uBase"), groundAt(place.col, place.row)),
    );
  }

  dispose() {
    const { gl } = this;
    if (this.asked) forgetImageRead(gl, this.asked.image);
    this.asked = null;
    this.bakes.dispose();
    this.draws.dispose();
    for (const key of [...this.shapes.keys()]) this.dropShape(key);
    this.pictures.clear();
    gl.deleteTexture(this.neutral);
    gl.deleteFramebuffer(this.framebuffer);
    gl.deleteBuffer(this.triangle);
    gl.deleteBuffer(this.quad);
  }
}
