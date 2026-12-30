import { randomUUID } from "node:crypto";
import {
  cellsInsideFrame,
  CONCENTRATION,
  EFFECT_PRESETS,
  effectMovable,
  geometryOf,
  LIMITS,
  isColor,
  isConcentration,
  type Area,
  type Combatant,
  type EffectDamage,
  type EffectPreset,
  type EffectState,
  type GridPos,
  type MapEffect,
  type Storey,
} from "@rpg/shared";
import { allCombatants, byId } from "../combat";
import { normalizeExpression } from "../dice";
import type { ServerPlayer, Store } from "../store";
import { fail, requireInt, requireString, validArea } from "../validate";
import { effectSeenByPlayers, seenByPlayers } from "../view";
import { logSystem, whoIs } from "./dice";
import { requireTurnFor } from "./rules";
import { leaveOrder } from "./turn";
import type { HandlerMap } from "./types";
import { requirePointsInFrame } from "./frameRule";
import { warnOnEffectMove } from "./hazards";
import { everyStorey, homeOf, pieceStorey, storeyOf } from "../storey";

/**
 * Efeitos e conjurados de concentração do conjurador somem (perdeu a concentração, saiu da batalha…).
 * Conjurado de concentração (E21) sai de vez, sem "Desfazer", como os efeitos; `leaving` fica para quem chamou remover.
 */
export function endConcentration(store: Store, casterId: string, leaving?: ReadonlySet<string>) {
  const caster = byId(store, casterId);

  const summons = allCombatants(store).filter((c) => c.summonConcentration && c.summonerId === casterId && !leaving?.has(c.id));
  for (const s of summons) dismissSummon(store, s, caster, "concentration");

  for (const storey of store.game.battle.storeys) {
    const ended = storey.effects.filter((e) => e.concentration && e.casterId === casterId);
    for (const e of ended) finish(store, storey, e, caster, "concentration");
  }
}

/** Por que acabou: concentração perdida ou duração. */
type EndReason = "concentration" | "duration";

/**
 * Efeito acabou: volta ao estado de antes de "Transformar" (se pediram) ou sai do mapa. Avisa no log
 * (cada combinação é um modelo inteiro, para traduzir a frase toda).
 */
/**
 * Nome do efeito para o log: o próprio, ou o do tipo ("Fogo"). Sem nome próprio, o efeito guarda "" e cada tela
 * mostra o tipo no idioma dela; no log vai o nome em português, que o cliente traduz (`SERVER_TEXT`).
 */
export function effectLabel(e: Pick<EffectState, "name" | "preset">): string {
  return e.name || EFFECT_PRESETS[e.preset].label;
}

/**
 * Quem lê o aviso de que algo acabou: o que os jogadores não veem só avisa o mestre; o que eles veem avisa a mesa, sem
 * o nome do conjurador se ele não está à vista. O que é de um aliado avisa sempre (o jogador sabe o que conjurou).
 */
function noticeOf(store: Store, seen: boolean, caster: Combatant | undefined): { casterName?: string; hidden: boolean } {
  const hidden = !seen && caster?.type !== "ally";
  return { hidden, ...(caster && (hidden || seenByPlayers(store, caster)) && { casterName: caster.name }) };
}

function finish(store: Store, storey: Storey, e: MapEffect, conjurer: Combatant | undefined, reason: EndReason) {
  const before = e.revertTo;
  const { casterName: caster, hidden } = noticeOf(store, effectSeenByPlayers(store, storey, e), conjurer);
  const base = (caster ? "{effect} de {caster} acabou" : "{effect} acabou") + (reason === "concentration" ? " (concentração perdida)" : "");
  const params = { effect: effectLabel(e), ...(caster && { caster }) };
  if (!before) {
    storey.effects = storey.effects.filter((x) => x !== e);
    logSystem(store, `${base}.`, params, hidden);
    return;
  }
  delete e.revertTo;
  // O estado de antes pode não ter dano (Lago → Água eletrificada → Lago).
  delete e.damage;
  Object.assign(e, before);
  logSystem(store, `${base}; voltou a ser {before}.`, { ...params, before: effectLabel(before) }, hidden);
}

/** Concentração: o conjurador ganha a condição (o vínculo só funciona se ela existir). */
export function ensureConcentration(caster: Combatant) {
  if (caster.conditions.some((k) => isConcentration(k.name))) return;
  if (caster.conditions.length < LIMITS.conditions) caster.conditions.push({ id: randomUUID(), name: CONCENTRATION, rounds: null });
}

/** Conjurado sai de vez (concentração, duração): sem "Desfazer", com aviso no log. */
function dismissSummon(store: Store, s: Combatant, conjurer: Combatant | undefined, reason: EndReason) {
  const { game } = store;
  const { casterName: caster, hidden } = noticeOf(store, seenByPlayers(store, s), conjurer);
  const { battle } = game;
  game.allies = game.allies.filter((c) => c.id !== s.id);
  battle.mobs = battle.mobs.filter((c) => c.id !== s.id);
  battle.npcs = battle.npcs.filter((c) => c.id !== s.id);
  leaveOrder(store, s);
  releaseFollowers(store, s.id);
  endConcentration(store, s.id);
  const why = reason === "concentration" ? "(concentração perdida)" : "(duração acabou)";
  logSystem(store, caster ? `{name} de {caster} sumiu ${why}.` : `{name} sumiu ${why}.`, { name: s.name, ...(caster && { caster }) }, hidden);
}

/** Desconta 1 round dos efeitos que passam no filtro; os que chegam a 0 somem com aviso. */
function tick(store: Store, which: (e: MapEffect) => boolean) {
  const expired: { storey: Storey; e: MapEffect }[] = [];
  for (const storey of store.game.battle.storeys)
    for (const e of storey.effects) {
      if (e.rounds === null || !which(e)) continue;
      e.rounds--;
      if (e.rounds <= 0) expired.push({ storey, e });
    }
  for (const { storey, e } of expired) {
    const caster = e.casterId ? byId(store, e.casterId) : undefined;
    finish(store, storey, e, caster, "duration");
  }
}

/** Início do turno de um combatente: contam os efeitos e os conjurados (E21) com duração que ele conjurou. */
export function tickCasterEffects(store: Store, casterId: string) {
  tick(store, (e) => e.casterId === casterId);
  const caster = byId(store, casterId);
  for (const s of allCombatants(store)) {
    if (s.summonerId !== casterId || s.summonRounds === undefined) continue;
    s.summonRounds--;
    if (s.summonRounds <= 0) dismissSummon(store, s, caster, "duration");
  }
}

/**
 * O token andou: os efeitos presos a ele andam a mesma distância (a área continua na mesma posição
 * em relação a ele: centrada, saindo dele…). Sair do mapa ou voltar a ele não leva o efeito junto.
 */
export function moveFollowers(store: Store, c: Combatant, from: GridPos | null, to: GridPos | null) {
  const storey = homeOf(store, c);
  if (!from || !to || !storey) return;
  // O quanto o token andou, em casas, pela geometria da cena: no quadrado é a diferença de colunas e linhas; no
  // hex (Passo 16) a linha não mede uma casa e as linhas ímpares são deslocadas, então vale a distância entre centros.
  const geometry = geometryOf(storey.map.grid);
  const before = geometry.center(from);
  const after = geometry.center(to);
  if (after.x === before.x && after.y === before.y) return;
  const lim = LIMITS.gridCoord;
  // Centésimos: no quadrado a meia casa continua exata; no hex a origem não cai na meia casa.
  const place = (n: number) => Math.round(Math.max(-lim, Math.min(lim, n)) * 100) / 100;
  const hundredth = (n: number) => Math.round(n * 100) / 100;
  for (const e of storey.effects) {
    if (e.followId !== c.id) continue;
    // Parte do centro novo, exato, com a mesma distância (em centésimos) que a área tinha do centro antigo:
    // somar o passo à origem já arredondada acumularia o erro a cada movimento.
    const offsetX = hundredth(e.area.origin.col - before.x);
    const offsetY = hundredth(e.area.origin.row - before.y);
    e.area = { ...e.area, origin: { col: place(after.x + offsetX), row: place(after.y + offsetY) } };
  }
}

/** Onde estão, antes de andar, as áreas presas a estes combatentes. */
export function areasCarriedBy({ effects }: Storey, walkers: ReadonlySet<string>): Map<string, Area> {
  return new Map(effects.flatMap(({ id, followId, area }) => (followId && walkers.has(followId) ? [[id, area] as const] : [])));
}

/**
 * Quem saiu da batalha solta os efeitos presos a ele, que ficam onde estão (também nas cenas guardadas: o aliado vai de
 * uma a outra). Devolve os ids, para o "Desfazer" prender de novo.
 */
export function releaseFollowers(store: Store, id: string): string[] {
  const followers = everyStorey(store).flatMap((storey) => storey.effects.filter((e) => e.followId === id));
  for (const e of followers) delete e.followId;
  return followers.map((e) => e.id);
}

/** Round novo: contam os efeitos sem conjurador: os do ambiente, postos pelo mestre, e os de quem já saiu da batalha. */
export function tickRoundEffects(store: Store) {
  tick(store, (e) => e.casterId === null || !byId(store, e.casterId));
}

/** Casas de uma pincelada: pares inteiros dentro do mapa, sem passar do limite. */
function paintCells(raw: unknown): [number, number][] {
  const lim = LIMITS.gridCoord;
  if (!Array.isArray(raw) || raw.length === 0 || raw.length % 2 !== 0) fail("Casas inválidas.");
  if (raw.length > LIMITS.paintNumbers) fail("Limite de {n} casas numa pintura.", { n: LIMITS.paintCells });
  if (!raw.every((n) => Number.isInteger(n) && Math.abs(n as number) <= lim)) fail("Casas inválidas.");
  return pairs(raw as number[]);
}

const pairs = (flatCells: number[]): [number, number][] => {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < flatCells.length; i += 2) out.push([flatCells[i], flatCells[i + 1]]);
  return out;
};
const flat = (list: [number, number][]) => list.flat();

type EffectFields = Pick<MapEffect, "name" | "preset" | "color" | "casterId" | "rounds" | "concentration">;

/** Tipo, nome, cor, conjurador, duração e concentração (criar e transformar validam igual). */
function effectFields(store: Store, player: ServerPlayer, payload: Partial<Record<keyof EffectFields, unknown>>): EffectFields {
  const preset = (typeof payload?.preset === "string" && payload.preset in EFFECT_PRESETS ? payload.preset : fail("Efeito inválido.")) as EffectPreset;
  const name = typeof payload.name === "string" ? payload.name.replace(/\s+/g, " ").trim().slice(0, LIMITS.effectName) : "";
  const { min, max } = LIMITS.conditionRounds;
  const rounds = payload.rounds === undefined || payload.rounds === null ? null : requireInt(payload.rounds, "Duração", min, max);

  // Conjurador: mestre escolhe qualquer combatente (ou nenhum); jogador, um personagem dele.
  let casterId: string | null = null;
  if (payload.casterId) {
    const caster = byId(store, requireString(payload.casterId, "Conjurador")) ?? fail("Conjurador não encontrado.");
    if (player.role !== "gm" && caster.ownerId !== player.id) fail("Escolha o seu personagem como conjurador.");
    casterId = caster.id;
  } else if (player.role !== "gm") {
    fail("Escolha o seu personagem como conjurador.");
  }
  const concentration = payload.concentration === true;
  if (concentration && !casterId) fail("Efeito de concentração precisa de um conjurador.");
  return {
    // Vazio = sem nome próprio (cada tela mostra o tipo no idioma dela).
    name,
    preset,
    color: isColor(payload.color) ? payload.color : EFFECT_PRESETS[preset].color,
    casterId,
    rounds,
    concentration,
  };
}

/**
 * Dano por turno (B-27): ausente ou `null` = sem dano. A expressão é validada como uma rolagem e guardada como o app
 * escreve ("2d6 + 1" vira "2d6+1"); o tipo é livre.
 */
export function effectDamage(raw: unknown): EffectDamage | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== "object") fail("Dano inválido.");
  const fields = raw as Record<string, unknown>;
  const dice = normalizeExpression(typeof fields.dice === "string" ? fields.dice : "");
  const type = typeof fields.type === "string" ? fields.type.replace(/\s+/g, " ").trim().slice(0, LIMITS.effectDamageType) : "";
  return { dice, type };
}

/** Põe o dano no efeito, ou tira (o campo não fica com `undefined`, que o arquivo de sessão recusaria). */
function setDamage(e: MapEffect, damage: EffectDamage | undefined) {
  if (damage) e.damage = damage;
  else delete e.damage;
}

function ownEffect(store: Store, player: ServerPlayer, rawId: unknown): { e: MapEffect; storey: Storey } {
  const id = requireString(rawId, "Efeito");
  const storey = pieceStorey(store, player, "effects", id);
  const e = storey.effects.find((x) => x.id === id) ?? fail("Efeito não encontrado.");
  if (player.role !== "gm" && e.ownerId !== player.id) fail("Só quem criou o efeito (ou o mestre) mexe nele.");
  return { e, storey };
}

export const effectHandlers: HandlerMap = {
  "effect:add": (store, player, payload) => {
    requireTurnFor(store, player, "effectOnTurn", "Em combate, só dá para pôr efeitos na sua vez.");
    const storey = storeyOf(store, player);
    if (storey.effects.length >= LIMITS.effects) fail("Limite de {n} efeitos no mapa.", { n: LIMITS.effects });
    const fields = effectFields(store, player, payload);
    const area = validArea(payload.area) ?? fail("Área inválida.");
    requirePointsInFrame(storey, [{ x: area.origin.col, y: area.origin.row }]);
    const { casterId, concentration } = fields;
    if (payload.follow === true && !casterId) fail("Para o efeito andar junto, escolha quem conjurou.");
    const damage = effectDamage(payload.damage);

    const effect: MapEffect = {
      id: randomUUID(),
      ...fields,
      area,
      ownerId: player.id,
      active: true,
      ...(damage && { damage }),
      ...(payload.follow === true && casterId && { followId: casterId }),
    };
    storey.effects.push(effect);

    const caster = casterId ? byId(store, casterId) : undefined;
    if (concentration && caster) ensureConcentration(caster);
    return [effect.id];
  },

  "effect:paint": (store, player, payload) => {
    if (player.role !== "gm") fail("Só o mestre pinta efeitos.");
    // moldura da cena (docs/design/moldura.md): as casas de fora ficam de fora
    const storey = storeyOf(store, player);
    const { frame } = storey.map;
    const cells = paintCells(payload?.cells).filter(([col, row]) => cellsInsideFrame(frame, [{ col, row }]));
    if (cells.length === 0) return [];
    const preset = payload.preset === undefined && payload.erase === true ? undefined : effectFields(store, player, { preset: payload.preset }).preset;
    const color = preset && (isColor(payload.color) ? payload.color : EFFECT_PRESETS[preset].color);
    const same = (e: MapEffect) => !!e.cells && e.preset === preset && e.color === color;

    if (payload.erase === true) {
      const out = new Set(cells.map(([c, r]) => `${c},${r}`));
      for (const e of storey.effects) {
        if (!e.cells || (preset && !same(e))) continue;
        e.cells = flat(pairs(e.cells).filter(([c, r]) => !out.has(`${c},${r}`)));
      }
      storey.effects = storey.effects.filter((e) => !e.cells || e.cells.length > 0);
      return [];
    }

    const target = storey.effects.find((e) => same(e) && e.active);
    const have = new Set(target ? pairs(target.cells!).map(([c, r]) => `${c},${r}`) : []);
    const merged = target ? pairs(target.cells!) : [];
    for (const [c, r] of cells) {
      const k = `${c},${r}`;
      if (have.has(k)) continue;
      have.add(k);
      merged.push([c, r]);
    }
    if (merged.length > LIMITS.paintCells) fail("Limite de {n} casas numa pintura.", { n: LIMITS.paintCells });
    if (target) {
      target.cells = flat(merged);
      return [target.id];
    }
    if (storey.effects.length >= LIMITS.effects) fail("Limite de {n} efeitos no mapa.", { n: LIMITS.effects });
    const fields = effectFields(store, player, { preset, color });
    const [c0, r0] = merged[0];
    const effect: MapEffect = {
      id: randomUUID(),
      ...fields,
      area: { kind: "cube", origin: { col: c0 + 0.5, row: r0 + 0.5 }, angle: 0, feet: storey.map.feetPerCell },
      ownerId: player.id,
      active: true,
      cells: flat(merged),
    };
    storey.effects.push(effect);
    return [effect.id];
  },

  "effect:transform": (store, player, payload) => {
    const storey = pieceStorey(store, player, "effects", payload?.id);
    const id = requireString(payload?.id, "Efeito");
    const e = storey.effects.find((x) => x.id === id) ?? fail("Efeito não encontrado.");
    // Jogador transforma qualquer efeito que esteja vendo (ligado): é a magia dele agindo na área.
    if (player.role !== "gm" && !e.active) fail("Efeito não encontrado.");
    requireTurnFor(store, player, "effectOnTurn", "Em combate, só dá para pôr efeitos na sua vez.");
    const fields = effectFields(store, player, payload);
    const damage = effectDamage(payload.damage);
    const before: EffectState = {
      name: e.name,
      preset: e.preset,
      color: e.color,
      ownerId: e.ownerId,
      casterId: e.casterId,
      rounds: e.rounds,
      concentration: e.concentration,
      ...(e.damage && { damage: e.damage }),
    };
    if (payload.revert === true) {
      if (fields.rounds === null && !fields.concentration) fail("Para voltar ao estado anterior, dê uma duração ou concentração.");
      // Transformar de novo um estado temporário volta ao original, não ao intermediário.
      e.revertTo = e.revertTo ?? before;
    } else {
      delete e.revertTo;
    }
    // Efeito do mestre continua dele: o jogador muda o que ele é, mas não passa a mover, desligar nem tirar (B-84).
    const keepsGm = player.role !== "gm" && store.players.get(e.ownerId)?.role !== "player";
    Object.assign(e, fields, !keepsGm && { ownerId: player.id });
    setDamage(e, damage);
    logSystem(store, "{who} transformou {from} em {to}.", { who: whoIs(store, player), from: effectLabel(before), to: effectLabel(e) });
    const caster = fields.casterId ? byId(store, fields.casterId) : undefined;
    if (fields.concentration && caster) ensureConcentration(caster);
  },

  "effect:toggle": (store, player, payload) => {
    const { e } = ownEffect(store, player, payload?.id);
    if (typeof payload.active !== "boolean") fail("Informe se o efeito fica ligado.");
    e.active = payload.active;
  },

  "effect:damage": (store, player, payload) => {
    const { e } = ownEffect(store, player, payload?.id);
    setDamage(e, effectDamage(payload.damage));
  },

  // B-60: arrastar o efeito pelo mapa. Mesmo dono e mesma regra da vez de pôr; o formato e o tamanho não mudam.
  "effect:move": (store, player, payload) => {
    const { e, storey } = ownEffect(store, player, payload?.id);
    if (!effectMovable(e)) fail("Esse efeito não se move pelo mapa.");
    requireTurnFor(store, player, "effectOnTurn", "Em combate, só dá para mexer em efeitos na sua vez.");
    const area = validArea({ ...e.area, origin: payload.origin }) ?? fail("Área inválida.");
    requirePointsInFrame(storey, [{ x: area.origin.col, y: area.origin.row }]);
    const before = e.area;
    e.area = area;
    warnOnEffectMove(store, storey, e, before);
  },

  "effect:follow": (store, player, payload) => {
    const { e } = ownEffect(store, player, payload?.id);
    if (typeof payload.follow !== "boolean") fail("Informe se o efeito anda junto.");
    if (!payload.follow) {
      delete e.followId;
      return;
    }
    if (e.cells) fail("Efeito pintado não anda com token.");
    if (!e.casterId || !byId(store, e.casterId)) fail("Para o efeito andar junto, ele precisa de quem conjurou.");
    e.followId = e.casterId;
  },

  "effect:remove": (store, player, payload) => {
    const { e, storey } = ownEffect(store, player, payload?.id);
    storey.effects = storey.effects.filter((x) => x !== e);
  },
};
