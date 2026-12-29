import { randomBytes } from "node:crypto";
import { LIMITS, SHIP_KINDS, SHIP_SIZES, shipEnds, shipSizes, type Ship, type ShipKind, type ShipSize } from "@rpg/shared";
import { fail, requireNumber } from "../validate";
import { requireGm } from "./combatants";
import { requirePointsInFrame } from "./frameRule";
import type { HandlerMap } from "./types";
import { pieceStorey, storeyOf } from "../storey";

/** Id curto (8 caracteres), como os objetos: o estado vai inteiro a cada ação. */
const newId = () => randomBytes(6).toString("base64url");

const isKind = (raw: unknown): raw is ShipKind => SHIP_KINDS.some((kind) => kind === raw);
const isSize = (raw: unknown): raw is ShipSize => SHIP_SIZES.some((size) => size === raw);

/** Centro do casco em casas, em centésimos. */
function coord(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw) || Math.abs(raw) > LIMITS.gridCoord) fail("Lugar do navio inválido.");
  return Math.round(raw * 100) / 100;
}

/** Giro em graus inteiros, de 0 a 359. */
const rotationOf = (raw: unknown) => ((Math.round(requireNumber(raw, "Giro do navio", -3600, 3600)) % 360) + 360) % 360;
/** Versões sorteadas de cada navio, como nos objetos. */
const SHIP_SEEDS = 2 ** 16;
const seedOf = (raw: unknown) => Math.round(requireNumber(raw, "Variação do navio", 0, 2 ** 31 - 1));

/** Valida um navio inteiro (do mestre ou do arquivo de sessão), sem o id. O que falta vem do padrão. */
export function parseShip(raw: unknown): Omit<Ship, "id"> {
  if (typeof raw !== "object" || raw === null) fail("Navio inválido.");
  const input: Partial<Record<keyof Ship, unknown>> = raw;
  const { kind, size = "large", rigging = true } = input;
  if (!isKind(kind) || !isSize(size) || typeof rigging !== "boolean") fail("Navio inválido.");
  // o galeão só tem um tamanho
  if (!shipSizes(kind).includes(size)) fail("Navio inválido.");
  return {
    kind,
    size,
    col: coord(input.col),
    row: coord(input.row),
    rotation: input.rotation === undefined ? 0 : rotationOf(input.rotation),
    seed: input.seed === undefined ? Math.floor(Math.random() * SHIP_SEEDS) : seedOf(input.seed),
    rigging,
  };
}

function findShip(ships: Ship[], id: unknown): Ship {
  return ships.find((ship) => ship.id === id) ?? fail("Navio não encontrado.");
}

export const shipHandlers: HandlerMap = {
  "ship:add": (store, player, payload) => {
    requireGm(player);
    const storey = storeyOf(store, player);
    const ship: Ship = { id: newId(), ...parseShip(payload) };
    requirePointsInFrame(storey, shipEnds(ship));
    if (storey.ships.length >= LIMITS.ships) fail("Limite de {n} navios por cena.", { n: LIMITS.ships });
    storey.ships.push(ship);
    return [ship.id];
  },

  "ship:update": (store, player, payload) => {
    requireGm(player);
    const storey = pieceStorey(store, player, "ships", payload?.id);
    const ship = findShip(storey.ships, payload?.id);
    // Confere tudo (com o resultado inteiro) antes de mudar.
    const next = parseShip({
      kind: payload.kind ?? ship.kind,
      size: payload.size ?? ship.size,
      col: payload.col ?? ship.col,
      row: payload.row ?? ship.row,
      rotation: payload.rotation ?? ship.rotation,
      seed: payload.seed ?? ship.seed,
      rigging: payload.rigging ?? ship.rigging,
    });
    // só o que muda o lugar é conferido: navio que a moldura nova deixou de fora ainda esconde as velas ou varia
    const placed = ["kind", "size", "col", "row", "rotation"] as const;
    if (placed.some((field) => next[field] !== ship[field])) requirePointsInFrame(storey, shipEnds(next));
    Object.assign(ship, next);
  },

  "ship:remove": (store, player, payload) => {
    requireGm(player);
    const ids = payload?.ids;
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) fail("Navio inválido.");
    const removing = new Set<string>(ids);
    for (const storey of store.game.battle.storeys) storey.ships = storey.ships.filter((ship) => !removing.has(ship.id));
  },
};
