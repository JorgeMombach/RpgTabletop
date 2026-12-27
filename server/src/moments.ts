// Momentos da sessão (B-95, docs/design/resumo-da-sessao.md): anotados na hora, viram o rascunho do diário.
import { randomUUID } from "node:crypto";
import {
  LIMITS,
  type Combatant,
  type FallMoment,
  type FightMoment,
  type LootMoment,
  type NaturalMoment,
  type RestMoment,
  type SessionMoment,
} from "@rpg/shared";
import { byId } from "./combat";
import type { Store } from "./store";
import { seenByPlayers } from "./view";

/** Guarda o momento. Lista cheia: sai o 20 ou 1 natural mais antigo; sem nenhum, o mais antigo que não é combate. */
function add(store: Store, moment: SessionMoment) {
  const { moments } = store.game;
  moments.push(moment);
  if (moments.length <= LIMITS.moments) return;
  const natural = moments.findIndex(({ kind }) => kind === "natural");
  const small = natural >= 0 ? natural : moments.findIndex(({ kind }) => kind !== "fight");
  moments.splice(Math.max(0, small), 1);
}

function openFight(store: Store): FightMoment | undefined {
  return store.game.moments.find((moment): moment is FightMoment => moment.kind === "fight" && moment.open === true);
}

function duringFight(store: Store): { fight?: string; round?: number } {
  const fight = openFight(store);
  return fight ? { fight: fight.id, round: store.game.battle.combat.round } : {};
}

const secretOf = (store: Store, combatant: Combatant) => (seenByPlayers(store, combatant) ? {} : { secret: true as const });

/** Começo de cada vez: abre o combate, se é a primeira, e anota a rodada e quem está na ordem. */
export function noteTurn(store: Store) {
  const { battle, scenes, sceneId } = store.game;
  const { active, order, round } = battle.combat;
  if (!active) return;
  if (!openFight(store)) {
    const scene = scenes.find(({ id }) => id === sceneId)?.name ?? "";
    add(store, { kind: "fight", id: randomUUID(), scene, from: round, to: round, people: [], open: true });
  }
  const fight = openFight(store);
  if (!fight) return;
  fight.to = round;
  fight.from = Math.min(fight.from, round);
  for (const id of order) {
    const combatant = byId(store, id);
    if (!combatant) continue;
    const seen = seenByPlayers(store, combatant);
    const person = fight.people.find((known) => known.id === id);
    if (!person) {
      if (fight.people.length < LIMITS.momentPeople)
        fight.people.push({ id, name: combatant.name, type: combatant.type, ...(!seen && { secret: true as const }) });
      continue;
    }
    // Já visto e agora escondido: fica o nome que os jogadores conheciam.
    if (!seen && !person.secret) continue;
    person.name = combatant.name;
    if (seen) delete person.secret;
  }
}

/** O combate acabou (ou o campo foi limpo). */
export function closeFight(store: Store) {
  const fight = openFight(store);
  if (fight) delete fight.open;
}

function lastFall(store: Store, combatant: Combatant): FallMoment | undefined {
  return store.game.moments.filter((moment): moment is FallMoment => moment.kind === "fall" && moment.who === combatant.id).at(-1);
}

const threeFailures = (combatant: Combatant) => combatant.deathSaves?.failures === 3;

/** A vida mudou de `before` para a de agora: caiu ou voltou. */
export function noteHp(store: Store, combatant: Combatant, before: number) {
  if (before > 0 && combatant.hp === 0) {
    const { id: who, name, type } = combatant;
    add(store, { kind: "fall", id: randomUUID(), who, name, type, ...secretOf(store, combatant), ...duringFight(store) });
    return;
  }
  if (before !== 0 || combatant.hp === 0) return;
  const fall = lastFall(store, combatant);
  if (!fall || fall.up) return;
  fall.up = true;
  delete fall.dead;
  const { round } = duringFight(store);
  if (round !== undefined) fall.upRound = round;
}

/** *Desfazer* a vida: a queda (ou a volta) que ela tinha causado deixa de existir. */
export function noteHpUndone(store: Store, combatant: Combatant, undone: number) {
  const fall = lastFall(store, combatant);
  if (!fall) return;
  if (undone === 0 && combatant.hp > 0 && !fall.up) {
    store.game.moments = store.game.moments.filter((moment) => moment !== fall);
  } else if (undone > 0 && combatant.hp === 0 && fall.up) {
    delete fall.up;
    delete fall.upRound;
    if (threeFailures(combatant)) fall.dead = true;
  }
}

/** Testes contra a morte marcados: três falhas ficam na queda; desmarcar tira. */
export function noteDeathSaves(store: Store, combatant: Combatant) {
  const fall = lastFall(store, combatant);
  if (!fall || fall.up) return;
  if (threeFailures(combatant)) fall.dead = true;
  else delete fall.dead;
}

export function noteNatural(store: Store, natural: Omit<NaturalMoment, "kind" | "id" | "fight" | "round">) {
  add(store, { kind: "natural", id: randomUUID(), ...natural, ...duringFight(store) });
}

export function noteLoot(store: Store, loot: Omit<LootMoment, "kind" | "id">) {
  add(store, { kind: "loot", id: randomUUID(), ...loot });
}

/** Um por um, o grupo descansa junto: quem descansa logo depois do outro entra no mesmo momento. */
export function noteRest(store: Store, rest: RestMoment["rest"], names: string[]) {
  const last = store.game.moments.at(-1);
  if (last?.kind === "rest" && last.rest === rest && !names.some((name) => last.names.includes(name))) last.names.push(...names);
  else add(store, { kind: "rest", id: randomUUID(), rest, names: [...names] });
}

/**
 * O resumo foi salvo: saem os momentos até `lastId`, que entraram nele. O combate em andamento fica, contando só daqui
 * em diante. Id que não existe mais (outro arquivo carregado no meio): não tira nada.
 */
export function dropMomentsUpTo(store: Store, lastId: string) {
  const { moments, battle } = store.game;
  const last = moments.findIndex(({ id }) => id === lastId);
  if (last < 0) return;
  const { round } = battle.combat;
  store.game.moments = moments.flatMap((moment, index): SessionMoment[] => {
    if (index > last) return [moment];
    return moment.kind === "fight" && moment.open ? [{ ...moment, from: round, to: round, continued: true }] : [];
  });
}
