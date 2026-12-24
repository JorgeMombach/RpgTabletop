import type { FloorMaterial, GridPos, Wall, WallStyle } from "@rpg/shared";
import { ActionError } from "../validate";
import type { SceneDraft } from "./draft";
import { refuse } from "./refuse";
import { segmentDistance, type ShapePoint } from "./shapes";

/**
 * Construções da IA (B-69, fase 4): cômodos, paredes, portas, janelas e vãos. A IA diz onde fica o cômodo e em que lado
 * vai a porta; aqui a intenção vira as ações `wall:…` e `floor:paint` do app.
 */

export const ROOM_SIDES = ["north", "south", "east", "west"] as const;
export type RoomSide = (typeof ROOM_SIDES)[number];
export const OPENING_WIDTH = { min: 0.5, max: 10, default: 1 } as const;

interface DoorState {
  open?: boolean;
  locked?: boolean;
  secret?: boolean;
}
interface WindowState {
  closed?: boolean;
}
/** Lugar de um vão na parede: o ponto do meio e a largura, em casas. */
interface AtWall {
  at: ShapePoint;
  width?: number;
}
/** Lugar de um vão no lado de um cômodo: a coluna (norte e sul) ou a linha (leste e oeste) do meio; sem ela, o meio do lado. */
interface OnSide {
  side: RoomSide;
  at?: number;
  width?: number;
}
export interface RoomInput {
  from: ShapePoint;
  to: ShapePoint;
  style?: WallStyle;
  thickness?: number;
  floor?: FloorMaterial;
  vertical?: boolean;
  clearProps?: boolean;
  doors?: (OnSide & DoorState)[];
  windows?: (OnSide & WindowState)[];
}
export interface WallInput {
  points: ShapePoint[];
  /** Liga o último ponto ao primeiro. */
  closed?: boolean;
  style?: WallStyle;
  thickness?: number;
}
export interface WallChange extends DoorState, WindowState {
  ids: string[];
  /** `scene` = o desenho da cena. */
  style?: WallStyle | "scene";
  /** Porta ou janela vira parede de novo. */
  fill?: boolean;
}
export interface BuildInput {
  rooms?: RoomInput[];
  walls?: WallInput[];
  doors?: (AtWall & DoorState)[];
  windows?: (AtWall & WindowState)[];
  gaps?: AtWall[];
  change?: WallChange[];
}

const cent = (value: number) => Math.round(value * 100) / 100;
const pointText = ({ col, row }: GridPos) => `(${cent(col)}, ${cent(row)})`;
const toGrid = ([col, row]: ShapePoint): GridPos => ({ col, row });
const toPlane = ({ col, row }: GridPos) => ({ x: col, y: row });

/** Distância até a linha (casas) para duas paredes contarem como alinhadas: a mesma do corte de portas (`cutUnder`). */
const ALIGNED = 0.05;
/** Menor pedaço de parede que o app aceita (casas). */
const MIN_PIECE = 0.1;
/** Até onde a parede de uma porta pode estar do lugar pedido (casas). */
const REACH = 1;

interface Interval {
  low: number;
  high: number;
}

/** Os trechos (em casas a partir de `from`) que as paredes alinhadas com a linha ocupam, do começo para o fim. */
function alignedIntervals(from: GridPos, to: GridPos, walls: readonly Wall[]): Interval[] {
  const length = Math.hypot(to.col - from.col, to.row - from.row);
  const [unitCol, unitRow] = [(to.col - from.col) / length, (to.row - from.row) / length];
  const along = (point: GridPos) => (point.col - from.col) * unitCol + (point.row - from.row) * unitRow;
  const away = (point: GridPos) => Math.abs((point.col - from.col) * unitRow - (point.row - from.row) * unitCol);
  return walls
    .filter((wall) => away(wall.from) <= ALIGNED && away(wall.to) <= ALIGNED)
    .map((wall) => {
      const [start, end] = [along(wall.from), along(wall.to)];
      return { low: Math.min(start, end), high: Math.max(start, end) };
    })
    .sort((first, second) => first.low - second.low);
}

function pointAlong(from: GridPos, to: GridPos, distance: number): GridPos {
  const share = distance / Math.hypot(to.col - from.col, to.row - from.row);
  return { col: cent(from.col + (to.col - from.col) * share), row: cent(from.row + (to.row - from.row) * share) };
}

/** Põe a parede só onde ainda não há outra na mesma linha: cômodos vizinhos dividem a parede, com as portas dela. */
function addWall(draft: SceneDraft, from: GridPos, to: GridPos, look: Pick<Wall, "style" | "thickness">): string[] {
  const length = Math.hypot(to.col - from.col, to.row - from.row);
  if (length < MIN_PIECE) refuse(`Parede curta demais em ${pointText(from)}.`);
  const missing: Interval[] = [];
  let cursor = 0;
  for (const { low, high } of alignedIntervals(from, to, draft.battle.walls)) {
    if (low - cursor >= MIN_PIECE) missing.push({ low: cursor, high: Math.min(low, length) });
    cursor = Math.max(cursor, high);
    if (cursor >= length) break;
  }
  if (length - cursor >= MIN_PIECE) missing.push({ low: cursor, high: length });
  return missing.flatMap(({ low, high }) => draft.act("wall:add", { from: pointAlong(from, to, low), to: pointAlong(from, to, high), ...look }));
}

const wallDistance = (point: GridPos, wall: Wall) => segmentDistance(point.col, point.row, toPlane(wall.from), toPlane(wall.to));

function nearestWall(point: GridPos, walls: readonly Wall[]): { wall: Wall; distance: number } | null {
  let best: { wall: Wall; distance: number } | null = null;
  for (const wall of walls) {
    const distance = wallDistance(point, wall);
    if (!best || distance < best.distance) best = { wall, distance };
  }
  return best;
}

interface OpeningSpot {
  from: GridPos;
  to: GridPos;
  style?: WallStyle;
  thickness?: number;
}

/**
 * Onde cabe um vão de `width` casas na parede mais perto de `at`: no alinhamento dela, em casas inteiras quando a
 * parede segue o grid, e sem passar das pontas. Devolve a porta ou janela que já está ali, se houver.
 */
export function openingSpot(walls: readonly Wall[], at: GridPos, width: number): { spot: OpeningSpot } | { taken: Wall } {
  const isPlain = (wall: Wall) => !wall.door && !wall.window;
  const plain = walls.filter(isPlain);
  const near = nearestWall(at, plain);
  const opening = nearestWall(
    at,
    walls.filter((wall) => !isPlain(wall)),
  );
  if (opening && opening.distance < REACH && (!near || opening.distance < near.distance)) return { taken: opening.wall };
  if (!near || near.distance > REACH) return refuse(`Não há parede perto de ${pointText(at)}: portas, janelas e vãos vão numa parede que já existe.`);
  const { from, to, style, thickness } = near.wall;
  const length = Math.hypot(to.col - from.col, to.row - from.row);
  // a parede pode estar em pedaços emendados: vale o trecho corrido
  const run: Interval = { low: 0, high: length };
  for (const { low, high } of alignedIntervals(from, to, plain)) {
    if (low > run.high + ALIGNED || high < run.low - ALIGNED) continue;
    run.low = Math.min(run.low, low);
    run.high = Math.max(run.high, high);
  }
  if (run.high - run.low < width - 0.01) {
    return refuse(`A parede perto de ${pointText(at)} só tem ${cent(run.high - run.low)} casa(s) livres; o vão pede ${width}.`);
  }
  const [unitCol, unitRow] = [(to.col - from.col) / length, (to.row - from.row) / length];
  let start = (at.col - from.col) * unitCol + (at.row - from.row) * unitRow - width / 2;
  // parede no sentido do grid: o vão começa num canto de casa
  if (Number.isInteger(width) && (Math.abs(unitCol) < 1e-6 || Math.abs(unitRow) < 1e-6)) {
    const sign = Math.sign(unitCol + unitRow);
    const origin = Math.abs(unitRow) < 1e-6 ? from.col : from.row;
    start = (Math.round(origin + start * sign) - origin) * sign;
  }
  start = Math.max(run.low, Math.min(run.high - width, start));
  return {
    spot: {
      from: pointAlong(from, to, start),
      to: pointAlong(from, to, start + width),
      ...(style && { style }),
      ...(thickness !== undefined && { thickness }),
    },
  };
}

export type OpeningKind = "door" | "window" | "gap";
const OPENING_NAME: Record<OpeningKind, string> = { door: "porta", window: "janela", gap: "vão" };
const openingKind = (wall: Wall): OpeningKind => (wall.door ? "door" : "window");

/** Abre a porta, a janela ou o vão e devolve o que contar. */
export function addOpening(draft: SceneDraft, kind: OpeningKind, at: GridPos, width: number, state: DoorState & WindowState): string {
  const found = openingSpot(draft.battle.walls, at, width);
  const name = OPENING_NAME[kind];
  if ("taken" in found) {
    const { taken } = found;
    if (openingKind(taken) !== kind) refuse(`Em ${pointText(at)} já há uma ${OPENING_NAME[openingKind(taken)]} (${taken.id}): tire com change e fill antes.`);
    setState(draft, taken, state);
    return `${name} ${taken.id} já estava em ${pointText(at)}`;
  }
  const { from, to } = found.spot;
  // a porta corta a parede certinho; o vão é a porta tirada depois
  const [id] = draft.act("wall:add", { ...found.spot, ...(kind === "window" ? { window: true } : { door: true }) });
  if (kind === "gap") {
    draft.act("wall:remove", { id });
    return `vão de ${pointText(from)} a ${pointText(to)}`;
  }
  const added = draft.battle.walls.find((wall) => wall.id === id);
  if (added) setState(draft, added, state);
  return `${name} ${id} de ${pointText(from)} a ${pointText(to)}`;
}

/** Aberta, trancada, secreta (porta) ou com a persiana fechada (janela). */
function setState(draft: SceneDraft, wall: Wall, { open, locked, secret, closed }: DoorState & WindowState) {
  if (open !== undefined || locked !== undefined || secret !== undefined) {
    draft.act("door:set", {
      id: wall.id,
      ...(open !== undefined && { open }),
      ...(locked !== undefined && { locked }),
      ...(secret !== undefined && { secret }),
    });
  }
  if (closed !== undefined) draft.act("window:set", { id: wall.id, closed });
}

const lookOf = ({ style, thickness }: Pick<Wall, "style" | "thickness">) => ({ ...(style && { style }), ...(thickness !== undefined && { thickness }) });

/** A porta ou janela vira parede, com o mesmo desenho. */
function fillOpening(draft: SceneDraft, wall: Wall) {
  if (!wall.door && !wall.window) refuse(`${wall.id} já é parede: fill é para porta ou janela.`);
  draft.act("wall:remove", { id: wall.id });
  draft.act("wall:add", { from: wall.from, to: wall.to, ...lookOf(wall) });
}

/** Leva a porta ou janela `by` casas adiante: o lugar antigo vira parede. */
export function moveOpening(draft: SceneDraft, wall: Wall, by: ShapePoint): string {
  if (!wall.door && !wall.window) refuse(`${wall.id} é parede: tire com remove e faça outra com build`);
  const at = { col: (wall.from.col + wall.to.col) / 2 + by[0], row: (wall.from.row + wall.to.row) / 2 + by[1] };
  const width = cent(Math.hypot(wall.to.col - wall.from.col, wall.to.row - wall.from.row));
  // confere o lugar novo antes de fechar o antigo: quem move uma peça que não cabe não pode perder a porta
  const closed = draft.battle.walls.map((other): Wall => (other.id === wall.id ? { id: wall.id, from: wall.from, to: wall.to, ...lookOf(wall) } : other));
  const found = openingSpot(closed, at, width);
  if ("taken" in found) refuse(`em ${pointText(at)} já há uma ${OPENING_NAME[openingKind(found.taken)]}`);
  const { door, window } = wall;
  fillOpening(draft, wall);
  return addOpening(draft, openingKind(wall), at, width, door ? { open: door.open, locked: door.locked, secret: door.secret } : { closed: window?.closed });
}

interface RoomBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function sidePoint({ left, top, right, bottom }: RoomBox, { side, at }: OnSide): GridPos {
  const horizontal = side === "north" || side === "south";
  const [low, high] = horizontal ? [left, right] : [top, bottom];
  if (at !== undefined && (at < low || at > high)) refuse(`at ${at} fica fora do lado ${side}, que vai de ${low} a ${high}.`);
  const middle = at ?? (low + high) / 2;
  if (horizontal) return { col: middle, row: side === "north" ? top : bottom };
  return { col: side === "west" ? left : right, row: middle };
}

function addRoom(draft: SceneDraft, room: RoomInput): string {
  const [from, to] = [toGrid(room.from), toGrid(room.to)];
  const box: RoomBox = {
    left: Math.min(from.col, to.col),
    top: Math.min(from.row, to.row),
    right: Math.max(from.col, to.col),
    bottom: Math.max(from.row, to.row),
  };
  const { left, top, right, bottom } = box;
  if (right - left < 1 || bottom - top < 1) refuse("O cômodo precisa de ao menos 1 casa de lado.");
  const corners: GridPos[] = [
    { col: left, row: top },
    { col: right, row: top },
    { col: right, row: bottom },
    { col: left, row: bottom },
  ];
  const notes: string[] = [];
  if (room.clearProps) {
    const inside = draft.battle.props.filter(({ col, row }) => col >= left && col <= right && row >= top && row <= bottom).map((prop) => prop.id);
    if (inside.length > 0) draft.act("prop:remove", { ids: inside });
    notes.push(`${inside.length} objeto(s) retirado(s)`);
  }
  corners.forEach((corner, index) => addWall(draft, corner, corners[(index + 1) % corners.length], lookOf(room)));
  if (room.floor) {
    draft.act("floor:paint", {
      material: room.floor,
      vertical: room.vertical ?? false,
      shape: { kind: "rect", from: { x: left, y: top }, to: { x: right, y: bottom } },
    });
    notes.push(`piso ${room.floor}`);
  }
  for (const door of room.doors ?? []) notes.push(addOpening(draft, "door", sidePoint(box, door), door.width ?? OPENING_WIDTH.default, door));
  for (const window of room.windows ?? []) notes.push(addOpening(draft, "window", sidePoint(box, window), window.width ?? OPENING_WIDTH.default, window));
  return `cômodo de ${pointText(corners[0])} a ${pointText(corners[2])}${notes.length > 0 ? `: ${notes.join(", ")}` : ""}`;
}

/** O contorno do cômodo está todo fechado por parede ou janela? Porta (ou um trecho aberto) deixa entrar. */
function isSealed(room: RoomInput, walls: readonly Wall[]): boolean {
  const [from, to] = [toGrid(room.from), toGrid(room.to)];
  const corners: GridPos[] = [from, { col: to.col, row: from.row }, to, { col: from.col, row: to.row }];
  const solid = walls.filter((wall) => !wall.door);
  return corners.every((corner, index) => {
    const next = corners[(index + 1) % corners.length];
    const length = Math.hypot(next.col - corner.col, next.row - corner.row);
    let cursor = 0;
    for (const { low, high } of alignedIntervals(corner, next, solid)) {
      if (low > cursor + MIN_PIECE) break;
      cursor = Math.max(cursor, high);
    }
    return cursor >= length - MIN_PIECE;
  });
}

function changeWalls(draft: SceneDraft, change: WallChange): string {
  const { ids, style, fill, ...state } = change;
  const targets = ids.map((id) => draft.battle.walls.find((wall) => wall.id === id) ?? refuse(`nenhuma parede, porta ou janela tem o id ${id}.`));
  if (style === undefined && !fill && Object.values(state).every((value) => value === undefined))
    refuse("diga o que mudar: style, open, locked, secret, closed ou fill.");
  if (style !== undefined) draft.act("wall:style", { ids, style: style === "scene" ? null : style });
  for (const target of targets) {
    if (fill) fillOpening(draft, target);
    else setState(draft, target, state);
  }
  return `${ids.length} trecho(s) mudado(s)`;
}

/** Constrói na ordem paredes, cômodos, portas, janelas, vãos e mudanças; tudo ou nada: casa sem a porta não serve. */
export function build(draft: SceneDraft, input: BuildInput): string {
  const done: string[] = [];
  const each = <Item>(name: keyof BuildInput, items: readonly Item[] | undefined, run: (item: Item) => string) =>
    (items ?? []).forEach((item, index) => {
      try {
        done.push(run(item));
      } catch (err) {
        if (err instanceof ActionError) refuse(`${name} ${index + 1}: ${err.message} Nada foi construído.`);
        throw err;
      }
    });
  each("walls", input.walls, ({ points, closed, ...look }) => {
    const corners = points.map(toGrid);
    const ends = closed ? [...corners.slice(1), corners[0]] : corners.slice(1);
    const added = ends.flatMap((end, index) => addWall(draft, corners[index], end, lookOf(look)));
    return added.length > 0 ? `parede de ${pointText(corners[0])} a ${pointText(ends[ends.length - 1])}` : `já havia parede em ${pointText(corners[0])}`;
  });
  each("rooms", input.rooms, (room) => addRoom(draft, room));
  each("doors", input.doors, ({ at, width, ...state }) => addOpening(draft, "door", toGrid(at), width ?? OPENING_WIDTH.default, state));
  each("windows", input.windows, ({ at, width, ...state }) => addOpening(draft, "window", toGrid(at), width ?? OPENING_WIDTH.default, state));
  each("gaps", input.gaps, ({ at, width }) => addOpening(draft, "gap", toGrid(at), width ?? OPENING_WIDTH.default, {}));
  each("change", input.change, (change) => changeWalls(draft, change));
  if (done.length === 0) refuse("Informe ao menos um item em rooms, walls, doors, windows, gaps ou change.");
  const sealed = (input.rooms ?? []).filter((room) => isSealed(room, draft.battle.walls));
  const warnings = sealed.map((room) => `Aviso: o cômodo de ${pointText(toGrid(room.from))} a ${pointText(toGrid(room.to))} não tem porta nem vão.`);
  return [`Construído: ${done.join("; ")}.`, ...warnings].join("\n");
}
