import { createNoise } from "../sceneGen/noise";
import { noiseLayer, WORLD_COLS, WORLD_POINTS, type Point } from "./field";

/** Quanta água um rio precisa juntar para aparecer, e o menor comprimento (em pontos) de um rio desenhado. */
const RIVER_MIN_FLOW = 210;
const RIVER_MIN_LENGTH = 16;

export interface RiverPoint extends Point {
  /** Quanta água passa ali: dá a largura do rio. */
  flow: number;
}

/** Da nascente para o fim, que é a foz (`mouth`, um pouco dentro do mar) ou o rio em que deságua. */
export interface GeneratedRiver {
  mouth: boolean;
  points: RiverPoint[];
}

interface Drainage {
  /** Para onde a água de cada ponto escorre (−1 no mar). */
  parent: Int32Array;
  /** Os pontos de terra, do mar para o interior. */
  order: Int32Array;
}

/**
 * Para onde a água escorre: a inundação parte do mar e sobe sempre pelo ponto mais baixo da beira (priority-flood), e
 * cada ponto aponta para o que o alcançou. Assim todo rio desce até o mar, sem poço.
 */
function drain(seed: number, land: Uint8Array, elevation: Float32Array): Drainage {
  const jitter = noiseLayer(seed + 606, { octaves: 1, scale: 0.35 });
  const parent = new Int32Array(WORLD_POINTS).fill(-1);
  const reached = new Uint8Array(WORLD_POINTS);
  const order = new Int32Array(WORLD_POINTS);
  let ordered = 0;
  // Monte binário por (custo, índice): o empate pelo índice deixa a ordem igual em qualquer motor.
  const heap = new Int32Array(WORLD_POINTS + 1);
  const cost = new Float64Array(WORLD_POINTS);
  let waiting = 0;
  const before = (first: number, second: number) => cost[first] < cost[second] || (cost[first] === cost[second] && first < second);
  const push = (item: number) => {
    let slot = ++waiting;
    while (slot > 1 && before(item, heap[slot >> 1])) {
      heap[slot] = heap[slot >> 1];
      slot >>= 1;
    }
    heap[slot] = item;
  };
  const pop = (): number => {
    const lowest = heap[1];
    const last = heap[waiting--];
    let slot = 1;
    while (slot * 2 <= waiting) {
      let child = slot * 2;
      if (child < waiting && before(heap[child + 1], heap[child])) child++;
      if (!before(heap[child], last)) break;
      heap[slot] = heap[child];
      slot = child;
    }
    heap[slot] = last;
    return lowest;
  };
  // os quatro lados e depois as quatro quinas
  const steps = [-1, 1, -WORLD_COLS, WORLD_COLS, -WORLD_COLS - 1, -WORLD_COLS + 1, WORLD_COLS - 1, WORLD_COLS + 1];
  const visit = (from: number, fromSea: boolean) => {
    const column = from % WORLD_COLS;
    // do mar para a terra só pelos lados, para a foz não sair por uma quina
    const directions = fromSea ? 4 : 8;
    for (let direction = 0; direction < directions; direction++) {
      const to = from + steps[direction];
      if (to < 0 || to >= WORLD_POINTS || Math.abs((to % WORLD_COLS) - column) > 1 || reached[to] || !land[to]) continue;
      reached[to] = 1;
      parent[to] = from;
      const own = elevation[to] + 0.09 * jitter[to];
      cost[to] = fromSea ? own : Math.max(own + (direction > 3 ? 0.0004 : 0), cost[from] + 1e-6);
      push(to);
    }
  };
  for (let at = 0; at < WORLD_POINTS; at++) if (!land[at]) visit(at, true);
  while (waiting > 0) {
    const at = pop();
    order[ordered++] = at;
    visit(at, false);
  }
  return { parent, order: order.subarray(0, ordered) };
}

/** Os rios que juntam água bastante, dos maiores para os menores. */
export function traceRivers(seed: number, land: Uint8Array, elevation: Float32Array, moisture: Float32Array): GeneratedRiver[] {
  const { parent, order } = drain(seed, land, elevation);
  const flow = new Float32Array(WORLD_POINTS);
  for (const at of order) flow[at] = 0.25 + moisture[at] * 1.1 + elevation[at] * 0.8;
  for (let index = order.length - 1; index >= 0; index--) {
    const at = order[index];
    if (land[parent[at]]) flow[parent[at]] += flow[at];
  }
  // o afluente mais forte de cada ponto continua o mesmo rio; os outros são rios que terminam ali
  const main = new Int32Array(WORLD_POINTS).fill(-1);
  for (const at of order) {
    const into = parent[at];
    if (flow[at] >= RIVER_MIN_FLOW && land[into] && (main[into] < 0 || flow[at] > flow[main[into]])) main[into] = at;
  }
  const offset = createNoise(seed + 707);
  const pointOf = (at: number): Point => {
    const x = at % WORLD_COLS;
    const y = Math.floor(at / WORLD_COLS);
    return { x: x + 0.5 + (offset(x * 0.31, y * 0.31) - 0.5) * 2.6, y: y + 0.5 + (offset(x * 0.31 + 70, y * 0.31 - 40) - 0.5) * 2.6 };
  };
  const rivers: GeneratedRiver[] = [];
  for (const at of order) {
    if (flow[at] < RIVER_MIN_FLOW) continue;
    const into = parent[at];
    const mouth = !land[into];
    if (!mouth && main[into] === at) continue;
    const path: number[] = [];
    for (let cell = at; cell >= 0; cell = main[cell]) path.push(cell);
    if (path.length < RIVER_MIN_LENGTH) continue;
    // um ponto a cada 3; quem lê o mundo arredonda as quinas
    const points: RiverPoint[] = [];
    for (let index = path.length - 1; index >= 0; index -= 3) points.push({ ...pointOf(path[index]), flow: flow[path[index]] });
    const end = pointOf(into);
    const reach = mouth ? 1.2 : 0;
    const alongX = (into % WORLD_COLS) - (at % WORLD_COLS);
    const alongY = Math.floor(into / WORLD_COLS) - Math.floor(at / WORLD_COLS);
    points.push({ x: end.x + alongX * reach, y: end.y + alongY * reach, flow: flow[at] });
    rivers.push({ mouth, points });
  }
  return rivers.sort((first, second) => riverFlow(second) - riverFlow(first) || first.points[0].x - second.points[0].x);
}

/** Água no fim do rio. */
export function riverFlow({ points }: GeneratedRiver): number {
  return points[points.length - 1].flow;
}
