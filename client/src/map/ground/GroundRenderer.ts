import {
  isWaterTerrain,
  TERRAIN_CHUNK_CELLS,
  terrainBounds,
  terrainWeights,
  TERRAINS,
  type ChunkRect,
  type MapQuality,
  type TerrainChunks,
  type DuneMask,
  type Bridge,
  type BridgeKind,
  type MapProp,
  type House,
  type Ship,
  type ShipKind,
  type PropKind,
  type FloorChunks,
  type Stair,
  type StairMaterial,
  type FrameStyle,
  type StairShape,
  type FloorMaterial,
  type ReliefChunks,
  type TerrainId,
  type WallPiece,
  type WallStyle,
} from "@rpg/shared";
import {
  bindTextures,
  createTexture,
  drawPanelSample,
  drawSceneCompiles,
  finishImageRead,
  forgetImageRead,
  imageTexture,
  linkProgram,
  ProgramCache,
  holdCompiles,
  rushCompiles,
  sceneCompiling,
  startImageRead,
  uniformOf,
  useVertices,
  vertexBuffer,
  type GroundView,
  type PendingImage,
  type Program,
} from "./glKit";
import { BLIT_FRAGMENT, FULLSCREEN_VERTEX, terrainLayerFragment, WET_FRAGMENT } from "./terrainShader";
import { LightPass, type LightingInput } from "./lightPass";
import { TorchPass } from "./torchPass";
import { stripRows } from "./paintStrips";
import { ReliefPass } from "./reliefPass";
import type { ReliefWindow } from "./reliefTypes";
import { faceLight, SCENE_LIGHT, type SceneLight } from "./sceneLight";
import { DustPass } from "./dustPass";
import { FloorPass } from "./floorPass";
import { BridgePass } from "./bridgePass";
import { StairPass } from "./stairPass";
import { WallPass } from "./wallPass";
import { FallPass } from "./fallPass";
import { WaterPass } from "./waterPass";
import { PropPass } from "../props/propPass";
import type { HouseLook } from "../house/houseLayout";
import { HousePass, type HouseArt } from "../house/housePass";
import type { ShipLook } from "../ship/shipLayout";
import { ShipPass, type ShipArt } from "../ship/shipPass";
import { HeightPass, LEVEL_HEIGHT, type StructureHeights } from "./heightPass";
import { FogPass, type FogInput } from "./fogPass";
import { EffectPass } from "../effects/effectPass";
import { WeatherPass, type WeatherGround, type WeatherInput } from "../weather/weatherPass";
import { FramePass, type FrameInput } from "./framePass";
import { GridPass, type GridInput } from "./gridPass";
import { GPU_PREFERENCE, rememberGpu } from "./gpuName";
import type { MapConfig, MapEffect } from "@rpg/shared";
import type { TokenCaster } from "./shadowCasters";
import type { PropDetailImage } from "../props/propDetails";
import type { PropDrag } from "../props/propLayout";
import type { FallGpuField, WaterGpuField } from "./waterTypes";
import { addCount, groundDiagnostics } from "./groundDiagnostics";
import { BAND_OF, GROUND_BANDS, GROUND_OUTPUTS, type BandFrame, type GroundBand, type GroundOutput } from "./groundBands";

/**
 * Renderizador do chão (docs/design/renderizador-chao.md): um contexto WebGL 2 que desenha o terreno pintado e a água
 * animada, num canvas do tamanho da tela. Não conhece Konva nem React; é a semente do motor novo do mapa.
 *
 * O terreno é desenhado numa textura do tamanho da tela só quando a visão, o terreno ou a passada do pincel mudam; a
 * cada quadro, essa imagem pronta vai para a tela e a água por cima.
 */

/** Densidade máxima da tela para o chão (acima disso o ganho não paga o peso). */
export const MAX_PIXEL_RATIO = 2;
/** Folga do mapa de alturas em volta da tela (casas): o alcance de uma tocha (20 + 20 ft) com sobra. */
const TORCH_MARGIN = 10;
/** Pontos finos por pedaço (lado). */
const CHUNK_SIDE = 32;
/**
 * Folga, em casas, em volta dos pedaços de terreno mudados ao refazer só um retângulo do chão (B-22): o "perto da
 * água" alcança 4 casas e a borda dos terrenos, um pouco mais que uma.
 */
const TERRAIN_PATCH_MARGIN = 5;
/** Opacidade da ponte e da escada sendo postas (aprovada na página de teste do B-12, docs/design/previas-teste.html). */
const DRAFT_OPACITY = 0.5;
/** A qualidade do mapa no shader do terreno (B-19): Leve tira o relevo e a sombra; Nítida soma grão e brilho. */
const TERRAIN_QUALITY: Record<MapQuality, number> = { light: 0, auto: 1, sharp: 2 };

/**
 * Uma saída no bloco (B-20): `uRegion` é o tamanho do bloco no canto do canvas; `uScale`, a parte desenhada da textura
 * da saída (o desenho dela sobre o tamanho da textura), esticada para cobrir o bloco.
 */
const COMPOSE_FRAGMENT = `#version 300 es
precision highp float;
out vec4 outColor;
uniform sampler2D uImage;
uniform vec2 uRegion;
uniform vec2 uScale;
void main() { outColor = texture(uImage, gl_FragCoord.xy / uRegion * uScale); }`;

/** O que uma amostra do painel Construir mostra (B-13). */
export type GroundSample =
  | { kind: "terrain"; id: TerrainId }
  | { kind: "floor"; id: FloorMaterial }
  | { kind: "bridge"; id: BridgeKind }
  | { kind: "stair"; id: StairMaterial }
  | { kind: "frame"; id: FrameStyle };

/** O terreno pintado não cabe nas texturas deste aparelho: quem usa o chão volta ao desenho de antes. */
export class TerrainTooLarge extends Error {}

/** As camadas do chão que só mudam com a visão ou com a cena, do tamanho do desenho. */
interface GroundLayers {
  width: number;
  height: number;
  terrain: WebGLTexture;
  floor: WebGLTexture;
  relief: WebGLTexture;
  bridge: WebGLTexture;
  deck: WebGLTexture;
}

/** Tamanho do desenho (pixels do aparelho) de uma visão. */
function drawSizeOf(view: GroundView): { width: number; height: number } {
  const ratio = Math.min(view.pixelRatio, MAX_PIXEL_RATIO);
  return { width: Math.max(1, Math.round(view.width * ratio)), height: Math.max(1, Math.round(view.height * ratio)) };
}

/** De que visão são as camadas. O tamanho em pixels do aparelho entra: mudando a densidade, tudo é refeito. */
function layersState(view: GroundView, waterDraft: boolean): string {
  const { width, height } = drawSizeOf(view);
  return [view.offsetX, view.offsetY, view.cellPx, view.stageX, view.stageY, view.scale, view.width, view.height, width, height, waterDraft].join("|");
}

export class GroundRenderer {
  private readonly gl: WebGL2RenderingContext;
  /** Um programa por terreno (docs/design/relevo.md, etapa 3), compilados em paralelo. */
  private readonly terrain: ProgramCache<TerrainId>;
  private readonly blit: Program;
  private readonly triangle: WebGLBuffer;
  private readonly water: WaterPass;
  private readonly falls: FallPass;
  private readonly light: LightPass;
  /** Fontes de luz fixas (docs/design/luzes.md): corpo e chama de cada modelo. */
  private readonly torchPass: TorchPass;
  private torchesPending = false;
  /** Paredes, portas e janelas (docs/design/relevo.md, etapa 2). */
  private readonly walls: WallPass;
  /** Poeira das dunas com vento (etapa 3). */
  private readonly dust: DustPass;
  /** Pisos (docs/design/pisos.md): por cima do terreno e da água, por baixo da camada do relevo. */
  private readonly floor: FloorPass;
  /**
   * Textura vazia (1 × 1) para os samplers que o programa declara mas que não têm o que ler (sem terreno, sem
   * relevo): no WebGL 2, sampler sem textura fica na unidade 0, junto de outro de tipo diferente ou da imagem que está
   * sendo desenhada, e o desenho é recusado.
   */
  private readonly blank: WebGLTexture;
  /** As camadas do chão do último desenho; os passos as leem por `gl_FragCoord`, no tamanho dele. */
  private layers: GroundLayers | null = null;
  /** O outro jogo de camadas: a visão seguinte é preparada nele, em faixas, com o atual ainda na tela (`prepareView`). */
  private spareLayers: GroundLayers | null = null;
  /** A visão em preparo no outro jogo e quantas faixas dela já saíram. */
  private prepared: { state: string; revision: number; strip: number; strips: number } | null = null;
  /** Sobe a cada camada refeita: o que foi preparado antes disso não vale mais. */
  private layersRevision = 0;
  /** Camada dos pisos, guardada como o terreno (refeita com ele). */
  private get floorImage() {
    return this.layers?.floor ?? null;
  }
  /** Pontes (docs/design/pontes.md): por cima da camada do relevo (passam sobre o penhasco), por baixo das paredes. */
  private readonly bridges: BridgePass;
  private readonly stairs: StairPass;
  /** Navios (docs/design/navio.md): o casco embaixo das pontes, na camada delas; a mastreação por cima dos objetos de baixo. */
  private readonly ships: ShipPass;
  private readonly houses: HousePass;
  /** Objetos (docs/design/objetos.md): formas num atlas, desenhados nas duas saídas de objetos. */
  private readonly props: PropPass;
  /** Mapa de alturas (docs/design/sombras.md): objetos e tokens, refeito a cada desenho da luz. */
  private readonly heights: HeightPass;
  /** Névoa de guerra (docs/design/nevoa.md): máscaras da visão e a fumaça, nas duas saídas da névoa. */
  private readonly fog: FogPass;
  /** Efeitos de área (docs/design/efeitos.md): máscara por efeito e desenho por tipo, na saída dos efeitos. */
  private readonly effects: EffectPass;
  /** Clima vivendo no mapa (docs/design/clima.md): chão, ar e brilho, nas três saídas do clima. */
  private readonly weather: WeatherPass;
  /** Moldura da cena (docs/design/moldura.md): a mesa de fora, a moldura e a sombra dela, na saída da moldura. */
  private readonly frame: FramePass;
  /** Grid da cena (B-20, etapa 3b): desenhado ao montar o bloco do chão, na visão do último desenho completo. */
  private readonly grid: GridPass;
  /** A visão e o tamanho do último desenho completo (o grid é desenhado nela; os desenhos parciais não a mudam). */
  private groundDrawn: { view: GroundView; width: number; height: number } | null = null;
  /** Camada das pontes, guardada como a do piso (refeita com o terreno). */
  private get bridgeImage() {
    return this.layers?.bridge ?? null;
  }
  /**
   * Máscara do tabuleiro e das cabeceiras das pontes (sai junto com elas, segunda saída do mesmo desenho): os objetos
   * de baixo (pedras, troncos, barris…) somem embaixo dela (pelo alfa); os marcados "Acima dos tokens" continuam por
   * cima. O R marca também o casco dos navios e o G, as tábuas dele (onde o clima pousa), sem esconder os objetos.
   */
  private get deckMask() {
    return this.layers?.deck ?? null;
  }
  /** Sobe a cada desenho das pontes: os objetos são refeitos com a máscara nova. */
  private bridgesDrawn = 0;
  /** Relevo (docs/design/relevo.md): campos e sombra guardados por pedaço; o desenho lê (Tarefa 6). */
  readonly relief: ReliefPass;
  /**
   * As saídas do chão (B-20, docs/design/saidas.md), cada uma guardada numa textura do tamanho do canvas, com o
   * desenho no canto de baixo à esquerda (`width` × `height`: o do desenho, ou menor numa saída macia, como a luz).
   * As que não mudam num desenho (paredes, objetos parados) ficam como estão; os blocos são montados a partir delas.
   */
  private readonly outputs = new Map<GroundOutput, { texture: WebGLTexture; textureWidth: number; textureHeight: number; width: number; height: number }>();
  /** Saídas desenhadas desde a última montagem dos blocos. */
  private readonly freshOutputs = new Set<GroundOutput>();
  /** Saídas ligadas em cada bloco na última montagem (ligar ou desligar uma também pede montar de novo). */
  private readonly bandsShown = new Map<GroundBand, string>();
  /** Junta as texturas das saídas num bloco (cor pré-multiplicada). */
  private readonly compose: Program;
  /** As imagens dos objetos mudaram no último desenho. */
  propsFresh = false;
  /** A imagem de brilho do clima já está vazia (não precisa ser refeita enquanto nada brilha). */
  private weatherGlowBlank = false;
  private propsDrawn = "";
  /** A imagem das paredes mudou no último desenho (a camada das paredes precisa redesenhar). */
  wallsFresh = false;
  /** Sobe a cada `setWalls`; com a visão e a luz, decide se a camada é refeita. */
  private wallsVersion = 0;
  private wallsDrawn = "";
  private readonly terrainFramebuffer: WebGLFramebuffer | null;
  private get terrainImage() {
    return this.layers?.terrain ?? null;
  }
  /** Camada do relevo (rocha e luz das encostas), guardada como o terreno e posta por cima da água. */
  private get reliefImage() {
    return this.layers?.relief ?? null;
  }
  private weights: { bounds: ChunkRect; first: WebGLTexture; second: WebGLTexture; third: WebGLTexture } | null = null;
  private watercolors: WebGLTexture[] = [];
  /** "Perto da água" na grade dos pesos (B-19, `WET_FRAGMENT`): refeito quando o terreno muda. */
  private wetImage: WebGLTexture | null = null;
  private wetDirty = true;
  private readonly wetProgram: Program;
  /** Qualidade do mapa: o shader do terreno (`TERRAIN_QUALITY`) e a nitidez dos navios. */
  private quality: MapQuality = "auto";
  /** Amostras do painel Construir já desenhadas (B-13), pela chave do pedido. */
  private readonly swatches = new Map<string, HTMLCanvasElement>();
  /** Amostras pedidas à placa e ainda a caminho (B-23: lidas sem esperar por ela). */
  private readonly swatchReads = new Map<string, PendingImage>();
  /** Terrenos que aparecem em algum pedaço pintado. */
  private present = new Set<TerrainId>();
  /** Luz da cena do último desenho do relevo (a face muda com ela). */
  private reliefLightKey = "";
  /** O que estava valendo no último desenho do terreno (redesenha só se mudar). */
  private drawn = "";
  private terrainDirty = true;
  /**
   * Só o relevo mudou (pedaços calculados, alturas novas, pontes ou escadas): refaz a camada do relevo e a das pontes e
   * escadas, que leem a altura dele, sem o terreno e os pisos (B-10: o terreno inteiro a cada quadro do cálculo do
   * relevo era o mais caro do desenho enquanto se pinta relevo).
   */
  private reliefDirty = false;
  /**
   * Só o piso mudou (passada do pincel, piso confirmado): refaz só a camada dos pisos, que não lê nem é lida pelo
   * terreno, pelo relevo ou pelas pontes (B-22: o terreno inteiro a cada passo do pincel de piso).
   */
  private floorsDirty = false;
  /**
   * Pedaços de terreno que mudaram desde o último desenho (em casas, com a folga de `TERRAIN_PATCH_MARGIN`), quando foi
   * só isso: o chão é refeito só nesse retângulo da tela (B-22: o terreno inteiro a cada passo do pincel de terreno
   * levava ~27 ms de placa no notebook). `null` = nada mudou ou o desenho inteiro já vai ser refeito.
   */
  private terrainPatch: { left: number; top: number; right: number; bottom: number } | null = null;

  /** Resposta do `supported()` (a pergunta abre um contexto de teste: uma vez por página basta). */
  private static supportedAnswer: boolean | null = null;

  /** O navegador desenha WebGL 2 (sem isso, o chão fica o desenho de antes). */
  static supported(): boolean {
    if (GroundRenderer.supportedAnswer !== null) return GroundRenderer.supportedAnswer;
    try {
      const probe = document.createElement("canvas").getContext("webgl2");
      // Só para saber: o contexto de teste é liberado na hora (o navegador limita quantos ficam abertos).
      probe?.getExtension("WEBGL_lose_context")?.loseContext();
      GroundRenderer.supportedAnswer = probe !== null;
    } catch {
      GroundRenderer.supportedAnswer = false;
    }
    return GroundRenderer.supportedAnswer;
  }

  constructor(
    /** Fora da página: os blocos vão para as telas deles por `transferToImageBitmap` (B-20). */
    readonly canvas: OffscreenCanvas,
    /** Tela pequena (celular, tablet): o relevo guardado começa com menos detalhe. */
    smallScreen = false,
  ) {
    // placa dedicada, quando houver (B-06): sem pedir, o navegador pode desenhar na integrada do processador
    const gl = canvas.getContext("webgl2", {
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      antialias: false,
      alpha: true,
      powerPreference: GPU_PREFERENCE,
    });
    if (!gl) throw new Error("WebGL 2 indisponível");
    this.gl = gl;
    rememberGpu(gl);
    this.terrain = new ProgramCache(gl, FULLSCREEN_VERTEX);
    this.blit = linkProgram(gl, FULLSCREEN_VERTEX, BLIT_FRAGMENT, "aPos");
    this.compose = linkProgram(gl, FULLSCREEN_VERTEX, COMPOSE_FRAGMENT, "aPos");
    this.wetProgram = linkProgram(gl, FULLSCREEN_VERTEX, WET_FRAGMENT, "aPos");
    this.triangle = vertexBuffer(gl, [-1, -1, 3, -1, -1, 3]);
    this.terrainFramebuffer = gl.createFramebuffer();
    this.water = new WaterPass(gl);
    this.falls = new FallPass(gl);
    this.light = new LightPass(gl);
    // teste de desempenho: as partes do mapa de luz contam à parte (fora do teste, `pass` não faz nada)
    this.light.mark = (label) => this.pass(label);
    this.torchPass = new TorchPass(gl);
    this.relief = new ReliefPass(gl, smallScreen);
    this.walls = new WallPass(gl);
    this.dust = new DustPass(gl);
    this.floor = new FloorPass(gl);
    this.blank = createTexture(
      gl,
      () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)),
      gl.NEAREST,
      gl.CLAMP_TO_EDGE,
    );
    this.bridges = new BridgePass(gl);
    this.stairs = new StairPass(gl);
    this.ships = new ShipPass(gl);
    this.houses = new HousePass(gl);
    this.props = new PropPass(gl);
    this.props.deckHeight = (x, y) => this.ships.deckHeight(x, y);
    this.heights = new HeightPass(gl);
    // tochas e efeitos sobem do chão do relevo (o mesmo que os objetos usam) ou do telhado embaixo deles
    this.light.groundHeight = (x, y) => this.props.groundHeight(x, y) + this.houses.heightAt(x, y);
    this.fog = new FogPass(gl);
    this.effects = new EffectPass(gl);
    this.weather = new WeatherPass(gl);
    this.frame = new FramePass(gl);
    this.grid = new GridPass(gl);
  }

  /**
   * Começa a compilar o que a ferramenta escolhida vai desenhar: o desenho de parede (ou a porta/janela), o material
   * de piso ou o terreno do pincel (água: também a água animada). Compilar trava a placa um instante na primeira vez
   * (Direct3D); assim isso acontece ao escolher, não no meio do traço. A moldura (B-26) compila ao abrir o mapa.
   */
  warm(choice: {
    wall?: WallStyle | "opening";
    floor?: FloorMaterial;
    terrain?: TerrainId;
    bridge?: BridgeKind;
    ship?: ShipKind;
    house?: true;
    stair?: StairShape;
    props?: true;
    frame?: true;
  }) {
    if (this.gl.isContextLost()) return;
    if (choice.wall) this.walls.warm(choice.wall);
    if (choice.floor) this.floor.warm(choice.floor);
    if (choice.bridge) this.bridges.warm(choice.bridge);
    if (choice.ship) this.ships.warm(choice.ship);
    if (choice.house) this.houses.warm();
    if (choice.stair) this.stairs.warm(choice.stair);
    if (choice.props) this.props.warm();
    if (choice.frame) this.frame.warm();
    const terrain = choice.terrain;
    if (terrain) {
      this.terrain.warm(terrain, () => terrainLayerFragment(terrain));
      if (isWaterTerrain(terrain)) this.water.warm();
    }
  }

  /** A ferramenta que o mestre abriu: o que `request` aquece passa na frente do preparo em segundo plano. */
  rush(request: () => void) {
    if (!this.gl.isContextLost()) rushCompiles(this.gl, request);
  }

  /**
   * As amostras que o painel aberto ainda não tem (B-81): os programas delas compilam na frente do preparo, vários ao
   * mesmo tempo. As das escadas ficam de fora: um programa delas serve para todas.
   */
  rushSamples(samples: readonly GroundSample[]) {
    if (this.gl.isContextLost()) return;
    const request = () => {
      for (const sample of samples) {
        if (sample.kind === "terrain") this.terrain.warm(sample.id, () => terrainLayerFragment(sample.id));
        if (sample.kind === "floor") this.floor.warm(sample.id);
        if (sample.kind === "bridge") this.bridges.warmColor(sample.id);
      }
    };
    rushCompiles(this.gl, request, true);
  }

  /**
   * Falta uma parte da cena na tela: algum programa que o último desenho pediu ainda não compilou (B-81). O que só
   * demora a ser refeito (relevo, formas) não conta: aparece em instantes.
   */
  get sceneLoading(): boolean {
    return !this.gl.isContextLost() && sceneCompiling(this.gl);
  }

  /** Enquanto `held` devolver `true` (o painel aberto espera imagens), nenhum aquecimento começa (a cena, sim). */
  holdWarmups(held: () => boolean) {
    holdCompiles(this.gl, held);
  }

  /** Piso da cena (`FloorChunks`): a camada é refeita no próximo desenho. */
  /** Pontes da cena (e o relevo, para o nível das pontas): a camada é refeita no próximo desenho. */
  setBridges(bridges: Bridge[], relief: ReliefChunks) {
    if (this.gl.isContextLost()) return;
    this.bridges.setBridges(bridges, relief);
    this.reliefDirty = true;
  }

  /** Navios da cena: a camada do casco e a dos objetos (com a mastreação) são refeitas no próximo desenho. */
  setShips(ships: Ship[]) {
    if (this.gl.isContextLost()) return;
    // sem navio antes nem agora: nada a refazer
    if (ships.length === 0 && this.ships.empty) return;
    this.ships.setShips(ships);
    this.props.settle();
    this.reliefDirty = true;
  }

  /** Casas de telhado da cena: a camada das pontes (onde elas saem) é refeita no próximo desenho. */
  setHouses(houses: House[]) {
    if (this.gl.isContextLost()) return;
    if (houses.length === 0 && this.houses.empty) return;
    this.houses.setHouses(houses);
    this.reliefDirty = true;
  }

  /** Escadas da cena (e o relevo, para o perfil que segue o chão): a camada é refeita no próximo desenho. */
  setStairs(stairs: Stair[], relief: ReliefChunks) {
    if (this.gl.isContextLost()) return;
    this.stairs.setStairs(stairs, relief);
    this.reliefDirty = true;
  }

  /**
   * Ponte e escada sendo postas (B-12; `null` = nenhuma): desenhadas meio transparentes direto na tela, por cima das da
   * cena, a cada desenho. Não refazem a camada das pontes nem o terreno (mudam a cada movimento do mouse).
   */
  setDrafts(bridge: Omit<Bridge, "id"> | null, stair: Omit<Stair, "id"> | null, relief: ReliefChunks) {
    if (this.gl.isContextLost()) return;
    this.bridges.setDraft(bridge, relief);
    this.stairs.setDraft(stair, relief);
  }

  /**
   * Objetos da cena, o relevo (a base de cada um) e o terreno (barco na água boia): as imagens dos objetos são refeitas
   * no próximo desenho.
   */
  setProps(props: MapProp[], relief: ReliefChunks, terrain: TerrainChunks) {
    if (this.gl.isContextLost()) return;
    this.props.setProps(props, relief, terrain);
  }

  /** Copas com token embaixo (meio transparentes e paradas). */
  setPropFaded(ids: ReadonlySet<string>) {
    this.props.setFaded(ids);
  }

  /** Objeto sendo arrastado ou mexido pelas alças. */
  setPropDrag(id: string | null, drag: PropDrag | null) {
    this.props.setDrag(id, drag);
  }

  /** Vento nas plantas (`null` = parado). */
  setPropWind(wind: { strength: number; direction: [number, number] } | null) {
    this.props.setWind(wind);
  }

  /**
   * Ícone de um tipo de objeto (painel Objetos) ou, com `seed`, a imagem do objeto que vai ser posto (B-12); `null`
   * enquanto as aquarelas ou os programas não estão prontos.
   */
  propIcon(kind: PropKind, side: number, seed?: number): HTMLCanvasElement | null {
    const leaves = this.watercolors[TERRAINS.indexOf("grass")];
    const stone = this.watercolors[TERRAINS.indexOf("stoneLight")];
    const dirt = this.watercolors[TERRAINS.indexOf("dirtDark")];
    if (this.gl.isContextLost() || !leaves || !stone || !dirt) return null;
    return this.props.iconOf(kind, side, { leaves, stone, dirt }, seed);
  }

  /** A imagem de um navio para a prévia; `null` enquanto a arte, os programas ou as formas não estão prontos. */
  shipPicture(ship: ShipLook): HTMLCanvasElement | null {
    const dirt = this.watercolors[TERRAINS.indexOf("dirtDark")];
    if (this.gl.isContextLost() || !dirt) return null;
    return this.ships.pictureOf(ship, this.shipArt(dirt), this.blank);
  }

  /** A imagem de uma casa de telhado para a prévia e o painel; `null` enquanto não fica pronta. */
  housePicture(house: HouseLook): HTMLCanvasElement | null {
    const art = this.houseArt();
    if (this.gl.isContextLost() || !art) return null;
    return this.houses.pictureOf(house, art, this.blank);
  }

  /** As fotos dos telhados já chegaram: a imagem de uma casa sai com o detalhe todo (e pode ser guardada). */
  get houseArtComplete(): boolean {
    return this.houseArt()?.photos != null;
  }

  /** O que os telhados leem; `null` enquanto as aquarelas não chegam. */
  private houseArt(): HouseArt | null {
    const stone = this.watercolors[TERRAINS.indexOf("stoneLight")];
    return stone ? { stone, photos: this.props.roofPhotos } : null;
  }

  /** Tokens que fazem sombra (posição em casas, raio e altura), já com o arrasto: o mapa de alturas é refeito no desenho. */
  setTokenCasters(casters: TokenCaster[]) {
    this.heights.setTokens(casters);
  }

  /** A névoa da cena (`null`: desligada ou sem visão a desenhar pela placa). */
  setFog(input: FogInput | null) {
    this.fog.set(input);
  }

  /** Os efeitos de área da cena (`null`: desenhados pelo Konva). */
  setEffects(effects: MapEffect[] | null, map: Pick<MapConfig, "feetPerCell" | "grid">) {
    this.effects.set(effects ?? [], map);
    if (effects) this.effects.warm();
  }

  /** Arrasto do token `id` (casas): os efeitos que o acompanham andam junto. */
  setEffectFollow(id: string | null, dx: number, dy: number, followers: readonly string[]) {
    this.effects.setFollow(id, dx, dy, followers);
  }

  /** Arrasto do efeito `id` pela alça (casas, B-60): anda junto até o servidor mandar a origem nova. */
  setEffectDrag(id: string | null, dx: number, dy: number) {
    this.effects.setDragged(id, dx, dy);
  }

  /** Efeitos animando: só a imagem deles é refeita (os que mexem na luz pedem o desenho inteiro: `effectsLit`). */
  get effecting(): boolean {
    return this.effects.animating || this.effects.pending;
  }

  /** Algum efeito acende ou apaga a luz (a luz tremula com ele). */
  get effectsLit(): boolean {
    return this.light.active && (this.effects.lights().length > 0 || this.effects.darkness().length > 0);
  }

  /** Só a imagem dos efeitos, no tamanho do último desenho. */
  renderEffects(view: GroundView, time: number) {
    if (this.gl.isContextLost()) return;
    drawSceneCompiles(this.gl, () => this.drawEffects(view, this.drawSize.width, this.drawSize.height, time), true);
  }

  /** A moldura da cena (`null`: sem moldura). */
  setFrame(input: FrameInput | null) {
    this.frame.set(input);
  }

  /** O grid da cena (`null`: desligado). Mudando, o bloco do chão é montado de novo. */
  setGrid(input: GridInput | null) {
    if (this.grid.set(input)) this.freshOutputs.add("grid");
  }

  /** O clima da cena (`null`: sem clima ou desenhado pela película de hoje). */
  setWeather(input: WeatherInput | null) {
    this.weather.set(input);
  }

  /** Clima na cena: anda (só as imagens dele são refeitas). */
  get weathering(): boolean {
    return this.weather.active;
  }

  /** Só as três imagens do clima, no tamanho do último desenho. */
  renderWeather(view: GroundView) {
    if (this.gl.isContextLost()) return;
    this.drawWeather(view, this.drawSize.width, this.drawSize.height);
  }

  /** Névoa ligada: a fumaça anda (precisa de quadros, mas só a névoa é refeita). */
  get fogging(): boolean {
    return this.fog.active;
  }

  /** Só a névoa e o véu, no tamanho do último desenho (a fumaça andando, sem refazer o chão). */
  renderFog(view: GroundView, time: number) {
    if (this.gl.isContextLost() || !this.fog.active) return;
    this.drawFog(view, this.drawSize.width, this.drawSize.height, time);
  }

  /** Planta balançando na cena: o chão precisa de quadros. */
  get swaying(): boolean {
    return this.props.swaying;
  }

  setFloors(chunks: FloorChunks) {
    if (this.gl.isContextLost()) return;
    this.floor.setChunks(chunks);
    this.floorsDirty = true;
  }

  /** Onde há dunas (do relevo) e o vento do clima, para a poeira. */
  setDust(mask: DuneMask | null, level: 0 | 1 | 2, direction: 1 | -1) {
    if (this.gl.isContextLost()) return;
    this.dust.setMask(mask);
    this.dust.setWind(level, direction);
  }

  /** Há poeira das dunas animando na tela: precisa de quadros (fora da tela, nada a ver). */
  dusting(view: GroundView): boolean {
    return this.dust.visible(view);
  }

  /** Peças das paredes, portas e janelas (`wallPieces`): a camada é refeita no próximo desenho. */
  setWalls(pieces: WallPiece[]) {
    if (this.gl.isContextLost()) return;
    this.walls.setPieces(pieces);
    this.wallsVersion++;
  }

  /** Alturas novas do relevo (do Worker). */
  setReliefWindows(windows: ReliefWindow[]) {
    if (this.gl.isContextLost()) return;
    this.relief.setWindows(windows);
    // objetos e escadas assentam na altura nova sem refazer a conta no processador (docs/design/desempenho.md)
    this.props.acceptReliefHeights(windows);
    this.stairs.acceptReliefHeights(windows);
    this.reliefDirty = true;
  }

  /** Esquece pedaços do relevo (`"all"`: troca de cena, relevo apagado). */
  forgetRelief(keys: string[] | "all") {
    if (this.gl.isContextLost()) return;
    this.relief.forget(keys);
    if (keys === "all") {
      this.props.forgetReliefHeights();
      this.stairs.forgetReliefHeights();
    }
    this.reliefDirty = true;
  }

  /** Luz da cena para a sombra do relevo. */
  setReliefSun(scene: SceneLight) {
    if (this.gl.isContextLost()) return;
    this.relief.setSun(scene);
  }

  /** Ainda há relevo a calcular ou algum programa em uso compilando (precisa de mais quadros). */
  get busy(): boolean {
    return (
      this.relief.pending ||
      this.walls.pending ||
      this.terrain.pending ||
      this.dust.pending ||
      this.floor.pending ||
      this.water.pending ||
      this.falls.pending ||
      this.bridges.pending ||
      this.stairs.pending ||
      this.ships.pending ||
      this.houses.pending ||
      this.props.pending ||
      this.effects.pending ||
      this.frame.pending ||
      this.torchesPending
    );
  }

  /** Fotos de detalhe dos objetos (B-28, propDetails.ts). */
  setPropDetails(images: PropDetailImage[]) {
    if (this.gl.isContextLost()) return;
    this.props.setDetails(images);
    // o casco dos navios usa as mesmas fotos
    if (!this.ships.empty) this.reliefDirty = true;
    // e os telhados são assados com elas
    this.houses.resetArt();
    if (!this.houses.empty) this.reliefDirty = true;
  }

  /** Aquarelas (na ordem de `TERRAINS`, já com o ajuste de cor) e a terra do barranco da água. */
  setArt(watercolors: TexImageSource[], dirt: TexImageSource) {
    const { gl } = this;
    if (gl.isContextLost()) return;
    for (const texture of this.watercolors) gl.deleteTexture(texture);
    this.watercolors = watercolors.map((image) => imageTexture(gl, image));
    // as amostras do painel leem as aquarelas: refeitas com as novas
    this.swatches.clear();
    this.forgetSwatchReads();
    this.water.setDirt(dirt);
    this.houses.resetArt();
    this.terrainDirty = true;
  }

  private weightTexture(width: number, height: number): WebGLTexture {
    const { gl } = this;
    return createTexture(gl, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null), gl.LINEAR, gl.CLAMP_TO_EDGE);
  }

  /** Qualidade do mapa (B-19): muda o desenho do terreno, que é refeito. */
  setTerrainQuality(quality: MapQuality) {
    if (quality === this.quality) return;
    this.quality = quality;
    this.terrainDirty = true;
  }

  private releaseWeights() {
    if (this.wetImage) this.gl.deleteTexture(this.wetImage);
    this.wetImage = null;
    if (!this.weights) return;
    this.gl.deleteTexture(this.weights.first);
    this.gl.deleteTexture(this.weights.second);
    this.gl.deleteTexture(this.weights.third);
    this.weights = null;
  }

  /**
   * Terreno pintado: `changed` = pedaços que mudaram (só eles sobem), ou "all". As texturas de pesos cobrem a área
   * pintada com um texel vazio de borda (fora dela, nada); se a área muda, são refeitas inteiras.
   */
  setTerrain(chunks: TerrainChunks, changed: string[] | "all") {
    const { gl } = this;
    // Contexto perdido: nada a fazer até o navegador devolver (aí o motor é refeito e tudo sobe de novo).
    if (gl.isContextLost()) return;
    this.wetDirty = true;
    // Terrenos que aparecem em algum pedaço: só eles ganham passada (e programa).
    this.present = new Set(Object.values(chunks).flatMap((chunk) => TERRAINS.filter((terrain) => chunk[terrain] !== undefined)));
    const bounds = terrainBounds(chunks);
    if (!bounds) {
      this.terrainDirty = true;
      return this.releaseWeights();
    }
    const width = bounds.cols * CHUNK_SIDE + 2;
    const height = bounds.rows * CHUNK_SIDE + 2;
    const limit = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE));
    if (width > limit || height > limit) throw new TerrainTooLarge(`terreno de ${width} × ${height} pontos`);
    const current = this.weights?.bounds;
    const sameArea = current && current.cx === bounds.cx && current.cy === bounds.cy && current.cols === bounds.cols && current.rows === bounds.rows;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (!sameArea || changed === "all" || !this.weights) {
      this.terrainDirty = true;
      this.releaseWeights();
      const all = terrainWeights(chunks, bounds);
      const first = this.weightTexture(width, height);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 1, 1, all.width, all.height, gl.RGBA, gl.UNSIGNED_BYTE, all.first);
      const second = this.weightTexture(width, height);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 1, 1, all.width, all.height, gl.RGBA, gl.UNSIGNED_BYTE, all.second);
      const third = this.weightTexture(width, height);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 1, 1, all.width, all.height, gl.RGBA, gl.UNSIGNED_BYTE, all.third);
      this.weights = { bounds, first, second, third };
      return;
    }
    if (changed.length === 0) return;
    const blocks = terrainWeights(chunks, bounds, changed);
    const blockBytes = CHUNK_SIDE * CHUNK_SIDE * 4;
    changed.forEach((key, index) => {
      const [cx, cy] = key.split(",").map(Number);
      // a mesma área de antes e só alguns pedaços: o chão é refeito só em volta deles (com a folga)
      const patch = this.terrainPatch;
      const left = cx * TERRAIN_CHUNK_CELLS - TERRAIN_PATCH_MARGIN;
      const top = cy * TERRAIN_CHUNK_CELLS - TERRAIN_PATCH_MARGIN;
      const right = (cx + 1) * TERRAIN_CHUNK_CELLS + TERRAIN_PATCH_MARGIN;
      const bottom = (cy + 1) * TERRAIN_CHUNK_CELLS + TERRAIN_PATCH_MARGIN;
      this.terrainPatch = patch
        ? { left: Math.min(patch.left, left), top: Math.min(patch.top, top), right: Math.max(patch.right, right), bottom: Math.max(patch.bottom, bottom) }
        : { left, top, right, bottom };
      const x = 1 + (cx - bounds.cx) * CHUNK_SIDE;
      const y = 1 + (cy - bounds.cy) * CHUNK_SIDE;
      for (const [texture, data] of [
        [this.weights?.first, blocks.first],
        [this.weights?.second, blocks.second],
        [this.weights?.third, blocks.third],
      ] as const) {
        if (!texture) continue;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          x,
          y,
          CHUNK_SIDE,
          CHUNK_SIDE,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          data.subarray(index * blockBytes, (index + 1) * blockBytes),
        );
      }
    });
  }

  /** Grupos de água (o que o Worker calculou). */
  setWaterFields(fields: WaterGpuField[]) {
    if (this.gl.isContextLost()) return;
    this.water.setFields(fields);
  }

  /** Cachoeiras (B-79): onde a água cruza uma escarpa, também do Worker da água. */
  setFalls(falls: FallGpuField[]) {
    if (this.gl.isContextLost()) return;
    this.falls.setFalls(falls);
  }

  /** Cena fechada: lago e rio bem mais escuros (B-35). */
  setIndoorWater(indoor: boolean) {
    this.water.setIndoor(indoor);
    this.falls.setIndoor(indoor);
  }

  /** Alguma água aparece na tela agora (para não animar à toa). */
  visibleWater(view: GroundView): boolean {
    return this.water.visible(view);
  }

  /** Tem algo para desenhar (terreno ou água). */
  get empty(): boolean {
    return (
      !this.weights &&
      this.water.empty &&
      !this.relief.drawable &&
      this.walls.empty &&
      this.floor.empty &&
      this.bridges.empty &&
      this.stairs.empty &&
      this.ships.empty &&
      this.houses.empty
    );
  }

  /**
   * Tamanho do último desenho (pixels do aparelho). Pode ser menor que o canvas: o desenho do gesto fica no canto de
   * baixo à esquerda (o `viewport` de cada passo) e só esse pedaço é copiado para as saídas.
   */
  private drawSize = { width: 0, height: 0 };

  /**
   * Desenho completo. `keepCanvas` (o desenho do meio de um arraste ou zoom, com menos pixels): se couber no canvas,
   * desenha num canto dele em vez de mudar o tamanho (B-08: mudar o tamanho do canvas WebGL custa milissegundos de
   * processador e espera a placa terminar o que estava na fila; o nítido do fim do gesto voltaria a mudá-lo).
   */
  render(view: GroundView, time: number, options: { waterDraft: boolean; keepCanvas?: boolean }) {
    // Contexto perdido: criar textura pode falhar (devolve nada); não desenha até o navegador devolver.
    if (this.gl.isContextLost()) return;
    drawSceneCompiles(this.gl, () => this.drawAll(view, time, options));
  }

  private drawAll(view: GroundView, time: number, options: { waterDraft: boolean; keepCanvas?: boolean }) {
    const { gl, canvas } = this;
    const { width, height } = drawSizeOf(view);
    const fits = options.keepCanvas === true && canvas.width >= width && canvas.height >= height;
    this.gestureDraw = options.keepCanvas === true;
    if (!fits && (canvas.width !== width || canvas.height !== height)) {
      canvas.width = width;
      canvas.height = height;
    }
    // Água animada ainda compilando (primeira vez na cena): o terreno mostra a água em aquarela até ficar pronta.
    const waterDraft = options.waterDraft || !this.water.prepare();
    const state = layersState(view, waterDraft);
    if (this.preparedFor(state)) {
      // a visão nova já está pronta no outro jogo de camadas: só troca
      this.swapLayers();
      this.drawn = state;
      this.bridgesDrawn++;
    } else if (this.layers?.width !== width || this.layers.height !== height) {
      // o outro jogo costuma ter este tamanho (o do gesto e o nítido se alternam): aproveita as texturas
      this.swapLayers();
      this.water.forgetBaked();
      this.fitLayers(width, height);
      this.terrainDirty = true;
    }
    this.prepared = this.prepared?.state === state ? null : this.prepared;
    this.drawSize = { width, height };
    if (state !== this.drawn) this.terrainDirty = true;
    gl.disable(gl.BLEND);
    this.startPasses();
    // Relevo: alguns pedaços por quadro; o que mudou faz o terreno redesenhar.
    this.pass("reliefBake");
    if (this.relief.bake()) this.reliefDirty = true;
    // Navios: uma faixa do preparo por quadro; forma ou programa pronto refaz a camada do casco.
    this.pass("shipBake");
    if (this.ships.prepare(view, width, this.quality)) this.reliefDirty = true;
    this.pass("houseBake");
    if (this.houses.prepare(view, width, this.quality, this.houseArt())) this.reliefDirty = true;
    // A luz da face do relevo segue a luz da cena: mudando, a camada do relevo é refeita.
    const reliefLight = this.light.active ? this.light.scene : SCENE_LIGHT.day;
    const lightKey = [reliefLight.sunDirection.join(), reliefLight.shadowCells.toFixed(3), this.relief.shadowMix.toFixed(2)].join("|");
    if (lightKey !== this.reliefLightKey) {
      this.reliefLightKey = lightKey;
      this.terrainDirty = true;
    }
    this.pass("terrainBake");
    if (this.layersStale) this.layersRevision++;
    if (this.terrainDirty) {
      // quantas vezes o terreno inteiro é refeito (só o processador; a placa desenha depois)
      addCount("terrainRedraws", 1);
      this.drawTerrain(view, width, height, waterDraft, reliefLight);
      this.drawFloors(view, width, height, reliefLight);
      this.drawRelief(view, width, height, reliefLight);
      this.drawn = state;
      // Programa de terreno ou de piso ainda compilando: o terreno é refeito no próximo quadro.
      this.drawBridges(view, width, height, reliefLight);
      this.terrainDirty = this.terrain.pending || this.floor.pending || this.bridges.pending || this.stairs.pending;
      this.reliefDirty = false;
      this.floorsDirty = false;
      this.terrainPatch = null;
    } else {
      if (this.terrainPatch) {
        // Só alguns pedaços do terreno mudaram: terreno, pisos e pontes (os dois leem a água do terreno) refeitos só no
        // retângulo deles; o relevo não lê o terreno.
        addCount("terrainPatches", 1);
        this.drawTerrainPatch(this.terrainPatch, view, width, height, waterDraft, reliefLight);
        this.terrainPatch = null;
        // Programa de um terreno novo na cena ainda compilando: o desenho inteiro é refeito no próximo quadro.
        this.terrainDirty = this.terrain.pending || this.floor.pending || this.bridges.pending || this.stairs.pending;
      }
      if (this.floorsDirty) {
        addCount("floorRedraws", 1);
        this.drawFloors(view, width, height, reliefLight);
        // Programa de piso ainda compilando: refaz no próximo quadro.
        this.floorsDirty = this.floor.pending;
      }
      if (this.reliefDirty) {
        addCount("reliefRedraws", 1);
        this.drawRelief(view, width, height, reliefLight);
        this.drawBridges(view, width, height, reliefLight);
        // Programa de ponte ou de escada ainda compilando: refaz no próximo quadro.
        this.reliefDirty = this.bridges.pending || this.stairs.pending;
      }
    }
    // Barranco e fundo da água na resolução da tela (só refaz quando a visão ou a água mudam).
    this.pass("waterBake");
    this.water.bakeView(view, width, height);
    this.pass("groundBlits");
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (this.weights && this.terrainImage) {
      gl.useProgram(this.blit.program);
      useVertices(gl, this.triangle);
      gl.uniform2f(uniformOf(gl, this.blit, "uCanvas"), width, height);
      bindTextures(gl, this.blit, [["uImage", this.terrainImage]]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // Água por cima do terreno (cor pré-multiplicada). Com a água pendente (prévia do pincel, Worker calculando a
    // forma nova, troca de cena), o terreno já mostra a água em aquarela: a animada antiga não vai por cima (cobriria
    // a grama pintada por cima dela ou mostraria a água da cena anterior).
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.pass("water");
    if (!waterDraft) this.water.render(view, time, width, height);
    this.pass("groundBlits");
    // Pisos por cima da água e por baixo do relevo (a luz da encosta pega o piso; a face do penhasco o cobre).
    if (!this.floor.empty && this.floorImage) {
      gl.useProgram(this.blit.program);
      useVertices(gl, this.triangle);
      gl.uniform2f(uniformOf(gl, this.blit, "uCanvas"), width, height);
      bindTextures(gl, this.blit, [["uImage", this.floorImage]]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // Relevo por cima da água: a face do penhasco cobre a água (docs/design/relevo.md).
    if (this.relief.drawable && this.reliefImage) {
      gl.useProgram(this.blit.program);
      useVertices(gl, this.triangle);
      gl.uniform2f(uniformOf(gl, this.blit, "uCanvas"), width, height);
      bindTextures(gl, this.blit, [["uImage", this.reliefImage]]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // Cachoeiras por cima da rocha (B-79); com a água em aquarela (pincel, Worker calculando) não há queda, como não há
    // água animada.
    this.pass("falls");
    if (!waterDraft) this.falls.draw(view, width, height, time, reliefLight, this.water.bakedImages?.data ?? null);
    this.pass("groundBlits");
    // Navios: a água escura e a espuma em volta do casco andam com a água; o casco vem na camada das pontes.
    if (!this.ships.empty) {
      this.pass("shipFoam");
      this.ships.drawFoam(view, width, height, time, this.waterWeights(), this.blank);
      this.pass("groundBlits");
    }
    // Navios, casas de telhado, pontes e escadas, nesta ordem: por cima do relevo (passam sobre o penhasco), por baixo das paredes.
    if ((!this.bridges.empty || !this.stairs.empty || !this.ships.empty || !this.houses.empty) && this.bridgeImage) {
      gl.useProgram(this.blit.program);
      useVertices(gl, this.triangle);
      gl.uniform2f(uniformOf(gl, this.blit, "uCanvas"), width, height);
      bindTextures(gl, this.blit, [["uImage", this.bridgeImage]]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // Ponte e escada sendo postas: meio transparentes, por cima das da cena (B-12).
    if (this.bridges.hasDraft || this.stairs.hasDraft) {
      this.pass("drafts");
      const bindRelief = (program: Program, extra: [string, WebGLTexture][]) => this.relief.bindSample(program, view, width, height, extra);
      this.bridges.drawDraft(DRAFT_OPACITY, view, width, height, reliefLight, { blank: this.blank, water: this.waterWeights(), bindRelief });
      this.stairs.drawDraft(DRAFT_OPACITY, view, width, height, reliefLight, { blank: this.blank, bindRelief });
      // os passos desligam a mistura no fim; a poeira desenha por cima com ela
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    // Poeira das dunas por cima de tudo do chão (só com dunas pintadas e vento).
    this.pass("dust");
    if (this.dust.active) this.dust.draw(view, width, height, time);
    gl.disable(gl.BLEND);
    this.keep("ground");
    this.groundDrawn = { view, width, height };
    this.pass("walls");
    this.drawWalls(view, width, height, state, lightKey, reliefLight);
    this.pass("props");
    this.drawProps(view, width, height, state, lightKey, reliefLight, time);
    this.pass("effects");
    this.drawEffects(view, width, height, time);
    this.pass("weather");
    this.drawWeather(view, width, height);
    this.pass("light");
    if (this.light.active) this.drawLight(view, width, height, time);
    this.pass("fog");
    this.drawFog(view, width, height, time);
    this.pass("frame");
    this.drawFrame(view, width, height);
    this.pass(null);
  }

  /** Alguma camada espera ser refeita no próximo desenho. */
  get layersStale(): boolean {
    return this.terrainDirty || this.reliefDirty || this.floorsDirty || this.terrainPatch !== null;
  }

  /** A visão `state` está inteira no outro jogo de camadas, e nada mudou desde que começou a ser preparada. */
  private preparedFor(state: string): boolean {
    const prepared = this.prepared;
    return prepared !== null && prepared.state === state && prepared.strip >= prepared.strips && prepared.revision === this.layersRevision && !this.layersStale;
  }

  /**
   * Prepara a próxima faixa das camadas do chão para `view`, sem mexer no que está na tela. Devolve se a visão ficou
   * pronta: o `render` com ela só troca os jogos de camadas, em vez de refazer tudo num quadro. Mudou o chão no meio
   * (relevo calculado, terreno pintado, luz), recomeça.
   */
  prepareView(view: GroundView, options: { waterDraft: boolean }, strips: number): boolean {
    const { gl } = this;
    if (gl.isContextLost() || !this.layers || this.layersStale) return false;
    const { width, height } = drawSizeOf(view);
    const waterDraft = options.waterDraft || !this.water.prepare();
    const state = layersState(view, waterDraft);
    if (this.preparedFor(state)) return true;
    let job = this.prepared;
    if (!job || job.state !== state || job.revision !== this.layersRevision || job.strips !== strips) {
      job = { state, revision: this.layersRevision, strip: 0, strips };
      this.prepared = job;
    }
    const scene = this.light.active ? this.light.scene : SCENE_LIGHT.day;
    const { from, to } = stripRows(height, strips, job.strip);
    // o "perto da água" é desenhado inteiro (noutro tamanho, sem recorte) antes de ligar o recorte
    const weights = this.weights;
    if (weights) this.wetNear([weights.bounds.cols * CHUNK_SIDE + 2, weights.bounds.rows * CHUNK_SIDE + 2]);
    // os objetos da tela não mudam com as pontes da visão em preparo
    const { bridgesDrawn } = this;
    this.swapLayers();
    gl.disable(gl.BLEND);
    try {
      this.fitLayers(width, height);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, from, width, to - from);
      this.drawTerrain(view, width, height, waterDraft, scene);
      this.drawFloors(view, width, height, scene);
      this.drawRelief(view, width, height, scene);
      this.drawBridges(view, width, height, scene);
      this.water.bakeStrip(view, width, height);
    } finally {
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.swapLayers();
      this.bridgesDrawn = bridgesDrawn;
    }
    // programa ainda compilando: a faixa saiu incompleta
    if (this.terrain.pending || this.floor.pending || this.bridges.pending || this.stairs.pending) {
      this.prepared = null;
      return false;
    }
    job.strip++;
    return job.strip >= strips;
  }

  /** Troca os dois jogos de camadas (com o assado da água, que é da mesma visão). */
  private swapLayers() {
    [this.layers, this.spareLayers] = [this.spareLayers, this.layers];
    this.water.swapBaked();
  }

  /** O jogo de camadas atual no tamanho do desenho (as texturas só são refeitas se ele mudou). */
  private fitLayers(width: number, height: number) {
    if (this.layers?.width === width && this.layers.height === height) return;
    this.releaseLayers(this.layers);
    const { gl } = this;
    const layer = () =>
      createTexture(gl, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null), gl.NEAREST, gl.CLAMP_TO_EDGE);
    this.layers = { width, height, terrain: layer(), floor: layer(), relief: layer(), bridge: layer(), deck: layer() };
  }

  private releaseLayers(layers: GroundLayers | null) {
    if (!layers) return;
    for (const texture of [layers.terrain, layers.floor, layers.relief, layers.bridge, layers.deck]) this.gl.deleteTexture(texture);
  }

  /**
   * O último desenho completo foi do meio de um arraste ou zoom (`keepCanvas`): a chuva no ar sai em meia resolução,
   * nele e nos desenhos só do clima que vêm depois dele no mesmo tamanho (B-39).
   */
  private gestureDraw = false;

  /** Teste de desempenho (B-08): o passo que está sendo medido e quando começou. */
  private passLabel: string | null = null;
  private passStarted = 0;

  private readonly syncPixel = new Uint8Array(4);

  /**
   * Espera a placa terminar tudo o que foi pedido até aqui: ler um pixel da tela WebGL obriga a fila inteira a andar
   * (no Chromium o `gl.finish` volta antes de a placa terminar). A leitura de outro framebuffer preso é restaurada.
   */
  private waitGpu() {
    const { gl } = this;
    const bound: unknown = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.syncPixel);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, bound instanceof WebGLFramebuffer ? bound : null);
  }

  /** Começo de um desenho completo medido: espera a placa terminar o que veio antes, que não entra na conta. */
  private startPasses() {
    const times = groundDiagnostics.passTimes;
    if (!times) return;
    this.waitGpu();
    times.paints = (times.paints ?? 0) + 1;
    this.passLabel = null;
    this.passStarted = performance.now();
  }

  /**
   * Fecha o passo medido (esperando a placa terminar) e começa `label` (`null` = nenhum). Só faz algo com o teste de
   * desempenho medindo os passos.
   */
  private pass(label: string | null) {
    const times = groundDiagnostics.passTimes;
    if (!times) return;
    this.waitGpu();
    const now = performance.now();
    if (this.passLabel) times[this.passLabel] = (times[this.passLabel] ?? 0) + now - this.passStarted;
    this.passLabel = label;
    this.passStarted = now;
  }

  /** A moldura da cena com a mesa de fora, copiada para a saída dela. */
  private drawFrame(view: GroundView, width: number, height: number) {
    const { gl } = this;
    if (!this.frame.active) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.frame.draw(view, width, height);
    this.keep("frame");
  }

  /** Os efeitos de área, copiados para a saída deles. */
  private drawEffects(view: GroundView, width: number, height: number, time: number) {
    const { gl } = this;
    if (!this.effects.active) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.effects.draw(view, width, height, time);
    this.keep("effects");
  }

  /** As três imagens do clima (o relógio dele é o do servidor: `Date.now()` contra o início do clima). */
  private drawWeather(view: GroundView, width: number, height: number) {
    const { gl } = this;
    if (!this.weather.active) return;
    const now = Date.now();
    // sem nada brilhando (o comum: só brasas e afins brilham, e o clarão é um instante), a imagem de brilho é
    // esvaziada uma vez e não é refeita a cada quadro
    const glowNow = this.weather.glowsAt(now);
    // neve, granizo e poças não pousam na água (píer, cais, ponte e escada por cima dela continuam cobertos)
    const ground: WeatherGround = {
      water: this.water.bakedImages,
      floor: this.floor.empty ? null : this.floorImage,
      // só o tabuleiro e o casco dos navios (a sombra da ponte na água continua recebendo neve e chuva da água… que não pousa nela)
      bridge: this.bridges.empty && this.ships.empty && this.houses.empty ? null : this.deckMask,
    };
    const skipGlow = !glowNow && this.weatherGlowBlank;
    this.weatherGlowBlank = !glowNow;
    // A cobertura do chão (poças, neve, molhado) é macia: meia resolução, ampliada (B-08). A chuva e o que brilha no ar
    // têm riscos e pontos finos e ficam na resolução do canvas; no arraste e no zoom, a chuva também vai em meia (B-39:
    // era o passo que mais pesava no gesto, e com o mapa andando os riscos finos não fazem falta; volta nítida ao soltar).
    this.pass("weatherCover");
    this.keepHalf("weatherGround", width, height, (halfWidth, halfHeight) => this.weather.drawCover(view, halfWidth, halfHeight, now, ground));
    if (this.gestureDraw) {
      this.pass("weatherAir");
      this.keepHalf("weatherAir", width, height, (halfWidth, halfHeight) => this.weather.drawAir(view, halfWidth, halfHeight, now));
    }
    for (const [label, draw, target] of [
      ["weatherAir", () => this.weather.drawAir(view, width, height, now), "weatherAir"],
      ["weatherGlow", () => this.weather.drawGlow(view, width, height, now), "weatherGlow"],
    ] as const) {
      if (skipGlow && target === "weatherGlow") continue;
      if (this.gestureDraw && target === "weatherAir") continue;
      this.pass(label);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      draw();
      this.keep(target);
    }
  }

  /**
   * A névoa e o véu cinza, cada um copiado para a sua saída. Desenhados em meia resolução e ampliados (B-08): a fumaça
   * e o véu são macios, e em resolução cheia a névoa era o passo mais caro do chão na placa integrada.
   */
  private drawFog(view: GroundView, width: number, height: number, time: number) {
    const { gl } = this;
    if (!this.fog.active) return;
    gl.disable(gl.BLEND);
    this.fog.prepare(view, width, height);
    for (const [label, draw, target] of [
      ["fogSmoke", (halfWidth: number, halfHeight: number) => this.fog.render(view, halfWidth, halfHeight, time), "fog"],
      ["fogTint", (halfWidth: number, halfHeight: number) => this.fog.renderTint(view, halfWidth, halfHeight, time), "fogTint"],
    ] as const) {
      this.pass(label);
      this.keepHalf(target, width, height, draw);
    }
  }

  /**
   * Alvo de meia resolução (B-08): a névoa, a cobertura do clima e o multiplicador da névoa nas copas desenham nele e
   * são ampliados para o canvas.
   */
  private half: { texture: WebGLTexture; framebuffer: WebGLFramebuffer; width: number; height: number } | null = null;

  /**
   * `draw` num alvo com a metade do canvas em cada lado, guardado direto na saída (B-20, etapa 3c): a textura dela fica
   * em meia resolução e o bloco a estica com filtro linear, como a ampliação para o canvas fazia antes.
   */
  private keepHalf(name: GroundOutput, width: number, height: number, draw: (halfWidth: number, halfHeight: number) => void) {
    this.renderHalf(width, height, draw);
    if (this.half) this.keep(name, { width: this.half.width, height: this.half.height }, this.half.framebuffer);
  }

  /**
   * `draw` no alvo de meia resolução (ligado, limpo, com o viewport dele); volta ligado ao canvas inteiro, sem limpá-lo.
   */
  private renderHalf(width: number, height: number, draw: (halfWidth: number, halfHeight: number) => void) {
    const { gl } = this;
    const halfWidth = Math.max(1, Math.ceil(width / 2));
    const halfHeight = Math.max(1, Math.ceil(height / 2));
    if (!this.half || this.half.width !== halfWidth || this.half.height !== halfHeight) {
      if (this.half) {
        gl.deleteTexture(this.half.texture);
        gl.deleteFramebuffer(this.half.framebuffer);
      }
      const texture = createTexture(
        gl,
        () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, halfWidth, halfHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, null),
        gl.LINEAR,
        gl.CLAMP_TO_EDGE,
      );
      const framebuffer = gl.createFramebuffer();
      if (!framebuffer) throw new Error("framebuffer");
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      this.half = { texture, framebuffer, width: halfWidth, height: halfHeight };
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.half.framebuffer);
    gl.viewport(0, 0, halfWidth, halfHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    draw(halfWidth, halfHeight);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
  }

  /** Amplia o alvo de meia resolução para o canvas ligado, com a mistura que estiver ligada (ou nenhuma). */
  private blitHalf(width: number, height: number) {
    const { gl } = this;
    if (!this.half) return;
    gl.useProgram(this.blit.program);
    useVertices(gl, this.triangle);
    gl.uniform2f(uniformOf(gl, this.blit, "uCanvas"), width, height);
    bindTextures(gl, this.blit, [["uImage", this.half.texture]]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Mapa de luz e, depois, chamas e brilho (só com a luz da cena na placa). */
  private drawLight(view: GroundView, width: number, height: number, time: number) {
    const { gl } = this;
    // Mapa de luz e, depois, chamas e brilho: o mesmo canvas, cada um copiado para a sua imagem.
    // Mapa de alturas na resolução da luz, com a folga da sombra mais comprida e do alcance das tochas.
    const shadowMargin = Math.max(5 * this.light.scene.shadowCells + 2, TORCH_MARGIN);
    // densidade da luz (meia resolução do canvas), em pixels por pixel CSS da tela
    this.pass("lightHeights");
    // tabuleiro das pontes e piso das escadas no mapa de alturas: a sombra do relevo e a dos objetos caem neles (B-16)
    const water = this.bridges.empty ? null : this.waterWeights();
    const structures: StructureHeights = (heightView, heightWidth, heightHeight, levelHeight) => {
      this.bridges.drawHeights(heightView, heightWidth, heightHeight, levelHeight, water, this.blank);
      this.stairs.drawHeights(heightView, heightWidth, heightHeight, levelHeight);
      this.ships.drawHeights(heightView, heightWidth, heightHeight, (x, y) => this.props.reliefHeight(x, y));
      this.houses.drawHeights(heightView, heightWidth, heightHeight, this.blank, (x, y) => this.props.reliefHeight(x, y));
    };
    this.heights.draw(view, Math.max(1, Math.ceil(width / 2)) / view.width, this.props, this.relief, time, shadowMargin, structures);
    this.pass("lightMap");
    const lightSize = this.light.renderLight(
      view,
      time,
      width,
      height,
      (lightWidth, lightHeight) => {
        this.relief.drawShadowMask(view, lightWidth, lightHeight, this.heights.output, LEVEL_HEIGHT);
        this.ships.drawRigShadows(view, lightWidth, lightHeight, this.light.scene, this.heights.output, (x, y) => this.props.reliefHeight(x, y));
      },
      this.heights.output,
      this.effects.lights(),
      this.effects.darkness(),
      (x, y, radius) => this.heights.blockersNear(this.props, x, y, radius) || this.ships.anyNear(x, y, radius) || this.houses.anyNear(x, y, radius),
    );
    // a imagem da luz sai em meia resolução (a camada dela estica para a tela)
    this.keep("light", lightSize ?? this.drawSize);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.pass("lightFlames");
    this.light.renderFlames(view, time);
    // fontes de luz fixas: o brilho (chama, brasa, vidro, cristal) junto das chamas; o corpo na imagem dele
    const scene = this.light.scene;
    const lightFrom: [number, number] = [-scene.sunDirection[0], -scene.sunDirection[1]];
    const models = this.light.fixedModels();
    const glowPending = this.torchPass.render(view, time, true, scene.torch, lightFrom, models);
    this.keep("flame");
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.pass("lightTorches");
    const bodyPending = this.torchPass.render(view, time, false, scene.torch, lightFrom, models);
    this.keep("torches");
    this.torchesPending = glowPending || bodyPending;
  }

  /**
   * Guarda o desenho que está no canvas WebGL agora (ou em `source`, o alvo de meia resolução) na textura de uma saída
   * (cópia dentro da placa), do tamanho `size` (o do desenho, ou menor para uma saída macia, como a luz e a névoa): o
   * canto de baixo à esquerda (no WebGL a linha 0 é a de baixo), que é o alvo inteiro fora do gesto. A textura tem o
   * tamanho da saída e só é refeita quando não cabe ou passa do canvas (o desenho menor do gesto usa a mesma).
   */
  private keep(name: GroundOutput, size: { width: number; height: number } = this.drawSize, source: WebGLFramebuffer | null = null) {
    const { gl, canvas } = this;
    if (groundDiagnostics.skipCopies) return;
    // teste de desempenho: a cópia conta à parte, e o passo de antes continua depois dela
    const resume = this.passLabel;
    this.pass("copies");
    let output = this.outputs.get(name);
    const fits =
      output !== undefined &&
      output.textureWidth >= size.width &&
      output.textureHeight >= size.height &&
      output.textureWidth <= canvas.width &&
      output.textureHeight <= canvas.height;
    if (!output || !fits) {
      if (output) gl.deleteTexture(output.texture);
      const texture = createTexture(
        gl,
        () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size.width, size.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null),
        gl.LINEAR,
        gl.CLAMP_TO_EDGE,
      );
      output = { texture, textureWidth: size.width, textureHeight: size.height, width: 0, height: 0 };
      this.outputs.set(name, output);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, source);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, output.texture);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, size.width, size.height);
    if (source) gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    output.width = size.width;
    output.height = size.height;
    this.freshOutputs.add(name);
    this.pass(resume);
  }

  /** A saída vale agora (sem clima, névoa, moldura ou luz de cena, a textura dela fica de fora dos blocos). */
  private outputLive(name: GroundOutput): boolean {
    switch (name) {
      case "weatherGround":
      case "weatherAir":
        return this.weather.active;
      case "weatherGlow":
        return this.weather.active && !this.weatherGlowBlank;
      case "effects":
        return this.effects.active;
      case "fog":
      case "fogTint":
        return this.fog.active;
      case "frame":
        return this.frame.active;
      case "grid":
        return this.groundDrawn !== null && this.grid.visible(this.groundDrawn.view);
      case "light":
      case "flame":
      case "torches":
        return this.light.active;
      default:
        return true;
    }
  }

  /**
   * Monta os blocos que mudaram desde a última vez (uma saída desenhada, ou ligada/desligada): as texturas das saídas
   * de cada um, de baixo para cima, no canto do canvas, entregues como imagem sem cópia (`transferToImageBitmap`).
   * Bloco sem saída ligada vem com `bitmap` nulo (a tela dele some).
   */
  takeBands(): BandFrame[] {
    const { gl, canvas } = this;
    if (gl.isContextLost() || groundDiagnostics.skipCopies) return [];
    const resume = this.passLabel;
    this.pass("bands");
    const frames: BandFrame[] = [];
    // saída desligada (clima parou, névoa saiu, cena sem luz): a textura dela é liberada (volta no próximo desenho dela)
    for (const [name, output] of this.outputs) {
      if (this.outputLive(name)) continue;
      gl.deleteTexture(output.texture);
      this.outputs.delete(name);
    }
    for (const band of GROUND_BANDS) {
      // o grid não tem textura: entra se estiver ligado e visível na visão do chão
      const live = GROUND_OUTPUTS.filter((name) => BAND_OF[name] === band && (name === "grid" || this.outputs.has(name)) && this.outputLive(name));
      const shown = live.join();
      if (shown === this.bandsShown.get(band) && !live.some((name) => this.freshOutputs.has(name))) continue;
      this.bandsShown.set(band, shown);
      const first = live.map((name) => this.outputs.get(name)).find((output) => output !== undefined);
      if (!first) {
        frames.push({ band, bitmap: null, width: 0, height: 0 });
        continue;
      }
      const { width, height } = first;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.viewport(0, 0, width, height);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const name of live) {
        if (name === "grid") {
          if (this.groundDrawn) this.grid.draw(this.groundDrawn.view, width, height);
          continue;
        }
        const output = this.outputs.get(name);
        if (!output) continue;
        gl.useProgram(this.compose.program);
        useVertices(gl, this.triangle);
        gl.uniform2f(uniformOf(gl, this.compose, "uRegion"), width, height);
        // a parte desenhada da textura cobre o bloco (esticando, se a saída for menor, como a luz)
        gl.uniform2f(uniformOf(gl, this.compose, "uScale"), output.width / output.textureWidth, output.height / output.textureHeight);
        bindTextures(gl, this.compose, [["uImage", output.texture]]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.BLEND);
      frames.push({ band, bitmap: canvas.transferToImageBitmap(), width, height });
    }
    this.freshOutputs.clear();
    this.pass(resume);
    return frames;
  }

  /**
   * Paredes, luzes e luz da cena (docs/design/luz.md): a geometria só é refeita quando algo muda. Devolve se algo mudou
   * (precisa redesenhar).
   */
  setLighting(input: LightingInput, animate: boolean): boolean {
    if (this.gl.isContextLost()) return false;
    return this.light.setLighting(input, animate);
  }

  /** Há luz de cena (dia, noite…) a aplicar: as imagens de luz e chamas valem. */
  get lighting(): boolean {
    return this.light.active;
  }

  /** Alguma tocha na cena, ou a luz da cena ainda trocando: precisa animar mesmo sem água na tela. */
  flickering(view: GroundView): boolean {
    // De dia a chama fica parada (decisão do dono): a tocha não pede quadros; na troca de luz, sim.
    return (!this.light.daylight && this.light.torchesOnScreen(view)) || this.light.settling;
  }

  /**
   * A camada das paredes, no próprio canvas e guardada na saída `walls`, só quando algo mudou (ou um programa ainda
   * compilava). A luz é relativa, como a do relevo: a cena vem do mapa de luz por cima.
   */
  private drawWalls(view: GroundView, width: number, height: number, state: string, lightKey: string, scene: SceneLight) {
    const { gl } = this;
    const stone = this.watercolors[TERRAINS.indexOf("stone")];
    const stoneLight = this.watercolors[TERRAINS.indexOf("stoneLight")];
    const key = [state, lightKey, this.wallsVersion, stone ? 1 : 0].join("|");
    this.wallsFresh = false;
    if (key === this.wallsDrawn && !this.walls.pending) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (stone && stoneLight) this.walls.draw(view, width, height, scene, stone, stoneLight);
    this.keep("walls");
    this.wallsDrawn = key;
    this.wallsFresh = true;
  }

  /**
   * Objetos de baixo e de cima, cada um no canvas e copiado para a sua imagem: assa as formas que faltam e só redesenha
   * quando algo mudou (objetos, visão, luz, forma nova) ou com planta balançando.
   */
  private drawProps(view: GroundView, width: number, height: number, state: string, lightKey: string, scene: SceneLight, time: number) {
    const { gl } = this;
    this.propsFresh = false;
    const leaves = this.watercolors[TERRAINS.indexOf("grass")];
    const stone = this.watercolors[TERRAINS.indexOf("stoneLight")];
    const dirt = this.watercolors[TERRAINS.indexOf("dirtDark")];
    if (!leaves || !stone || !dirt) return;
    this.props.bake(view);
    // a névoa entra na chave: as copas somem ou escurecem com ela
    const key = [
      state,
      lightKey,
      this.props.version,
      this.props.swaying ? time.toFixed(3) : 0,
      this.fog.active ? this.fog.version : 0,
      this.bridges.empty ? 0 : this.bridgesDrawn,
      this.ships.version,
    ].join("|");
    if (key === this.propsDrawn) return;
    for (const [layer, target] of [
      ["below", "propsBelow"],
      ["above", "propsAbove"],
    ] as const) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      this.pass(layer === "below" ? "propsBelow" : "propsAbove");
      this.props.draw(layer, view, width, height, scene, time, { leaves, stone, dirt });
      // os de baixo somem embaixo do tabuleiro das pontes (pedra no rio, barril na margem); os de cima continuam
      if (layer === "below" && !this.bridges.empty && this.deckMask) this.eraseUnder(this.deckMask, width, height);
      // a mastreação dos navios por cima dos objetos do convés e embaixo dos tokens
      if (layer === "below" && !this.ships.empty) {
        this.pass("shipRig");
        this.ships.draw("rig", view, width, height, scene, this.shipArt(dirt), this.blank);
      }
      // copas na névoa (docs/design/nevoa.md): somem no nunca visto, escurecem no explorado. O multiplicador é macio:
      // desenhado em meia resolução e aplicado ampliado, multiplicando cor e alfa das copas (B-08)
      if (layer === "above" && this.fog.active) {
        this.pass("propsCanopyFog");
        this.fog.prepare(view, width, height);
        this.renderHalf(width, height, (halfWidth, halfHeight) => this.fog.renderCanopyShade(view, halfWidth, halfHeight, time));
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ZERO, gl.SRC_COLOR, gl.ZERO, gl.SRC_ALPHA);
        this.blitHalf(width, height);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.disable(gl.BLEND);
      }
      this.keep(target);
    }
    // programa ainda compilando ou forma da tela por assar: o próximo quadro desenha de novo
    this.propsDrawn = this.props.pending ? "" : key;
    this.propsFresh = true;
  }

  private shipArt(dirt: WebGLTexture): ShipArt {
    return { dirt, details: this.props.woodAndIron };
  }

  /** Apaga do alvo ligado o que fica embaixo de `mask` (alfa), na tela inteira. */
  private eraseUnder(mask: WebGLTexture, width: number, height: number) {
    const { gl } = this;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.blit.program);
    useVertices(gl, this.triangle);
    gl.uniform2f(uniformOf(gl, this.blit, "uCanvas"), width, height);
    bindTextures(gl, this.blit, [["uImage", mask]]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
  }

  /** Pesos da água do terreno para quem lê o que está embaixo (pontes e píer); sem terreno, nada. */
  private waterWeights() {
    const weights = this.weights;
    if (!weights) return null;
    return {
      second: weights.second,
      third: weights.third,
      origin: [weights.bounds.cx * CHUNK_SIDE - 1, weights.bounds.cy * CHUNK_SIDE - 1] satisfies [number, number],
      size: [weights.bounds.cols * CHUNK_SIDE + 2, weights.bounds.rows * CHUNK_SIDE + 2] satisfies [number, number],
    };
  }

  /**
   * Terreno, pisos e pontes refeitos só no retângulo `patch` (em casas) da tela, com o recorte da placa (`scissor`):
   * os passos desenham a tela inteira, mas a placa só pinta (e só limpa) dentro do recorte. Fora da tela, nada.
   */
  private drawTerrainPatch(
    patch: { left: number; top: number; right: number; bottom: number },
    view: GroundView,
    width: number,
    height: number,
    waterDraft: boolean,
    scene: SceneLight,
  ) {
    const { gl } = this;
    // da casa para o pixel do desenho (o canvas cobre a tela; a linha 0 do WebGL é a de baixo)
    const toX = (col: number) => ((view.offsetX + col * view.cellPx) * view.scale + view.stageX) * (width / view.width);
    const toY = (row: number) => ((view.offsetY + row * view.cellPx) * view.scale + view.stageY) * (height / view.height);
    const left = Math.max(0, Math.floor(toX(patch.left)));
    const right = Math.min(width, Math.ceil(toX(patch.right)));
    const top = Math.max(0, Math.floor(toY(patch.top)));
    const bottom = Math.min(height, Math.ceil(toY(patch.bottom)));
    if (right <= left || bottom <= top) return;
    // o "perto da água" é desenhado inteiro (noutro tamanho, sem recorte) antes de ligar o recorte
    const weights = this.weights;
    if (weights) this.wetNear([weights.bounds.cols * CHUNK_SIDE + 2, weights.bounds.rows * CHUNK_SIDE + 2]);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(left, height - bottom, right - left, bottom - top);
    try {
      this.drawTerrain(view, width, height, waterDraft, scene);
      this.drawFloors(view, width, height, scene);
      this.drawBridges(view, width, height, scene);
    } finally {
      gl.disable(gl.SCISSOR_TEST);
    }
  }

  private drawBridges(view: GroundView, width: number, height: number, scene: SceneLight) {
    const { gl } = this;
    if (!this.bridgeImage || !this.deckMask || !this.terrainFramebuffer) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.terrainFramebuffer);
    this.bridgesDrawn++;
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    const water = this.waterWeights();
    const bindRelief = (program: Program, extra: [string, WebGLTexture][]) => this.relief.bindSample(program, view, width, height, extra);
    // A máscara do tabuleiro e a cor em dois desenhos de uma saída só (B-45: o desenho em duas saídas fazia o ANGLE
    // montar o shader da ponte de novo no primeiro desenho, com a tela parada); a máscara é só das pontes.
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.deckMask, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!this.houses.empty) this.houses.drawMask(view, width, height, this.blank);
    if (!this.ships.empty) this.ships.drawMask(view, width, height);
    this.bridges.draw("deck", view, width, height, scene, { blank: this.blank, water, bindRelief });
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.bridgeImage, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    // o casco primeiro: a prancha de uma ponte passa por cima da borda
    const dirt = this.watercolors[TERRAINS.indexOf("dirtDark")];
    if (!this.ships.empty && dirt) this.ships.draw("hull", view, width, height, scene, this.shipArt(dirt), this.blank);
    // as casas por baixo das pontes e das escadas: uma escada pode subir ao telhado
    if (!this.houses.empty) this.houses.draw(view, width, height, scene, this.blank);
    this.bridges.draw("color", view, width, height, scene, { blank: this.blank, water, bindRelief });
    // Escadas na mesma imagem, por cima das pontes.
    this.stairs.draw(view, width, height, scene, { blank: this.blank, bindRelief });
  }

  private drawFloors(view: GroundView, width: number, height: number, scene: SceneLight) {
    const { gl } = this;
    if (!this.floorImage || !this.terrainFramebuffer) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.terrainFramebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.floorImage, 0);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const stone = this.watercolors[TERRAINS.indexOf("stoneLight")];
    if (stone) this.floor.draw(view, width, height, scene, stone, this.waterWeights(), this.blank);
  }

  private drawRelief(view: GroundView, width: number, height: number, scene: SceneLight) {
    const { gl } = this;
    if (!this.reliefImage || !this.terrainFramebuffer) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.terrainFramebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.reliefImage, 0);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const stone = this.watercolors[TERRAINS.indexOf("stone")];
    const stoneLight = this.watercolors[TERRAINS.indexOf("stoneLight")];
    if (!stone || !stoneLight) return;
    this.relief.drawLayer(view, width, height, scene, stone, stoneLight);
  }

  /** O terreno: uma passada por terreno presente, na ordem de `TERRAINS`, misturadas por cima (cor pré-multiplicada). */
  private drawTerrain(view: GroundView, width: number, height: number, waterDraft: boolean, scene: SceneLight) {
    const { gl } = this;
    if (!this.terrainImage || !this.terrainFramebuffer) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.terrainFramebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.terrainImage, 0);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.terrain.beginDraw();
    const weights = this.weights;
    if (!weights || this.watercolors.length !== TERRAINS.length) return;
    const origin: [number, number] = [weights.bounds.cx * CHUNK_SIDE - 1, weights.bounds.cy * CHUNK_SIDE - 1];
    const size: [number, number] = [weights.bounds.cols * CHUNK_SIDE + 2, weights.bounds.rows * CHUNK_SIDE + 2];
    const wet = this.wetNear(size);
    // o "perto da água" desenha noutro tamanho: o alvo do terreno volta ao tamanho do desenho
    gl.viewport(0, 0, width, height);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    TERRAINS.forEach((terrain) => {
      if (!this.present.has(terrain)) return;
      if (isWaterTerrain(terrain) && !waterDraft) return;
      this.drawTerrainLayer(
        terrain,
        [weights.first, weights.second, weights.third],
        wet,
        origin,
        size,
        view,
        width,
        height,
        waterDraft,
        scene,
        TERRAIN_QUALITY[this.quality],
      );
    });
    gl.disable(gl.BLEND);
  }

  /**
   * "Perto da água" na grade dos pesos (`size` texels), refeito só quando o terreno mudou. Desenha no framebuffer do
   * terreno e devolve a imagem do terreno nele (o `viewport` fica com quem chama).
   */
  private wetNear(size: [number, number]): WebGLTexture {
    const { gl } = this;
    const weights = this.weights;
    if (!this.wetImage) {
      this.wetImage = createTexture(
        gl,
        () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size[0], size[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null),
        gl.LINEAR,
        gl.CLAMP_TO_EDGE,
      );
      this.wetDirty = true;
    }
    if (!this.wetDirty || !weights || !this.terrainFramebuffer) return this.wetImage;
    this.wetDirty = false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.terrainFramebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.wetImage, 0);
    gl.viewport(0, 0, size[0], size[1]);
    gl.disable(gl.BLEND);
    gl.useProgram(this.wetProgram.program);
    useVertices(gl, this.triangle);
    bindTextures(gl, this.wetProgram, [
      ["uW1", weights.second],
      ["uW2", weights.third],
    ]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.terrainImage, 0);
    return this.wetImage;
  }

  /**
   * Uma passada de terreno no alvo ligado (com a mistura já ligada); `false` enquanto o programa compila. A terra lê as
   * três texturas de pesos (disputa a borda com os de baixo) e o "perto da água"; a água, só a do canal dela.
   */
  private drawTerrainLayer(
    terrain: TerrainId,
    weights: [WebGLTexture, WebGLTexture, WebGLTexture],
    wet: WebGLTexture,
    origin: [number, number],
    size: [number, number],
    view: GroundView,
    width: number,
    height: number,
    waterDraft: boolean,
    scene: SceneLight,
    quality: number,
  ): boolean {
    const { gl } = this;
    const program = this.terrain.get(terrain, () => terrainLayerFragment(terrain));
    if (!program) return false;
    const light = faceLight(scene);
    const watercolor = this.watercolors[TERRAINS.indexOf(terrain)];
    gl.useProgram(program.program);
    useVertices(gl, this.triangle);
    bindTextures(
      gl,
      program,
      isWaterTerrain(terrain)
        ? [
            ["uWeights", weights[TERRAINS.indexOf(terrain) >> 2]],
            ["uWatercolor", watercolor],
          ]
        : [
            ["uW0", weights[0]],
            ["uW1", weights[1]],
            ["uW2", weights[2]],
            ["uWet", wet],
            ["uWatercolor", watercolor],
          ],
    );
    gl.uniform1f(uniformOf(gl, program, "uQuality"), quality);
    gl.uniform2f(uniformOf(gl, program, "uWeightsOrigin"), ...origin);
    gl.uniform2f(uniformOf(gl, program, "uWeightsSize"), ...size);
    gl.uniform4f(uniformOf(gl, program, "uMapGrid"), view.offsetX, view.offsetY, view.cellPx, 0);
    gl.uniform3f(uniformOf(gl, program, "uStage"), view.stageX, view.stageY, view.scale);
    gl.uniform2f(uniformOf(gl, program, "uScreen"), view.width, view.height);
    gl.uniform2f(uniformOf(gl, program, "uCanvas"), width, height);
    gl.uniform1f(uniformOf(gl, program, "uWaterDraft"), waterDraft ? 1 : 0);
    gl.uniform3f(uniformOf(gl, program, "uLightDir"), ...light.direction);
    gl.uniform1f(uniformOf(gl, program, "uLightAmount"), light.amount);
    gl.uniform1f(uniformOf(gl, program, "uAmbientLum"), light.ambientLum);
    gl.uniform1f(uniformOf(gl, program, "uSunLum"), light.sunLum);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }

  /**
   * Amostra para o painel Construir (B-13): um pedaço do desenho de verdade (os mesmos programas do mapa), de dia, no
   * chão plano, com `cellPx` pontos por casa; guardada depois da primeira vez. Água e mar saem da aquarela da água (a
   * da passada do pincel; a água animada depende dos campos do Worker). A ponte vai sobre água funda; a escada, sobre
   * terra; a moldura mostra um canto, com grama dentro. `null` enquanto as aquarelas ou algum programa não estão prontos e enquanto a placa desenha (a imagem é lida
   * sem esperar por ela, B-23): quem pede tenta de novo.
   */
  swatch(sample: GroundSample, width: number, height: number, cellPx: number): HTMLCanvasElement | null {
    const { gl } = this;
    const key = `${sample.kind}|${sample.id}|${width}|${height}|${cellPx}`;
    const cached = this.swatches.get(key);
    if (cached) return cached;
    if (gl.isContextLost() || this.watercolors.length !== TERRAINS.length) return null;
    // já pedida à placa (B-23): pega se chegou; sem esperar por ela
    const asked = this.swatchReads.get(key);
    if (asked) {
      const image = finishImageRead(gl, asked);
      if (image === undefined) return null;
      this.swatchReads.delete(key);
      if (image) this.swatches.set(key, image);
      return image;
    }
    // uma por vez: compilar o programa da próxima seguraria a imagem que está a caminho
    if (this.swatchReads.size > 0) return null;
    const view: GroundView = { offsetX: 0, offsetY: 0, cellPx, stageX: width / 2, stageY: height / 2, scale: 1, width, height, pixelRatio: 1 };
    const scene = SCENE_LIGHT.day;
    // o terreno cobrindo o alvo inteiro: pesos de um texel só, cheios no canal dele (sem borda pintada à vista)
    const ground = (terrain: TerrainId) => {
      const index = TERRAINS.indexOf(terrain);
      const full = new Uint8Array(4);
      full[index % 4] = 255;
      const weights = createTexture(
        gl,
        () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, full),
        gl.NEAREST,
        gl.CLAMP_TO_EDGE,
      );
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      // pesos de um texel no grupo do terreno, as outras texturas vazias; sem água perto; na Automática
      const group = index >> 2;
      const all: [WebGLTexture, WebGLTexture, WebGLTexture] = [
        group === 0 ? weights : this.blank,
        group === 1 ? weights : this.blank,
        group === 2 ? weights : this.blank,
      ];
      const drawn = this.drawTerrainLayer(terrain, all, this.blank, [0, 0], [1, 1], view, width, height, isWaterTerrain(terrain), scene, TERRAIN_QUALITY.auto);
      gl.disable(gl.BLEND);
      gl.deleteTexture(weights);
      return drawn;
    };
    const flat = { blank: this.blank, bindRelief: () => false };
    const draw = () => {
      switch (sample.kind) {
        case "terrain":
          return ground(sample.id);
        case "floor": {
          const stone = this.watercolors[TERRAINS.indexOf("stoneLight")];
          // o tapete em meia escala: inteiro (barra e medalhão), senão a barra ocupa a amostra toda
          const floorView = sample.id === "carpet" ? { ...view, cellPx: cellPx / 2 } : view;
          return this.floor.drawSample(sample.id, floorView, width, height, scene, stone, this.blank);
        }
        case "bridge":
          return ground("waterDark") && this.bridges.drawSample(sample.id, view, width, height, scene, { ...flat, water: null });
        case "stair":
          return ground("dirt") && this.stairs.drawSample(sample.id, view, width, height, scene, flat);
        case "frame":
          return ground("grass") && this.frame.drawSample(sample.id, width, height);
      }
    };
    const pending = startImageRead(gl, width, height, () => drawPanelSample(gl, draw));
    // a imagem sai num dos próximos pedidos (quem pede já tenta de novo)
    if (pending) this.swatchReads.set(key, pending);
    return null;
  }

  /** Desiste das amostras a caminho (arte nova ou motor desfeito). */
  private forgetSwatchReads() {
    for (const pending of this.swatchReads.values()) forgetImageRead(this.gl, pending);
    this.swatchReads.clear();
  }

  dispose() {
    const { gl } = this;
    this.forgetSwatchReads();
    if (this.half) {
      gl.deleteTexture(this.half.texture);
      gl.deleteFramebuffer(this.half.framebuffer);
      this.half = null;
    }
    this.water.dispose();
    this.falls.dispose();
    this.light.dispose();
    this.torchPass.dispose();
    this.relief.dispose();
    this.walls.dispose();
    this.dust.dispose();
    this.floor.dispose();
    gl.deleteTexture(this.blank);
    this.bridges.dispose();
    this.stairs.dispose();
    this.ships.dispose();
    this.houses.dispose();
    this.props.dispose();
    this.heights.dispose();
    this.fog.dispose();
    this.effects.dispose();
    this.weather.dispose();
    this.frame.dispose();
    this.grid.dispose();
    this.releaseWeights();
    for (const texture of this.watercolors) gl.deleteTexture(texture);
    this.terrain.dispose();
    gl.deleteProgram(this.wetProgram.program);
    this.releaseLayers(this.layers);
    this.releaseLayers(this.spareLayers);
    for (const output of this.outputs.values()) gl.deleteTexture(output.texture);
    this.outputs.clear();
    gl.deleteProgram(this.compose.program);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
