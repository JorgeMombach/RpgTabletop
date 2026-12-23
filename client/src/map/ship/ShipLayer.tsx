import { shipHalfWidth, shipHull, shipOutline, type LightPoint, type MapConfig, type Ship } from "@rpg/shared";
import { Circle, Group, Layer, Line } from "react-konva";

const DECK_COLOR = "#a08a66";
const PLANK_COLOR = "#6b563a";
const RAIL_COLOR = "#3f2a18";
const MAST_COLOR = "#5a4128";
/** Lugar dos mastros no comprimento (casas do centro; proa em +), como no desenho da placa (`mastX`). */
const MASTS = { schooner: { large: [2.5, -1.5], small: [1.5, -1] }, galleon: { large: [7.5, 0.5, -5.5], small: [] } } as const;

/** Um ponto do navio (ao comprido e de través, em casas) em pixels do mapa. */
function shipPoint(ship: Omit<Ship, "id">, along: number, across: number): LightPoint {
  const angle = (ship.rotation * Math.PI) / 180;
  return { x: ship.col + along * Math.cos(angle) - across * Math.sin(angle), y: ship.row + along * Math.sin(angle) + across * Math.cos(angle) };
}

type Grid = Pick<MapConfig, "cellPx" | "offsetX" | "offsetY">;

/** Um navio chapado: o convés, as tábuas riscadas, os mastros e as retrancas (também na prévia da ferramenta). */
export function ShipFlat({ ship, grid, scale, opacity = 1 }: { ship: Omit<Ship, "id">; grid: Grid; scale: number; opacity?: number }) {
  const px = (point: LightPoint) => [grid.offsetX + point.x * grid.cellPx, grid.offsetY + point.y * grid.cellPx];
  const { length, rows } = shipHull(ship);
  const planks = Array.from({ length: rows * 2 + 1 }, (_, index) => (index - rows) / 2);
  // até onde a tábua a `across` do meio cabe no casco, da popa para a proa
  const reach = (across: number) => {
    let along = length / 2;
    while (along > 0 && shipHalfWidth(ship, along) < Math.abs(across) + 0.1) along -= 0.25;
    return along;
  };
  return (
    <Group opacity={opacity} listening={false}>
      <Line points={shipOutline(ship).flatMap(px)} closed fill={DECK_COLOR} stroke={RAIL_COLOR} strokeWidth={3 / scale} />
      {planks.map((across) => (
        <Line
          key={across}
          points={[...px(shipPoint(ship, 0.2 - length / 2, across)), ...px(shipPoint(ship, reach(across), across))]}
          stroke={PLANK_COLOR}
          strokeWidth={1 / scale}
        />
      ))}
      {ship.rigging &&
        MASTS[ship.kind][ship.size].map((mast) => {
          const [x, y] = px(shipPoint(ship, mast, 0));
          return (
            <Group key={mast}>
              <Line points={[x, y, ...px(shipPoint(ship, mast - length * 0.25, 0))]} stroke={MAST_COLOR} strokeWidth={grid.cellPx * 0.12} lineCap="round" />
              <Circle x={x} y={y} radius={grid.cellPx * 0.16} fill={MAST_COLOR} stroke={RAIL_COLOR} strokeWidth={1 / scale} />
            </Group>
          );
        })}
    </Group>
  );
}

/** Navios sem WebGL 2 (docs/design/navio.md): o desenho chapado de cada um. */
export function ShipLayer({ ships, grid, scale }: { ships: Ship[]; grid: Grid; scale: number }) {
  return (
    <Layer listening={false}>
      {ships.map((ship) => (
        <ShipFlat key={ship.id} ship={ship} grid={grid} scale={scale} />
      ))}
    </Layer>
  );
}
