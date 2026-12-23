import type { Stair } from "../stair";
import type { GridPos, MapTorch, Wall } from "../types";
import { touchesWall } from "../wallClearance";
import { roundToCent } from "./placement";

/**
 * Entrada das cenas fechadas (pedido do dono, 2026-12-16): pelo lado, um corredor que chega na moldura (o mapa
 * "continua para fora"); por cima, uma escada que sobe, num canto de uma sala longe da área de luta.
 */

/** Uma sala ou cômodo em casas: canto de cima à esquerda, largura e altura. */
export interface RoomRect {
  col: number;
  row: number;
  width: number;
  height: number;
}

/**
 * As casas de um corredor reto de `width` casas, do meio de um lado de uma sala até a moldura: o mais curto que não
 * passa por outra sala nem encosta nela. `isFree` diz se a casa pode virar corredor (rocha ou corredor, não sala).
 * Sem caminho livre, `null`. Não sorteia: a mesma planta dá a mesma entrada.
 */
export function sideEntranceCells(
  rooms: readonly RoomRect[],
  isFree: (col: number, row: number) => boolean,
  cols: number,
  rows: number,
  width: number,
): GridPos[] | null {
  const candidates: { length: number; cells: GridPos[] }[] = [];
  for (const room of rooms) {
    const across = (span: number, start: number) => start + Math.floor((span - width) / 2);
    const firstCol = across(room.width, room.col);
    const firstRow = across(room.height, room.row);
    // Cada lado: a faixa do corredor (de quem encosta na sala até a moldura) e as casas de cada lado dela.
    const sides = [
      { length: room.row, cellAt: (step: number, offset: number) => ({ col: firstCol + offset, row: room.row - 1 - step }) },
      { length: rows - room.row - room.height, cellAt: (step: number, offset: number) => ({ col: firstCol + offset, row: room.row + room.height + step }) },
      { length: room.col, cellAt: (step: number, offset: number) => ({ col: room.col - 1 - step, row: firstRow + offset }) },
      { length: cols - room.col - room.width, cellAt: (step: number, offset: number) => ({ col: room.col + room.width + step, row: firstRow + offset }) },
    ];
    for (const side of sides) {
      if (side.length <= 0) continue;
      const cells: GridPos[] = [];
      let clear = true;
      for (let step = 0; step < side.length && clear; step++)
        for (let offset = -1; offset <= width && clear; offset++) {
          const cell = side.cellAt(step, offset);
          const flank = offset < 0 || offset >= width;
          // A casa ao lado da faixa pode ser fora da moldura (é rocha); dentro, não pode ser sala.
          if (flank && (cell.col < 0 || cell.row < 0 || cell.col >= cols || cell.row >= rows)) continue;
          if (!isFree(cell.col, cell.row)) clear = false;
          else if (!flank) cells.push(cell);
        }
      if (clear) candidates.push({ length: side.length, cells });
    }
  }
  if (candidates.length === 0) return null;
  // O mais curto; no empate, o primeiro (salas na ordem da planta, lados em cima, embaixo, esquerda, direita).
  return candidates.reduce((best, candidate) => (candidate.length < best.length ? candidate : best)).cells;
}

/** Diâmetro da escada caracol da entrada, em casas. */
const STAIR_WIDTH = 2;
/** Folga da escada até uma porta e até uma luz, além do raio. */
const DOOR_GAP = 0.6;
const LIGHT_GAP = 0.3;
/** Distância do centro da escada às duas paredes do canto. */
const CORNER_INSET = STAIR_WIDTH / 2 + 0.15;

/**
 * Escada caracol de pedra que sobe (a entrada por cima), num canto de uma das salas, tentando primeiro a mais longe
 * de `from` (a área de luta): longe de parede, porta e luz. Sem lugar em nenhuma sala, `null`.
 */
export function stairsUpInCorner(
  rooms: readonly RoomRect[],
  from: GridPos,
  walls: readonly Wall[],
  torches: readonly Omit<MapTorch, "id">[],
): Omit<Stair, "id"> | null {
  const radius = STAIR_WIDTH / 2;
  const solid = walls.map((wall) => ({ id: wall.id, from: wall.from, to: wall.to }));
  const doors = walls.filter((wall) => wall.door).map((wall) => ({ id: wall.id, from: wall.from, to: wall.to }));
  const distanceFromStart = (room: RoomRect) => Math.abs(room.col + room.width / 2 - from.col) + Math.abs(room.row + room.height / 2 - from.row);
  const ordered = rooms
    .map((room, index) => ({ room, index }))
    .sort((first, second) => distanceFromStart(second.room) - distanceFromStart(first.room) || first.index - second.index);
  for (const { room } of ordered) {
    if (room.width < STAIR_WIDTH + 1 || room.height < STAIR_WIDTH + 1) continue;
    const corners = [
      { x: room.col + CORNER_INSET, y: room.row + CORNER_INSET },
      { x: room.col + room.width - CORNER_INSET, y: room.row + CORNER_INSET },
      { x: room.col + CORNER_INSET, y: room.row + room.height - CORNER_INSET },
      { x: room.col + room.width - CORNER_INSET, y: room.row + room.height - CORNER_INSET },
    ];
    for (const corner of corners) {
      const center = { x: roundToCent(corner.x), y: roundToCent(corner.y) };
      if (touchesWall(center, radius, solid)) continue;
      if (touchesWall(center, radius + DOOR_GAP, doors)) continue;
      const lightRoom = radius + LIGHT_GAP;
      if (torches.some((torch) => (torch.col - center.x) * (torch.col - center.x) + (torch.row - center.y) * (torch.row - center.y) < lightRoom * lightRoom))
        continue;
      // O primeiro degrau olha para o meio da sala.
      const towardMiddle = { x: center.x < room.col + room.width / 2 ? 1 : -1, y: 0 };
      return {
        shape: "spiral",
        points: [center, { x: roundToCent(center.x + towardMiddle.x * radius), y: center.y }],
        width: STAIR_WIDTH,
        material: "stone",
        exit: "up",
      };
    }
  }
  return null;
}
