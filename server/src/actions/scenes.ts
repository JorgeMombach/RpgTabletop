import { randomUUID } from "node:crypto";
import {
  generateScene,
  LIMITS,
  parseSceneGenOptions,
  type Bridge,
  type House,
  type MapProp,
  type MapTorch,
  type Scene,
  type Stair,
  type StoredScene,
  type Storey,
  type StoreyPos,
  type Wall,
  type WaterCurrent,
} from "@rpg/shared";
import { allCombatants, resetCombat } from "../combat";
import type { Store } from "../store";
import { fail } from "../validate";
import { defaultWeather } from "../weather";
import { requireGm } from "./combatants";
import { markFloors } from "./floor";
import { frameOf } from "./map";
import { markRelief } from "./relief";
import { markTerrain } from "./terrain";
import { emptyStorey, entryStorey, nextImageVersion, putBack, sceneWeather, setIndoor } from "../storey";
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

export function findScene(store: Store, id: unknown): Scene {
  return store.game.scenes.find((s) => s.id === id) ?? fail("Cena não encontrada.");
}

/** Andar vazio com o grid e a moldura de outro. */
export function blankLike({ map }: Storey, name?: string): Storey {
  return emptyStorey({ ...map, image: null, imageVersion: 0, rotation: 0, imageScale: 1 }, name);
}

/** Cena vazia com o mesmo grid da atual (mapas da mesma campanha costumam ter a mesma escala). */
export function emptyScene(store: Store): StoredScene {
  return {
    storeys: [blankLike(entryStorey(store.game.battle))],
    mobs: [],
    npcs: [],
    weather: sceneWeather(defaultWeather()),
    allyPos: {},
  };
}

/** Tira o conteúdo da cena ativa de `battle` (com as posições dos aliados) para guardar. */
export function storeActive(store: Store): StoredScene {
  const { battle, allies } = store.game;
  const { storeys, mobs, npcs, weather } = battle;
  const allyPos: Record<string, StoreyPos> = {};
  for (const { id, pos, storeyId } of allies) if (pos && storeyId) allyPos[id] = { ...pos, storeyId };
  return { storeys, mobs, npcs, weather, allyPos };
}

export const sceneHandlers: HandlerMap = {
  "scene:add": (store, player, payload) => {
    requireGm(player);
    requireSceneRoom(store);
    const name = sceneName(payload?.name);
    const stored = emptyScene(store);
    const { map } = entryStorey(stored);
    if (payload.frame === null) delete map.frame;
    else if (payload.frame !== undefined) map.frame = frameOf(payload.frame);
    return [addScene(store, name, stored)];
  },

  "scene:generate": (store, player, payload) => {
    requireGm(player);
    requireSceneRoom(store);
    // Tudo validado antes de mexer no estado; o servidor refaz a geração pela semente (o cliente não manda o mapa).
    const options = parseSceneGenOptions(payload);
    if (typeof options === "string") fail(options);
    const name = sceneName(payload?.name);
    if (payload.fog !== undefined && typeof payload.fog !== "boolean") fail("Valor inválido.");
    if (payload.vision !== undefined && typeof payload.vision !== "boolean") fail("Valor inválido.");
    const generated = generateScene(options);
    const stored = emptyScene(store);
    const storey = entryStorey(stored);
    const { grid: _grid, ...map } = storey.map;
    storey.map = { ...map, frame: { cols: generated.cols, rows: generated.rows, style: generated.frameStyle }, wallStyle: generated.wallStyle };
    storey.terrain = generated.terrain;
    storey.floors = generated.floors;
    if (Object.keys(generated.relief).length > 0) storey.relief = generated.relief;
    storey.walls = generated.walls.map((wall): Wall => ({ ...wall, id: randomUUID() }));
    storey.torches = generated.torches.map((torch): MapTorch => ({ ...torch, id: randomUUID() }));
    storey.props = generated.props.map((prop): MapProp => ({ ...prop, id: randomUUID() }));
    storey.stairs = generated.stairs.map((stair): Stair => ({ ...stair, id: randomUUID() }));
    storey.bridges = generated.bridges.map((bridge): Bridge => ({ ...bridge, id: randomUUID() }));
    storey.houses = (generated.houses ?? []).map((house): House => ({ ...house, id: randomUUID() }));
    storey.currents = generated.currents.map((current): WaterCurrent => ({ ...current, id: randomUUID() }));
    if (payload.fog) storey.fog = { ...storey.fog, enabled: true, vision: payload.vision === true };
    setIndoor(storey, generated.indoor);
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
    const imageVersion = nextImageVersion(store);
    // O terreno, o relevo e o piso vão com os andares: a cena que abre fica com os dela, e todos recebem o inteiro.
    Object.assign(game.battle, content);
    for (const [index, storey] of content.storeys.entries()) {
      storey.map = { ...storey.map, imageVersion: imageVersion + index };
      markTerrain(store, storey, "all");
      markRelief(store, storey, "all");
      markFloors(store, storey, "all");
    }
    for (const ally of game.allies) putBack(ally, allyPos[ally.id]);
    // O "Desfazer" de remoção e de conjunto é da cena que saiu.
    store.removedMobs.clear();
    store.kitPlacements.clear();
    store.zoneAlerts = [];
    store.removedZones.clear();
    // Relógio único (B-32): a cena que abre fica com a hora do jogo.
    syncLight(store);
  },
};
