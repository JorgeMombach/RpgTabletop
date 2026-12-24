import type { PropKind } from "@rpg/shared";
import { create } from "zustand";
import type { HouseLook } from "../house/houseLayout";
import type { ShipLook } from "../ship/shipLayout";
import type { GroundSample } from "./GroundRenderer";

/**
 * Estado do chão que o resto do mapa lê: a visão do último desenho, o gesto, a resolução e os desenhos avulsos da
 * placa (ícones e amostras). As imagens do chão vão para a tela em blocos (B-20, `groundBands.ts`).
 */
/** Visão do palco (canto e escala) e tamanho da tela de um desenho do chão. */
export interface DrawnView {
  x: number;
  y: number;
  scale: number;
  width: number;
  height: number;
}

/** Guarda a visão do último desenho (só avisa quem lê quando mudou). */
export function setDrawnView(drawn: DrawnView) {
  const current = useGroundOutputs.getState().drawnView;
  if (
    current &&
    current.x === drawn.x &&
    current.y === drawn.y &&
    current.scale === drawn.scale &&
    current.width === drawn.width &&
    current.height === drawn.height
  )
    return;
  useGroundOutputs.setState({ drawnView: drawn });
}

export const useGroundOutputs = create<{
  /**
   * A visão com que as imagens foram desenhadas (docs/design/desempenho.md): elas ficam presas ao mapa nessa visão.
   * No zoom provisório, o palco já está na escala nova e as imagens esticam junto até o desenho completo.
   */
  drawnView: DrawnView | null;
  /**
   * Arrastando a visão (docs/design/desempenho.md): só o palco anda; o chão desenha com folga em volta a cada vez que a
   * visão chega ao React e espera o fim do gesto para o desenho nítido (a água para enquanto isso, como no zoom).
   */
  panning: boolean;
  /** Resolução dinâmica do chão: fração dos pixels da tela (em cada lado) com que ele desenha agora (1 = toda). */
  resolution: number;
  /** Ícone de um tipo de objeto feito pela placa de vídeo (`null` = ainda não dá; sem motor, a função é `null`). */
  propIcon: ((kind: PropKind, side: number, seed?: number) => HTMLCanvasElement | null) | null;
  /** A imagem de um navio com a proa à direita, para a prévia que segue o mouse (docs/design/navio.md; mesmas regras do `propIcon`). */
  shipPicture: ((ship: ShipLook) => HTMLCanvasElement | null) | null;
  /** A imagem de uma casa de telhado sem giro, para a prévia e os botões do painel (mesmas regras do `propIcon`). */
  housePicture: ((house: HouseLook) => HTMLCanvasElement | null) | null;
  /** As fotos dos telhados já chegaram: a imagem da casa sai completa e pode ser guardada. */
  houseArtComplete: (() => boolean) | null;
  /** Amostra de terreno, piso, ponte ou escada feita pela placa de vídeo (B-13; mesmas regras do `propIcon`). */
  swatch: ((sample: GroundSample, width: number, height: number, cellPx: number) => HTMLCanvasElement | null) | null;
  /** O chão terminou de desenhar (nada carregando, calculando nem compilando), há quantos ms; `null` = ainda não. */
  settledFor: (() => number | null) | null;
  /** Falta uma parte da cena na tela: programas da placa compilando ou as aquarelas chegando (B-81, `SceneLoading`). */
  sceneLoading: boolean;
}>(() => ({
  settledFor: null,
  sceneLoading: false,
  drawnView: null,
  panning: false,
  resolution: 1,
  propIcon: null,
  shipPicture: null,
  housePicture: null,
  houseArtComplete: null,
  swatch: null,
}));
