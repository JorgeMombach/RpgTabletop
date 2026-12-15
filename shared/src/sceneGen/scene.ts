import type { FloorChunks } from "../floor";
import type { TerrainChunks } from "../terrain";
import type { FrameStyle, MapProp, MapTorch, Wall, WallStyle } from "../types";
import type { CellGrid } from "./grid";

/** O que o gerador devolve: as partes da cena que ele preenche, ainda sem ids (o servidor dá os ids). */
export interface GeneratedScene {
  cols: number;
  rows: number;
  frameStyle: FrameStyle;
  wallStyle: WallStyle;
  /** Cena fechada (masmorra, caverna, taverna): luz da noite sem lua, só a das tochas. */
  indoor: boolean;
  terrain: TerrainChunks;
  floors: FloorChunks;
  walls: Omit<Wall, "id">[];
  torches: Omit<MapTorch, "id">[];
  props: Omit<MapProp, "id">[];
  /** Casas onde se anda (para os testes e a prévia). */
  walkable: CellGrid;
  /** A área aberta para lutar: um quadrado de casas andáveis, sem nada que tape a visão. */
  arena: { col: number; row: number; side: number };
}
