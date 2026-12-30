import { LIMITS, type Combatant, type Storey } from "@rpg/shared";
import { allCombatants } from "../combat";
import type { ServerPlayer, Store } from "../store";
import { entryStorey, isUnderground, onStorey, openStoreys, setIndoor, storeyById, storeyOf } from "../storey";
import { fail, requireInt } from "../validate";
import { cancelCount } from "./chests";
import { requireGm } from "./combatants";
import { copyName, freshStorey, sameName } from "./sceneFiles";
import { blankLike } from "./scenes";
import type { HandlerMap } from "./types";

/** Andares da cena aberta (B-88, docs/design/andares.md): o mestre monta; cada pessoa vê um por vez. */

function storeyName(raw: unknown): string {
  const name = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, LIMITS.storeyName) : "";
  return name || fail("Dê um nome ao andar.");
}

export function findStorey(store: Store, id: unknown): Storey {
  return storeyById(store, id) ?? fail("Andar não encontrado.");
}

/** Só o mestre mexe nos andares, e no combate também: quem está neles não sai do lugar. */
function requireRoom(store: Store, player: ServerPlayer) {
  requireGm(player);
  if (store.game.battle.storeys.length >= LIMITS.storeys) fail("Limite de {n} andares por cena.", { n: LIMITS.storeys });
}

/** Passa a entrada para outro andar: só um tem a marca. */
function setEntry(store: Store, target: Storey) {
  for (const storey of store.game.battle.storeys) delete storey.entry;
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
    const { battle } = store.game;
    const { storeys } = battle;
    const seen = storeyOf(store, player);
    const storey = blankLike(seen, storeyName(payload?.name));
    // Sem a marca, a entrada é o primeiro da lista: o porão novo não pode tomar o lugar dela.
    entryStorey(battle).entry = true;
    storeys.splice(storeys.indexOf(seen) + (payload.below === true ? 0 : 1), 0, storey);
    setIndoor(storey, isUnderground(battle, storey));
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
    const name = storeyName(payload.name);
    // Sessão antiga pode ter nomes iguais: ela abre assim, e só o nome novo é que não repete.
    if (store.game.battle.storeys.some((other) => other !== storey && sameName(other.name, name))) fail("Já existe um andar com esse nome.");
    storey.name = name;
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

  "storey:indoor": (store, player, payload) => {
    requireGm(player);
    setIndoor(findStorey(store, payload?.id), payload.indoor === true);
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
    // O que ficou aberto de lá acaba junto: a disputa do baú, o cartão da zona e o Desfazer dela. As escadas que levavam até lá viram só desenho.
    for (const chest of storey.chests) cancelCount(store, chest.id);
    const zoneIds = new Set(storey.zones.map(({ id }) => id));
    store.zoneAlerts = store.zoneAlerts.filter(({ zoneId }) => !zoneIds.has(zoneId));
    for (const { stairs } of battle.storeys) for (const stair of stairs) if (stair.link?.storeyId === storey.id) delete stair.link;
    for (const [id, removed] of store.removedZones) if (removed.storeyId === storey.id) store.removedZones.delete(id);
  },
};
