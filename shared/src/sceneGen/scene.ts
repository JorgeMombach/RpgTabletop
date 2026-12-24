import type { Bridge } from "../bridge";
import type { FloorChunks } from "../floor";
import type { House } from "../house";
import type { ReliefChunks } from "../relief";
import type { Stair } from "../stair";
import type { TerrainChunks } from "../terrain";
import type { FrameStyle, MapProp, MapTorch, Wall, WallStyle, WaterCurrent } from "../types";
import type { TavernPlace } from "./furniture";
import type { CellGrid } from "./grid";
import type { GroundGrid } from "./ground";

/**
 * Quanto gerar: `"full"` é a cena inteira (o servidor); `"preview"` pula a pintura do chão (`terrain`, `floors` e
 * `relief` vazios), que a prévia não desenha, e deixa o resto igual.
 */
export type SceneDetail = "full" | "preview";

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
  /** Relevo (a rocha em volta da caverna); vazio onde o tipo não usa. */
  relief: ReliefChunks;
  walls: Omit<Wall, "id">[];
  torches: Omit<MapTorch, "id">[];
  props: Omit<MapProp, "id">[];
  /** A entrada por cima, se houver (escada que sobe). */
  stairs: Omit<Stair, "id">[];
  /** Pontes (a do rio); vazio onde o tipo não usa. Saem também no `"preview"` (a prévia desenha a ponte). */
  bridges: Omit<Bridge, "id">[];
  /** Linhas de correnteza (a do rio), dentro da moldura; vazio onde o tipo não usa. */
  currents: Omit<WaterCurrent, "id">[];
  /** Casas só de telhado (a cidade); ausente onde o tipo não usa. Saem também no `"preview"`. */
  houses?: Omit<House, "id">[];
  /** Casas onde se anda (para os testes e a colocação de objetos). */
  walkable: CellGrid;
  /** O que cada casa é (rocha, laje, água…): a prévia pinta isto; vem também no `"preview"`. */
  ground: GroundGrid;
  /** A área aberta para lutar: um quadrado de casas andáveis, sem nada que tape a visão. */
  arena: { col: number; row: number; side: number };
  /** Casas de trilha ou estrada (ar livre): ficam livres de objetos. Só na geração, como os lugares da taverna. */
  paths?: CellGrid;
  /**
   * Altura das dunas (0 a 3) no centro de cada casa, índice `row * cols + col` (o deserto): a prévia desenha as
   * cristas, já que o relevo é da pintura cara. Só na geração, como `paths`.
   */
  dunes?: Uint8Array;
  /** Os lugares de mobília da taverna (só na geração: o servidor não guarda, nada muda no arquivo de sessão). */
  places?: TavernPlace[];
}
