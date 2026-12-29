import { randomBytes } from "node:crypto";
import { LIMITS, PROP_DEFAULTS, PROP_KINDS, propClearance, touchesWall, type MapProp, type PropKind, type Wall } from "@rpg/shared";
import { fail, requireNumber } from "../validate";
import { requireGm } from "./combatants";
import { requirePointsInFrame } from "./frameRule";
import type { HandlerMap } from "./types";
import { pieceStorey, storeyOf } from "../storey";

/**
 * Id curto (8 caracteres): o estado vai inteiro a cada ação, e com centenas de objetos o UUID era quase metade do
 * peso. Até 800 por cena, repetir é desprezível.
 */
export const newPropId = () => randomBytes(6).toString("base64url");

/** Ponto em casas, em centésimos (como as tochas). */
function coord(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw) || Math.abs(raw) > LIMITS.gridCoord) fail("Lugar do objeto inválido.");
  return Math.round(raw * 100) / 100;
}

const sizeOf = (raw: unknown) => Math.round(requireNumber(raw, "Tamanho do objeto", LIMITS.propSize.min, LIMITS.propSize.max) * 100) / 100;
/** Giro em graus inteiros, de 0 a 359. */
const rotationOf = (raw: unknown) => ((Math.round(requireNumber(raw, "Giro do objeto", -3600, 3600)) % 360) + 360) % 360;
/** Versões sorteadas de cada objeto: 65 mil bastam e o número fica curto (o estado vai inteiro a cada ação). */
const PROP_SEEDS = 2 ** 16;
const seedOf = (raw: unknown) => Math.round(requireNumber(raw, "Variação do objeto", 0, 2 ** 31 - 1));

function flag(raw: unknown): boolean {
  if (typeof raw !== "boolean") fail("Valor inválido.");
  return raw;
}

/** Valida um objeto inteiro (do mestre ou do arquivo de sessão), sem o id. */
export function parseProp(raw: unknown): Omit<MapProp, "id"> {
  const p = (raw ?? {}) as Record<string, unknown>;
  if (!PROP_KINDS.includes(p.kind as PropKind)) fail("Objeto inválido.");
  const kind = p.kind as PropKind;
  return {
    kind,
    col: coord(p.col),
    row: coord(p.row),
    size: p.size === undefined ? PROP_DEFAULTS[kind].size : sizeOf(p.size),
    rotation: p.rotation === undefined ? 0 : rotationOf(p.rotation),
    seed: p.seed === undefined ? Math.floor(Math.random() * PROP_SEEDS) : seedOf(p.seed),
    above: p.above === undefined ? PROP_DEFAULTS[kind].above : flag(p.above),
    blocks: p.blocks === undefined ? PROP_DEFAULTS[kind].blocks : flag(p.blocks),
  };
}

/** Objeto não fica em cima de parede (portas e janelas não contam): metade do pé, a partir do centro. */
export function requireOffWall(prop: Pick<MapProp, "kind" | "col" | "row" | "size">, walls: Wall[]) {
  if (touchesWall({ x: prop.col, y: prop.row }, propClearance(prop.kind, prop.size), walls)) fail("Aí tem uma parede.");
}

function findProp(props: MapProp[], id: unknown): MapProp {
  return props.find((p) => p.id === id) ?? fail("Objeto não encontrado.");
}

export const propHandlers: HandlerMap = {
  "prop:add": (store, player, payload) => {
    requireGm(player);
    const storey = storeyOf(store, player);
    const prop: MapProp = { id: newPropId(), ...parseProp(payload) };
    requirePointsInFrame(storey, [{ x: prop.col, y: prop.row }]);
    requireOffWall(prop, storey.walls);
    if (storey.props.length >= LIMITS.props) fail("Limite de {n} objetos no mapa.", { n: LIMITS.props });
    storey.props.push(prop);
    return [prop.id];
  },

  "prop:addMany": (store, player, payload) => {
    requireGm(player);
    const storey = storeyOf(store, player);
    const items = payload?.items;
    if (!Array.isArray(items) || items.length === 0 || items.length > LIMITS.props) fail("Objeto inválido.");
    // Confere todos antes de pôr algum.
    const added: MapProp[] = items.map((it) => ({ id: newPropId(), ...parseProp(it) }));
    requirePointsInFrame(
      storey,
      added.map((prop) => ({ x: prop.col, y: prop.row })),
    );
    for (const prop of added) requireOffWall(prop, storey.walls);
    if (storey.props.length + added.length > LIMITS.props) fail("Limite de {n} objetos no mapa.", { n: LIMITS.props });
    storey.props.push(...added);
    return added.map((p) => p.id);
  },

  "prop:update": (store, player, payload) => {
    requireGm(player);
    const storey = pieceStorey(store, player, "props", payload?.id);
    const prop = findProp(storey.props, payload?.id);
    // Confere tudo antes de mudar.
    const next: Partial<MapProp> = {};
    if (payload.col !== undefined) next.col = coord(payload.col);
    if (payload.row !== undefined) next.row = coord(payload.row);
    if (payload.size !== undefined) next.size = sizeOf(payload.size);
    if (payload.rotation !== undefined) next.rotation = rotationOf(payload.rotation);
    if (payload.seed !== undefined) next.seed = seedOf(payload.seed);
    if (payload.above !== undefined) next.above = flag(payload.above);
    if (payload.blocks !== undefined) next.blocks = flag(payload.blocks);
    // só mudar de lugar ou de tamanho é conferido: objeto antigo em cima de parede ainda pode girar
    if (next.col !== undefined || next.row !== undefined) requirePointsInFrame(storey, [{ x: next.col ?? prop.col, y: next.row ?? prop.row }]);
    if (next.col !== undefined || next.row !== undefined || next.size !== undefined) requireOffWall({ ...prop, ...next }, storey.walls);
    Object.assign(prop, next);
  },

  "prop:remove": (store, player, payload) => {
    requireGm(player);
    const ids = payload?.ids;
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > LIMITS.props) fail("Objeto não encontrado.");
    const storey = pieceStorey(store, player, "props", ids[0]);
    const gone = new Set(ids.map((id) => findProp(storey.props, id).id));
    storey.props = storey.props.filter((p) => !gone.has(p.id));
  },
};
