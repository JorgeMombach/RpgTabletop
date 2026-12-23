import type { GeneratedWorld, RiverPoint, WorldGenOptions, WorldGround, WorldPlace, WorldSize, WorldStyle } from "@rpg/shared";
import type { TreeKind } from "./palettes";

/** Montanha, árvore ou marca de terreno, com o pé em (x, y), em pontos do mundo. */
export interface WorldGlyph {
  kind: "peak" | "hill" | "dune" | "tuft" | TreeKind;
  x: number;
  y: number;
  size: number;
  seed: number;
  /** Montanha com neve. */
  cold?: boolean;
}

/** O mundo pronto para desenhar: sai do Worker uma vez por mundo e serve a qualquer estilo e zoom. */
export interface PreparedWorld {
  size: WorldSize;
  /** O mapa do mestre, já no formato do mundo: com ele, as camadas da terra vêm vazias. */
  picture: ImageBitmap | null;
  /** Distância à costa e altura de cada ponto, em meia precisão (textura `RG16F`). */
  shape: Uint16Array;
  /** O bioma que dá a cor de cada ponto: o da terra entra uns pontos no mar, para a cor da costa não puxar a do mar. */
  tint: Uint8Array;
  /** Distância com sinal até a costa: nome de mar só fica em cima da água. */
  coast: Float32Array;
  rivers: { mouth: boolean; points: RiverPoint[] }[];
  /** De cima para baixo no mapa: o de baixo cobre o de cima. */
  glyphs: WorldGlyph[];
  /** Sorteio do papel e das ondas, tirado da própria terra: o mesmo mundo sai sempre igual. */
  seed: number;
}

/** Uma faixa da folha com o que é desenhado a traço: montanhas, mata e lugares. */
export interface InkBand {
  style: WorldStyle;
  /** Canto de cima, à esquerda, em pontos do mundo, e pixels por ponto. */
  x: number;
  y: number;
  scale: number;
  /** Tamanho em pixels. */
  width: number;
  height: number;
  glyphs: WorldGlyph[];
  places: Pick<WorldPlace, "symbol" | "seed" | "x" | "y" | "hidden">[];
  /** Tamanho de uma casa dos lugares, em pontos do mundo. */
  unit: number;
}

export type WorldRequest = { ground: WorldGround } | { options: WorldGenOptions } | { ink: InkBand };
export type WorldJob = WorldRequest & { id: number };

export interface WorldJobResult {
  id: number;
  /** `null` = terra ilegível. */
  prepared: PreparedWorld | null;
  /** Só na prévia: os nomes e os lugares inventados. */
  names?: Pick<GeneratedWorld, "labels" | "places">;
  /** Só na faixa a traço. */
  ink?: ImageBitmap | null;
}
