import {
  createRandom,
  houseAt,
  houseCorners,
  isWaterTerrain,
  LIMITS,
  PROP_DEFAULTS,
  propClearance,
  snapHouse,
  snapSconce,
  TERRAIN_FINE,
  TERRAINS,
  touchesWall,
  type House,
  type HouseCover,
  type HouseModel,
  type MapProp,
  type MapTorch,
  type MapTorchColor,
  type MapTorchStyle,
  type PropKind,
  type StoredScene,
  type TerrainId,
} from "@rpg/shared";
import { ActionError } from "../validate";
import type { SceneDraft } from "./draft";
import { sampleGround, sceneArea } from "./ground";
import { refuse } from "./refuse";
import { insideShape, segmentDistance, shapeField, type ShapeInput } from "./shapes";

/** Peças que a IA põe, move, espalha e tira (B-69): objetos, casas de telhado e luzes. */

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

function movePiece(draft: SceneDraft, move: MoveInput): string {
  const { id, rotation, size } = move;
  const { props, houses, torches } = draft.battle;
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
    const turned = { ...house, ...target(house), rotation: rotation ?? house.rotation };
    const at = snapHouse(turned, false);
    draft.act("house:update", { id, ...at, rotation: turned.rotation });
    return `casa ${id} em ${placeText(at.col, at.row)}`;
  }
  const torch = torches.find((piece) => piece.id === id);
  if (torch) {
    const wanted = target(torch);
    const at = lightSpot(draft, torch.style, wanted.col, wanted.row);
    draft.act("maptorch:move", { id, ...at });
    return `${torch.style} ${id} em ${placeText(at.col, at.row)}`;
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
  for (const move of input.move ?? []) attempt(`mover ${move.id}`, () => movePiece(draft, move));
  if (done.length === 0) refuse(refused.length > 0 ? `Nada mudou. ${refused.join("; ")}` : "Informe ao menos uma peça em props, houses, lights ou move.");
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
    if (houseAt(battle.houses, { x: col, y: row })) return false;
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

/** Grupos que `remove` aceita além dos tipos de objeto. */
export const REMOVE_GROUPS = ["props", "houses", "lights", "currents"] as const;
type RemoveGroup = (typeof REMOVE_GROUPS)[number];

export interface RemoveInput {
  ids?: string[];
  kinds?: (PropKind | RemoveGroup)[];
  area?: ShapeInput;
}

export function remove(draft: SceneDraft, input: RemoveInput): string {
  const { ids, kinds, area } = input;
  const { battle } = draft;
  if (!ids && !kinds) refuse("Diga o que tirar: ids, ou kinds (com area, só naquele pedaço).");
  const known = new Set([...battle.props, ...battle.houses, ...battle.torches, ...battle.currents].map((piece) => piece.id));
  const missing = (ids ?? []).filter((id) => !known.has(id));
  if (missing.length > 0) refuse(`Não achei: ${missing.join(", ")}. Nada foi tirado.`);
  const field = area ? shapeField(area, battle.map.frame) : null;
  const inArea = (col: number, row: number) => !field || insideShape(field, col, row);
  const wants = (id: string, group: PropKind | RemoveGroup, points: readonly { col: number; row: number }[]) =>
    ids?.includes(id) || (kinds?.includes(group) && points.some((point) => inArea(point.col, point.row)));
  const props = battle.props.filter((prop) => wants(prop.id, prop.kind, [prop]) || wants(prop.id, "props", [prop]));
  const houses = battle.houses.filter((house) => wants(house.id, "houses", [house]));
  const torches = battle.torches.filter((torch: MapTorch) => wants(torch.id, "lights", [torch]));
  const currents = battle.currents.filter(({ id, points }) =>
    wants(
      id,
      "currents",
      points.flatMap((col, index) => (index % 2 === 0 ? [{ col, row: points[index + 1] }] : [])),
    ),
  );
  if (props.length > 0) draft.act("prop:remove", { ids: props.map((prop) => prop.id) });
  if (houses.length > 0) draft.act("house:remove", { ids: houses.map((house) => house.id) });
  if (currents.length > 0) draft.act("current:remove", { ids: currents.map((current) => current.id) });
  for (const torch of torches) draft.act("maptorch:remove", { id: torch.id });
  return `Retirados: ${props.length} objeto(s), ${houses.length} casa(s), ${torches.length} luz(es), ${currents.length} correnteza(s).`;
}

/** Quantas peças a lista de um pedaço da cena mostra. */
const LISTED = 80;

/** As peças de um pedaço, com o id: é por ele que a IA move e tira. */
export function listPieces(content: StoredScene, area: { col: number; row: number; cols: number; rows: number }): string {
  const inside = ({ col, row }: { col: number; row: number }) =>
    col >= area.col && row >= area.row && col <= area.col + area.cols && row <= area.row + area.rows;
  const pieces = [
    ...content.houses.filter(inside).map((house) => `${house.id} casa ${house.model} ${placeText(house.col, house.row)}`),
    ...content.torches.filter(inside).map((torch) => `${torch.id} luz ${torch.style} ${placeText(torch.col, torch.row)}`),
    ...content.currents
      .filter(({ points }) => points.some((col, index) => index % 2 === 0 && inside({ col, row: points[index + 1] })))
      .map(({ id, points }) => `${id} correnteza de ${placeText(points[0], points[1])} a ${placeText(points[points.length - 2], points[points.length - 1])}`),
    ...content.props.filter(inside).map((prop) => `${prop.id} ${prop.kind} ${placeText(prop.col, prop.row)}`),
  ];
  if (pieces.length === 0) return "Peças nesta área: nenhuma.";
  const more = pieces.length > LISTED ? `; e mais ${pieces.length - LISTED} (peça uma área menor)` : "";
  return `Peças nesta área (id tipo lugar): ${pieces.slice(0, LISTED).join("; ")}${more}.`;
}
