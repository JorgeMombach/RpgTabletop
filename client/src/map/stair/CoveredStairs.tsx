import { inRows, stairEndCell, type ClientState, type MapConfig, type Stair } from "@rpg/shared";
import { useMemo } from "react";
import { Shape } from "react-konva";
import { flatStairPaths, paintFlatStairs } from "./StairLayer";

/** Força do desenho: aparece na bruma sem parecer descoberta. */
const STRENGTH = 0.6;

/**
 * Mestre (B-105): as escadas embaixo da bruma da névoa, em traço chapado por cima dela. O chão se lê através da bruma, mas
 * a escada virava uma mancha escura, e o mestre não achava a que tinha acabado de pôr.
 */
export function CoveredStairs({
  stairs,
  fog,
  sight,
  grid,
}: {
  stairs: Stair[];
  fog: ClientState["battle"]["fog"];
  sight: Record<string, number[]>;
  grid: MapConfig;
}) {
  const covered = useMemo(() => {
    const isSeen = (stair: Stair) =>
      (["foot", "top"] as const).some((end) => {
        const { col, row } = stairEndCell(stair, end, grid.grid);
        return inRows(fog.revealed, col, row) || (fog.vision && (inRows(sight, col, row) || inRows(fog.explored, col, row)));
      });
    return fog.enabled
      ? flatStairPaths(
          stairs.filter((stair) => !isSeen(stair)),
          grid,
        )
      : [];
  }, [stairs, fog, sight, grid]);
  if (covered.length === 0) return null;
  return (
    <Shape
      listening={false}
      opacity={STRENGTH}
      sceneFunc={(konva, shape) => {
        konva._context.save();
        konva._context.globalAlpha = shape.getAbsoluteOpacity();
        paintFlatStairs(konva._context, covered, 1 / shape.getAbsoluteScale().x);
        konva._context.restore();
      }}
    />
  );
}
