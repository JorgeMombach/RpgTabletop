import type { House, HouseCover, LightPoint, MapConfig } from "@rpg/shared";
import { Group, Layer, Line } from "react-konva";
import { HOUSE_PARTS } from "./houseShapes";

type Grid = Pick<MapConfig, "cellPx" | "offsetX" | "offsetY">;

/** Cor chapada de cada telhado: a água do lado da luz, a outra e o contorno. */
const COVER_COLORS: Record<HouseCover, { lit: string; shaded: string; edge: string }> = {
  clay: { lit: "#a5674a", shaded: "#814a35", edge: "#3b2018" },
  thatch: { lit: "#a48d5f", shaded: "#7d6a46", edge: "#3d331f" },
  slate: { lit: "#6d7681", shaded: "#4f5761", edge: "#23282e" },
  shingle: { lit: "#86694a", shaded: "#644d35", edge: "#2e2217" },
};

/** Uma casa chapada: as duas águas de cada ala e a cumeeira (sem WebGL 2). */
export function HouseFlat({ house, grid, scale, opacity = 1 }: { house: Omit<House, "id">; grid: Grid; scale: number; opacity?: number }) {
  const angle = (house.rotation * Math.PI) / 180;
  const px = ({ x, y }: LightPoint) => [
    grid.offsetX + (house.col + x * Math.cos(angle) - y * Math.sin(angle)) * grid.cellPx,
    grid.offsetY + (house.row + x * Math.sin(angle) + y * Math.cos(angle)) * grid.cellPx,
  ];
  const box = (left: number, top: number, right: number, bottom: number) =>
    [
      { x: left, y: top },
      { x: right, y: top },
      { x: right, y: bottom },
      { x: left, y: bottom },
    ].flatMap(px);
  const { lit, shaded, edge } = COVER_COLORS[house.cover];
  const { wings, chimneys } = HOUSE_PARTS[house.model];
  return (
    <Group opacity={opacity} listening={false}>
      {wings.map(([x, y, halfX, halfY, alongY], index) => (
        <Group key={index}>
          <Line points={box(x - halfX, y - halfY, x + halfX, y + halfY)} closed fill={lit} stroke={edge} strokeWidth={2 / scale} />
          <Line points={alongY ? box(x, y - halfY, x + halfX, y + halfY) : box(x - halfX, y, x + halfX, y + halfY)} closed fill={shaded} />
        </Group>
      ))}
      {chimneys.map(([x, y], index) => (
        <Line key={index} points={box(x - 0.3, y - 0.3, x + 0.3, y + 0.3)} closed fill="#2a1c17" stroke="#8c5a46" strokeWidth={2 / scale} />
      ))}
    </Group>
  );
}

/** Casas de telhado sem WebGL 2: o desenho chapado de cada uma. */
export function HouseLayer({ houses, grid, scale }: { houses: House[]; grid: Grid; scale: number }) {
  return (
    <Layer listening={false}>
      {houses.map((house) => (
        <HouseFlat key={house.id} house={house} grid={grid} scale={scale} />
      ))}
    </Layer>
  );
}
