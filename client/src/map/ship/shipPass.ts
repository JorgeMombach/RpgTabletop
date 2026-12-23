import { shipAt, shipDeckHeight, shipHull, type MapQuality, type Ship, type ShipKind, type ShipPlace } from "@rpg/shared";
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
  GALLEON_HULL_SPLIT,
  SHIP_FAR_POINTS,
  SHIP_PIECES,
  shipBakeBudget,
  shipBakeParts,
  shipBakeRows,
  shipBakeSize,
  shipBounds,
  shipBox,
  shipLookKey,
  shipNear,
  shipPointsFor,
  shipsCrowded,
  shipShapeKey,
  type ShipLook,
  type ShipPiece,
  type ShipView,
} from "./shipLayout";
import {
  GALLEON_RIG_SHADOW_FRAGMENT,
  GALLEON_RIG_TOP,
  RIG_SHADOW_VERTEX,
  SHIP_FOAM_FRAGMENT,
  SHIP_VERTEX,
  shipBakeFragment,
  shipDrawFragment,
  shipHeightFragment,
  shipMaskFragment,
} from "./shipShader";

/** Casas em volta da tela em que o navio ainda conta (a sombra dele pode cair dentro). */
const SHADOW_MARGIN = 6;

/** O que o desenho do navio lê do resto do renderizador. */
export interface ShipArt {
  dirt: WebGLTexture;
  /** Fotos de detalhe dos objetos (madeira clara, madeira escura e ferro); `null` enquanto não chegam. */
  details: { woodLight: WebGLTexture; woodDark: WebGLTexture; iron: WebGLTexture } | null;
}

/** Pesos da água do terreno (como as pontes leem), para a espuma só sair na água. */
export interface ShipWater {
  second: WebGLTexture;
  third: WebGLTexture;
  origin: [number, number];
  size: [number, number];
}

/** Uma peça assada (ou sendo assada, em faixas): forma e inclinação. */
interface BakedShape {
  shape: WebGLTexture;
  slope: WebGLTexture;
  width: number;
  height: number;
  /** Linhas prontas; vale para desenhar quando chega a `height`. */
  rows: number;
  /** Quem usa a forma (para achar o tamanho e a semente ao assar). */
  ship: Pick<Ship, "kind" | "size" | "seed">;
  piece: ShipPiece;
}

/** Um navio com a forma pronta de uma das peças. */
interface ReadyPiece {
  ship: ShipPlace;
  baked: BakedShape;
}

/** Os programas de desenho, na ordem em que compilam (a cor primeiro: o casco aparece). */
const DRAW_STEPS = ["color", "foam", "height", "mask"] as const;
type DrawStep = (typeof DRAW_STEPS)[number];
const DRAW_FRAGMENTS: Record<DrawStep, (kind: ShipKind) => string> = {
  color: shipDrawFragment,
  mask: shipMaskFragment,
  foam: () => SHIP_FOAM_FRAGMENT,
  height: shipHeightFragment,
};
type DrawKey = `${ShipKind}|${DrawStep}` | "foam";
/** A espuma é a mesma em todos. */
const drawKey = (kind: ShipKind, step: DrawStep): DrawKey => (step === "foam" ? "foam" : `${kind}|${step}`);
type BakeKey = `${ShipKind}|${ShipPiece}|${number}`;

/**
 * Passo dos navios do renderizador do chão (docs/design/navio.md, ADR-26). Cada peça (casco e mastreação) é assada numa
 * textura própria, em faixas de poucos milissegundos por quadro: primeiro a de longe, que aparece logo, e depois a de
 * perto, se o zoom pedir. O casco sai na camada das pontes (no chão, embaixo do grid), a mastreação depois dos objetos
 * de baixo, a espuma a cada quadro e as alturas no mapa da luz.
 */
export class ShipPass {
  private readonly bakes: ProgramCache<BakeKey>;
  private readonly draws: ProgramCache<DrawKey>;
  private readonly shadows: ProgramCache<"rig">;
  private readonly triangle: WebGLBuffer;
  private readonly quad: WebGLBuffer;
  private readonly framebuffer: WebGLFramebuffer | null;
  private ships: Ship[] = [];
  /** Os navios da cena passam do teto de memória: os galeões ficam na nitidez reduzida. */
  private crowded = false;
  private readonly shapes = new Map<string, BakedShape>();
  /** A forma que cada peça de cada navio mostra (fica até a nova ficar pronta: *Variar* não pisca). */
  private readonly shown = new Map<string, string>();
  /** A imagem da prévia (uma só, a última pedida); as formas dela ficam guardadas: ao pôr, o navio aparece na hora. */
  private picture: { key: string; look: ShipLook; asked: PendingImage | null; canvas: HTMLCanvasElement | null } | null = null;
  /** Falta assar algo da tela ou compilar um programa. */
  private waiting = false;
  /** O que o último `prepare` deixou pronto (mudou: as camadas são refeitas). */
  private readyKey = "";
  /** Sobe quando muda o que se vê: navio, forma pronta ou programa pronto. */
  version = 0;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.bakes = new ProgramCache(gl, FULLSCREEN_VERTEX);
    this.draws = new ProgramCache(gl, SHIP_VERTEX, "aCorner");
    this.shadows = new ProgramCache(gl, RIG_SHADOW_VERTEX, "aCorner");
    this.triangle = vertexBuffer(gl, [-1, -1, 3, -1, -1, 3]);
    this.quad = vertexBuffer(gl, [-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
    this.framebuffer = gl.createFramebuffer();
  }

  get empty(): boolean {
    return this.ships.length === 0;
  }

  /** Programa compilando ou forma da tela ainda por assar (precisa de mais quadros). */
  get pending(): boolean {
    return !this.empty && this.waiting;
  }

  /** Começa a compilar tudo o que um navio usa (ao abrir a ferramenta, antes do primeiro navio). */
  warm(kind: ShipKind = "schooner") {
    for (const piece of SHIP_PIECES)
      for (const part of shipBakeParts(kind, piece)) this.bakes.warm(`${kind}|${piece}|${part}`, () => shipBakeFragment(kind, piece, part));
    for (const step of DRAW_STEPS) this.draws.warm(drawKey(kind, step), () => DRAW_FRAGMENTS[step](kind));
    if (kind === "galleon") this.shadows.warm("rig", () => GALLEON_RIG_SHADOW_FRAGMENT);
  }

  private drawProgram(kind: ShipKind, step: DrawStep): Program | null {
    return this.draws.get(drawKey(kind, step), () => DRAW_FRAGMENTS[step](kind));
  }

  /** Navios da cena. As formas que ninguém mais usa saem da memória da placa. */
  setShips(ships: Ship[]) {
    this.ships = ships;
    this.crowded = shipsCrowded(ships);
    this.version++;
    this.release(null);
  }

  /** Altura do convés no ponto (casas acima do chão do relevo); fora dos navios, 0. */
  deckHeight(x: number, y: number): number {
    const ship = shipAt(this.ships, { x, y });
    return ship ? shipDeckHeight(ship, { x, y }) : 0;
  }

  /** Algum navio chega a menos de `radius` casas do ponto. */
  anyNear(x: number, y: number, radius: number): boolean {
    return this.ships.some((ship) => shipNear(ship, x, y, radius));
  }

  private onScreen(view: GroundView, margin: number): Ship[] {
    const left = (-view.stageX / view.scale - view.offsetX) / view.cellPx;
    const top = (-view.stageY / view.scale - view.offsetY) / view.cellPx;
    const right = left + view.width / view.scale / view.cellPx;
    const bottom = top + view.height / view.scale / view.cellPx;
    return this.ships.filter((ship) => {
      const box = shipBounds(ship, margin);
      return box.right >= left && box.left <= right && box.bottom >= top && box.top <= bottom;
    });
  }

  /** Apaga as formas sem uso; com `quality`, também as de uma nitidez que ela (ou o teto de memória) não pede mais. */
  private release(quality: MapQuality | null) {
    const { gl } = this;
    const pieces = this.ships.flatMap((ship) => SHIP_PIECES.filter((piece) => piece === "hull" || ship.rigging).map((piece) => ({ ship, piece })));
    const slots = new Set(pieces.map(({ ship, piece }) => `${ship.id}|${piece}`));
    for (const slot of this.shown.keys()) if (!slots.has(slot)) this.shown.delete(slot);
    const wanted = new Set(this.shown.values());
    const looks: { ship: ShipLook; piece: ShipPiece }[] = [...pieces];
    if (this.picture) for (const piece of SHIP_PIECES) looks.push({ ship: this.picture.look, piece });
    const prefixes = looks.map(({ ship, piece }) => shipShapeKey(ship, piece, 0).slice(0, -1));
    if (quality) for (const { ship, piece } of looks) for (const value of this.allPoints(ship, piece, quality)) wanted.add(shipShapeKey(ship, piece, value));
    for (const [key, baked] of this.shapes) {
      if (wanted.has(key) || (!quality && prefixes.some((prefix) => key.startsWith(prefix)))) continue;
      gl.deleteTexture(baked.shape);
      gl.deleteTexture(baked.slope);
      this.shapes.delete(key);
    }
  }

  /** As nitidezes que uma peça pode mostrar nesta qualidade, em qualquer zoom. */
  private allPoints(ship: ShipLook, piece: ShipPiece, quality: MapQuality): number[] {
    return shipPointsFor(ship.kind, piece, { pixelsPerCell: Infinity, quality, crowded: this.crowded });
  }

  /**
   * Com o teto de memória passado, os navios fora da tela que ainda guardam a forma cheia voltam para a de longe: a
   * reduzida só é assada quando eles aparecem.
   */
  private trimHidden(onScreen: Ship[], quality: MapQuality) {
    if (!this.crowded) return;
    for (const ship of this.ships) {
      if (onScreen.includes(ship)) continue;
      for (const piece of SHIP_PIECES) {
        const slot = `${ship.id}|${piece}`;
        const shown = this.shown.get(slot);
        if (!shown || this.allPoints(ship, piece, quality).some((value) => shown === shipShapeKey(ship, piece, value))) continue;
        const far = shipShapeKey(ship, piece, SHIP_FAR_POINTS);
        if (this.complete(far)) this.shown.set(slot, far);
      }
    }
  }

  /**
   * Antes de cada desenho: pede os programas, assa uma faixa do que falta na tela e escolhe a forma de cada peça.
   * Devolve se algo ficou pronto (a camada do casco precisa ser refeita).
   */
  prepare(view: GroundView, width: number, quality: MapQuality): boolean {
    this.waiting = false;
    if (this.empty) return false;
    const ships = this.onScreen(view, SHADOW_MARGIN);
    if (ships.length === 0) return false;
    this.bakes.beginDraw();
    this.draws.beginDraw();
    this.shadows.beginDraw();
    const sharpness: ShipView = { pixelsPerCell: view.cellPx * view.scale * (width / view.width), quality, crowded: this.crowded };
    const target = this.nextBake(ships, sharpness);
    if (target) {
      this.waiting = true;
      this.bakeRows(target);
    }
    const kinds = [...new Set(ships.map((ship) => ship.kind))];
    const ready: string[] = [];
    for (const kind of kinds) {
      for (const step of DRAW_STEPS) {
        if (this.drawProgram(kind, step)) ready.push(`${kind}|${step}`);
        else this.waiting = true;
      }
      if (kind !== "galleon") continue;
      if (this.shadows.get("rig", () => GALLEON_RIG_SHADOW_FRAGMENT)) ready.push("shadow");
      else this.waiting = true;
    }
    for (const ship of ships) {
      for (const piece of SHIP_PIECES) {
        const best = shipPointsFor(ship.kind, piece, sharpness)
          .reverse()
          .find((value) => this.complete(shipShapeKey(ship, piece, value)));
        if (best !== undefined) this.shown.set(`${ship.id}|${piece}`, shipShapeKey(ship, piece, best));
      }
    }
    this.trimHidden(ships, quality);
    const readyKey = [...ready, ...[...this.shown].map((entry) => entry.join())].join(";");
    if (readyKey === this.readyKey) return false;
    this.readyKey = readyKey;
    this.version++;
    this.release(quality);
    return true;
  }

  private complete(key: string): boolean {
    const baked = this.shapes.get(key);
    return baked !== undefined && baked.rows >= baked.height;
  }

  /** A próxima forma a assar: em todos os navios a de longe antes da de perto, e o casco antes da mastreação. */
  private nextBake(ships: ShipLook[], sharpness: ShipView): BakedShape | null {
    const { gl } = this;
    for (const level of [0, 1]) {
      for (const piece of SHIP_PIECES) {
        for (const ship of ships) {
          const value = shipPointsFor(ship.kind, piece, sharpness)[level];
          if (value === undefined || (piece === "rig" && !ship.rigging)) continue;
          const key = shipShapeKey(ship, piece, value);
          if (this.complete(key)) continue;
          const started = this.shapes.get(key);
          if (started) return started;
          const { width, height } = shipBakeSize(ship, piece, value);
          const texture = () => createTexture(gl, () => gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height), gl.LINEAR, gl.CLAMP_TO_EDGE);
          const baked: BakedShape = {
            shape: texture(),
            slope: texture(),
            width,
            height,
            rows: 0,
            ship: { kind: ship.kind, size: ship.size, seed: ship.seed },
            piece,
          };
          this.shapes.set(key, baked);
          return baked;
        }
      }
    }
    return null;
  }

  /**
   * A imagem de um navio com a proa à direita, de dia, para a prévia que o Konva move e gira (desenhar a prévia no chão
   * refaria o chão a cada movimento do mouse, como na prévia dos objetos). Cada pedido adianta uma faixa das formas ou a
   * leitura da imagem; `null` enquanto não fica pronta: quem pede tenta de novo.
   */
  pictureOf(look: ShipLook, art: ShipArt, blank: WebGLTexture): HTMLCanvasElement | null {
    const { gl } = this;
    const key = shipLookKey(look);
    if (this.picture?.key !== key) {
      if (this.picture?.asked) forgetImageRead(gl, this.picture.asked);
      this.picture = { key, look, asked: null, canvas: null };
      this.release(null);
    }
    const picture = this.picture;
    if (picture.canvas) return picture.canvas;
    if (picture.asked) {
      const canvas = finishImageRead(gl, picture.asked);
      if (canvas === undefined) return null;
      picture.asked = null;
      picture.canvas = canvas;
      return canvas;
    }
    this.bakes.beginDraw();
    this.draws.beginDraw();
    const target = this.nextBake([look], { pixelsPerCell: 0, quality: "auto", crowded: false });
    if (target) this.bakeRows(target);
    if (target || !this.drawProgram(look.kind, "color")) return null;
    const { width, height } = shipBakeSize(look, "rig", SHIP_FAR_POINTS);
    const { centerX, reachX, reachY } = shipBox(look);
    const view: GroundView = {
      offsetX: 0,
      offsetY: 0,
      cellPx: SHIP_FAR_POINTS,
      stageX: (reachX - centerX) * SHIP_FAR_POINTS,
      stageY: reachY * SHIP_FAR_POINTS,
      scale: 1,
      width,
      height,
      pixelRatio: 1,
    };
    const ship = { kind: look.kind, size: look.size, col: 0, row: 0, rotation: 0 };
    picture.asked = startImageRead(gl, width, height, () => {
      for (const piece of SHIP_PIECES) {
        const baked = this.shapes.get(shipShapeKey(look, piece, SHIP_FAR_POINTS));
        if (baked && (piece === "hull" || look.rigging)) this.drawColor(piece, [{ ship, baked }], view, width, height, SCENE_LIGHT.day, art, blank);
      }
      return true;
    });
    return null;
  }

  /** Assa a próxima faixa de uma forma (nada enquanto algum programa dela compila), um pedaço da peça por programa. */
  private bakeRows(baked: BakedShape) {
    const { gl } = this;
    const { piece } = baked;
    const { kind } = baked.ship;
    const programs = shipBakeParts(kind, piece).map((part) => this.bakes.get(`${kind}|${piece}|${part}`, () => shipBakeFragment(kind, piece, part)));
    const rows = shipBakeRows(baked.width, baked.height, baked.rows, shipBakeBudget(kind, piece));
    const { centerX, reachX, reachY } = shipBox(baked.ship, piece);
    if (programs.some((program) => program === null)) return;
    // coluna da textura em que um pedaço acaba e o outro começa
    const split = programs.length > 1 ? Math.round(((GALLEON_HULL_SPLIT - centerX + reachX) / (reachX * 2)) * baked.width) : baked.width;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.viewport(0, 0, baked.width, baked.height);
    gl.disable(gl.BLEND);
    gl.enable(gl.SCISSOR_TEST);
    useVertices(gl, this.triangle);
    programs.forEach((program, index) => {
      if (!program) return;
      if (index === 0) gl.scissor(0, baked.rows, split, rows);
      else gl.scissor(split, baked.rows, baked.width - split, rows);
      gl.useProgram(program.program);
      this.setShape(program, baked.ship);
      gl.uniform1f(uniformOf(gl, program, "uCenterX"), centerX);
      gl.uniform2f(uniformOf(gl, program, "uReach"), reachX, reachY);
      gl.uniform2f(uniformOf(gl, program, "uResolution"), baked.width, baked.height);
      [baked.shape, baked.slope].forEach((texture, output) => {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        gl.uniform1i(uniformOf(gl, program, "uOutput"), output);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      });
    });
    gl.disable(gl.SCISSOR_TEST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    baked.rows += rows;
  }

  /** Tamanho e semente, iguais no preparo e no desenho. */
  private setShape(program: Program, ship: Pick<Ship, "kind" | "size" | "seed">) {
    const { gl } = this;
    const { length, beam } = shipHull(ship);
    gl.uniform1f(uniformOf(gl, program, "uHalf"), length / 2);
    gl.uniform1f(uniformOf(gl, program, "uBeam"), beam);
    gl.uniform1f(uniformOf(gl, program, "uSeed"), (ship.seed % 997) + 0.5);
  }

  /** Os navios da tela com a forma da peça pronta, na ordem da lista. */
  private readyPieces(piece: ShipPiece, view: GroundView): ReadyPiece[] {
    return this.onScreen(view, 0).flatMap((ship) => {
      const baked = piece === "rig" && !ship.rigging ? undefined : this.shapes.get(this.shown.get(`${ship.id}|${piece}`) ?? "");
      // a forma guardada enquanto a nova é assada só serve no mesmo navio e tamanho
      return baked && baked.ship.kind === ship.kind && baked.ship.size === ship.size ? [{ ship, baked }] : [];
    });
  }

  /**
   * Desenha uma peça de cada navio de `list` no alvo ligado (`width` × `height`), na ordem da lista, com o programa dado;
   * `setup` põe os uniforms e as texturas do programa (a unidade 0 fica para a forma) e `each`, os de cada navio. Cada
   * tipo de navio tem o seu programa: a troca acontece quando o tipo muda na lista.
   */
  private drawPieces(
    step: DrawStep,
    piece: ShipPiece,
    list: ReadyPiece[],
    view: GroundView,
    width: number,
    height: number,
    setup: (program: Program) => void,
    each?: (program: Program, ship: ReadyPiece["ship"], baked: BakedShape) => void,
  ) {
    const { gl } = this;
    if (list.length === 0) return;
    gl.viewport(0, 0, width, height);
    useVertices(gl, this.quad);
    let current: ShipKind | null = null;
    let program: Program | null = null;
    for (const { ship, baked } of list) {
      if (ship.kind !== current) {
        current = ship.kind;
        program = this.drawProgram(ship.kind, step);
        if (program) {
          gl.useProgram(program.program);
          setup(program);
          gl.uniform4f(uniformOf(gl, program, "uMapGrid"), view.offsetX, view.offsetY, view.cellPx, 0);
          gl.uniform3f(uniformOf(gl, program, "uStage"), view.stageX, view.stageY, view.scale);
          gl.uniform2f(uniformOf(gl, program, "uScreen"), view.width, view.height);
          gl.uniform2f(uniformOf(gl, program, "uCanvas"), width, height);
          gl.uniform1i(uniformOf(gl, program, "uHull"), piece === "hull" ? 1 : 0);
          gl.uniform1i(uniformOf(gl, program, "uShape"), 0);
        }
      }
      if (!program) continue;
      const { centerX, reachX, reachY } = shipBox(ship, piece);
      gl.uniform3f(uniformOf(gl, program, "uPlace"), ship.col, ship.row, (ship.rotation * Math.PI) / 180);
      gl.uniform1f(uniformOf(gl, program, "uCenterX"), centerX);
      gl.uniform2f(uniformOf(gl, program, "uReach"), reachX, reachY);
      this.setShape(program, baked.ship);
      each?.(program, ship, baked);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, baked.shape);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
  }

  /** A cor de uma peça, por cima do que está no alvo ligado (cor pré-multiplicada). */
  draw(piece: ShipPiece, view: GroundView, width: number, height: number, scene: SceneLight, art: ShipArt, blank: WebGLTexture) {
    this.drawColor(piece, this.readyPieces(piece, view), view, width, height, scene, art, blank);
  }

  private drawColor(
    piece: ShipPiece,
    list: ReadyPiece[],
    view: GroundView,
    width: number,
    height: number,
    scene: SceneLight,
    art: ShipArt,
    blank: WebGLTexture,
  ) {
    const { gl } = this;
    const light = faceLight(scene);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.drawPieces(
      "color",
      piece,
      list,
      view,
      width,
      height,
      (program) => {
        bindTextures(gl, program, [
          ["uShape", blank],
          ["uSlope", blank],
          ["uDirt", art.dirt],
          ["uWoodLight", art.details?.woodLight ?? blank],
          ["uWoodDark", art.details?.woodDark ?? blank],
          ["uIronTex", art.details?.iron ?? blank],
        ]);
        gl.uniform1i(uniformOf(gl, program, "uDetailOn"), art.details ? 1 : 0);
        gl.uniform3f(uniformOf(gl, program, "uLightDir"), ...light.direction);
        gl.uniform1f(uniformOf(gl, program, "uLightAmount"), light.amount);
        gl.uniform1f(uniformOf(gl, program, "uAmbientLum"), light.ambientLum);
        gl.uniform1f(uniformOf(gl, program, "uSunLum"), light.sunLum);
      },
      (_program, _ship, baked) => {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, baked.slope);
      },
    );
    gl.disable(gl.BLEND);
  }

  /** O casco na máscara do que cobre a água (canal R; o alfa, dos objetos escondidos, não muda). */
  drawMask(view: GroundView, width: number, height: number) {
    this.gl.disable(this.gl.BLEND);
    this.drawPieces("mask", "hull", this.readyPieces("hull", view), view, width, height, () => undefined);
  }

  /** A água escura e a espuma em volta do casco, no alvo ligado, antes do casco (a mistura já ligada por quem chama). */
  drawFoam(view: GroundView, width: number, height: number, time: number, water: ShipWater | null, blank: WebGLTexture) {
    const { gl } = this;
    this.drawPieces("foam", "hull", this.readyPieces("hull", view), view, width, height, (program) => {
      bindTextures(gl, program, [
        ["uShape", blank],
        ["uWaterA", water?.second ?? blank],
        ["uWaterB", water?.third ?? blank],
      ]);
      gl.uniform1f(uniformOf(gl, program, "uTime"), time);
      gl.uniform1f(uniformOf(gl, program, "uHasWater"), water ? 1 : 0);
      if (water) {
        gl.uniform2f(uniformOf(gl, program, "uWeightsOrigin"), ...water.origin);
        gl.uniform2f(uniformOf(gl, program, "uWeightsSize"), ...water.size);
      }
    });
  }

  /**
   * O navio no mapa de alturas da luz (alvo e mistura já ligados: pela maior; no A, pela menor), na altura do chão do
   * relevo embaixo do centro dele (`groundAt`, em casas).
   */
  drawHeights(view: GroundView, width: number, height: number, groundAt: (x: number, y: number) => number) {
    const { gl } = this;
    for (const piece of SHIP_PIECES)
      this.drawPieces(
        "height",
        piece,
        this.readyPieces(piece, view),
        view,
        width,
        height,
        () => undefined,
        (program, ship) => gl.uniform1f(uniformOf(gl, program, "uBase"), groundAt(ship.col, ship.row)),
      );
  }

  /**
   * Sombra da mastreação dos galeões na máscara do sol (alvo ligado, pela maior): ela está no ar, e o mapa de alturas
   * (`heights`, já com os cascos, os objetos e os tokens) só diz em que altura a sombra cai.
   */
  drawRigShadows(
    view: GroundView,
    width: number,
    height: number,
    scene: SceneLight,
    heights: { texture: WebGLTexture; area: { x: number; y: number; cols: number; rows: number } } | null,
    groundAt: (x: number, y: number) => number,
  ) {
    const { gl } = this;
    if (!heights || scene.shadowCells <= 0.01) return;
    const grow = GALLEON_RIG_TOP * scene.shadowCells;
    const list = this.onScreen(view, grow).flatMap((ship) => {
      const baked = ship.kind === "galleon" && ship.rigging ? this.shapes.get(this.shown.get(`${ship.id}|rig`) ?? "") : undefined;
      return baked && baked.ship.kind === "galleon" ? [{ ship, baked }] : [];
    });
    const program = list.length > 0 ? this.shadows.get("rig", () => GALLEON_RIG_SHADOW_FRAGMENT) : null;
    if (!program) return;
    gl.useProgram(program.program);
    gl.viewport(0, 0, width, height);
    useVertices(gl, this.quad);
    bindTextures(gl, program, [
      ["uShape", heights.texture],
      ["uHeights", heights.texture],
    ]);
    gl.uniform4f(uniformOf(gl, program, "uMapGrid"), view.offsetX, view.offsetY, view.cellPx, 0);
    gl.uniform3f(uniformOf(gl, program, "uStage"), view.stageX, view.stageY, view.scale);
    gl.uniform2f(uniformOf(gl, program, "uScreen"), view.width, view.height);
    gl.uniform4f(uniformOf(gl, program, "uHeightArea"), heights.area.x, heights.area.y, heights.area.cols, heights.area.rows);
    gl.uniform2f(uniformOf(gl, program, "uSunDir"), ...scene.sunDirection);
    gl.uniform1f(uniformOf(gl, program, "uShadowCells"), scene.shadowCells);
    gl.uniform1f(uniformOf(gl, program, "uGrow"), grow);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    for (const { ship, baked } of list) {
      const { centerX, reachX, reachY } = shipBox(ship, "rig");
      gl.uniform3f(uniformOf(gl, program, "uPlace"), ship.col, ship.row, (ship.rotation * Math.PI) / 180);
      gl.uniform1f(uniformOf(gl, program, "uCenterX"), centerX);
      gl.uniform2f(uniformOf(gl, program, "uReach"), reachX, reachY);
      gl.uniform1f(uniformOf(gl, program, "uBase"), groundAt(ship.col, ship.row));
      this.setShape(program, baked.ship);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, baked.shape);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);
  }

  dispose() {
    const { gl } = this;
    if (this.picture?.asked) forgetImageRead(gl, this.picture.asked);
    this.picture = null;
    this.bakes.dispose();
    this.draws.dispose();
    this.shadows.dispose();
    for (const baked of this.shapes.values()) {
      gl.deleteTexture(baked.shape);
      gl.deleteTexture(baked.slope);
    }
    this.shapes.clear();
    gl.deleteFramebuffer(this.framebuffer);
    gl.deleteBuffer(this.triangle);
    gl.deleteBuffer(this.quad);
  }
}
