import {
  bridgeLength,
  createRandom,
  houseAt,
  houseCorners,
  isWaterTerrain,
  LIMITS,
  PROP_DEFAULTS,
  propClearance,
  shipAt,
  snapBridgeEnd,
  snapHouse,
  snapSconce,
  TERRAIN_FINE,
  TERRAINS,
  touchesWall,
  type BridgeKind,
  type BridgeWidth,
  type ChestStyle,
  type House,
  type HouseCover,
  type HouseModel,
  type MapProp,
  type MapTorchColor,
  type MapTorchStyle,
  type PropKind,
  type ShipKind,
  type ShipSize,
  type StairExit,
  type StairMaterial,
  type StairShape,
  type StoredScene,
  type TerrainId,
} from "@rpg/shared";
import { ActionError } from "../validate";
import { moveOpening } from "./building";
import type { SceneDraft } from "./draft";
import { sampleGround, sceneArea } from "./ground";
import { refuse } from "./refuse";
import { insideShape, segmentDistance, shapeField, type ShapeInput, type ShapePoint } from "./shapes";

/** Peças que a IA põe, move e espalha (B-69): objetos, casas de telhado, luzes, pontes, escadas, navios e baús. */

const cent = (value: number) => Math.round(value * 100) / 100;
const placeText = (col: number, row: number) => `(${cent(col)}, ${cent(row)})`;

export interface PropInput {
  kind: PropKind;
  col: number;
  row: number;
  size?: number;
  rotation?: number;
}
export interface HouseInput {
  model: HouseModel;
  cover?: HouseCover;
  col: number;
  row: number;
  rotation?: number;
}
export interface LightInput {
  style: MapTorchStyle;
  color?: MapTorchColor;
  col: number;
  row: number;
}
export interface BridgeInput {
  kind?: BridgeKind;
  from: ShapePoint;
  to: ShapePoint;
  width?: number;
}
export interface StairInput {
  shape?: StairShape;
  /** Do pé ao topo; no caracol, o centro e um ponto da borda, onde começa. */
  points: ShapePoint[];
  width?: number;
  material?: StairMaterial;
  exit?: StairExit;
}
export interface ShipInput {
  kind: ShipKind;
  size?: ShipSize;
  col: number;
  row: number;
  rotation?: number;
  rigging?: boolean;
}
/** Baú vazio numa casa: o que vai dentro é do mestre. */
export interface ChestInput {
  style: ChestStyle;
  col: number;
  row: number;
  name?: string;
  locked?: boolean;
  hidden?: boolean;
}
export interface MoveInput {
  id: string;
  col?: number;
  row?: number;
  /** Quantas casas andar: [colunas, linhas]. */
  by?: readonly number[];
  rotation?: number;
  size?: number;
}
export interface PlaceInput {
  props?: PropInput[];
  houses?: HouseInput[];
  lights?: LightInput[];
  bridges?: BridgeInput[];
  stairs?: StairInput[];
  ships?: ShipInput[];
  chests?: ChestInput[];
  move?: MoveInput[];
  clearProps?: boolean;
}

/** Objetos debaixo do telhado da casa. */
export const propsUnder = (house: House, props: readonly MapProp[]) => props.filter((prop) => houseAt([house], { x: prop.col, y: prop.row }) !== null);

/** As duas casas ocupam o mesmo chão? (um canto ou o meio de uma dentro da outra, com folga para as encostadas) */
function housesOverlap(first: House, second: House): boolean {
  const probes = (house: House) => [
    { x: house.col, y: house.row },
    ...houseCorners(house).map((corner) => ({ x: house.col + (corner.x - house.col) * 0.95, y: house.row + (corner.y - house.row) * 0.95 })),
  ];
  return probes(first).some((point) => houseAt([second], point)) || probes(second).some((point) => houseAt([first], point));
}

/** A arandela gruda na parede mais perto, como no mouse; as outras ficam onde foi pedido. */
function lightSpot(draft: SceneDraft, style: MapTorchStyle, col: number, row: number): { col: number; row: number; facing?: number } {
  return (style === "sconce" && snapSconce({ x: col, y: row }, draft.battle.walls)) || { col, row };
}

const BRIDGE_WIDTHS: readonly BridgeWidth[] = [1, 2, 3];
const widthOf = (width: number): BridgeWidth => BRIDGE_WIDTHS.find((option) => option === width) ?? refuse("a largura é 1, 2 ou 3");

/** Leva a peça que é uma linha (ponte, escada); `col` e `row` são o meio dela. */
function lineShift(points: readonly { x: number; y: number }[], move: MoveInput): (point: { x: number; y: number }) => { x: number; y: number } {
  const [first, last] = [points[0], points[points.length - 1]];
  const middle = { x: (first.x + last.x) / 2, y: (first.y + last.y) / 2 };
  const right = (move.col ?? middle.x) - middle.x + (move.by?.[0] ?? 0);
  const down = (move.row ?? middle.y) - middle.y + (move.by?.[1] ?? 0);
  return ({ x, y }) => ({ x: x + right, y: y + down });
}

function movePiece(draft: SceneDraft, move: MoveInput): string {
  const { id, rotation, size } = move;
  const { props, houses, torches, bridges, stairs, ships, chests, walls } = draft.battle;
  /** O que não vale para esta peça é recusado, em vez de ignorado. */
  const only = (label: string, allowed: { rotation?: boolean }) => {
    if (size !== undefined) refuse(`${label} não muda de tamanho: tire e ponha outra`);
    if (rotation !== undefined && !allowed.rotation) refuse(`${label} não gira: tire e ponha outra`);
  };
  const target = (piece: { col: number; row: number }) => ({
    col: (move.col ?? piece.col) + (move.by?.[0] ?? 0),
    row: (move.row ?? piece.row) + (move.by?.[1] ?? 0),
  });
  const prop = props.find((piece) => piece.id === id);
  if (prop) {
    const at = target(prop);
    draft.act("prop:update", { id, ...at, ...(rotation !== undefined && { rotation }), ...(size !== undefined && { size }) });
    return `${prop.kind} ${id} em ${placeText(at.col, at.row)}`;
  }
  const house = houses.find((piece) => piece.id === id);
  if (house) {
    only("casa", { rotation: true });
    const turned = { ...house, ...target(house), rotation: rotation ?? house.rotation };
    const at = snapHouse(turned, false);
    draft.act("house:update", { id, ...at, rotation: turned.rotation });
    return `casa ${id} em ${placeText(at.col, at.row)}`;
  }
  const torch = torches.find((piece) => piece.id === id);
  if (torch) {
    only("luz", {});
    const wanted = target(torch);
    const at = lightSpot(draft, torch.style, wanted.col, wanted.row);
    draft.act("maptorch:move", { id, ...at });
    return `${torch.style} ${id} em ${placeText(at.col, at.row)}`;
  }
  const ship = ships.find((piece) => piece.id === id);
  if (ship) {
    only("navio", { rotation: true });
    const at = target(ship);
    draft.act("ship:update", { id, ...at, ...(rotation !== undefined && { rotation }) });
    return `navio ${id} em ${placeText(at.col, at.row)}`;
  }
  const chest = chests.find((piece) => piece.id === id);
  if (chest) {
    only("baú", {});
    const wanted = target(chest);
    const at = { col: Math.floor(wanted.col), row: Math.floor(wanted.row) };
    draft.act("chest:move", { id, ...at });
    return `baú ${id} na casa ${placeText(at.col, at.row)}`;
  }
  const bridge = bridges.find((piece) => piece.id === id);
  if (bridge) {
    only("ponte", {});
    const shift = lineShift([bridge.from, bridge.to], move);
    const [from, to] = [shift(bridge.from), shift(bridge.to)];
    draft.act("bridge:update", { id, from, to });
    return `ponte ${id} de ${placeText(from.x, from.y)} a ${placeText(to.x, to.y)}`;
  }
  const stair = stairs.find((piece) => piece.id === id);
  if (stair) {
    only("escada", {});
    const points = stair.points.map(lineShift(stair.points, move));
    draft.act("stair:update", { id, points });
    return `escada ${id} a partir de ${placeText(points[0].x, points[0].y)}`;
  }
  const wall = walls.find((piece) => piece.id === id);
  if (wall) {
    only("porta ou janela", {});
    const middle = { col: (wall.from.col + wall.to.col) / 2, row: (wall.from.row + wall.to.row) / 2 };
    const at = target(middle);
    return moveOpening(draft, wall, [at.col - middle.col, at.row - middle.row]);
  }
  return refuse(`nenhuma peça tem o id ${id}`);
}

/** Põe e move o que couber; o que não couber volta com o motivo. Se nada coube, recusa. */
export function place(draft: SceneDraft, input: PlaceInput): string {
  const done: string[] = [];
  const refused: string[] = [];
  const notes: string[] = [];
  const attempt = (label: string, run: () => string) => {
    try {
      done.push(run());
    } catch (err) {
      if (!(err instanceof ActionError)) throw err;
      refused.push(`${label}: ${err.message}`);
    }
  };
  for (const { model, cover, col, row, rotation = 0 } of input.houses ?? []) {
    attempt(`${model} em ${placeText(col, row)}`, () => {
      const at = snapHouse({ model, col, row, rotation }, false);
      const others = [...draft.battle.houses];
      const [id] = draft.act("house:add", { model, ...(cover && { cover }), ...at, rotation });
      const house = draft.battle.houses.find((candidate) => candidate.id === id);
      if (house && others.some((other) => housesOverlap(house, other))) notes.push(`A casa ${id} está em cima de outra casa.`);
      const under = house ? propsUnder(house, draft.battle.props).map((prop) => prop.id) : [];
      if (input.clearProps && under.length > 0) {
        draft.act("prop:remove", { ids: under });
        notes.push(`${under.length} objeto(s) saíram de baixo da casa ${id}.`);
      }
      return `casa ${model} ${id} em ${placeText(at.col, at.row)}`;
    });
  }
  for (const prop of input.props ?? []) {
    attempt(`${prop.kind} em ${placeText(prop.col, prop.row)}`, () => {
      const [id] = draft.act("prop:add", prop);
      return `${prop.kind} ${id} em ${placeText(prop.col, prop.row)}`;
    });
  }
  for (const { style, color, col, row } of input.lights ?? []) {
    attempt(`${style} em ${placeText(col, row)}`, () => {
      const at = lightSpot(draft, style, col, row);
      const [id] = draft.act("maptorch:add", { style, ...(color && { color }), ...at });
      return `${style} ${id} em ${placeText(at.col, at.row)}`;
    });
  }
  for (const { kind = "plank", width = 2, ...ends } of input.bridges ?? []) {
    const [from, to] = [ends.from, ends.to].map(([x, y]) => snapBridgeEnd({ x, y }, false));
    attempt(`ponte de ${placeText(from.x, from.y)} a ${placeText(to.x, to.y)}`, () => {
      const [id] = draft.act("bridge:add", { kind, from, to, width: widthOf(width) });
      return `ponte ${kind} ${id} de ${placeText(from.x, from.y)} a ${placeText(to.x, to.y)}, ${cent(bridgeLength({ from, to }))} casas`;
    });
  }
  for (const { shape = "path", width = 2, material = "stone", exit = "up", points } of input.stairs ?? []) {
    const line = points.map(([x, y]) => ({ x, y }));
    attempt(`escada em ${placeText(line[0].x, line[0].y)}`, () => {
      const [id] = draft.act("stair:add", { shape, points: line, width: widthOf(width), material, exit });
      return `escada ${shape} ${id} em ${placeText(line[0].x, line[0].y)}`;
    });
  }
  for (const ship of input.ships ?? []) {
    attempt(`navio ${ship.kind} em ${placeText(ship.col, ship.row)}`, () => {
      const [id] = draft.act("ship:add", ship);
      return `navio ${ship.kind} ${id} em ${placeText(ship.col, ship.row)}`;
    });
  }
  for (const { style, name, locked, hidden, ...spot } of input.chests ?? []) {
    const at = { col: Math.floor(spot.col), row: Math.floor(spot.row) };
    attempt(`baú na casa ${placeText(at.col, at.row)}`, () => {
      const [id] = draft.act("chest:add", { style, ...at });
      if (name) draft.act("chest:update", { id, name, style, locked: locked ?? false, hidden: hidden ?? false, loot: [] });
      else if (locked || hidden) draft.act("chest:set", { id, ...(locked && { locked }), ...(hidden && { hidden }) });
      return `baú ${style} ${id} na casa ${placeText(at.col, at.row)}, vazio`;
    });
  }
  for (const move of input.move ?? []) attempt(`mover ${move.id}`, () => movePiece(draft, move));
  if (done.length === 0)
    refuse(
      refused.length > 0 ? `Nada mudou. ${refused.join("; ")}` : "Informe ao menos uma peça em props, houses, lights, bridges, stairs, ships, chests ou move.",
    );
  return [`Feito: ${done.join("; ")}.`, ...(refused.length > 0 ? [`Não couberam: ${refused.join("; ")}`] : []), ...notes].join("\n");
}

export interface ScatterInput {
  area?: ShapeInput;
  kinds: { kind: PropKind; weight?: number }[];
  count: number;
  /** Folga entre um objeto e outro, além do tamanho deles (casas). */
  gap?: number;
  on?: TerrainId[];
  avoid?: TerrainId[];
  onFloor?: boolean;
  seed?: number;
}

export const SCATTER_MAX = 400;
/** Sorteios por objeto pedido, antes de desistir. */
const TRIES = 25;
/** Raio (casas) da copa no tamanho 1: árvores não ficam tronco com tronco. */
const CANOPY = 0.9;
const SCATTER_SEEDS = 2 ** 31 - 1;

const roomOf = ({ kind, size }: { kind: PropKind; size: number }) => (PROP_DEFAULTS[kind].above ? CANOPY : PROP_DEFAULTS[kind].foot) * size;

/** Espalha por sorteio com semente, desviando do que já está na cena. */
export function scatter(draft: SceneDraft, input: ScatterInput): string {
  const { battle } = draft;
  const { kinds, count, gap = 0.3, on, avoid = [], onFloor = false } = input;
  const seed = input.seed ?? Math.floor(Math.random() * SCATTER_SEEDS);
  const random = createRandom(seed);
  const content: StoredScene = { ...battle, allyPos: {} };
  const area = sceneArea(content);
  const ground = sampleGround(content, area);
  const field = input.area ? shapeField(input.area, battle.map.frame) : null;
  const box = field
    ? { left: field.left / TERRAIN_FINE, top: field.top / TERRAIN_FINE, cols: field.width / TERRAIN_FINE, rows: field.height / TERRAIN_FINE }
    : { left: area.col, top: area.row, cols: area.cols, rows: area.rows };
  const totalWeight = kinds.reduce((sum, { weight = 1 }) => sum + weight, 0);
  const pickKind = (): PropKind => {
    let left = random.next() * totalWeight;
    for (const { kind, weight = 1 } of kinds) {
      left -= weight;
      if (left < 0) return kind;
    }
    return kinds[0].kind;
  };
  /** O chão serve? Sem `on`, qualquer um que não seja água. */
  const groundFits = (col: number, row: number): boolean => {
    // o ponto fino mais perto; na borda de baixo e da direita, o último da amostra
    const x = Math.min(ground.width - 1, Math.round((col - area.col) * TERRAIN_FINE));
    const y = Math.min(ground.height - 1, Math.round((row - area.row) * TERRAIN_FINE));
    const known = x >= 0 && y >= 0;
    const point = y * ground.width + x;
    const main = known && ground.main[point] > 0 ? TERRAINS[ground.main[point] - 1] : null;
    if (known && ground.floor[point] > 0) return onFloor;
    if (main && avoid.includes(main)) return false;
    if (on) return main !== null && on.includes(main);
    return main === null || !isWaterTerrain(main);
  };
  const placed: (Pick<MapProp, "kind" | "col" | "row" | "size" | "rotation"> & { seed: number })[] = [];
  const others: Pick<MapProp, "kind" | "col" | "row" | "size">[] = [...battle.props];
  const fits = (candidate: Pick<MapProp, "kind" | "col" | "row" | "size">): boolean => {
    const { kind, col, row, size } = candidate;
    const foot = PROP_DEFAULTS[kind].foot * size;
    if (field && !insideShape(field, col, row)) return false;
    if (battle.map.frame && (col < foot || row < foot || col > battle.map.frame.cols - foot || row > battle.map.frame.rows - foot)) return false;
    if (!groundFits(col, row)) return false;
    // o pé inteiro no chão certo: só o meio deixava árvore com metade dentro do rio
    if (![-foot, foot].every((offset) => groundFits(col + offset, row) && groundFits(col, row + offset))) return false;
    // portas também: nada fecha a passagem
    if (
      battle.walls.some((wall) =>
        touchesWall({ x: col, y: row }, wall.door ? 1 : propClearance(kind, size) + 0.1, [{ id: wall.id, from: wall.from, to: wall.to }]),
      )
    )
      return false;
    if (houseAt(battle.houses, { x: col, y: row }) || shipAt(battle.ships, { x: col, y: row })) return false;
    if (battle.chests.some((chest) => Math.hypot(chest.col + 0.5 - col, chest.row + 0.5 - row) < 0.6 + foot)) return false;
    const room = roomOf(candidate);
    if (battle.houses.some((house) => houseCorners(house).some((corner, index, corners) => segmentDistance(col, row, corner, corners[(index + 1) % 4]) < room)))
      return false;
    if (battle.bridges.some((bridge) => segmentDistance(col, row, bridge.from, bridge.to) < bridge.width / 2 + foot)) return false;
    if (
      battle.stairs.some((stair) =>
        stair.points.some((point, index) => segmentDistance(col, row, point, stair.points[index + 1] ?? point) < stair.width / 2 + foot),
      )
    )
      return false;
    if (battle.torches.some((torch) => Math.hypot(torch.col - col, torch.row - row) < 0.5 + foot)) return false;
    return others.every((other) => Math.hypot(other.col - col, other.row - row) >= room + roomOf(other) + gap);
  };
  const wanted = Math.min(count, LIMITS.props - battle.props.length);
  for (let tries = 0; placed.length < wanted && tries < count * TRIES; tries++) {
    const kind = pickKind();
    const candidate = {
      kind,
      col: cent(box.left + random.next() * box.cols),
      row: cent(box.top + random.next() * box.rows),
      size: cent(Math.min(LIMITS.propSize.max, Math.max(LIMITS.propSize.min, PROP_DEFAULTS[kind].size * (0.85 + random.next() * 0.35)))),
      rotation: random.int(0, 359),
      seed: random.int(0, 2 ** 16 - 1),
    };
    if (!fits(candidate)) continue;
    placed.push(candidate);
    others.push(candidate);
  }
  if (placed.length === 0) refuse("Nenhum objeto coube: aumente a área, diminua gap, ou confira on, avoid e onFloor.");
  draft.act("prop:addMany", { items: placed });
  const short = placed.length < count ? " (não coube mais: área cheia ou limite da cena)" : "";
  return `Espalhados ${placed.length} de ${count} objetos${short}, semente ${seed}.`;
}
