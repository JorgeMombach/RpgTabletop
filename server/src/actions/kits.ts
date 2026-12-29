import { randomUUID } from "node:crypto";
import {
  APP_VERSION,
  geometryOf,
  KIT_FILE_FORMAT,
  KIT_PARTS,
  kitCreatureCount,
  kitPiecesAt,
  kitPiecesIn,
  kitThingCount,
  kitThingPoints,
  LIMITS,
  NAME_MAX_LENGTH,
  sconceHasWall,
  touchesWall,
  WALL_CLEARANCE,
  type Combatant,
  type GridPos,
  type KitFile,
  type KitPieces,
  type KitSummary,
  type MapPoint,
  type SceneKit,
  type Storey,
} from "@rpg/shared";
import { allCombatants } from "../combat";
import { parseKitFile } from "../session-file";
import type { Store } from "../store";
import { fail, isRecord } from "../validate";
import { cancelCount } from "./chests";
import { putHiddenLast } from "../hiddenNumbers";
import { numberInUse, removeManyForUndo, requireGm } from "./combatants";
import { requirePointsInFrame } from "./frameRule";
import { settleSpots } from "./groups";
import { gridPosOf } from "./map";
import { requireOffWall } from "./props";
import { copyName, freshPieces } from "./sceneFiles";
import type { HandlerMap } from "./types";
import { onStorey, putAt, storeyOf } from "../storey";

/**
 * Conjuntos prontos (B-89, docs/design/biblioteca-de-cenas.md): um pedaço da cena guardado na sessão, para pôr em outro
 * lugar. O conjunto é preparo: entra e sai sempre com criaturas novas em folha e ids novos.
 */

function kitName(raw: unknown): string {
  const name = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, LIMITS.kitName) : "";
  return name || fail("Dê um nome ao conjunto.");
}

const sameName = (first: string, second: string) => first.toLocaleLowerCase("pt-BR") === second.toLocaleLowerCase("pt-BR");

function requireFreeName(store: Store, name: string, current?: SceneKit) {
  if (store.game.kits.some((kit) => kit !== current && sameName(kit.name, name))) fail("Já existe um conjunto chamado {name}.", { name });
}

function requireKitRoom(store: Store) {
  if (store.game.kits.length >= LIMITS.kits) fail("Limite de {n} conjuntos: apague algum.", { n: LIMITS.kits });
}

function findKit(store: Store, id: unknown): SceneKit {
  return store.game.kits.find((kit) => kit.id === id) ?? fail("Conjunto não encontrado.");
}

function areaPoint(raw: unknown): MapPoint {
  const ok = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= LIMITS.gridCoord;
  if (!isRecord(raw) || !ok(raw.col) || !ok(raw.row)) fail("Área inválida.");
  return { col: raw.col, row: raw.row };
}

/** Os ids que o mestre desmarcou na lista. */
function withoutOf(raw: unknown): ReadonlySet<string> {
  if (raw === undefined) return new Set();
  if (!Array.isArray(raw) || !raw.every((id): id is string => typeof id === "string")) fail("Área inválida.");
  return new Set(raw);
}

export function kitSummary({ id, name, grid, pieces }: SceneKit): KitSummary {
  return { id, name, grid, creatures: kitCreatureCount(pieces), things: kitThingCount(pieces) };
}

export function exportKit(store: Store, kitId: unknown): KitFile {
  const { id: _id, ...kit } = findKit(store, kitId);
  return { app: "jamals-tabletop", kind: "kit", format: KIT_FILE_FORMAT, appVersion: APP_VERSION, savedAt: new Date().toISOString(), ...kit };
}

/** O que há no andar: as peças e as criaturas. */
function piecesOf(store: Store, storey: Storey): KitPieces {
  const { mobs, npcs } = store.game.battle;
  return { ...storey, mobs: onStorey(storey, mobs), npcs: onStorey(storey, npcs) };
}

/** Recusa se alguma peça passar do limite da cena, sair da moldura ou cair em cima de uma parede que já está lá. */
function requireKitFits(store: Store, storey: Storey, pieces: KitPieces) {
  // O limite de peças é de cada andar; o de criaturas, da cena.
  const { mobs, npcs } = store.game.battle;
  const placed: KitPieces = { ...storey, mobs, npcs };
  const over = (part: keyof KitPieces, limit: number) => placed[part].length + pieces[part].length > limit;
  if (over("walls", LIMITS.walls)) fail("Limite de {n} paredes e portas no mapa.", { n: LIMITS.walls });
  if (over("torches", LIMITS.mapTorches)) fail("Limite de {n} tochas no mapa: apague algumas.", { n: LIMITS.mapTorches });
  if (over("chests", LIMITS.chests)) fail("Limite de {n} baús no mapa.", { n: LIMITS.chests });
  if (over("props", LIMITS.props)) fail("Limite de {n} objetos no mapa.", { n: LIMITS.props });
  if (over("effects", LIMITS.effects)) fail("Limite de {n} efeitos no mapa.", { n: LIMITS.effects });
  if (over("houses", LIMITS.houses)) fail("Limite de {n} casas de telhado por cena.", { n: LIMITS.houses });
  if (over("ships", LIMITS.ships)) fail("Limite de {n} navios por cena.", { n: LIMITS.ships });
  if (over("bridges", LIMITS.bridges)) fail("Limite de pontes da cena atingido.");
  if (over("stairs", LIMITS.stairs)) fail("Limite de escadas da cena atingido.");
  // Acima disso o arquivo de sessão não abre.
  if (over("mobs", LIMITS.sceneCreatures) || over("npcs", LIMITS.sceneCreatures)) fail("Limite de {n} mobs ou NPCs por cena.", { n: LIMITS.sceneCreatures });

  const points = kitThingPoints(pieces, storey.map.grid ?? "square");
  if (points.some(({ x, y }) => Math.max(Math.abs(x), Math.abs(y)) > LIMITS.gridCoord)) fail("Posição inválida.");
  requirePointsInFrame(storey, points);

  const geometry = geometryOf(storey.map.grid);
  for (const prop of pieces.props) requireOffWall(prop, storey.walls);
  for (const chest of pieces.chests) {
    if (storey.chests.some((other) => other.col === chest.col && other.row === chest.row)) fail("Já tem um baú nessa casa.");
    if (touchesWall(geometry.center(chest), WALL_CLEARANCE.chest, storey.walls)) fail("Aí tem uma parede.");
  }
  for (const torch of pieces.torches) {
    const spot = { x: torch.col, y: torch.row };
    if (torch.style !== "sconce") {
      if (touchesWall(spot, WALL_CLEARANCE.torch, storey.walls)) fail("Aí tem uma parede.");
    } else if (!sconceHasWall(spot, [...storey.walls, ...pieces.walls])) fail("A arandela precisa de uma parede.");
  }
}

/** Nome repetido na cena vira o próximo número livre ("Goblin 1" → "Goblin 4"); os outros ficam como foram guardados. */
function renumber(store: Store, creatures: Combatant[]) {
  const keyOf = (name: string) => name.toLocaleLowerCase("pt-BR");
  const inScene = new Set(allCombatants(store).map(({ name }) => keyOf(name)));
  const taken = new Set([...inScene, ...creatures.map(({ name }) => keyOf(name))]);
  for (const creature of creatures) {
    const base = creature.name.replace(/\s+\d+$/, "");
    const counter = creature.templateId ? (store.mobCounters.get(creature.templateId) ?? 0) : 0;
    if (inScene.has(keyOf(creature.name))) {
      for (let number = Math.max(counter, numberInUse(store, base)) + 1; ; number++) {
        const suffix = ` ${number}`;
        const name = base.slice(0, NAME_MAX_LENGTH - suffix.length).trimEnd() + suffix;
        if (taken.has(keyOf(name))) continue;
        creature.name = name;
        taken.add(keyOf(name));
        break;
      }
    }
    // O próximo que sair do bestiário continua daqui.
    const number = Number(/\s(\d+)$/.exec(creature.name)?.[1] ?? 0);
    if (creature.templateId && number > counter) store.mobCounters.set(creature.templateId, number);
  }
}

function placeKit(store: Store, storey: Storey, kit: SceneKit, spot: GridPos, gmId: string): string {
  const { battle } = store.game;
  if (kit.grid !== (storey.map.grid ?? "square")) fail("Este conjunto é de uma cena com outro tipo de grid.");
  const pieces = freshPieces(store, kitPiecesAt(kit, spot), gmId);
  requireKitFits(store, storey, pieces);
  const creatures = [...pieces.mobs, ...pieces.npcs];
  const spots = settleSpots(
    storey,
    onStorey(storey, allCombatants(store)),
    creatures.flatMap((member) => (member.pos ? [{ member, pos: member.pos, placed: true }] : [])),
  );

  // Conferido: daqui em diante nada recusa.
  for (const [creature, pos] of spots) putAt(storey, creature, pos);
  renumber(store, creatures);
  battle.mobs.push(...pieces.mobs);
  battle.npcs.push(...pieces.npcs);
  putHiddenLast(store, creatures);
  storey.props.push(...pieces.props);
  storey.torches.push(...pieces.torches);
  storey.chests.push(...pieces.chests);
  storey.effects.push(...pieces.effects);
  if (pieces.walls.length > 0) storey.walls = [...storey.walls, ...pieces.walls];
  storey.houses.push(...pieces.houses);
  storey.bridges.push(...pieces.bridges);
  storey.stairs.push(...pieces.stairs);
  storey.ships.push(...pieces.ships);

  const placementId = randomUUID();
  store.kitPlacements.set(placementId, new Set(KIT_PARTS.flatMap((part) => pieces[part].map(({ id }) => id))));
  return placementId;
}

/** Tira da cena o que ainda está nela do conjunto; o que o mestre já apagou não atrapalha. */
function undoPlacement(store: Store, placementId: unknown) {
  const placed = (typeof placementId === "string" && store.kitPlacements.get(placementId)) || fail("Não dá mais para desfazer esse conjunto.");
  const { battle } = store.game;
  const creatureIds = [...battle.mobs, ...battle.npcs].flatMap(({ id }) => (placed.has(id) ? [id] : []));
  if (creatureIds.length > 0) removeManyForUndo(store, creatureIds);
  const stays = ({ id }: { id: string }) => !placed.has(id);
  for (const storey of battle.storeys) {
    for (const chest of storey.chests) if (!stays(chest)) cancelCount(store, chest.id);
    storey.props = storey.props.filter(stays);
    storey.torches = storey.torches.filter(stays);
    storey.chests = storey.chests.filter(stays);
    storey.effects = storey.effects.filter(stays);
    if (!storey.walls.every(stays)) storey.walls = storey.walls.filter(stays);
    storey.houses = storey.houses.filter(stays);
    storey.bridges = storey.bridges.filter(stays);
    storey.stairs = storey.stairs.filter(stays);
    storey.ships = storey.ships.filter(stays);
  }
  store.kitPlacements.delete(String(placementId));
}

export const kitHandlers: HandlerMap = {
  "kit:save": (store, player, payload) => {
    requireGm(player);
    requireKitRoom(store);
    const name = kitName(payload?.name);
    requireFreeName(store, name);
    if (!isRecord(payload.area)) fail("Área inválida.");
    const area = { from: areaPoint(payload.area.from), to: areaPoint(payload.area.to) };
    const storey = storeyOf(store, player);
    const grid = storey.map.grid ?? "square";
    const playerIds = new Set([...store.players.values()].flatMap(({ id, role }) => (role === "player" ? [id] : [])));
    const chosen = kitPiecesIn(piecesOf(store, storey), area, grid, { without: withoutOf(payload.without), playerIds });
    const pieces = freshPieces(store, chosen, player.id);
    if (kitCreatureCount(pieces) + kitThingCount(pieces) === 0) fail("Não há nada para guardar nessa área.");
    const anchor = geometryOf(grid).cellAt({ x: (area.from.col + area.to.col) / 2, y: (area.from.row + area.to.row) / 2 });
    const kit: SceneKit = { id: randomUUID(), name, grid, anchor, pieces };
    store.game.kits.push(kit);
    return [kit.id];
  },

  "kit:rename": (store, player, payload) => {
    requireGm(player);
    const kit = findKit(store, payload?.id);
    const name = kitName(payload.name);
    requireFreeName(store, name, kit);
    kit.name = name;
  },

  "kit:remove": (store, player, payload) => {
    requireGm(player);
    const removed = findKit(store, payload?.id);
    store.game.kits = store.game.kits.filter((kit) => kit !== removed);
  },

  "kit:place": (store, player, payload) => {
    requireGm(player);
    const kit = findKit(store, payload?.id);
    const spot = gridPosOf(payload.at) ?? fail("Posição inválida.");
    return [placeKit(store, storeyOf(store, player), kit, spot, player.id)];
  },

  "kit:undo": (store, player, payload) => {
    requireGm(player);
    undoPlacement(store, payload?.placementId);
  },

  "kit:import": (store, player, payload) => {
    requireGm(player);
    requireKitRoom(store);
    const { name, pieces, ...kit } = parseKitFile(payload?.file);
    const names = store.game.kits.map((other) => other.name);
    // A mesma limpeza de quem guarda: um arquivo mexido à mão não traz ids repetidos nem invocação solta.
    const imported: SceneKit = {
      id: randomUUID(),
      name: names.some((other) => sameName(other, name)) ? copyName(names, name, LIMITS.kitName) : name,
      ...kit,
      pieces: freshPieces(store, pieces, player.id),
    };
    if (kitCreatureCount(imported.pieces) + kitThingCount(imported.pieces) === 0) fail("Este arquivo não tem nenhuma peça.");
    store.game.kits.push(imported);
    return [imported.id];
  },
};
