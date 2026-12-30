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
  type Stair,
  type Storey,
  type SceneFile,
} from "@rpg/shared";
import { parseSceneFile } from "../session-file";
import type { Store } from "../store";
import { requireGm } from "./combatants";
import { newPropId } from "./props";
import { addScene, findScene, requireSceneRoom, storeActive } from "./scenes";
import type { HandlerMap } from "./types";

export const sameName = (first: string, second: string) => first.toLocaleLowerCase("pt-BR") === second.toLocaleLowerCase("pt-BR");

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

/** As peças de um andar ou de um conjunto, sem as criaturas. */
type StoreyParts = Omit<KitPieces, "mobs" | "npcs">;
type Creatures = Pick<KitPieces, "mobs" | "npcs">;

/** As criaturas como no preparo, com id novo e sem as invocações. `newIds` recebe o id novo de cada uma. */
function freshCreatures(store: Store, creatures: Creatures, newIds: Map<string, string>): Creatures {
  const freshSide = (list: Combatant[]) =>
    structuredClone(list).flatMap((mob) => {
      if (mob.summonerId) return [];
      const id = randomUUID();
      newIds.set(mob.id, id);
      return freshMob(store, mob, id);
    });
  return { mobs: freshSide(creatures.mobs), npcs: freshSide(creatures.npcs) };
}

/** As peças como preparo: ids novos em tudo e nada dos jogadores. `newIds`: o id novo de cada criatura. */
function freshParts(store: Store, pieces: StoreyParts, gmId: string, newIds: ReadonlyMap<string, string>): StoreyParts {
  const { effects, chests, walls, torches, props, bridges, ships, houses, stairs } = structuredClone(pieces);
  return {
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

/** As peças de um conjunto como preparo (B-89), criaturas inclusive. O conjunto não é de nenhum andar. */
export function freshPieces(store: Store, pieces: KitPieces, gmId: string): KitPieces {
  const newIds = new Map<string, string>();
  const { mobs, npcs } = freshCreatures(store, pieces, newIds);
  const offStorey = ({ storeyId: _storeyId, ...creature }: Combatant): Combatant => creature;
  return { mobs: mobs.map(offStorey), npcs: npcs.map(offStorey), ...freshParts(store, pieces, gmId, newIds) };
}

/** Cópia da cena como preparo (B-89): as peças de `freshPieces`, o chão e os desenhos do mestre. Não muda `content`. */
export function freshScene(store: Store, content: SceneContent, gmId: string): SceneContent {
  const newIds = new Map<string, string>();
  const { mobs, npcs } = freshCreatures(store, content, newIds);
  const storeyIds = new Map(content.storeys.map(({ id }) => [id, randomUUID() as string]));
  const onCopy = ({ storeyId, ...creature }: Combatant): Combatant => {
    const copyId = storeyId && storeyIds.get(storeyId);
    return { ...creature, ...(copyId && { storeyId: copyId }) };
  };
  // As escadas da cópia levam aos andares da cópia.
  const linkedToCopy = ({ link, ...stair }: Stair): Stair => {
    const copyId = link && storeyIds.get(link.storeyId);
    return copyId ? { ...stair, link: { ...link, storeyId: copyId } } : stair;
  };
  const copyOf = (storey: Storey): Storey => {
    const copy = freshStorey(store, storey, gmId, newIds);
    return { ...copy, id: storeyIds.get(storey.id) ?? copy.id, stairs: copy.stairs.map(linkedToCopy) };
  };
  return {
    storeys: content.storeys.map(copyOf),
    mobs: mobs.map(onCopy),
    npcs: npcs.map(onCopy),
    weather: { ...content.weather },
  };
}

/** Cópia de um andar como preparo, com id novo. `newIds`: o id novo de cada criatura copiada junto. */
export function freshStorey(store: Store, storey: Storey, gmId: string, newIds: ReadonlyMap<string, string>): Storey {
  const { drawings, fog, markers, zones, currents, ...rest } = structuredClone(storey);
  return {
    ...rest,
    id: randomUUID(),
    ...freshParts(store, storey, gmId, newIds),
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

/** O diário é de cada campanha: os marcadores que vão ou vêm em arquivo ficam sem a ligação com ele. */
function withoutJournal(scene: SceneContent): SceneContent {
  const cut = (storey: Storey): Storey => ({ ...storey, markers: storey.markers.map(({ journalId: _journalId, ...marker }) => marker) });
  return { ...scene, storeys: scene.storeys.map(cut) };
}

const sceneNames = (store: Store) => store.game.scenes.map((scene) => scene.name);

/** O conteúdo de uma cena da mesa, aberta ou guardada, sem as posições do grupo. */
function contentOf(store: Store, sceneId: unknown): { name: string; content: SceneContent } {
  const scene = findScene(store, sceneId);
  const { allyPos: _allyPos, ...content } = scene.stored ?? storeActive(store);
  return { name: scene.name, content };
}

/** A cena em formato de arquivo. */
export function exportScene(store: Store, gmId: string, sceneId: unknown): SceneFile {
  const { name, content } = contentOf(store, sceneId);
  return {
    app: "jamals-tabletop",
    kind: "scene",
    format: SCENE_FILE_FORMAT,
    appVersion: APP_VERSION,
    savedAt: new Date().toISOString(),
    name,
    scene: withoutJournal(freshScene(store, content, gmId)),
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
    const content = withoutJournal(freshScene(store, scene, player.id));
    const taken = store.game.scenes.some((other) => other.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"));
    return [addScene(store, taken ? copyName(sceneNames(store), name, LIMITS.sceneName) : name, { ...content, allyPos: {} })];
  },
};
