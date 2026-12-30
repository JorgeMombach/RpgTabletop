import { canPass } from "./fog";
import { freeSpotNear, geometryOf } from "./gridGeometry";
import type { GridKind, GridPos, Size, Wall } from "./types";

/** Casas olhadas a partir da saída: dá um salão de 20 × 20, e a conta não pesa com o limite de paredes. */
const MAX_REACHED = 400;

const keyOf = ({ col, row }: GridPos) => `${col},${row}`;

/** As casas a que se chega de `start` sem atravessar parede, cerca, janela nem porta fechada, as mais perto primeiro. */
function reachedFrom(start: GridPos, walls: Wall[], kind: GridKind | undefined): Set<string> {
  const solid = walls.filter(({ door }) => !door?.open);
  const reached = new Set([keyOf(start)]);
  const queue = [start];
  for (let index = 0; index < queue.length && reached.size < MAX_REACHED; index++) {
    const cell = queue[index];
    for (const next of geometryOf(kind).neighbors(cell)) {
      if (reached.has(keyOf(next)) || !canPass(cell, next, solid, kind)) continue;
      reached.add(keyOf(next));
      queue.push(next);
    }
  }
  return reached;
}

/**
 * A casa livre mais perto de `start` do mesmo lado das paredes (B-105): num corredor cheio, a mais perto em linha reta
 * podia ser dentro da rocha. Sem lugar deste lado, vale a mais perto de todas, como antes. `accepts`
 * recusa lugares por outro motivo (moldura).
 */
export function freeSpotThisSide(
  start: GridPos,
  occupied: GridPos[],
  size: Size | undefined,
  kind: GridKind | undefined,
  walls: Wall[],
  accepts?: (pos: GridPos) => boolean,
): GridPos {
  if (walls.length === 0) return freeSpotNear(start, occupied, size, kind, undefined, accepts);
  const reached = reachedFrom(start, walls, kind);
  let found = false;
  const spot = freeSpotNear(start, occupied, size, kind, undefined, (candidate) => {
    const inside =
      geometryOf(kind)
        .footprint(candidate, size)
        .every((cell) => reached.has(keyOf(cell))) &&
      (accepts?.(candidate) ?? true);
    found ||= inside;
    return inside;
  });
  return found ? spot : freeSpotNear(start, occupied, size, kind, undefined, accepts);
}
