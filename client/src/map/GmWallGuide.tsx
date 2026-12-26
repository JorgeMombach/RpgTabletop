import { Shape } from "react-konva";
import type { MapConfig, Wall } from "@rpg/shared";

type Grid = Pick<MapConfig, "cellPx" | "offsetX" | "offsetY">;

const HALO = "rgba(12, 9, 14, 0.7)";
const WALL = "rgba(216, 180, 122, 0.4)";
const DOOR = "#e8c48a";
const LOCKED = "#e0636b";

/**
 * Contorno das paredes e portas por cima da névoa, só para o mestre (B-84): cobertas (e à noite), elas quase sumiam, e a
 * saída era desligar a névoa para todos. Traço fino, do mesmo tamanho na tela em qualquer zoom; trancada em vermelho,
 * secreta tracejada.
 */
export function GmWallGuide({ walls, grid, scale }: { walls: readonly Wall[]; grid: Grid; scale: number }) {
  const at = (point: { col: number; row: number }) => ({ x: grid.offsetX + point.col * grid.cellPx, y: grid.offsetY + point.row * grid.cellPx });
  return (
    <Shape
      listening={false}
      sceneFunc={(konva) => {
        const ctx = konva._context;
        const stroke = (list: readonly Wall[], color: string, width: number, dash: number[] = []) => {
          if (list.length === 0) return;
          ctx.beginPath();
          for (const wall of list) {
            const [from, to] = [at(wall.from), at(wall.to)];
            ctx.moveTo(from.x, from.y);
            ctx.lineTo(to.x, to.y);
          }
          ctx.strokeStyle = color;
          ctx.lineWidth = width / scale;
          ctx.setLineDash(dash.map((length) => length / scale));
          ctx.stroke();
        };
        const doors = walls.filter((wall) => wall.door);
        ctx.save();
        ctx.lineCap = "butt";
        stroke(
          walls.filter((wall) => !wall.door),
          WALL,
          1.5,
        );
        stroke(doors, HALO, 6);
        stroke(
          doors.filter(({ door }) => !door?.locked && !door?.secret),
          DOOR,
          3,
        );
        stroke(
          doors.filter(({ door }) => door?.locked && !door.secret),
          LOCKED,
          3,
        );
        stroke(
          doors.filter(({ door }) => door?.secret),
          DOOR,
          3,
          [6, 4],
        );
        ctx.restore();
      }}
    />
  );
}
