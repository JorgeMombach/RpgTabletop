import { randomUUID } from "node:crypto";
import { LIMITS, type WaterCurrent } from "@rpg/shared";
import { fail } from "../validate";
import { requireGm } from "./combatants";
import type { HandlerMap } from "./types";
import { flatPoints, requirePointsInFrame } from "./frameRule";
import { pieceStorey, storeyOf } from "../storey";

/**
 * Linha de correnteza (água animada, docs/design/agua.md), do mestre ou do arquivo de sessão, sem o id: pares x, y em
 * casas, no sentido em que a água corre, pelo menos dois pontos. Guardada em centésimos de casa.
 */
export function parseCurrent(raw: unknown): Omit<WaterCurrent, "id"> {
  const points = typeof raw === "object" && raw !== null && "points" in raw ? raw.points : undefined;
  const coord = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= LIMITS.gridCoord;
  if (!Array.isArray(points) || points.length < 4 || points.length % 2 !== 0) fail("Correnteza inválida.");
  if (points.length > LIMITS.currentNumbers) fail("Correnteza longa demais: risque em partes.");
  const values: unknown[] = points;
  const rounded: number[] = [];
  for (const value of values) {
    if (!coord(value)) fail("Correnteza inválida.");
    rounded.push(Math.round(value * 100) / 100);
  }
  return { points: rounded };
}

export const currentHandlers: HandlerMap = {
  "current:add": (store, player, payload) => {
    requireGm(player);
    const storey = storeyOf(store, player);
    const current: WaterCurrent = { id: randomUUID(), ...parseCurrent(payload) };
    requirePointsInFrame(storey, flatPoints(current.points));
    if (storey.currents.length >= LIMITS.currents) fail("Limite de correntezas da cena atingido.");
    storey.currents.push(current);
    return [current.id];
  },

  "current:update": (store, player, payload) => {
    requireGm(player);
    const storey = pieceStorey(store, player, "currents", payload?.id);
    const current = storey.currents.find((candidate) => candidate.id === payload?.id);
    if (!current) fail("Correnteza não encontrada.");
    // Valida tudo antes de trocar (a recusa não muda nada).
    const points = parseCurrent(payload).points;
    requirePointsInFrame(storey, flatPoints(points));
    current.points = points;
  },

  "current:remove": (store, player, payload) => {
    requireGm(player);
    const ids = payload?.ids;
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) fail("Correnteza inválida.");
    const removing = new Set<string>(ids);
    for (const storey of store.game.battle.storeys) storey.currents = storey.currents.filter((current) => !removing.has(current.id));
  },
};
