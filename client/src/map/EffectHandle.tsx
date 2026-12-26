import { Circle, Group, Line } from "react-konva";
import type Konva from "konva";
import { areaAnchor, effectMovable, type MapConfig, type MapEffect } from "@rpg/shared";
import { act } from "../actions";
import { useApp } from "../store";
import { areaPolygon } from "./AreaShape";
import { useEffectDrag } from "./dragFollow";
import { effectContains, useEffectTip } from "./EffectTip";
import type { Point } from "./geometry";

type Grid = Pick<MapConfig, "cellPx" | "offsetX" | "offsetY" | "feetPerCell" | "grid">;

/** Raio da alça e da área de toque, em pixels da tela (o dedo precisa de ~44 px). */
const HANDLE_PX = 13;
const TOUCH_PX = 22;

/** Meio da forma em pixels do mapa: o centro do círculo; no cone, na linha e no cubo, a média dos cantos (fica dentro). */
export function effectMiddle(effect: MapEffect, grid: Grid): Point {
  const { area } = effect;
  if (area.kind === "sphere" || area.kind === "cylinder")
    return { x: grid.offsetX + area.origin.col * grid.cellPx, y: grid.offsetY + area.origin.row * grid.cellPx };
  const points = areaPolygon(area, grid);
  const corners = points.length / 2;
  let [x, y] = [0, 0];
  for (let index = 0; index < corners; index++) {
    x += points[index * 2];
    y += points[index * 2 + 1];
  }
  return { x: x / corners, y: y / corners };
}

/** Distância da alça à beirada da tela quando o meio do efeito está fora dela, em pixels da tela. */
const EDGE_PX = 48;

/** Onde fica a alça: no meio do efeito ou, se ele está fora da tela (B-84), no ponto do efeito mais perto dele à vista. */
function handleSpot(effect: MapEffect, grid: Grid, view: { x: number; y: number; scale: number }, size: { width: number; height: number }): Point {
  const middle = effectMiddle(effect, grid);
  const inside = (value: number, start: number, length: number) =>
    Math.min((length - EDGE_PX - start) / view.scale, Math.max((EDGE_PX - start) / view.scale, value));
  const near = { x: inside(middle.x, view.x, size.width), y: inside(middle.y, view.y, size.height) };
  return effectContains(effect, grid, near) ? near : middle;
}

/**
 * Alça para arrastar um efeito (B-60): aparece no meio do efeito sob o mouse (no celular, o tocado), só nos que a pessoa
 * pode mexer e que se movem. Arrastar leva o desenho junto (sem refazer a forma) e, ao soltar, manda a origem nova;
 * `snap` (Shift) prende na meia casa ou no centro e vértice do hex, como ao pôr. Fica na camada dos tokens, por baixo
 * deles: token em cima da alça continua sendo arrastado primeiro. Com a mira ligada (B-30) some: o clique no efeito mira.
 */
export function EffectHandle({
  effects,
  grid,
  view,
  size,
  canEdit,
  snap,
}: {
  effects: MapEffect[];
  grid: Grid;
  view: { x: number; y: number; scale: number };
  size: { width: number; height: number };
  canEdit: (effect: MapEffect) => boolean;
  snap: boolean;
}) {
  const hoveredId = useEffectTip((tip) => tip.id);
  const draggedId = useEffectDrag((drag) => drag.id);
  const aiming = useApp((app) => app.aiming);
  const id = draggedId ?? hoveredId;
  const effect = id && !aiming ? effects.find((candidate) => candidate.id === id) : undefined;
  if (!effect || !effectMovable(effect) || !canEdit(effect)) return null;
  const effectId = effect.id;
  const middle = handleSpot(effect, grid, view, size);
  const k = 1 / view.scale;
  const { origin } = effect.area;

  /** Origem nova (casas) para a alça em `at`; com `snap`, presa como ao pôr. */
  function originAt(at: Point, held: boolean): { col: number; row: number } {
    const col = origin.col + (at.x - middle.x) / grid.cellPx;
    const row = origin.row + (at.y - middle.y) / grid.cellPx;
    if (!held) return { col: Math.round(col * 100) / 100, row: Math.round(row * 100) / 100 };
    const anchor = areaAnchor({ x: col, y: row }, grid.grid);
    return { col: anchor.x, row: anchor.y };
  }

  function follow(event: Konva.KonvaEventObject<DragEvent>) {
    const node = event.target;
    const next = originAt({ x: node.x(), y: node.y() }, event.evt.shiftKey || snap);
    const [dx, dy] = [(next.col - origin.col) * grid.cellPx, (next.row - origin.row) * grid.cellPx];
    // A alça cai junto com o encaixe: o que se vê é onde o efeito vai ficar.
    node.position({ x: middle.x + dx, y: middle.y + dy });
    useEffectDrag.setState({ id: effectId, dx, dy });
    return next;
  }

  function setCursor(event: Konva.KonvaEventObject<MouseEvent>, cursor: string) {
    const container = event.target.getStage()?.container();
    if (container) container.style.cursor = cursor;
  }

  return (
    <Group
      key={effectId}
      x={middle.x}
      y={middle.y}
      draggable
      name="effect-handle"
      onMouseEnter={(event) => setCursor(event, "grab")}
      onMouseLeave={(event) => setCursor(event, "")}
      onDragStart={(event) => {
        // A visão não anda junto (o palco também é arrastável).
        event.cancelBubble = true;
        useEffectDrag.setState({ id: effectId, dx: 0, dy: 0 });
      }}
      onDragMove={(event) => {
        event.cancelBubble = true;
        follow(event);
      }}
      onDragEnd={(event) => {
        event.cancelBubble = true;
        const next = follow(event);
        const moved = next.col !== origin.col || next.row !== origin.row;
        const done = () => useEffectDrag.setState({ id: null, dx: 0, dy: 0 });
        if (!moved) return done();
        void act("effect:move", { id: effectId, origin: next }).then(done);
      }}
    >
      {/* área de toque maior que o desenho */}
      <Circle radius={TOUCH_PX * k} fill="rgba(0,0,0,0)" />
      <Circle
        radius={HANDLE_PX * k}
        fill="#1c1612"
        opacity={0.85}
        stroke="#d8b47a"
        strokeWidth={2 * k}
        shadowColor="#000000"
        shadowBlur={6 * k}
        shadowOpacity={0.6}
        listening={false}
      />
      {/* setas para os quatro lados (o "mover" do app) */}
      <Line points={[-7 * k, 0, 7 * k, 0]} stroke="#d8b47a" strokeWidth={1.6 * k} lineCap="round" listening={false} />
      <Line points={[0, -7 * k, 0, 7 * k]} stroke="#d8b47a" strokeWidth={1.6 * k} lineCap="round" listening={false} />
      <Line
        points={[-4.5 * k, -2.5 * k, -7 * k, 0, -4.5 * k, 2.5 * k]}
        stroke="#d8b47a"
        strokeWidth={1.6 * k}
        lineCap="round"
        lineJoin="round"
        listening={false}
      />
      <Line
        points={[4.5 * k, -2.5 * k, 7 * k, 0, 4.5 * k, 2.5 * k]}
        stroke="#d8b47a"
        strokeWidth={1.6 * k}
        lineCap="round"
        lineJoin="round"
        listening={false}
      />
      <Line
        points={[-2.5 * k, -4.5 * k, 0, -7 * k, 2.5 * k, -4.5 * k]}
        stroke="#d8b47a"
        strokeWidth={1.6 * k}
        lineCap="round"
        lineJoin="round"
        listening={false}
      />
      <Line
        points={[-2.5 * k, 4.5 * k, 0, 7 * k, 2.5 * k, 4.5 * k]}
        stroke="#d8b47a"
        strokeWidth={1.6 * k}
        lineCap="round"
        lineJoin="round"
        listening={false}
      />
    </Group>
  );
}
