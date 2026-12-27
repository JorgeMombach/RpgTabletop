import { WORLD_PIN_ICONS, type WorldPinIcon } from "./world";

// Marcadores na cena (B-91, docs/design/marcadores-cena.md): a anotação do mestre no lugar da coisa.

/** Os ícones dos marcadores do mundo, menos *O grupo*: na cena, o grupo são os tokens. */
export type SceneMarkerIcon = Exclude<WorldPinIcon, "party">;
export const SCENE_MARKER_ICONS: readonly SceneMarkerIcon[] = WORLD_PIN_ICONS.filter((icon): icon is SceneMarkerIcon => icon !== "party");

export interface SceneMarker {
  id: string;
  /** Onde fica a ponta, em casas (centésimos). */
  col: number;
  row: number;
  icon: SceneMarkerIcon;
  /** Vazio = vale o nome do ícone. */
  name: string;
  /** O que o jogador lê quando o marcador está liberado. */
  text: string;
  /** Nota só do mestre: nunca vai para os jogadores, nem com o marcador liberado. */
  note?: string;
  /** Entrada do diário: o jogador só recebe a ligação se ela também estiver liberada. */
  journalId?: string;
  /** Liberado para os jogadores; ausente = só o mestre vê. */
  shared?: true;
}
