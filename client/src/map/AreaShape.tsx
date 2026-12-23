import { Circle, Group, Line, Text } from "react-konva";
import { areaAnchor, areaPolygonCells, type Area, type AreaKind, type MapConfig } from "@rpg/shared";
import { t, type MessageKey } from "../i18n";
import { toCellUnits, type Point } from "./geometry";

export const AREA_LABEL: Record<AreaKind, MessageKey> = {
  cone: "area.cone",
  sphere: "area.sphere",
  cylinder: "area.cylinder",
  line: "area.line",
  cube: "area.cube",
};

/** O que o número em pés mede em cada forma. */
export const AREA_MEASURE: Record<AreaKind, MessageKey> = {
  cone: "area.length",
  sphere: "area.radius",
  cylinder: "area.radius",
  line: "area.lineLength",
  cube: "area.side",
};

type Grid = Pick<MapConfig, "cellPx" | "offsetX" | "offsetY" | "feetPerCell" | "grid">;

/**
 * Ponto do mundo para a origem da área, em casas. Livre (B-60), em centésimos como o servidor guarda; `snap` (Shift)
 * prende como antes: no quadrado, na meia casa (centro, canto ou meio do lado); no hex (Passo 16), no centro ou num vértice.
 */
export function areaOrigin(p: Point, g: Grid, snap: boolean): { col: number; row: number } {
  const cell = toCellUnits(p, g);
  if (!snap) return { col: Math.round(cell.x * 100) / 100, row: Math.round(cell.y * 100) / 100 };
  const anchor = areaAnchor(cell, g.grid);
  return { col: anchor.x, row: anchor.y };
}

function originPoint(a: Area, g: Grid): Point {
  return { x: g.offsetX + a.origin.col * g.cellPx, y: g.offsetY + a.origin.row * g.cellPx };
}

/**
 * Contorno da forma em pixels do mapa, seguindo o 5e: cone com a largura igual à distância da
 * origem; linha de 5 ft de largura; cubo com a origem no meio de uma face. Esfera/cilindro = círculo.
 */
export function areaPolygon(a: Area, g: Grid): number[] {
  // a conta em casas fica em effectLayout (sem DOM, testada); aqui só vira pixel do mapa
  return areaPolygonCells(a, g.feetPerCell).map((value, index) => (index % 2 === 0 ? g.offsetX + value * g.cellPx : g.offsetY + value * g.cellPx));
}

/**
 * A área como no mapa. `preview` (a mira ao passar o mouse, B-12): contorno sempre tracejado e o grupo inteiro com a
 * `opacity` pedida, para não ser confundida com a área posta.
 */
export function AreaShape({
  area,
  grid,
  scale,
  label,
  color,
  preview = false,
  opacity = 1,
}: {
  area: Area;
  grid: Grid;
  scale: number;
  label?: string;
  color: string;
  preview?: boolean;
  opacity?: number;
}) {
  const o = originPoint(area, grid);
  const round = area.kind === "sphere" || area.kind === "cylinder";
  const radius = (area.feet / grid.feetPerCell) * grid.cellPx;
  const fs = 14 / scale;
  const style = {
    fill: `${color}33`,
    stroke: color,
    strokeWidth: 2 / scale,
    // Cilindro tracejado para diferenciar da esfera (vista de cima é o mesmo círculo); a prévia, sempre.
    dash: area.kind === "cylinder" || preview ? [10 / scale, 6 / scale] : undefined,
  };
  const text = `${t(AREA_LABEL[area.kind])} ${area.feet} ft${label ? ` (${label})` : ""}`;

  return (
    <Group listening={false} opacity={opacity}>
      {round ? <Circle x={o.x} y={o.y} radius={radius} {...style} /> : <Line points={areaPolygon(area, grid)} closed {...style} />}
      <Circle x={o.x} y={o.y} radius={4 / scale} fill={color} />
      <Text
        x={o.x + 8 / scale}
        y={o.y - fs * 1.6}
        text={text}
        fontSize={fs}
        fontStyle="bold"
        fill="#ffffff"
        stroke="#000000"
        strokeWidth={3 / scale}
        fillAfterStrokeEnabled
      />
    </Group>
  );
}
