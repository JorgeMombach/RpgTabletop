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

/** O ponto está embaixo do telhado. */
export function insideHouse(house: HouseVolume, x: number, y: number): boolean {
  const [offsetX, offsetY] = [x - house.col, y - house.row];
  const across = offsetX * house.cos + offsetY * house.sin;
  const down = offsetY * house.cos - offsetX * house.sin;
  return house.parts.some(([partX, partY, halfX, halfY]) => Math.abs(across - partX) <= halfX && Math.abs(down - partY) <= halfY);
}

/** Trecho mínimo (fração da linha) dentro do volume para contar: passar rente à beira não tapa. */
const GRAZE = 1e-9;

/** A linha entre os dois pontos atravessa a casa. */
export function crossesHouse(house: HouseVolume, fromX: number, fromY: number, toX: number, toY: number): boolean {
  // no eixo da casa (sem criar objetos: roda para cada casa do grid à vista)
  const originX = (fromX - house.col) * house.cos + (fromY - house.row) * house.sin;
  const originY = (fromY - house.row) * house.cos - (fromX - house.col) * house.sin;
  const alongX = (toX - fromX) * house.cos + (toY - fromY) * house.sin;
  const alongY = (toY - fromY) * house.cos - (toX - fromX) * house.sin;
  for (const [partX, partY, halfX, halfY] of house.parts) {
    let enter = 0;
    let leave = 1;
    if (Math.abs(alongX) < 1e-12) {
      if (Math.abs(partX - originX) >= halfX) continue;
    } else {
      const middle = (partX - originX) / alongX;
      const half = Math.abs(halfX / alongX);
      enter = Math.max(enter, middle - half);
      leave = Math.min(leave, middle + half);
    }
    if (Math.abs(alongY) < 1e-12) {
      if (Math.abs(partY - originY) >= halfY) continue;
    } else {
      const middle = (partY - originY) / alongY;
      const half = Math.abs(halfY / alongY);
      enter = Math.max(enter, middle - half);
      leave = Math.min(leave, middle + half);
    }
    if (leave - enter > GRAZE) return true;
  }
  return false;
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

/** Os volumes que podem tapar quem olha de (x, y) até `reach` casas: os de perto, menos os que ele tem embaixo. Lista nova. */
export function volumesAround(volumes: SightVolumes, x: number, y: number, reach: number): SightVolumes {
  const away = ({ col, row }: { col: number; row: number }) => Math.hypot(col - x, row - y);
  return {
    houses: volumes.houses.filter((house) => away(house) <= reach + house.radius + 1 && !insideHouse(house, x, y)),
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
