import { randomUUID } from "node:crypto";
import {
  APP_VERSION,
  emptyFog,
  LIMITS,
  SCENE_FILE_FORMAT,
  type Combatant,
  type KitPieces,
  type MapEffect,
  type SceneContent,
  type SceneFile,
} from "@rpg/shared";
import { parseSceneFile } from "../session-file";
import type { Store } from "../store";
import { requireGm } from "./combatants";
import { newPropId } from "./props";
import { addScene, findScene, requireSceneRoom, storeActive } from "./scenes";
import type { HandlerMap } from "./types";

/** "Taverna" → "Taverna (2)"; "Taverna (2)" → "Taverna (3)", sempre um nome livre e dentro do limite. */
export function copyName(names: string[], name: string, limit: number): string {
  const taken = new Set(names.map((other) => other.toLocaleLowerCase("pt-BR")));
  const base = name.replace(/ \(\d+\)$/, "");
  for (let number = 2; ; number++) {
    const suffix = ` (${number})`;
    const candidate = base.slice(0, limit - suffix.length).trimEnd() + suffix;
    if (!taken.has(candidate.toLocaleLowerCase("pt-BR"))) return candidate;
  }
}

/** O mob como no preparo: vida cheia, sem nada da luta. O lugar, a altura, a tocha e o *Oculto* ficam. */
function freshMob(store: Store, mob: Combatant, id: string): Combatant {
  const {
    tempHp: _tempHp,
    turnUsed: _turnUsed,
    walked: _walked,
    deathSaves: _deathSaves,
    ownerId: _ownerId,
    summonConcentration: _summonConcentration,
    summonRounds: _summonRounds,
    keepNumber: _keepNumber,
    ...rest
  } = mob;
  const fresh: Combatant = { ...rest, id, conditions: [], initiative: null, initRoll: null };
  const template = store.game.templates.find((candidate) => candidate.id === mob.templateId);
  if (fresh.phase && template) {
    // As fases que passaram não ficam no mob: a primeira vem do modelo.
    delete fresh.phase;
    delete fresh.phases;
    fresh.name = template.name;
    fresh.hpMax = template.hpMax;
    if (template.ac === undefined) delete fresh.ac;
    else fresh.ac = template.ac;
    if (template.phases) fresh.phases = structuredClone(template.phases);
  }
  if (!template) delete fresh.templateId;
  fresh.hp = fresh.hpMax;
  if (fresh.spellSlots) for (const slot of Object.values(fresh.spellSlots)) slot.used = 0;
  if (fresh.resources) for (const resource of fresh.resources) resource.used = 0;
  return fresh;
}

/** Os efeitos do cenário: ficam de fora os de jogador, os de aliado e os presos a quem não foi copiado. */
function freshEffects(store: Store, effects: MapEffect[], newIds: ReadonlyMap<string, string>, gmId: string): MapEffect[] {
  return effects.flatMap((effect) => {
    const { followId, casterId, revertTo, ...rest } = effect;
    if (store.players.get(effect.ownerId)?.role === "player") return [];
    if ((casterId && !newIds.has(casterId)) || (followId && !newIds.has(followId))) return [];
    const follow = followId && newIds.get(followId);
    const oldCaster = (revertTo?.casterId && newIds.get(revertTo.casterId)) || null;
    return {
      ...rest,
      id: randomUUID(),
      ownerId: gmId,
      casterId: (casterId && newIds.get(casterId)) || null,
      ...(follow && { followId: follow }),
      ...(revertTo && { revertTo: { ...revertTo, ownerId: gmId, casterId: oldCaster, concentration: revertTo.concentration && oldCaster !== null } }),
    };
  });
}

const renew = <Item extends { id: string }>(items: Item[]): Item[] => items.map((item) => ({ ...item, id: randomUUID() }));

/** As peças da cena como preparo (B-89): ids novos em tudo, criaturas novas em folha e nada dos jogadores. `newIds` recebe o id novo de cada criatura. */
export function freshPieces(store: Store, pieces: KitPieces, gmId: string, newIds = new Map<string, string>()): KitPieces {
  const { mobs, npcs, effects, chests, walls, torches, props, bridges, ships, houses, stairs } = structuredClone(pieces);
  const freshSide = (list: Combatant[]) =>
    list.flatMap((mob) => {
      if (mob.summonerId) return [];
      const id = randomUUID();
      newIds.set(mob.id, id);
      return freshMob(store, mob, id);
    });
  const [freshMobs, freshNpcs] = [freshSide(mobs), freshSide(npcs)];
  return {
    mobs: freshMobs,
    npcs: freshNpcs,
    effects: freshEffects(store, effects, newIds, gmId),
    chests: renew(chests).map(({ opened: _opened, ...chest }) => ({ ...chest, loot: renew(chest.loot) })),
    walls: renew(walls),
    torches: renew(torches),
    // Id curto, como os do `prop:add`: são centenas por cena.
    props: props.map((prop) => ({ ...prop, id: newPropId() })),
    bridges: renew(bridges),
    ships: renew(ships),
    houses: renew(houses),
    stairs: renew(stairs),
  };
}

/** Cópia da cena como preparo (B-89): as peças de `freshPieces`, o chão e os desenhos do mestre. Não muda `content`. */
export function freshScene(store: Store, content: SceneContent, gmId: string): SceneContent {
  const { drawings, fog, markers, zones, currents, ...rest } = structuredClone(content);
  const newIds = new Map<string, string>();
  const pieces = freshPieces(store, content, gmId, newIds);
  return {
    ...rest,
    ...pieces,
    drawings: renew(drawings.filter((drawing) => !drawing.authorId)),
    markers: renew(markers),
    // Armadas de novo, e revelando as criaturas da cópia.
    zones: renew(zones).map(({ spent: _spent, reveal, ...zone }) => {
      const copies = (reveal ?? []).flatMap((creatureId) => newIds.get(creatureId) ?? []);
      return { ...zone, ...(copies.length > 0 && { reveal: copies }) };
    }),
    currents: renew(currents),
    fog: { ...emptyFog(), enabled: fog.enabled, vision: fog.vision, range: fog.range },
  };
}

const sceneNames = (store: Store) => store.game.scenes.map((scene) => scene.name);

/** O conteúdo de uma cena da mesa, aberta ou guardada, sem as posições do grupo. */
function contentOf(store: Store, sceneId: unknown): { name: string; content: SceneContent } {
  const scene = findScene(store, sceneId);
  const { allyPos: _allyPos, ...content } = scene.stored ?? storeActive(store);
  return { name: scene.name, content };
}

/** A cena em formato de arquivo. O diário é de cada campanha: os marcadores vão sem a ligação com ele. */
export function exportScene(store: Store, gmId: string, sceneId: unknown): SceneFile {
  const { name, content } = contentOf(store, sceneId);
  const scene = freshScene(store, content, gmId);
  return {
    app: "jamals-tabletop",
    kind: "scene",
    format: SCENE_FILE_FORMAT,
    appVersion: APP_VERSION,
    savedAt: new Date().toISOString(),
    name,
    scene: { ...scene, markers: scene.markers.map(({ journalId: _journalId, ...marker }) => marker) },
  };
}

export const sceneFileHandlers: HandlerMap = {
  "scene:duplicate": (store, player, payload) => {
    requireGm(player);
    requireSceneRoom(store);
    const { name, content } = contentOf(store, payload?.id);
    return [addScene(store, copyName(sceneNames(store), name, LIMITS.sceneName), { ...freshScene(store, content, player.id), allyPos: {} })];
  },

  "scene:import": (store, player, payload) => {
    requireGm(player);
    requireSceneRoom(store);
    const { name, scene } = parseSceneFile(payload?.file);
    // A mesma limpeza de quem baixa: um arquivo mexido à mão não traz ids repetidos nem ligação com outra campanha.
    const content = freshScene(store, scene, player.id);
    content.markers = content.markers.map(({ journalId: _journalId, ...marker }) => marker);
    const taken = store.game.scenes.some((other) => other.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"));
    return [addScene(store, taken ? copyName(sceneNames(store), name, LIMITS.sceneName) : name, { ...content, allyPos: {} })];
  },
};
