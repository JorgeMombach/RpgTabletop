import { HOUSE_SIZE, type House, type HouseModel } from "./house";
import type { LightPoint } from "./light";
import { PROP_DEFAULTS, type MapProp } from "./types";

/**
 * Volumes que tapam a visão (docs/design/nevoa.md, B-77), em casas do grid: a casa de telhado, um ou mais retângulos
 * girados com ela, e o objeto que atrapalha a visão, um círculo. Quem está em cima de um volume não é tapado por ele.
 */

/** Retângulo de uma casa sem giro: centro a partir do centro do lote e meias medidas. */
type HousePart = readonly [x: number, y: number, halfX: number, halfY: number];

const wholeLot = (model: HouseModel): readonly HousePart[] => [[0, 0, HOUSE_SIZE[model].cols / 2, HOUSE_SIZE[model].rows / 2]];

/** O lote de cada formato (não o telhado, que tem uma folga: casas encostadas não deixam fresta). */
const HOUSE_VOLUMES: Record<HouseModel, readonly HousePart[]> = {
  hut: wholeLot("hut"),
  house: wholeLot("house"),
  narrow: wholeLot("narrow"),
  townhouse: wholeLot("townhouse"),
  // o corpo e o anexo; o canto de baixo à esquerda é chão
  lshape: [
    [0, -1.5, 3.5, 1.5],
    [2, 1.5, 1.5, 1.5],
  ],
  // o corpo e as duas alas; entre elas, o pátio da frente é chão
  inn: [
    [0, -0.8, 5, 2.2],
    [-3, 2.2, 2, 0.8],
    [3.15, 2.2, 1.85, 0.8],
  ],
};

export interface HouseVolume {
  col: number;
  row: number;
  cos: number;
  sin: number;
  parts: readonly HousePart[];
  /** Raio em volta do lote, para descartar as de longe. */
  radius: number;
}

export interface CircleVolume {
  col: number;
  row: number;
  radius: number;
}

export interface SightVolumes {
  houses: HouseVolume[];
  circles: CircleVolume[];
}

export const NO_VOLUMES: SightVolumes = { houses: [], circles: [] };

/** O círculo com a área do octógono de raio 1 (o desenho de antes do objeto na conta da visão). */
const OCTAGON_RADIUS = Math.sqrt((2 * Math.SQRT2) / Math.PI);

/** O que tapa a visão entre as casas e os objetos da cena: só os que têm *Atrapalha a visão*. */
export function sightVolumes(houses: House[], props: MapProp[]): SightVolumes {
  return {
    houses: houses
      .filter((house) => house.blocks)
      .map((house) => {
        const angle = (house.rotation * Math.PI) / 180;
        const { cols, rows } = HOUSE_SIZE[house.model];
        return {
          col: house.col,
          row: house.row,
          cos: Math.cos(angle),
          sin: Math.sin(angle),
          parts: HOUSE_VOLUMES[house.model],
          radius: Math.hypot(cols, rows) / 2,
        };
      }),
    circles: props
      .filter((prop) => prop.blocks)
      .map((prop) => ({ col: prop.col, row: prop.row, radius: PROP_DEFAULTS[prop.kind].foot * prop.size * OCTAGON_RADIUS })),
  };
}

/** O ponto está embaixo do telhado, a mais de `margin` casas da beira. */
export function insideHouse(house: HouseVolume, x: number, y: number, margin = 0): boolean {
  const [offsetX, offsetY] = [x - house.col, y - house.row];
  const across = offsetX * house.cos + offsetY * house.sin;
  const down = offsetY * house.cos - offsetX * house.sin;
  return house.parts.some(([partX, partY, halfX, halfY]) => Math.abs(across - partX) <= halfX - margin && Math.abs(down - partY) <= halfY - margin);
}

/** Trecho mínimo dentro do volume para contar: passar rente à beira não tapa. */
const GRAZE = 1e-9;

/** Onde a reta entra e sai de um retângulo, em frações da direção (a última conta: roda demais para criar objetos). */
const slab = { enter: 0, leave: 0 };

/** Corta a reta (origem e direção no eixo da casa) pelo retângulo; `false` se ela não passa por ele. */
function cutPart(originX: number, originY: number, alongX: number, alongY: number, [partX, partY, halfX, halfY]: HousePart): boolean {
  let enter = -Infinity;
  let leave = Infinity;
  if (Math.abs(alongX) < 1e-12) {
    if (Math.abs(partX - originX) >= halfX) return false;
  } else {
    const middle = (partX - originX) / alongX;
    const half = Math.abs(halfX / alongX);
    enter = middle - half;
    leave = middle + half;
  }
  if (Math.abs(alongY) < 1e-12) {
    if (Math.abs(partY - originY) >= halfY) return false;
  } else {
    const middle = (partY - originY) / alongY;
    const half = Math.abs(halfY / alongY);
    enter = Math.max(enter, middle - half);
    leave = Math.min(leave, middle + half);
  }
  slab.enter = enter;
  slab.leave = leave;
  return leave - enter > GRAZE;
}

/** A linha entre os dois pontos atravessa a casa. */
export function crossesHouse(house: HouseVolume, fromX: number, fromY: number, toX: number, toY: number): boolean {
  const originX = (fromX - house.col) * house.cos + (fromY - house.row) * house.sin;
  const originY = (fromY - house.row) * house.cos - (fromX - house.col) * house.sin;
  const alongX = (toX - fromX) * house.cos + (toY - fromY) * house.sin;
  const alongY = (toY - fromY) * house.cos - (toX - fromX) * house.sin;
  for (const part of house.parts) if (cutPart(originX, originY, alongX, alongY, part) && Math.min(slab.leave, 1) - Math.max(slab.enter, 0) > GRAZE) return true;
  return false;
}

/** Distância (direção unitária) até o outro lado da casa, ou `Infinity` se o raio não passa por ela. */
function houseExit(house: HouseVolume, x: number, y: number, dirX: number, dirY: number): number {
  const originX = (x - house.col) * house.cos + (y - house.row) * house.sin;
  const originY = (y - house.row) * house.cos - (x - house.col) * house.sin;
  const alongX = dirX * house.cos + dirY * house.sin;
  const alongY = dirY * house.cos - dirX * house.sin;
  let enter = Infinity;
  let exit = Infinity;
  for (const part of house.parts)
    if (cutPart(originX, originY, alongX, alongY, part) && slab.leave > GRAZE && slab.enter < enter) {
      enter = slab.enter;
      exit = slab.leave;
    }
  // as partes emendadas continuam a primeira (o anexo do L encostado no corpo)
  for (let step = 1; step < house.parts.length; step++)
    for (const part of house.parts) if (cutPart(originX, originY, alongX, alongY, part) && slab.enter <= exit + 1e-6 && slab.leave > exit) exit = slab.leave;
  return exit;
}

/**
 * Até onde vai o raio (direção unitária) da luz ou da névoa: o outro lado da primeira casa, para o telhado aparecer, ou a
 * beira do primeiro objeto; `limit` se nada segura antes. `volumes` já sem os de quem está em cima (`volumesAround`).
 */
export function volumeStop(volumes: SightVolumes, x: number, y: number, dirX: number, dirY: number, limit: number): number {
  let stop = limit;
  for (const house of volumes.houses) {
    // fora do rumo do raio, para trás ou além do que já o segurou: nem faz a conta (são muitos raios)
    const along = (house.col - x) * dirX + (house.row - y) * dirY;
    if (along < -house.radius || along - house.radius > stop) continue;
    if (Math.abs((house.col - x) * dirY - (house.row - y) * dirX) > house.radius) continue;
    stop = Math.min(stop, houseExit(house, x, y, dirX, dirY));
  }
  for (const circle of volumes.circles) {
    const along = (circle.col - x) * dirX + (circle.row - y) * dirY;
    if (along <= 0) continue;
    const away = (circle.col - x) * dirY - (circle.row - y) * dirX;
    const half = circle.radius * circle.radius - away * away;
    if (half > 0) stop = Math.min(stop, along - Math.sqrt(half));
  }
  return stop;
}

/** A linha entre os dois pontos toca o círculo. */
export function crossesCircle(circle: CircleVolume, fromX: number, fromY: number, toX: number, toY: number): boolean {
  const alongX = toX - fromX;
  const alongY = toY - fromY;
  const offsetX = circle.col - fromX;
  const offsetY = circle.row - fromY;
  const nearest = Math.min(1, Math.max(0, (offsetX * alongX + offsetY * alongY) / (alongX * alongX + alongY * alongY)));
  const awayX = offsetX - alongX * nearest;
  const awayY = offsetY - alongY * nearest;
  return awayX * awayX + awayY * awayY < circle.radius * circle.radius;
}

/** Quem está bem na beira (a tocha presa na fachada) está na rua, não em cima do telhado. */
const ON_EDGE = 0.02;

/** Os volumes que podem tapar quem olha de (x, y) até `reach` casas: os de perto, menos os que ele tem embaixo. Lista nova. */
export function volumesAround(volumes: SightVolumes, x: number, y: number, reach: number): SightVolumes {
  const away = ({ col, row }: { col: number; row: number }) => Math.hypot(col - x, row - y);
  return {
    houses: volumes.houses.filter((house) => away(house) <= reach + house.radius + 1 && !insideHouse(house, x, y, ON_EDGE)),
    circles: volumes.circles.filter((circle) => away(circle) <= reach + circle.radius + 1 && away(circle) >= circle.radius),
  };
}

/** Os cantos de cada retângulo da casa no mapa, em volta. */
export function houseQuads(house: HouseVolume): LightPoint[][] {
  return house.parts.map(([partX, partY, halfX, halfY]) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([sideX, sideY]) => {
      const across = partX + sideX * halfX;
      const down = partY + sideY * halfY;
      return { x: house.col + across * house.cos - down * house.sin, y: house.row + across * house.sin + down * house.cos };
    }),
  );
}

/** Pontos em volta da casa, um a cada meia casa e um tico para fora: ver um deles é ver um lado dela. */
export function houseEdge(house: HouseVolume): LightPoint[] {
  const OUTSIDE = 0.03;
  return houseQuads(house).flatMap((quad) =>
    quad.flatMap((start, index) => {
      const end = quad[(index + 1) % quad.length];
      const [alongX, alongY] = [end.x - start.x, end.y - start.y];
      const length = Math.hypot(alongX, alongY);
      const steps = Math.ceil(length * 2);
      return Array.from({ length: steps }, (_, step) => {
        const part = (step + 0.5) / steps;
        // os cantos vêm no sentido do relógio (y para baixo): a direita de quem anda é dentro
        return { x: start.x + alongX * part + (alongY / length) * OUTSIDE, y: start.y + alongY * part - (alongX / length) * OUTSIDE };
      });
    }),
  );
}
