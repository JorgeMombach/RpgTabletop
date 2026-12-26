import { randomUUID } from "node:crypto";
import {
  FULL_WORLD,
  generateWorld,
  isWorldPicture,
  moveToSize,
  LIMITS,
  parseWorldGenOptions,
  validGroundLayers,
  WORLD_COLS,
  WORLD_LABEL_KINDS,
  WORLD_LABEL_SIZES,
  WORLD_MAX_TURN,
  WORLD_MIN_SIDE,
  WORLD_PIN_ICONS,
  WORLD_ROWS,
  WORLD_SIDE_STEP,
  WORLD_STYLES,
  WORLD_SYMBOLS,
  type WorldGround,
  type WorldLabel,
  type WorldMap,
  type WorldPicture,
  type WorldPin,
  type WorldPlace,
  type WorldRiver,
  type WorldStyle,
} from "@rpg/shared";
import { fail, isRecord, requireImage } from "../validate";
import type { Store } from "../store";
import { requireGm } from "./combatants";
import type { HandlerMap } from "./types";

const WORLD_LISTS = ["labels", "places", "pins"] as const;

function oneOf<Choice extends string>(raw: unknown, choices: readonly Choice[]): Choice {
  return choices.find((choice) => choice === raw) ?? fail("Mundo inválido.");
}

function numberIn(raw: unknown, min: number, max: number): number {
  return typeof raw === "number" && raw >= min && raw <= max ? raw : fail("Mundo inválido.");
}

function wholeIn(raw: unknown, min: number, max: number): number {
  return Number.isInteger(raw) ? numberIn(raw, min, max) : fail("Mundo inválido.");
}

function listOf(raw: unknown, max: number): unknown[] {
  return Array.isArray(raw) && raw.length <= max ? raw : fail("Mundo inválido.");
}

function record(raw: unknown): Record<string, unknown> {
  return isRecord(raw) ? raw : fail("Mundo inválido.");
}

function worldText(raw: unknown): string {
  return typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, LIMITS.worldText) : fail("Mundo inválido.");
}

function worldId(raw: unknown): string {
  return typeof raw === "string" && raw && raw.length <= 64 ? raw : fail("Mundo inválido.");
}

function worldName(raw: unknown): string {
  const name = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, LIMITS.sceneName) : "";
  return name || fail("Dê um nome ao mapa do mundo.");
}

const parseStyle = (raw: unknown): WorldStyle => oneOf(raw, WORLD_STYLES);

function parseRiver(raw: unknown): WorldRiver {
  const river = record(raw);
  if (typeof river.mouth !== "boolean") fail("Mundo inválido.");
  const points = listOf(river.points, LIMITS.worldRiverNumbers);
  if (points.length < 6 || points.length % 3 !== 0) fail("Mundo inválido.");
  // x, y e água de cada ponto
  const largest = [WORLD_COLS, WORLD_ROWS, WORLD_COLS * WORLD_ROWS * 4];
  return { mouth: river.mouth, points: points.map((value, index) => numberIn(value, 0, largest[index % 3])) };
}

function parseGround(raw: unknown): WorldGround {
  const { elevation, moisture, temperature, mountain, rivers } = record(raw);
  if (typeof elevation !== "string" || typeof moisture !== "string" || typeof temperature !== "string" || typeof mountain !== "string") fail("Mundo inválido.");
  const layers = { elevation, moisture, temperature, mountain };
  if (!validGroundLayers(layers)) fail("Mundo inválido.");
  return { ...layers, rivers: listOf(rivers, LIMITS.worldRivers).map(parseRiver) };
}

const sideOf = (raw: unknown, most: number) => {
  const side = wholeIn(raw, WORLD_MIN_SIDE, most);
  return side % WORLD_SIDE_STEP === 0 ? side : fail("Mundo inválido.");
};

function parsePicture(raw: Record<string, unknown>): WorldPicture {
  return { image: requireImage(raw.image, "Mapa", LIMITS.mapImageChars), cols: sideOf(raw.cols, WORLD_COLS), rows: sideOf(raw.rows, WORLD_ROWS) };
}

/** Num mundo de imagem, menor que o gerado, nada fica do lado de fora. */
function requireInside(ground: WorldMap["ground"], { x, y }: { x: number; y: number }) {
  const { cols, rows } = isWorldPicture(ground) ? ground : FULL_WORLD;
  if (x > cols || y > rows) fail("Mundo inválido.");
}

function parseLabel(raw: unknown): WorldLabel {
  const label = record(raw);
  const path = label.path === undefined ? undefined : listOf(label.path, LIMITS.worldPathNumbers);
  if (path && (path.length < 4 || path.length % 2 !== 0)) fail("Mundo inválido.");
  return {
    id: worldId(label.id),
    kind: oneOf(label.kind, WORLD_LABEL_KINDS),
    text: worldText(label.text) || fail("Mundo inválido."),
    x: numberIn(label.x, 0, WORLD_COLS),
    y: numberIn(label.y, 0, WORLD_ROWS),
    size: oneOf(label.size, WORLD_LABEL_SIZES),
    ...(path && { path: path.map((value, index) => numberIn(value, 0, index % 2 === 0 ? WORLD_COLS : WORLD_ROWS)) }),
    ...(label.turn !== undefined && label.turn !== 0 && { turn: wholeIn(label.turn, -WORLD_MAX_TURN, WORLD_MAX_TURN) }),
    ...(label.fixed === true && { fixed: true }),
    ...(label.hidden === true && { hidden: true }),
  };
}

function parsePlace(raw: unknown): WorldPlace {
  const place = record(raw);
  return {
    id: worldId(place.id),
    symbol: oneOf(place.symbol, WORLD_SYMBOLS),
    text: worldText(place.text),
    x: numberIn(place.x, 0, WORLD_COLS),
    y: numberIn(place.y, 0, WORLD_ROWS),
    seed: wholeIn(place.seed, 0, 2 ** 31 - 1),
    ...(place.sceneId !== undefined && { sceneId: worldId(place.sceneId) }),
    ...(place.fixed === true && { fixed: true }),
    ...(place.hidden === true && { hidden: true }),
  };
}

function parsePin(raw: unknown): WorldPin {
  const pin = record(raw);
  return {
    id: worldId(pin.id),
    icon: oneOf(pin.icon, WORLD_PIN_ICONS),
    ...(pin.image !== undefined && { image: requireImage(pin.image, "Imagem do marcador", LIMITS.worldPinChars) }),
    text: worldText(pin.text),
    x: numberIn(pin.x, 0, WORLD_COLS),
    y: numberIn(pin.y, 0, WORLD_ROWS),
    ...(pin.sceneId !== undefined && { sceneId: worldId(pin.sceneId) }),
    ...(pin.journalId !== undefined && { journalId: worldId(pin.journalId) }),
    ...(pin.hidden === true && { hidden: true }),
  };
}

const onlyOneParty = (pins: readonly WorldPin[]) => pins.filter(({ icon }) => icon === "party").length <= 1;

/** Mundo vindo do arquivo de sessão: tudo conferido e copiado. */
export function parseWorld(raw: unknown): WorldMap {
  const world = record(raw);
  const labels = listOf(world.labels, LIMITS.worldLabels).map(parseLabel);
  const places = listOf(world.places, LIMITS.worldPlaces).map(parsePlace);
  const pins = listOf(world.pins, LIMITS.worldPins).map(parsePin);
  const items = [...labels, ...places, ...pins];
  if (new Set(items.map((item) => item.id)).size !== items.length || !onlyOneParty(pins)) fail("Mundo inválido.");
  const land = record(world.ground);
  const ground = "image" in land ? parsePicture(land) : parseGround(land);
  for (const item of items) requireInside(ground, item);
  return { id: worldId(world.id), name: worldName(world.name), style: parseStyle(world.style), ground, labels, places, pins };
}

export function worldOf(store: Store, id: unknown): WorldMap | undefined {
  return store.game.worlds.find((world) => world.id === id);
}

function requireWorld(store: Store, id: unknown): WorldMap {
  return worldOf(store, id) ?? fail("Este mapa do mundo não existe mais.");
}

/** Recusa se a sessão já tem todos os mapas do mundo. */
function requireWorldRoom(store: Store) {
  if (store.game.worlds.length >= LIMITS.worlds) fail("Limite de {n} mapas do mundo: apague um.", { n: LIMITS.worlds });
}

/** Põe o mundo no fim da lista e devolve o id dele. */
function addWorld(store: Store, world: Omit<WorldMap, "id">): string {
  const id = randomUUID();
  store.game.worlds.push({ id, ...world });
  return id;
}

/** Troca o item de mesmo `id` ou põe no fim da lista; `max` só vale para item novo. */
function putItem<Item extends { id: string }>(list: Item[], item: Item, max: number, full: () => never) {
  const at = list.findIndex((candidate) => candidate.id === item.id);
  if (at >= 0) list[at] = item;
  else if (list.length >= max) full();
  else list.push(item);
}

export const worldHandlers: HandlerMap = {
  "world:put": (store, player, payload) => {
    requireGm(player);
    const world = requireWorld(store, payload?.id);
    const list = oneOf(payload.list, WORLD_LISTS);
    const draft = record(payload.item);
    const raw = { ...draft, id: draft.id ?? randomUUID() };
    // o mesmo `id` não pode estar em outra lista
    if (WORLD_LISTS.some((other) => other !== list && world[other].some((item) => item.id === raw.id))) fail("Mundo inválido.");
    if (list === "labels") {
      const label = parseLabel(raw);
      requireInside(world.ground, label);
      putItem(world.labels, label, LIMITS.worldLabels, () => fail("O mundo já tem {max} nomes, o máximo.", { max: LIMITS.worldLabels }));
      return [label.id];
    }
    if (list === "places") {
      const place = parsePlace(raw);
      requireInside(world.ground, place);
      if (!store.game.scenes.some((scene) => scene.id === place.sceneId)) delete place.sceneId;
      putItem(world.places, place, LIMITS.worldPlaces, () => fail("O mundo já tem {max} lugares, o máximo.", { max: LIMITS.worldPlaces }));
      return [place.id];
    }
    const pin = parsePin(raw);
    requireInside(world.ground, pin);
    // cena ou entrada apagada nesse meio-tempo (*Desfazer*): o marcador volta sem a ligação
    if (!store.game.scenes.some((scene) => scene.id === pin.sceneId)) delete pin.sceneId;
    if (!store.game.journal.some((entry) => entry.id === pin.journalId)) delete pin.journalId;
    if (pin.icon === "party" && world.pins.some((other) => other.icon === "party" && other.id !== pin.id))
      fail("O grupo já está neste mundo: arraste o marcador dele.");
    putItem(world.pins, pin, LIMITS.worldPins, () => fail("O mundo já tem {max} marcadores, o máximo.", { max: LIMITS.worldPins }));
    return [pin.id];
  },

  "world:remove": (store, player, payload) => {
    requireGm(player);
    const world = requireWorld(store, payload?.id);
    const list = WORLD_LISTS.find((candidate) => world[candidate].some((item) => item.id === payload.itemId)) ?? fail("Isto já não está no mapa.");
    const at = world[list].findIndex((item) => item.id === payload.itemId);
    world[list].splice(at, 1);
  },

  "world:share": (store, player, payload) => {
    requireGm(player);
    const id = payload?.id ?? null;
    store.game.sharedWorldId = id === null ? null : requireWorld(store, id).id;
  },

  "world:image": (store, player, payload) => {
    requireGm(player);
    const world = requireWorld(store, payload?.id);
    const { ground } = world;
    if (!isWorldPicture(ground)) fail("Só dá para trocar a imagem de um mapa feito de imagem.");
    const picture = parsePicture(record(payload));
    // a terra nova é outro objeto: é por ele que quem está com o mapa aberto sabe que mudou (`land`, em view.ts)
    Object.assign(world, moveToSize(world, ground, picture), { ground: picture });
  },

  "world:rename": (store, player, payload) => {
    requireGm(player);
    const world = requireWorld(store, payload?.id);
    world.name = worldName(payload.name);
  },

  "world:delete": (store, player, payload) => {
    requireGm(player);
    const { game } = store;
    const removed = requireWorld(store, payload?.id);
    game.worlds = game.worlds.filter((world) => world !== removed);
    if (game.sharedWorldId === removed.id) game.sharedWorldId = null;
  },

  "world:style": (store, player, payload) => {
    requireGm(player);
    const world = requireWorld(store, payload?.id);
    world.style = parseStyle(payload.style);
  },

  "world:generate": (store, player, payload) => {
    requireGm(player);
    requireWorldRoom(store);
    // Tudo validado antes de mexer no estado; o servidor refaz o mundo pela semente (o cliente não manda o mapa).
    const options = parseWorldGenOptions(payload);
    if (typeof options === "string") fail(options);
    const name = worldName(payload?.name);
    const style = parseStyle(payload?.style);
    const { ground, labels, places } = generateWorld(options);
    const world = {
      name,
      style,
      ground,
      labels: labels.map((label): WorldLabel => ({ ...label, id: randomUUID() })),
      places: places.map((place): WorldPlace => ({ ...place, id: randomUUID() })),
      pins: [],
    };
    return [addWorld(store, world)];
  },

  "world:import": (store, player, payload) => {
    requireGm(player);
    requireWorldRoom(store);
    const name = worldName(payload?.name);
    const style = parseStyle(payload?.style);
    const ground = parsePicture(record(payload));
    return [addWorld(store, { name, style, ground, labels: [], places: [], pins: [] })];
  },
};
