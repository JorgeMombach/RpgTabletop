import type Konva from "konva";
import type { DrawnView } from "./groundOutputs";

/**
 * Saídas do chão em blocos (B-20, ADR-24, docs/design/saidas.md). O renderizador desenha cada saída numa textura da
 * placa; as saídas que ficam em sequência no palco se juntam num bloco, montado na placa e apresentado sem cópia numa
 * tela `bitmaprenderer` posta logo depois da camada Konva que marca o lugar dele (`BandAnchor`).
 */

/**
 * As saídas do chão, na ordem em que aparecem no palco (de baixo para cima). O grid não tem textura: é desenhado na
 * hora de montar o bloco do chão (`GridPass`), na visão do último desenho completo.
 */
export const GROUND_OUTPUTS = [
  "ground",
  "weatherGround",
  "grid",
  "effects",
  "walls",
  "propsBelow",
  "torches",
  "flame",
  "fogTint",
  "fog",
  "propsAbove",
  "weatherAir",
  "frame",
  "light",
  "weatherGlow",
] as const;
export type GroundOutput = (typeof GROUND_OUTPUTS)[number];

/** Os blocos, de baixo para cima (o grid no shader junta o chão e os efeitos num bloco só). */
export const GROUND_BANDS = ["ground", "structures", "fogTint", "fog", "above", "light", "glow"] as const;
export type GroundBand = (typeof GROUND_BANDS)[number];

export const BAND_OF: Record<GroundOutput, GroundBand> = {
  ground: "ground",
  weatherGround: "ground",
  grid: "ground",
  effects: "ground",
  walls: "structures",
  propsBelow: "structures",
  torches: "structures",
  flame: "structures",
  fogTint: "fogTint",
  fog: "fog",
  propsAbove: "above",
  weatherAir: "above",
  frame: "above",
  light: "light",
  weatherGlow: "glow",
};

/** Mistura de cada bloco com o que está embaixo (o véu tira a cor do explorado; a luz multiplica; o brilho soma). */
const BAND_BLEND: Record<GroundBand, string> = {
  ground: "normal",
  structures: "normal",
  fogTint: "saturation",
  fog: "normal",
  above: "normal",
  light: "multiply",
  glow: "screen",
};

/** Nome da camada Konva vazia que marca o lugar do bloco no palco. */
export const bandAnchorName = (band: GroundBand) => `ground-band-${band}`;

/** Um bloco montado: a imagem inteira do canvas, com o desenho no canto de baixo à esquerda (`width` × `height`). */
export interface BandFrame {
  band: GroundBand;
  /** `null`: nenhuma saída do bloco ligada (a tela some). */
  bitmap: ImageBitmap | null;
  width: number;
  height: number;
}

interface Screen {
  element: HTMLCanvasElement;
  context: ImageBitmapRenderingContext;
  /** Tamanho do desenho dentro da imagem (canto de baixo à esquerda); `null` = nada a mostrar. */
  region: { width: number; height: number } | null;
}

/**
 * As telas dos blocos no palco do Konva: cada uma fica logo depois da camada que marca o lugar dela e acompanha o mapa
 * por `transform` de CSS (a imagem foi desenhada numa visão; o palco pode estar em outra, no zoom provisório).
 */
export class BandScreens {
  private readonly screens = new Map<GroundBand, Screen>();
  private stage: Konva.Stage | null = null;
  private observer: MutationObserver | null = null;
  private drawn: DrawnView | null = null;
  private frame = 0;

  constructor() {
    for (const band of GROUND_BANDS) {
      const element = document.createElement("canvas");
      element.width = 1;
      element.height = 1;
      Object.assign(element.style, {
        position: "absolute",
        left: "0",
        top: "0",
        transformOrigin: "0 0",
        pointerEvents: "none",
        mixBlendMode: BAND_BLEND[band],
        display: "none",
      });
      element.dataset.groundBand = band;
      const context = element.getContext("bitmaprenderer");
      if (!context) throw new Error("bitmaprenderer indisponível");
      this.screens.set(band, { element, context, region: null });
    }
  }

  /** Liga as telas ao palco: seguem as camadas marcadas e a visão do palco. */
  attach(stage: Konva.Stage) {
    if (this.stage === stage) return;
    this.detach();
    this.stage = stage;
    // o Konva muda a visão no React e redesenha as camadas no próximo quadro: as telas andam no mesmo quadro
    stage.on("xChange.groundBands yChange.groundBands scaleXChange.groundBands scaleYChange.groundBands widthChange.groundBands heightChange.groundBands", () =>
      this.schedule(),
    );
    // o Konva reordena as telas dele tirando e pondo de volta (`Layer.setZIndex`): a tela do bloco volta ao lugar
    this.observer = new MutationObserver(() => this.place());
    this.observer.observe(stage.content, { childList: true });
    this.place();
    this.position();
  }

  detach() {
    cancelAnimationFrame(this.frame);
    this.observer?.disconnect();
    this.observer = null;
    this.stage?.off(".groundBands");
    this.stage = null;
    for (const screen of this.screens.values()) screen.element.remove();
  }

  /** Mostra os blocos montados agora, desenhados na visão `drawn`. */
  present(frames: BandFrame[], drawn: DrawnView) {
    this.drawn = drawn;
    for (const frame of frames) {
      const screen = this.screens.get(frame.band);
      if (!screen) continue;
      if (!frame.bitmap) {
        screen.region = null;
        continue;
      }
      if (screen.element.width !== frame.bitmap.width || screen.element.height !== frame.bitmap.height) {
        screen.element.width = frame.bitmap.width;
        screen.element.height = frame.bitmap.height;
      }
      screen.context.transferFromImageBitmap(frame.bitmap);
      screen.region = { width: frame.width, height: frame.height };
    }
    this.place();
    this.position();
  }

  /** Esconde todos os blocos (chão vazio ou desligado). */
  clear() {
    for (const screen of this.screens.values()) screen.region = null;
    this.place();
  }

  private schedule() {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.position());
  }

  /** Cada tela logo depois da camada que marca o lugar dela; sem a camada (ou sem desenho), escondida. */
  private place() {
    const stage = this.stage;
    for (const [band, screen] of this.screens) {
      const anchor = stage?.findOne<Konva.Layer>(`.${bandAnchorName(band)}`);
      const anchorElement = anchor?.getNativeCanvasElement();
      if (!anchorElement || !screen.region) {
        screen.element.style.display = "none";
        continue;
      }
      if (anchorElement.nextSibling !== screen.element) anchorElement.after(screen.element);
      screen.element.style.display = "block";
    }
  }

  /** Prende cada tela ao mapa: o desenho (canto de baixo à esquerda da imagem) cobre a caixa da visão desenhada. */
  private position() {
    const stage = this.stage;
    const drawn = this.drawn;
    if (!stage || !drawn) return;
    const scale = stage.scaleX();
    // a caixa da visão desenhada, em coordenadas do mapa, levada à tela pela visão de agora do palco
    const left = stage.x() + (-drawn.x / drawn.scale) * scale;
    const top = stage.y() + (-drawn.y / drawn.scale) * scale;
    const boxWidth = (drawn.width / drawn.scale) * scale;
    const boxHeight = (drawn.height / drawn.scale) * scale;
    for (const screen of this.screens.values()) {
      if (!screen.region) continue;
      const { element } = screen;
      // pixels da imagem por pixel CSS: o desenho (região) cobre a caixa; a imagem inteira estica junto
      const scaleX = boxWidth / screen.region.width;
      const scaleY = boxHeight / screen.region.height;
      element.style.width = `${element.width}px`;
      element.style.height = `${element.height}px`;
      element.style.transform = `matrix(${scaleX}, 0, 0, ${scaleY}, ${left}, ${top + boxHeight - element.height * scaleY})`;
    }
  }
}
