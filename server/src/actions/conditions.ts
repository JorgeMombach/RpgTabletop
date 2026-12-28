import { randomUUID } from "node:crypto";
import { isConcentration, LIMITS } from "@rpg/shared";
import { currentGroup } from "../combat";
import type { Combatant, Condition } from "@rpg/shared";
import type { Store } from "../store";
import { fail, requireInt, requireString } from "../validate";
import { seenByPlayers } from "../view";
import { calledIn, editable } from "./combatants";
import { logSystem } from "./dice";
import { endConcentration, tickCasterEffects } from "./effects";
import { warnStartOfTurn } from "./hazards";
import { rechargeOnTurn } from "./sheet";
import type { HandlerMap } from "./types";

/**
 * Início do turno de quem está na vez: desconta 1 round das condições com duração.
 * As que chegam a 0 saem e viram aviso no log. Sem duração = não muda (SPEC §14).
 * Também contam os efeitos no mapa que ele conjurou (E19).
 */
export function startTurn(store: Store) {
  // Grupo de mobs iguais: o começo da vez roda para cada um.
  for (const c of currentGroup(store)) startTurnOf(store, c);
}

function startTurnOf(store: Store, c: Combatant) {
  const { combat } = store.game.battle;
  // A vez voltou para trás e chegou nele de novo: o começo do turno já rodou (B-84).
  const mark = store.rewound.find((one) => one.round === combat.round && one.id === c.id);
  if (mark) {
    store.rewound = store.rewound.filter((one) => one !== mark);
    if (mark.hazards) combat.hazards = [...(combat.hazards ?? []), ...mark.hazards];
    return;
  }
  // Voltou a vez de quem atrasou: o começo do turno dele já rodou neste round.
  const delayed = combat.delayed;
  if (delayed && delayed.round === combat.round && delayed.ids.includes(c.id)) {
    delayed.ids = delayed.ids.filter((id) => id !== c.id);
    if (delayed.ids.length === 0) delete combat.delayed;
    return;
  }
  delete c.turnUsed;
  delete c.walked;
  rechargeOnTurn(store, c);
  tickCasterEffects(store, c.id);
  // Depois de contar a duração: efeito que acabou agora não avisa (B-27).
  warnStartOfTurn(store, c);
  if (c.conditions.length === 0) return;
  const expired: string[] = [];
  c.conditions = c.conditions.filter((k) => {
    if (k.rounds === null) return true;
    k.rounds--;
    if (k.rounds > 0) return true;
    expired.push(k.name);
    return false;
  });
  for (const name of expired) logSystem(store, "{condition} acabou em {name}.", { condition: name, name: calledIn(store, c) }, !seenByPlayers(store, c));
  if (expired.some(isConcentration)) endConcentration(store, c.id);
}

export function conditionNameOf(raw: unknown): string {
  const name = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, LIMITS.conditionName) : "";
  return name || fail("Informe a condição.");
}

export function conditionRoundsOf(raw: unknown): number | null {
  if (raw === undefined || raw === null) return null;
  return requireInt(raw, "Duração", LIMITS.conditionRounds.min, LIMITS.conditionRounds.max);
}

export function sameConditionName(first: string, second: string): boolean {
  return first.toLocaleLowerCase("pt-BR") === second.toLocaleLowerCase("pt-BR");
}

/** Recusa se `combatant` não tem a condição e já está no limite. */
export function requireConditionRoom(combatant: Combatant, name: string) {
  const has = combatant.conditions.some((condition) => sameConditionName(condition.name, name));
  if (!has && combatant.conditions.length >= LIMITS.conditions) fail("Limite de {n} condições por combatente.", { n: LIMITS.conditions });
}

/** Mesma condição de novo só atualiza a duração (ex.: reaplicar Atordoado). Devolve o id dela. */
export function putCondition(combatant: Combatant, name: string, rounds: number | null): string {
  requireConditionRoom(combatant, name);
  const same = combatant.conditions.find((condition) => sameConditionName(condition.name, name));
  if (same) {
    same.rounds = rounds;
    return same.id;
  }
  const condition = { id: randomUUID(), name, rounds };
  combatant.conditions.push(condition);
  return condition.id;
}

/** Tira as condições que passam no filtro. Perdeu a concentração: os efeitos de concentração dele somem junto (E19). */
export function removeConditions(store: Store, combatant: Combatant, which: (condition: Condition) => boolean) {
  const removed = combatant.conditions.filter(which);
  if (removed.length === 0) return;
  combatant.conditions = combatant.conditions.filter((condition) => !which(condition));
  if (removed.some((condition) => isConcentration(condition.name))) endConcentration(store, combatant.id);
}

export const conditionHandlers: HandlerMap = {
  // Mestre em qualquer combatente; jogador só nos próprios aliados.
  "condition:add": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    const name = conditionNameOf(payload.name);
    return [putCondition(c, name, conditionRoundsOf(payload.rounds))];
  },

  "condition:remove": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    const id = requireString(payload.conditionId, "Condição");
    if (!c.conditions.some((k) => k.id === id)) fail("Condição não encontrada.");
    removeConditions(store, c, (condition) => condition.id === id);
  },
};
