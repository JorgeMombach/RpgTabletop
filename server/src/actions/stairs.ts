import { randomBytes } from "node:crypto";
import {
  geometryOf,
  isOnStair,
  stairEndCell,
  LIMITS,
  STAIR_EXITS,
  STAIR_MATERIALS,
  STAIR_SHAPES,
  stairPath,
  type BridgeWidth,
  type LightPoint,
  type Stair,
  type StairLink,
  type StairMaterial,
  type StairShape,
  type Storey,
} from "@rpg/shared";
import { allCombatants } from "../combat";
import type { Store } from "../store";
import { fail } from "../validate";
import { noteZoneEntries } from "../zones";
import { editable, requireGm } from "./combatants";
import { settleSpots } from "./groups";
import { warnOnArrival } from "./hazards";
import { gridPosOf, requireNotPaused } from "./map";
import { requireTurnFor } from "./rules";
import { changeStorey } from "./storeyMoves";
import { findStorey } from "./storeys";
import type { HandlerMap } from "./types";
import { requirePointsInFrame, requireTokenInFrame } from "./frameRule";
import { homeOf, onStorey, pieceStorey, stairBack, storeyById, storeyOf } from "../storey";

/** Id curto (8 caracteres), como as pontes: o estado vai inteiro a cada ação. */
const newId = () => randomBytes(6).toString("base64url");

const isShape = (raw: unknown): raw is StairShape => STAIR_SHAPES.some((shape) => shape === raw);
const isMaterial = (raw: unknown): raw is StairMaterial => STAIR_MATERIALS.some((material) => material === raw);
const isWidth = (raw: unknown): raw is BridgeWidth => raw === 1 || raw === 2 || raw === 3;
const isExit = (raw: unknown): raw is Stair["exit"] => STAIR_EXITS.some((exit) => exit === raw);

/** Ponto da escada em casas, em centésimos. */
function pointOf(raw: unknown): LightPoint {
  const coord = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= LIMITS.gridCoord;
  if (typeof raw !== "object" || raw === null || !("x" in raw) || !("y" in raw) || !coord(raw.x) || !coord(raw.y)) fail("Escada inválida.");
  return { x: Math.round(raw.x * 100) / 100, y: Math.round(raw.y * 100) / 100 };
}

/** Confere o comprimento (do caminho, com as viradas; ou de ponta a ponta na escada de mão). */
function checkLength(length: number, limits: { min: number; max: number }) {
  if (length < limits.min) fail("Escada curta demais.");
  if (length > limits.max) fail("Escada longa demais (máximo de {n} casas).", { n: limits.max });
}

/**
 * Valida uma escada inteira (do mestre ou do arquivo de sessão), sem o id. Caminho: 2 a 16 pontos, de 1 a 40 casas;
 * caracol: centro e borda (em lugares diferentes); de mão: pé e topo, de 1 a 4 casas, sempre de madeira e largura 1.
 */
export function parseStair(raw: unknown): Omit<Stair, "id"> {
  if (typeof raw !== "object" || raw === null) fail("Escada inválida.");
  const shape = "shape" in raw ? raw.shape : undefined;
  const material = "material" in raw ? raw.material : undefined;
  const width = "width" in raw ? raw.width : undefined;
  const exit = "exit" in raw ? raw.exit : undefined;
  const rawPoints = "points" in raw ? raw.points : undefined;
  if (!isShape(shape) || !isMaterial(material) || !isWidth(width) || !isExit(exit) || !Array.isArray(rawPoints)) fail("Escada inválida.");
  const count = rawPoints.length;
  if (shape === "path" ? count < 2 || count > LIMITS.stairPoints : count !== 2) fail("Escada inválida.");
  const points = rawPoints.map(pointOf);
  if (shape === "path") {
    checkLength(stairPath(points).length, LIMITS.stairLength);
    return { shape, points, width, material, exit };
  }
  const [first, second] = points;
  const span = Math.hypot(second.x - first.x, second.y - first.y);
  if (shape === "spiral") {
    // a borda só dá a direção do primeiro degrau: precisa estar fora do centro
    if (span <= 0) fail("Escada inválida.");
    return { shape, points, width, material, exit };
  }
  checkLength(span, LIMITS.ladderLength);
  return { shape, points, width: 1, material: "wood", exit };
}

function findStair(stairs: Stair[], id: unknown): Stair {
  return stairs.find((stair) => stair.id === id) ?? fail("Escada não encontrada.");
}

/** A mesma recusa para a escada sem destino e para a que o mestre não liberou: ela não conta que leva a algum lugar. */
const noWay = () => fail("Essa escada não leva a outro andar.");

/** Destino de uma escada deste andar: outro andar da cena e uma casa dentro da moldura de lá. */
function targetOf(store: Store, storey: Storey, raw: { storeyId?: unknown; pos?: unknown }): Pick<StairLink, "storeyId" | "pos"> {
  const target = findStorey(store, raw.storeyId);
  if (target === storey) fail("A escada precisa levar a outro andar.");
  const pos = gridPosOf(raw.pos) ?? fail("Posição inválida.");
  requireTokenInFrame(target, pos, undefined);
  return { storeyId: target.id, pos };
}

/**
 * A escada de volta: a mesma, vista do outro andar. O que era o fim vira o pé, embaixo de quem chega; se a chegada fica
 * longe do desenho, ele vai para lá. Leva à casa do pé da primeira.
 */
function wayBack(stair: Stair, link: StairLink, storey: Storey): Omit<Stair, "id"> {
  const geometry = geometryOf(storey.map.grid);
  const { link: _link, id: _id, ...drawing } = stair;
  const back: Stair = {
    ...drawing,
    id: "",
    points: stair.shape === "spiral" ? stair.points : [...stair.points].reverse(),
    exit: stair.exit === "down" ? "up" : "down",
    link: { storeyId: storey.id, pos: stairEndCell(stair, "foot", storey.map.grid), ...(link.open && { open: true as const }) },
  };
  if (isOnStair(back, link.pos, undefined, storey.map.grid)) return back;
  const [foot] = back.points;
  const arrival = geometry.center(link.pos);
  return { ...back, points: back.points.map(({ x, y }) => pointOf({ x: x + arrival.x - foot.x, y: y + arrival.y - foot.y })) };
}

/** A chegada mudou de casa no mesmo andar: a escada de volta vai junto, senão deixaria de ser a de volta. Ainda embaixo dela, fica. */
function moveBack(store: Store, storey: Storey, stair: Stair, { storeyId, pos }: Pick<StairLink, "storeyId" | "pos">) {
  const { link } = stair;
  const back = link?.storeyId === storeyId ? stairBack(store, storey, stair) : undefined;
  if (!link || !back) return;
  const target = findStorey(store, storeyId);
  if (isOnStair(back, pos, undefined, target.map.grid)) return;
  const { center } = geometryOf(target.map.grid);
  const [from, to] = [center(link.pos), center(pos)];
  const points = back.points.map(({ x, y }) => pointOf({ x: x + to.x - from.x, y: y + to.y - from.y }));
  requirePointsInFrame(target, points);
  back.points = points;
}

export const stairHandlers: HandlerMap = {
  "stair:add": (store, player, payload) => {
    requireGm(player);
    const storey = storeyOf(store, player);
    // Desfazer a remoção traz a ligação de volta, se o andar ainda existe.
    const link = payload?.link && storeyById(store, payload.link.storeyId) ? payload.link : undefined;
    const stair: Stair = {
      id: newId(),
      ...parseStair(payload),
      ...(link && { link: { ...targetOf(store, storey, link), ...(link.open === true && { open: true as const }) } }),
    };
    requirePointsInFrame(storey, stair.points);
    if (storey.stairs.length >= LIMITS.stairs) fail("Limite de escadas da cena atingido.");
    storey.stairs.push(stair);
    return [stair.id];
  },

  "stair:update": (store, player, payload) => {
    requireGm(player);
    const storey = pieceStorey(store, player, "stairs", payload?.id);
    const stair = findStair(storey.stairs, payload?.id);
    // Confere tudo (com o resultado inteiro) antes de mudar.
    const next = parseStair({
      shape: payload.shape ?? stair.shape,
      points: payload.points ?? stair.points,
      width: payload.width ?? stair.width,
      material: payload.material ?? stair.material,
      exit: payload.exit ?? stair.exit,
    });
    requirePointsInFrame(storey, next.points);
    Object.assign(stair, next);
  },

  "stair:link": (store, player, payload) => {
    requireGm(player);
    const storey = pieceStorey(store, player, "stairs", payload?.id);
    const stair = findStair(storey.stairs, payload?.id);
    const { to, open } = payload;
    if (open !== undefined && typeof open !== "boolean") fail("Valor inválido.");
    if (to === null) {
      delete stair.link;
      return;
    }
    const back = to === undefined && open !== undefined ? stairBack(store, storey, stair) : undefined;
    const target = to === undefined ? (stair.link ?? noWay()) : targetOf(store, storey, to);
    moveBack(store, storey, stair, target);
    const released = open ?? stair.link?.open ?? false;
    stair.link = { storeyId: target.storeyId, pos: target.pos, ...(released && { open: true as const }) };
    if (back?.link) {
      const { open: _open, ...way } = back.link;
      back.link = { ...way, ...(released && { open: true as const }) };
    }
  },

  "stair:linkBack": (store, player, payload) => {
    requireGm(player);
    const storey = pieceStorey(store, player, "stairs", payload?.id);
    const stair = findStair(storey.stairs, payload?.id);
    const link = stair.link ?? noWay();
    if (stairBack(store, storey, stair)) fail("Essa escada já tem a de volta.");
    const target = findStorey(store, link.storeyId);
    const back: Stair = { ...wayBack(stair, link, storey), id: newId() };
    requirePointsInFrame(target, back.points);
    if (target.stairs.length >= LIMITS.stairs) fail("Limite de escadas da cena atingido.");
    target.stairs.push(back);
    return [back.id];
  },

  "stair:use": (store, player, payload) => {
    const combatant = editable(store, player, payload?.combatantId);
    requireNotPaused(store, player);
    requireTurnFor(store, player, "moveOnTurn", "Em combate, cada um move na sua vez.");
    const { name, pos, size } = combatant;
    const storey = homeOf(store, combatant);
    if (!pos || !storey) fail("{name} está fora do mapa.", { name });
    // Escada de outro andar é, para quem pede, uma que não existe.
    const stair = findStair(storey.stairs, payload.id);
    const link = (player.role === "gm" || stair.link?.open ? stair.link : undefined) ?? noWay();
    if (!isOnStair(stair, pos, size, storey.map.grid)) fail("{name} não está na escada.", { name });
    const target = findStorey(store, link.storeyId);
    // O mob oculto não empurra quem chega: a casa desviada contaria que há alguém ali.
    const others = onStorey(target, allCombatants(store)).filter((other) => player.role === "gm" || !other.hidden);
    const spots = settleSpots(target, others, [{ member: combatant, pos: link.pos, placed: true }]);
    changeStorey(store, player, target, spots);
    // Chegar pela escada é entrar: vale o aviso do efeito com dano e a zona com gatilho.
    warnOnArrival(store, combatant);
    noteZoneEntries(store, [{ combatant, path: [...spots.values()], arrived: true }]);
  },

  "stair:remove": (store, player, payload) => {
    requireGm(player);
    const ids = payload?.ids;
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) fail("Escada inválida.");
    const removing = new Set<string>(ids);
    for (const storey of store.game.battle.storeys) storey.stairs = storey.stairs.filter((stair) => !removing.has(stair.id));
  },
};
