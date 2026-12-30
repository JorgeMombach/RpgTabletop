import { randomUUID } from "node:crypto";
import {
  combatantInEffect,
  LIMITS,
  type Area,
  type Combatant,
  type CombatState,
  type GridPos,
  type HazardWarning,
  type LogPart,
  type MapEffect,
  type Storey,
} from "@rpg/shared";
import { allCombatants } from "../combat";
import { roll } from "../dice";
import type { Store } from "../store";
import { fail, requireInt, requireString } from "../validate";
import { calledIn, changeHp, editable } from "./combatants";
import { logRoll, logSystem } from "./dice";
import { effectLabel } from "./effects";
import type { HandlerMap } from "./types";
import { homeOf, onStorey } from "../storey";

/**
 * Efeito no chão avisa e rola o dano (B-27). O app não decide quem toma dano (ADR-06): avisa quem começa o turno dentro
 * de um efeito com dano ou entra nele (5e: uma vez por turno por efeito), e oferece o atalho de rolar e aplicar.
 */

/**
 * Quem já recebeu aviso de qual efeito neste turno (`combatente:efeito`), mesmo depois de aplicar ou ignorar. Fica preso
 * ao objeto do combate: mesa nova ou arquivo carregado começam do zero. `turn` = o `combat.turn` da lista.
 */
const seenThisTurn = new WeakMap<CombatState, { turn: number; keys: Set<string> }>();

function seenKeys(combat: CombatState): Set<string> {
  let seen = seenThisTurn.get(combat);
  if (!seen || seen.turn !== combat.turn) {
    seen = { turn: combat.turn, keys: new Set() };
    seenThisTurn.set(combat, seen);
  }
  return seen.keys;
}

/** Efeitos que dão aviso: ligados e com dano. */
function harmful({ effects }: Storey): (MapEffect & Required<Pick<MapEffect, "damage">>)[] {
  return effects.filter((e): e is MapEffect & Required<Pick<MapEffect, "damage">> => e.active && !!e.damage);
}

function warn(store: Store, c: Combatant, e: MapEffect & Required<Pick<MapEffect, "damage">>, reason: HazardWarning["reason"]) {
  const { combat } = store.game.battle;
  const keys = seenKeys(combat);
  const key = `${c.id}:${e.id}`;
  if (keys.has(key)) return;
  keys.add(key);
  const warning: HazardWarning = { id: randomUUID(), combatantId: c.id, effectId: e.id, effectName: e.name, preset: e.preset, damage: { ...e.damage }, reason };
  combat.hazards = [...(combat.hazards ?? []), warning];
}

/** Começo do turno de `c` (fora do "voltou a vez de quem atrasou"): um aviso por efeito com dano em que ele está. */
export function warnStartOfTurn(store: Store, c: Combatant) {
  const { battle } = store.game;
  const storey = homeOf(store, c);
  if (!battle.combat.active || !storey) return;
  for (const e of harmful(storey)) if (combatantInEffect(e, c, storey.map)) warn(store, c, e, "start");
}

/**
 * O token de `c` andou pelas casas de `path` (sem o caminho, só a saída e a chegada): aviso de cada efeito com dano em
 * que ele entrou, mesmo que já tenha saído (B-85). Em qualquer turno (empurrado também); andar dentro da área, ou chegar
 * de fora do mapa, não conta como entrar. O efeito que anda com ele vai junto: ninguém entra no próprio.
 * `carried` (grupo andando junto, B-86): a área que tinham os efeitos que andaram com o grupo; neles vale onde o token
 * estava em relação à área antiga e onde ficou em relação à nova.
 */
export function warnOnEnter(store: Store, c: Combatant, path: GridPos[], carried?: ReadonlyMap<string, Area>) {
  const { battle } = store.game;
  const storey = homeOf(store, c);
  if (!battle.combat.active || !storey || path.length < 2) return;
  for (const e of harmful(storey)) {
    if (e.followId === c.id) continue;
    const areaBefore = carried?.get(e.id);
    const walked = areaBefore ? [path[0], path[path.length - 1]] : path;
    const inside = walked.map((pos, step) => combatantInEffect(areaBefore && step === 0 ? { ...e, area: areaBefore } : e, { pos, size: c.size }, storey.map));
    if (inside.some((now, step) => now && step > 0 && !inside[step - 1])) warn(store, c, e, "enter");
  }
}

/** Chegou de outro andar pela escada (B-88): cada efeito com dano em que ele ficou conta como entrar, menos o que veio com ele. */
export function warnOnArrival(store: Store, c: Combatant) {
  const storey = homeOf(store, c);
  if (!store.game.battle.combat.active || !storey) return;
  for (const e of harmful(storey)) if (e.followId !== c.id && combatantInEffect(e, c, storey.map)) warn(store, c, e, "enter");
}

/**
 * O efeito `e` foi arrastado (B-60) da área `before` para a atual: quem passou a ficar dentro conta como entrar (decisão
 * do dono), uma vez por turno por efeito, como o token andando. Quem já estava dentro não recebe de novo.
 * `walkers`: quem andou junto, que o `warnOnEnter` já confere.
 */
export function warnOnEffectMove(store: Store, storey: Storey, e: MapEffect, before: Area, walkers?: ReadonlySet<string>) {
  const { battle } = store.game;
  if (!battle.combat.active || !e.active || !e.damage) return;
  const damaging = { ...e, damage: e.damage };
  for (const c of onStorey(storey, allCombatants(store))) {
    if (walkers?.has(c.id)) continue;
    if (!combatantInEffect({ area: before }, c, storey.map) && combatantInEffect(e, c, storey.map)) warn(store, c, damaging, "enter");
  }
}

/** Os donos (`walkers`) andaram e levaram as áreas presas a eles, que estavam em `before`: confere quem ficou parado e foi alcançado. */
export function warnOnCarried(store: Store, storey: Storey, before: ReadonlyMap<string, Area>, walkers: ReadonlySet<string>) {
  for (const effect of storey.effects) {
    const area = before.get(effect.id);
    if (area) warnOnEffectMove(store, storey, effect, area, walkers);
  }
}

/** Aviso pendente pelo id. */
function warningOf(store: Store, rawId: unknown): HazardWarning {
  const id = requireString(rawId, "Aviso");
  return store.game.battle.combat.hazards?.find((h) => h.id === id) ?? fail("Esse aviso não está mais valendo.");
}

function drop(store: Store, warning: HazardWarning) {
  const { combat } = store.game.battle;
  const rest = (combat.hazards ?? []).filter((h) => h !== warning);
  if (rest.length > 0) combat.hazards = rest;
  else delete combat.hazards;
}

export const hazardHandlers: HandlerMap = {
  // Mestre em qualquer um; jogador só nos próprios aliados (a mesma permissão de mexer na vida).
  "hazard:apply": (store, player, payload) => {
    const warning = warningOf(store, payload?.id);
    const c = editable(store, player, warning.combatantId);
    const typed = payload.value === undefined || payload.value === null ? undefined : requireInt(payload.value, "Dano", 0, LIMITS.hpMax.max * 10);
    const half = payload.half === true;
    const effect = effectLabel({ name: warning.effectName, preset: warning.preset });
    // Mob e NPC: só o mestre vê o dano (como a vida deles).
    const hidden = c.type !== "ally";
    let damage: number;
    if (typed === undefined) {
      const result = roll(warning.damage.dice);
      const label: LogPart[] = [
        warning.damage.type
          ? { key: "Dano de {effect} ({type})", params: { effect, type: warning.damage.type } }
          : { key: "Dano de {effect}", params: { effect } },
        ...(half ? [{ key: "metade" }] : []),
      ];
      logRoll(store, player, result, { label, as: c.name, hidden, color: c.color, subjectId: c.id });
      damage = half ? Math.floor(result.total / 2) : result.total;
      if (half) logSystem(store, "{name} tomou {n} de dano de {effect}.", { name: calledIn(store, c), n: damage, effect }, hidden);
    } else {
      damage = typed;
      logSystem(store, "{name} tomou {n} de dano de {effect}.", { name: calledIn(store, c), n: damage, effect }, hidden);
    }
    drop(store, warning);
    changeHp(store, c, -Math.max(0, damage));
    return [warning.id];
  },

  "hazard:dismiss": (store, player, payload) => {
    const warning = warningOf(store, payload?.id);
    editable(store, player, warning.combatantId);
    drop(store, warning);
    return [warning.id];
  },
};
