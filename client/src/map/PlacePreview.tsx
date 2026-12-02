import type { MapChest, MapConfig } from "@rpg/shared";
import { Shape } from "react-konva";
import { useShallow } from "zustand/react/shallow";
import { useApp } from "../store";
import { drawChest } from "./chestArt";
import { cellAt, cellCenter } from "./geometry";
import { TORCH_CELLS } from "./MapTorches";
import { drawMapTorch } from "./mapTorchArt";
import { usePlaceAim } from "./placeAim";

/** Opacidade da peça que vai ser posta (aprovada na página de teste do B-12). */
const PREVIEW_OPACITY = 0.5;

/**
 * Baú e tocha que vão ser postos, seguindo o mouse meio transparentes (B-12): o baú na casa do clique, a tocha no ponto
 * do clique. A arandela tem a prévia dela (`SconcePreview`, grudada na parede). A tocha da prévia é o desenho 2D (o da
 * reserva sem WebGL 2): não acende luz. Só o mestre, com a ferramenta aberta; o objeto (placa de vídeo) fica no chão.
 */
export function PlacePreview({ grid, chests }: { grid: MapConfig; chests: MapChest[] }) {
  const at = usePlaceAim((state) => state.at);
  const { tool, chestStyle, torchStyle, torchErase } = useApp(useShallow((state) => ({ tool: state.tool, chestStyle: state.chestStyle, torchStyle: state.torchStyle, torchErase: state.torchErase })));
  if (!at) return null;
  const side = grid.cellPx;
  if (tool === "chests") {
    const cell = cellAt(at, grid);
    // em cima de um baú, o clique abre o editor dele: nada vai ser posto
    if (chests.some((chest) => chest.col === cell.col && chest.row === cell.row)) return null;
    const center = cellCenter(cell, grid);
    // a base do desenho um pouco abaixo do centro da casa, como o baú posto (ChestShape)
    return <Shape x={center.x} y={center.y + side * 0.42} opacity={PREVIEW_OPACITY} listening={false} sceneFunc={(konva) => drawChest(konva._context as CanvasRenderingContext2D, chestStyle, 0, 0, side, "closed")} />;
  }
  if (tool === "torches" && !torchErase && torchStyle !== "sconce") {
    const size = side * TORCH_CELLS[torchStyle];
    return <Shape x={at.x} y={at.y} opacity={PREVIEW_OPACITY} listening={false} sceneFunc={(konva) => drawMapTorch(konva._context as CanvasRenderingContext2D, torchStyle, 0, 0, size, 0, 0)} />;
  }
  return null;
}
