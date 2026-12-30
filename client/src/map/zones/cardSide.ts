// De que lado do mapa abre o cartão da zona (B-98): sem tapar a própria zona. Só as contas; quem mede a tela é `useCardSide.ts`.
import { geometryOf, type MapConfig, type Stair } from "@rpg/shared";
import type { MapView } from "../viewTracker";
import { cellsOfFlat } from "./zoneCells";

export type CardSide = "left" | "right";

/** Em pixels da tela, a partir do canto do mapa. */
export interface ScreenBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface CardSize {
  top: number;
  width: number;
  height: number;
  /** Distância da borda do mapa em cada lado (à esquerda pode haver a barra de construção). */
  leftGap: number;
  rightGap: number;
}

const touches = (one: ScreenBox, other: ScreenBox) => one.left < other.right && other.left < one.right && one.top < other.bottom && other.top < one.bottom;

/**
 * O lado de sempre, a não ser que do outro tape menos. Tapar outro cartão é pior que tapar a zona; no mapa
 * estreito, em que os dois não cabem lado a lado, vale o lado em que se cobrem menos.
 */
export function sideOfCard(home: CardSide, map: { width: number }, card: CardSize, zones: readonly ScreenBox[], otherCards: readonly ScreenBox[]): CardSide {
  const covered = (side: CardSide) => {
    const left = side === "left" ? card.leftGap : map.width - card.rightGap - card.width;
    const box = { left, top: card.top, right: left + card.width, bottom: card.top + card.height };
    const under = (boxes: readonly ScreenBox[]) =>
      boxes.filter((other) => touches(box, other)).reduce((total, other) => total + Math.min(box.right, other.right) - Math.max(box.left, other.left), 0);
    return { cards: under(otherCards), zone: under(zones) };
  };
  const away = home === "left" ? "right" : "left";
  const here = covered(home);
  const there = covered(away);
  return (there.cards - here.cards || there.zone - here.zone) < 0 ? away : home;
}

type GridOnMap = Pick<MapConfig, "grid" | "cellPx" | "offsetX" | "offsetY">;

/** A caixa em volta das casas da zona, na tela. */
export function boxOfZone(flat: readonly number[], grid: GridOnMap, view: MapView): ScreenBox {
  const { polygon } = geometryOf(grid.grid);
  return boxOfPoints(
    cellsOfFlat(flat).flatMap((cell) => polygon(cell)),
    grid,
    view,
  );
}

/** A caixa em volta de uma escada, na tela (B-104): a linha dela com a largura para os dois lados. */
export function boxOfStair({ points, width }: Pick<Stair, "points" | "width">, grid: GridOnMap, view: MapView): ScreenBox {
  // No caracol, a largura é o diâmetro: a caixa sai um pouco maior que o desenho.
  const corners = points.flatMap(({ x, y }) => [
    { x: x - width / 2, y: y - width / 2 },
    { x: x + width / 2, y: y + width / 2 },
  ]);
  return boxOfPoints(corners, grid, view);
}

function boxOfPoints(corners: readonly { x: number; y: number }[], grid: GridOnMap, view: MapView): ScreenBox {
  const across = corners.map(({ x }) => view.x + (grid.offsetX + x * grid.cellPx) * view.scale);
  const down = corners.map(({ y }) => view.y + (grid.offsetY + y * grid.cellPx) * view.scale);
  const least = (values: number[]) => values.reduce((low, value) => Math.min(low, value), Infinity);
  const most = (values: number[]) => values.reduce((high, value) => Math.max(high, value), -Infinity);
  return { left: least(across), top: least(down), right: most(across), bottom: most(down) };
}
