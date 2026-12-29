import { randomBytes } from "node:crypto";
import { HOUSE_COVERS, HOUSE_MODELS, houseCorners, LIMITS, type House, type HouseCover, type HouseModel } from "@rpg/shared";
import { fail, requireNumber } from "../validate";
import { requireGm } from "./combatants";
import { requirePointsInFrame } from "./frameRule";
import type { HandlerMap } from "./types";
import { pieceStorey, storeyOf } from "../storey";

/** Id curto (8 caracteres), como os objetos: o estado vai inteiro a cada ação. */
const newId = () => randomBytes(6).toString("base64url");

const isModel = (raw: unknown): raw is HouseModel => HOUSE_MODELS.some((model) => model === raw);
const isCover = (raw: unknown): raw is HouseCover => HOUSE_COVERS.some((cover) => cover === raw);

/** Centro da casa em casas do grid, em centésimos. */
function coord(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw) || Math.abs(raw) > LIMITS.gridCoord) fail("Lugar da casa inválido.");
  return Math.round(raw * 100) / 100;
}

/** Giro em graus inteiros, de 0 a 359. */
const rotationOf = (raw: unknown) => ((Math.round(requireNumber(raw, "Giro da casa", -3600, 3600)) % 360) + 360) % 360;
/** Versões sorteadas de cada casa, como nos objetos. */
const HOUSE_SEEDS = 2 ** 16;
const blocksOf = (raw: unknown) => (typeof raw === "boolean" ? raw : fail("Casa inválida."));
const seedOf = (raw: unknown) => Math.round(requireNumber(raw, "Variação da casa", 0, 2 ** 31 - 1));

/** Valida uma casa inteira (do mestre ou do arquivo de sessão), sem o id. O que falta vem do padrão. */
export function parseHouse(raw: unknown): Omit<House, "id"> {
  if (typeof raw !== "object" || raw === null) fail("Casa inválida.");
  const input: Partial<Record<keyof House, unknown>> = raw;
  const { model, cover = "clay" } = input;
  if (!isModel(model) || !isCover(cover)) fail("Casa inválida.");
  return {
    model,
    cover,
    col: coord(input.col),
    row: coord(input.row),
    rotation: input.rotation === undefined ? 0 : rotationOf(input.rotation),
    seed: input.seed === undefined ? Math.floor(Math.random() * HOUSE_SEEDS) : seedOf(input.seed),
    blocks: input.blocks === undefined ? true : blocksOf(input.blocks),
  };
}

function findHouse(houses: House[], id: unknown): House {
  return houses.find((house) => house.id === id) ?? fail("Casa não encontrada.");
}

export const houseHandlers: HandlerMap = {
  "house:add": (store, player, payload) => {
    requireGm(player);
    const storey = storeyOf(store, player);
    const house: House = { id: newId(), ...parseHouse(payload) };
    requirePointsInFrame(storey, houseCorners(house));
    if (storey.houses.length >= LIMITS.houses) fail("Limite de {n} casas de telhado por cena.", { n: LIMITS.houses });
    storey.houses.push(house);
    return [house.id];
  },

  "house:update": (store, player, payload) => {
    requireGm(player);
    const storey = pieceStorey(store, player, "houses", payload?.id);
    const house = findHouse(storey.houses, payload?.id);
    // Confere tudo (com o resultado inteiro) antes de mudar.
    const next = parseHouse({
      model: payload.model ?? house.model,
      cover: payload.cover ?? house.cover,
      col: payload.col ?? house.col,
      row: payload.row ?? house.row,
      rotation: payload.rotation ?? house.rotation,
      seed: payload.seed ?? house.seed,
      blocks: payload.blocks ?? house.blocks,
    });
    // só o que muda o lugar é conferido: a casa que a moldura nova deixou de fora ainda troca de telhado
    const moved = next.col !== house.col || next.row !== house.row || next.rotation !== house.rotation || next.model !== house.model;
    if (moved) requirePointsInFrame(storey, houseCorners(next));
    Object.assign(house, next);
  },

  "house:remove": (store, player, payload) => {
    requireGm(player);
    const ids = payload?.ids;
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) fail("Casa inválida.");
    const removing = new Set<string>(ids);
    for (const storey of store.game.battle.storeys) storey.houses = storey.houses.filter((house) => !removing.has(house.id));
  },
};
