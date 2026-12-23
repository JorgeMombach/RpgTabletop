import { randomUUID } from "node:crypto";
import {
  emptyFog,
  generateScene,
  LIMITS,
  parseSceneGenOptions,
  type Bridge,
  type House,
  type GridPos,
  type MapProp,
  type MapTorch,
  type Scene,
  type Stair,
  type StoredScene,
  type Wall,
  type WaterCurrent,
} from "@rpg/shared";
import { allCombatants, resetCombat } from "../combat";
import type { Store } from "../store";
import { fail } from "../validate";
import { defaultWeather } from "../weather";
import { requireGm } from "./combatants";
import { markFloors } from "./floor";
import { markRelief } from "./relief";
import { markTerrain } from "./terrain";
import type { HandlerMap } from "./types";
import { syncLight } from "./clock";

export function sceneName(raw: unknown): string {
  const name = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, LIMITS.sceneName) : "";
  return name || fail("Dê um nome à cena.");
}

/** Recusa se a sessão já tem todas as cenas. */
export function requireSceneRoom(store: Store) {
  if (store.game.scenes.length >= LIMITS.scenes) fail("Limite de {n} cenas.", { n: LIMITS.scenes });
}

/** Põe a cena no fim da lista e devolve o id dela. */
export function addScene(store: Store, name: string, stored: StoredScene): string {
  const scene: Scene = { id: randomUUID(), name, stored };
  store.game.scenes.push(scene);
  return scene.id;
}

function findScene(store: Store, id: unknown): Scene {
  return store.game.scenes.find((s) => s.id === id) ?? fail("Cena não encontrada.");
}

/**
 * Cena vazia com o mesmo grid da atual (mapas da mesma campanha costumam ter a mesma escala). A do mundo esconde o grid e
 * tem a moldura do tamanho dele: isso não passa para a cena nova.
 */
export function emptyScene(store: Store): StoredScene {
  const { map: activeMap, world } = store.game.battle;
  const { frame: _frame, ...unframed } = activeMap;
  const map = world ? { ...unframed, showGrid: true } : activeMap;
  return {
    map: { ...map, image: null, imageVersion: 0, rotation: 0, imageScale: 1 },
    mobs: [],
    npcs: [],
    effects: [],
    drawings: [],
    walls: [],
    torches: [],
    chests: [],
    props: [],
    bridges: [],
    ships: [],
    houses: [],
    stairs: [],
    currents: [],
    weather: defaultWeather(),
    fog: emptyFog(),
    allyPos: {},
  };
}

/** Tira o conteúdo da cena ativa de `battle` (com as posições dos aliados) para guardar. */
export function storeActive(store: Store): StoredScene {
  const { battle, allies } = store.game;
  const allyPos: Record<string, GridPos> = {};
  for (const a of allies) if (a.pos) allyPos[a.id] = a.pos;
  const {
    map,
    mobs,
    npcs,
    effects,
    drawings,
    walls,
    torches,
    chests,
    props,
    bridges,
    ships,
    houses,
    stairs,
    currents,
    weather,
    fog,
    terrain,
    relief,
    floors,
    world,
  } = battle;
  return {
    map,
    mobs,
    npcs,
    effects,
    drawings,
    walls,
    torches,
    chests,
    props,
    bridges,
    ships,
    houses,
    stairs,
    currents,
    weather,
    fog,
    ...(terrain && { terrain }),
    ...(relief && { relief }),
    ...(floors && { floors }),
    ...(world && { world }),
    allyPos,
  };
}

export const sceneHandlers: HandlerMap = {
  "scene:add": (store, player, payload) => {
    requireGm(player);
    requireSceneRoom(store);
    return [addScene(store, sceneName(payload?.name), emptyScene(store))];
  },

  "scene:generate": (store, player, payload) => {
    requireGm(player);
    requireSceneRoom(store);
    // Tudo validado antes de mexer no estado; o servidor refaz a geração pela semente (o cliente não manda o mapa).
    const options = parseSceneGenOptions(payload);
    if (typeof options === "string") fail(options);
    const name = sceneName(payload?.name);
    const generated = generateScene(options);
    const stored = emptyScene(store);
    const { grid: _grid, ...map } = stored.map;
    stored.map = { ...map, frame: { cols: generated.cols, rows: generated.rows, style: generated.frameStyle }, wallStyle: generated.wallStyle };
    stored.terrain = generated.terrain;
    stored.floors = generated.floors;
    if (Object.keys(generated.relief).length > 0) stored.relief = generated.relief;
    stored.walls = generated.walls.map((wall): Wall => ({ ...wall, id: randomUUID() }));
    stored.torches = generated.torches.map((torch): MapTorch => ({ ...torch, id: randomUUID() }));
    stored.props = generated.props.map((prop): MapProp => ({ ...prop, id: randomUUID() }));
    stored.stairs = generated.stairs.map((stair): Stair => ({ ...stair, id: randomUUID() }));
    stored.bridges = generated.bridges.map((bridge): Bridge => ({ ...bridge, id: randomUUID() }));
    stored.houses = (generated.houses ?? []).map((house): House => ({ ...house, id: randomUUID() }));
    stored.currents = generated.currents.map((current): WaterCurrent => ({ ...current, id: randomUUID() }));
    if (generated.indoor) stored.weather = { ...stored.weather, indoor: true };
    return [addScene(store, name, stored)];
  },

  "scene:rename": (store, player, payload) => {
    requireGm(player);
    const scene = findScene(store, payload?.id);
    scene.name = sceneName(payload.name);
  },

  "scene:remove": (store, player, payload) => {
    requireGm(player);
    const scene = findScene(store, payload?.id);
    if (scene.id === store.game.sceneId) fail("Esta é a cena atual: troque de cena antes de apagar.");
    store.game.scenes = store.game.scenes.filter((s) => s !== scene);
    if (store.game.worldSceneId === scene.id) store.game.worldSceneId = null;
  },

  "scene:switch": (store, player, payload) => {
    requireGm(player);
    const { game } = store;
    const target = findScene(store, payload?.id);
    if (target.id === game.sceneId) return;
    if (game.battle.combat.active) fail("Encerre o combate antes de trocar de cena.");
    const next = target.stored ?? fail("Cena não encontrada.");
    const current = findScene(store, game.sceneId);

    // A ordem de iniciativa é da cena que sai: zera tudo, como no fim do combate.
    resetCombat(store);
    for (const c of allCombatants(store)) c.initiative = c.initRoll = null;
    // A disputa do loot é da cena que sai: acaba sem entregar nada.
    store.lootCount = null;
    store.lootResults = null;
    current.stored = storeActive(store);
    delete target.stored;
    game.sceneId = target.id;

    const { allyPos, ...content } = next;
    // Versão nova da imagem: o servidor reenvia o mapa a todos.
    const imageVersion = game.battle.map.imageVersion + 1;
    Object.assign(game.battle, content, { map: { ...content.map, imageVersion } });
    // Terreno é da cena: a que abre fica com o dela (ou nenhum), e todos recebem o inteiro.
    if (content.terrain) game.battle.terrain = content.terrain;
    else delete game.battle.terrain;
    if (content.relief) game.battle.relief = content.relief;
    else delete game.battle.relief;
    if (content.floors) game.battle.floors = content.floors;
    else delete game.battle.floors;
    if (game.battle.world || content.world) store.worldDirty = true;
    if (content.world) game.battle.world = content.world;
    else delete game.battle.world;
    markTerrain(store, "all");
    markRelief(store, "all");
    markFloors(store, "all");
    for (const a of game.allies) a.pos = allyPos[a.id] ?? null;
    // O "Desfazer" de remoção é da cena que saiu.
    store.removedMobs.clear();
    // Relógio único (B-32): a cena que abre fica com a hora do jogo.
    syncLight(store);
  },
};
