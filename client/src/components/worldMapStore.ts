import { create } from "zustand";

/** O que o próximo clique no mapa cria: nome, cidade ou lugar, marcador, o grupo ou a cena de uma batalha. */
export type WorldTool = "label" | "place" | "pin" | "party" | "scene";

interface WorldMapState {
  open: boolean;
  /** O mundo que o mestre escolheu (`null` = o da cena no mapa ou o que os jogadores veem). */
  sceneId: string | null;
  tool: WorldTool | null;
  /** O nome, lugar ou marcador com o cartão aberto. */
  pickedId: string | null;
  /** Acabou de nascer: o cartão abre com o nome pronto para escrever. */
  fresh: boolean;
  /** *Marcar no mundo*: a cena que o próximo marcador leva. */
  marking: { id: string; name: string } | null;
}

const CLEAR: Pick<WorldMapState, "tool" | "pickedId" | "fresh" | "marking"> = { tool: null, pickedId: null, fresh: false, marking: null };

/** Janela *Mapa do mundo* (B-36) e o que o mestre está fazendo nela. */
export const useWorldMapOpen = create<WorldMapState>(() => ({ open: false, sceneId: null, ...CLEAR }));

export const openWorldMap = () => useWorldMapOpen.setState({ open: true, sceneId: null, ...CLEAR });
/** Já com um marcador escolhido. */
export const openWorldPin = (sceneId: string, pickedId: string) => useWorldMapOpen.setState({ open: true, sceneId, ...CLEAR, pickedId });
/** *Marcar no mundo*, na lista de cenas: falta clicar no mapa. */
export const markOnWorld = (marking: { id: string; name: string }) => useWorldMapOpen.setState({ open: true, sceneId: null, ...CLEAR, tool: "pin", marking });
export const closeWorldMap = () => useWorldMapOpen.setState({ open: false, ...CLEAR });
/** Outro mundo: a cena que se ia marcar continua escolhida. */
export const pickWorldMap = (sceneId: string) =>
  useWorldMapOpen.setState(({ marking }) => ({ sceneId, ...CLEAR, ...(marking && { marking, tool: "pin" as const }) }));
export const pickWorldTool = (tool: WorldTool | null) => useWorldMapOpen.setState({ ...CLEAR, tool });
export const pickWorldItem = (pickedId: string | null, fresh = false) => useWorldMapOpen.setState({ ...CLEAR, pickedId, fresh });
