import type { CellRect, FallField, FrameClip, ReliefChunks, TerrainChunks, WaterCurrent } from "@rpg/shared";

/**
 * Água animada (docs/design/agua.md): o que vai para o Worker e o que volta dele, pronto para virar textura WebGL.
 * Distância e parte funda vêm em meia precisão (`Uint16Array`, textura `RG16F`); o rio, em precisão cheia (`RGBA32F`).
 */

/** Pedra no rio (objeto *Pedras* ou *Pedregulho* com o centro na água), em casas. */
export interface WaterRock {
  col: number;
  row: number;
  radius: number;
}

export interface WaterJob {
  id: number;
  chunks: TerrainChunks;
  currents: WaterCurrent[];
  rocks: WaterRock[];
  perCell: number;
  /** Relevo: a costa do mar e a margem de lago e rio junto a relevo mais alto viram pedra (vazio sem água na cena). */
  relief: ReliefChunks;
  /** Moldura da cena: fora dela conta como chão sem pintura (o mar segue até ela, sem beira). */
  frame: FrameClip | null;
}

/**
 * Um grupo de água pronto para a placa de vídeo: `sdfDeep` = distância até a margem (px do campo), parte funda e meia
 * largura da água em volta (casas, até 2; docs/design/estruturas-ajustes.md) e parte de mar (docs/design/mar.md), em
 * meia precisão (RGBA); `shore` = tipo de costa do mar por pixel (`SHORE_*`); `river` = ao longo, de que lado,
 * força e margem de pedra (lago e rio; B-35). `rocks` = as pedras dentro deste grupo.
 */
export interface WaterGpuField {
  rect: CellRect;
  perCell: number;
  width: number;
  height: number;
  sdfDeep: Uint16Array;
  shore: Uint8Array<ArrayBuffer>;
  river: Float32Array;
  rocks: WaterRock[];
}

/** Uma cachoeira pronta para a placa de vídeo (B-79): o campo da queda em meia precisão (textura `RGBA16F`). */
export interface FallGpuField extends Omit<FallField, "data"> {
  data: Uint16Array;
}

export interface WaterResult {
  id: number;
  fields: WaterGpuField[];
  /** Onde a água cruza uma escarpa. */
  falls: FallGpuField[];
}
