import { LIMITS, type Combatant, type Storey } from "@rpg/shared";
import { allCombatants } from "../combat";
import type { ServerPlayer, Store } from "../store";
import { entryStorey, onStorey, openStoreys, storeyById, storeyOf } from "../storey";
import { fail, requireInt } from "../validate";
import { cancelCount } from "./chests";
import { requireGm } from "./combatants";
import { markFloors } from "./floor";
import { markRelief } from "./relief";
import { copyName, freshStorey } from "./sceneFiles";
import { blankLike } from "./scenes";
import { markTerrain } from "./terrain";
import type { HandlerMap } from "./types";

/** Andares da cena aberta (B-88, docs/design/andares.md): o mestre monta; cada pessoa vê um por vez. */

function storeyName(raw: unknown): string {
  const name = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, LIMITS.storeyName) : "";
  return name || fail("Dê um nome ao andar.");
}

function findStorey(store: Store, id: unknown): Storey {
  return storeyById(store, id) ?? fail("Andar não encontrado.");
}

/** Só o mestre mexe nos andares, e no combate também: quem está neles não sai do lugar. */
function requireRoom(store: Store, player: ServerPlayer) {
  requireGm(player);
  if (store.game.battle.storeys.length >= LIMITS.storeys) fail("Limite de {n} andares por cena.", { n: LIMITS.storeys });
}

/** Passa a entrada para outro andar (só um tem a marca) e reenvia o mapa dele. */
function setEntry(store: Store, target: Storey) {
  const { storeys } = store.game.battle;
  if (entryStorey(store.game.battle) !== target) {
    const imageVersion = Math.max(...storeys.map(({ map }) => map.imageVersion)) + 1;
    target.map = { ...target.map, imageVersion };
    markTerrain(store, target, "all");
    markRelief(store, target, "all");
    markFloors(store, target, "all");
  }
  for (const storey of storeys) delete storey.entry;
  target.entry = true;
}

export const storeyHandlers: HandlerMap = {
  // A mesma recusa para o andar que não existe e para o que o jogador não pode ver.
  "storey:view": (store, player, payload) => {
    const storey = openStoreys(store, player).find(({ id }) => id === payload?.id) ?? fail("Andar não encontrado.");
    player.storeyId = storey.id;
  },

  "storey:add": (store, player, payload) => {
    requireRoom(store, player);
    const storey = blankLike(storeyOf(store, player), storeyName(payload?.name));
    store.game.battle.storeys.push(storey);
    return [storey.id];
  },

  "storey:duplicate": (store, player, payload) => {
    requireRoom(store, player);
    const { storeys } = store.game.battle;
    const source = findStorey(store, payload?.id);
    const names = storeys.map(({ name }) => name);
    // Sem criaturas: as zonas da cópia não revelam ninguém, e os efeitos de quem ficou não vêm.
    const { entry: _entry, ...copy } = freshStorey(store, source, player.id, new Map());
    storeys.splice(storeys.indexOf(source) + 1, 0, { ...copy, name: copyName(names, source.name, LIMITS.storeyName) });
    return [copy.id];
  },

  "storey:rename": (store, player, payload) => {
    requireGm(player);
    const storey = findStorey(store, payload?.id);
    storey.name = storeyName(payload.name);
  },

  "storey:move": (store, player, payload) => {
    requireGm(player);
    const { battle } = store.game;
    const storey = findStorey(store, payload?.id);
    const to = requireInt(payload.to, "Andar", 0, battle.storeys.length - 1);
    // Sem a marca, a entrada é o primeiro da lista: mudar a ordem não pode trocá-la.
    entryStorey(battle).entry = true;
    const others = battle.storeys.filter((other) => other !== storey);
    battle.storeys = [...others.slice(0, to), storey, ...others.slice(to)];
  },

  "storey:entry": (store, player, payload) => {
    requireGm(player);
    setEntry(store, findStorey(store, payload?.id));
  },

  "storey:remove": (store, player, payload) => {
    requireGm(player);
    const { battle } = store.game;
    const storey = findStorey(store, payload?.id);
    if (battle.storeys.length === 1) fail("A cena precisa de pelo menos um andar.");
    const inside: Combatant[] = onStorey(storey, allCombatants(store));
    if (inside.length > 0) fail("Ainda há alguém em {storey}: tire do mapa ou leve para outro andar antes de apagar.", { storey: storey.name });
    if (entryStorey(battle) === storey) setEntry(store, battle.storeys.find((other) => other !== storey) ?? storey);
    battle.storeys = battle.storeys.filter((other) => other !== storey);
    // O que ficou aberto de lá acaba junto: a disputa do baú, o cartão da zona e o Desfazer dela.
    for (const chest of storey.chests) cancelCount(store, chest.id);
    const zoneIds = new Set(storey.zones.map(({ id }) => id));
    store.zoneAlerts = store.zoneAlerts.filter(({ zoneId }) => !zoneIds.has(zoneId));
    for (const [id, removed] of store.removedZones) if (removed.storeyId === storey.id) store.removedZones.delete(id);
  },
};
