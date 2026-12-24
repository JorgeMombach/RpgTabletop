import type { WorldStyle } from "@rpg/shared";

/** Cores dos lugares gravados: `shade` já vem com a transparência. */
export interface PlaceColors {
  ink: string;
  paper: string;
  wall: string;
  stone: string;
  roof: string;
  shade: string;
  rock: string;
  wood: string;
  leaf: string;
  flag: string;
}

export type TreeKind = "taiga" | "forest" | "jungle" | "swamp";

export interface WorldPalette {
  /** Na ordem de `BIOMES`: mar, gelo, tundra, taiga, floresta, campo, savana, deserto, selva, pântano. */
  biomes: readonly string[];
  /** Mar em cor chapada: só sem WebGL 2. */
  sea: string;
  river: string;
  /** Beira do rio, em `rgba()`. */
  riverEdge: string;
  ink: string;
  halo: string;
  seaInk: string;
  seaHalo: string;
  places: PlaceColors;
  rock: string;
  rockShade: string;
  snow: string;
  stroke: string;
  /** Copa clara e copa na sombra. */
  trees: Record<TreeKind, readonly [string, string]>;
}

export const WORLD_PALETTES: Record<WorldStyle, WorldPalette> = {
  illustrated: {
    biomes: ["#b9bf8a", "#eef2f1", "#c9c6ab", "#9fb391", "#a3b877", "#c3c884", "#dccb8d", "#ecd29a", "#86a869", "#a3ad87"],
    sea: "#86b3b6",
    river: "#4d8fa6",
    riverEdge: "rgba(48,60,58,.55)",
    ink: "#33261a",
    halo: "rgba(246,236,208,.82)",
    seaInk: "#1f4a5c",
    seaHalo: "rgba(190,220,220,.55)",
    places: {
      ink: "#3d2f24",
      paper: "#eae0bd",
      wall: "#ead9ac",
      stone: "#cdbf98",
      roof: "#a65f42",
      shade: "rgba(84,58,36,.3)",
      rock: "#b8a68c",
      wood: "#8a6540",
      leaf: "#8ba058",
      flag: "#a03f2e",
    },
    rock: "#b8a68c",
    rockShade: "#6f5f55",
    snow: "#fbfbf6",
    stroke: "#3d2f24",
    trees: { taiga: ["#5d7d62", "#3d5a49"], forest: ["#7d9a4c", "#55733a"], jungle: ["#4f8a4a", "#2f6238"], swamp: ["#86935f", "#5f6e49"] },
  },
  parchment: {
    biomes: ["#e2cb9c", "#eee0bf", "#e4d0a6", "#dcc797", "#dcc695", "#e2cc9b", "#e4cc98", "#e8cf98", "#d6c08d", "#d8c493"],
    sea: "#d3bb8c",
    river: "#6b4d31",
    riverEdge: "rgba(107,77,49,0)",
    ink: "#3b2716",
    halo: "rgba(233,214,170,.85)",
    seaInk: "#5c4129",
    seaHalo: "rgba(222,200,152,.7)",
    places: {
      ink: "#4a3220",
      paper: "#ecd9ac",
      wall: "#ecd6a2",
      stone: "#dcc391",
      roof: "#b58a58",
      shade: "rgba(96,64,34,.28)",
      rock: "#d6bd8a",
      wood: "#a37c4e",
      leaf: "#cdb27a",
      flag: "#94552f",
    },
    rock: "#e6d2a4",
    rockShade: "#b99a6c",
    snow: "#efe0bb",
    stroke: "#4a3220",
    trees: { taiga: ["#d3bc88", "#a98c5e"], forest: ["#d8c18d", "#b09465"], jungle: ["#cfb780", "#a18353"], swamp: ["#d6c08d", "#ad9264"] },
  },
};

export const hexToRgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
