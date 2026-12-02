import type { AppStore, MapTool } from "../store";
import type { FogShape } from "./Fog";
import { rectAllowed } from "./terrain/TerrainOptions";

/**
 * Ponteiro do mouse sobre o mapa, por ferramenta (B-11). Um padrão só:
 * mover = mãozinha; pincel, régua, área, ponte, escada e paredes = mira; retângulo = mira com quadradinho;
 * pôr no mapa (objetos, baús, tochas, token sendo posto) = ponteiro de "pôr"; ping = exclamação.
 * Tokens e objetos trocam o ponteiro ao passar o mouse e, ao sair, voltam para `""`: o container do
 * Konva herda o ponteiro da div do mapa, que é o desta função.
 */
export type ToolCursorKind = "grab" | "crosshair" | "rect" | "place" | "ping";

export type ToolCursorInput = {
  tool: MapTool;
  gm: boolean;
  /** Pondo combatentes no mapa ou levando o grupo: o clique põe alguém. */
  placing: boolean;
  /** Régua pelo Shift na ferramenta Mover. */
  rulerMode: boolean;
  terrainBrush: AppStore["terrainBrush"];
  floorMode: AppStore["floorBrush"]["mode"];
  fogShape: FogShape;
  propMode: AppStore["propMode"];
  torchErase: boolean;
};

export function toolCursorKind(input: ToolCursorInput): ToolCursorKind {
  if (input.placing) return "place";
  if (input.rulerMode) return "crosshair";
  switch (input.tool) {
    case "move":
      return "grab";
    case "ping":
      return "ping";
    case "terrain": {
      const { terrain, shape } = input.terrainBrush;
      const lines = terrain === "current" || terrain === "currentErase";
      return shape === "rect" && !lines && rectAllowed(terrain) ? "rect" : "crosshair";
    }
    case "floor":
      return input.floorMode === "room" || input.floorMode === "rect" ? "rect" : "crosshair";
    case "fog":
      return input.fogShape === "rect" ? "rect" : "crosshair";
    case "props":
      return input.gm && input.propMode === "place" ? "place" : "crosshair";
    case "chests":
      return input.gm ? "place" : "crosshair";
    case "torches":
      return input.gm && !input.torchErase ? "place" : "crosshair";
    default:
      return "crosshair";
  }
}

/** Valor CSS de cada tipo; os ponteiros próprios (retângulo, pôr, ping) chegam na fase 2 do B-11. */
const CURSOR_CSS: Record<ToolCursorKind, string> = {
  grab: "grab",
  crosshair: "crosshair",
  rect: "crosshair",
  place: "crosshair",
  ping: "crosshair",
};

export function toolCursor(input: ToolCursorInput): string {
  return CURSOR_CSS[toolCursorKind(input)];
}
