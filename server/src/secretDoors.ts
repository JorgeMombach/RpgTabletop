import type { GridPos, Wall } from "@rpg/shared";

/** Distância (casas) até onde uma parede conta como alinhada ou encostada na porta (a mesma folga do corte sob ela). */
const TOUCH = 0.05;

/**
 * Paredes como os jogadores as conhecem (B-84): a porta secreta vira parede comum, emendada com as vizinhas do mesmo
 * alinhamento. Pôr a porta corta a parede embaixo dela; sem a emenda, o corte entregaria o lugar. Vale a porta aberta
 * também: ela só existe para eles depois que o mestre revela.
 */
export function disguiseSecretDoors(walls: Wall[]): Wall[] {
  const pending = walls.filter((wall) => wall.door?.secret);
  if (pending.length === 0) return walls;
  let known = walls.filter((wall) => !wall.door?.secret);
  while (pending.length > 0) {
    // Primeiro as que encostam numa parede: ela dá o desenho e a espessura (duas secretas seguidas).
    const next = Math.max(
      0,
      pending.findIndex((door) => known.some((wall) => touches(door, wall))),
    );
    const [door] = pending.splice(next, 1);
    known = blend(door, known);
  }
  return known;
}

/** Troca a porta por parede: estica a vizinha alinhada até cobrir o vão e o outro lado, se ele tem o mesmo desenho. */
function blend(door: Wall, walls: Wall[]): Wall[] {
  const neighbors = walls.filter((wall) => touches(door, wall));
  const [first] = neighbors;
  if (!first) {
    const { door: _door, ...plain } = door;
    return [...walls, plain];
  }
  const joined = neighbors.filter((wall) => wall.style === first.style && wall.thickness === first.thickness);
  const along = positionAlong(first);
  const ends = [door, ...joined].flatMap((wall) => [wall.from, wall.to]).sort((one, other) => along(one) - along(other));
  const whole: Wall = { ...first, from: ends[0], to: ends[ends.length - 1] };
  return walls.flatMap((wall) => (wall === first ? [whole] : joined.includes(wall) ? [] : [wall]));
}

/** Parede comum no alinhamento da porta que encosta nela ou passa por baixo. */
function touches(door: Wall, wall: Wall): boolean {
  if (wall.door || wall.window) return false;
  const along = positionAlong(door);
  const width = along(door.to);
  const alignment = { x: (door.to.col - door.from.col) / width, y: (door.to.row - door.from.row) / width };
  const offset = (point: GridPos) => Math.abs((point.col - door.from.col) * alignment.y - (point.row - door.from.row) * alignment.x);
  if (offset(wall.from) > TOUCH || offset(wall.to) > TOUCH) return false;
  const [low, high] = [along(wall.from), along(wall.to)].sort((one, other) => one - other);
  return low <= width + TOUCH && high >= -TOUCH;
}

/** Posição de um ponto ao longo da parede, em casas a partir do começo dela. */
function positionAlong({ from, to }: Wall): (point: GridPos) => number {
  const length = Math.hypot(to.col - from.col, to.row - from.row);
  return (point) => ((point.col - from.col) * (to.col - from.col) + (point.row - from.row) * (to.row - from.row)) / length;
}
