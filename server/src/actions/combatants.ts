import { randomUUID } from "node:crypto";
import {
  isConcentration,
  type BossPhase,
  ABILITIES,
  ALLY_COLORS,
  LIMITS,
  MOB_COLORS,
  NAME_MAX_LENGTH,
  NPC_COLORS,
  isColor,
  SIZES,
  freeSpotThisSide,
  geometryOf,
  occupiedCells,
  sharesCell,
  sizeSpan,
  type Abilities,
  type Ability,
  type Combatant,
  type CombatantInput,
  type MobTemplate,
  type Size,
} from "@rpg/shared";
import { allCombatants, byId, newTurn, placeInOrder } from "../combat";
import { endConcentration, ensureConcentration, releaseFollowers } from "./effects";
import { logSystem, whoIs } from "./dice";
import { putHiddenLast } from "../hiddenNumbers";
import { noteDeathSaves, noteHp, noteHpUndone } from "../moments";
import type { ServerPlayer, Store } from "../store";
import { fail, requireImage, requireInt, requireName, requireString } from "../validate";
import { seenByPlayers } from "../view";
import { requireTurnFor } from "./rules";
import { attacksOf } from "./sheet";
import { leaveOrder } from "./turn";
import type { HandlerMap } from "./types";
import { everyStorey, homeOf, onStorey, putAt, takeOff } from "../storey";

/** Janela do "Desfazer" depois de remover um mob. */
export const UNDO_WINDOW_MS = 60_000;

const NO_PERMISSION = "Sem permissão para essa ação.";

export function requireGm(player: ServerPlayer) {
  if (player.role !== "gm") fail(NO_PERMISSION);
}

function hpMaxOf(raw: unknown) {
  return requireInt(raw, "Vida máxima", LIMITS.hpMax.min, LIMITS.hpMax.max);
}

function dexModOf(raw: unknown) {
  return requireInt(raw, "Mod. de Destreza", LIMITS.dexMod.min, LIMITS.dexMod.max);
}

/** CA: `undefined` = não mexe; `null` = apaga. */
function acOf(raw: unknown): number | null | undefined {
  if (raw === undefined || raw === null) return raw;
  return requireInt(raw, "CA", LIMITS.ac.min, LIMITS.ac.max);
}

/** Atributos: `undefined` = não mexe; objeto = passa a valer só o que veio preenchido (`{}` apaga todos). */
function abilitiesOf(raw: unknown): Abilities | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) fail("Atributos inválidos.");
  const out: Abilities = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!(ABILITIES as readonly string[]).includes(key)) fail("Atributo desconhecido.");
    if (value === null || value === undefined) continue;
    out[key as Ability] = requireInt(value, "Atributo", LIMITS.abilityScore.min, LIMITS.abilityScore.max);
  }
  return out;
}

/** Tamanho: `undefined` = não mexe; "medium" vira ausente (o padrão). */
function sizeOf(raw: unknown): Size | undefined {
  if (raw === undefined) return undefined;
  return typeof raw === "string" && raw in SIZES ? (raw as Size) : fail("Tamanho inválido.");
}

/**
 * Cresceu no mapa (ficha editada ou importada) e passaria a encostar em alguém: só ele vai para a casa livre mais
 * próxima (ninguém é empurrado). Sem posição, miúdo (divide a casa) ou do mesmo tamanho: não mexe.
 */
export function moveOutIfGrown(store: Store, target: Combatant, oldSize: Size | undefined) {
  if (!target.pos || sizeSpan(target.size) <= sizeSpan(oldSize) || sharesCell(target.size)) return;
  const storey = homeOf(store, target);
  if (!storey) return;
  const { grid } = storey.map;
  const others = occupiedCells(
    onStorey(storey, allCombatants(store)).filter((c) => c !== target),
    grid,
  );
  const taken = new Set(others.map((p) => `${p.col},${p.row}`));
  const covered = geometryOf(grid).footprint(target.pos, target.size);
  if (covered.some((cell) => taken.has(`${cell.col},${cell.row}`)))
    putAt(storey, target, freeSpotThisSide(target.pos, others, target.size, grid, storey.walls));
}

function applySize(target: { size?: Size }, size: Size | undefined) {
  if (size === undefined) return;
  if (size === "medium") delete target.size;
  else target.size = size;
}

/** Aplica CA e atributos já validados (acOf/abilitiesOf). */
function applyStats(target: { ac?: number; abilities?: Abilities }, ac: number | null | undefined, abilities: Abilities | undefined) {
  if (ac === null) delete target.ac;
  else if (ac !== undefined) target.ac = ac;
  if (abilities === undefined) return;
  if (Object.keys(abilities).length > 0) target.abilities = abilities;
  else delete target.abilities;
}

function colorOf(raw: unknown, palette: string[], index: number) {
  return isColor(raw) ? raw : palette[index % palette.length];
}

/** `undefined` = não mexe; `null` = remove; string = novo avatar validado. */
function avatarOf(raw: unknown): string | null | undefined {
  if (raw === undefined || raw === null) return raw;
  return requireImage(raw, "Avatar", LIMITS.avatarChars);
}

function applyAvatar(target: { avatar?: string }, raw: unknown) {
  const avatar = avatarOf(raw);
  if (avatar === null) delete target.avatar;
  else if (avatar !== undefined) target.avatar = avatar;
}

/** Fases de chefe: `undefined` = não mexe; lista (vazia apaga) já validada. */
function phasesOf(raw: unknown): BossPhase[] | undefined {
  if (raw === undefined) return undefined;
  if (raw === null) return [];
  if (!Array.isArray(raw)) fail("Fases inválidas.");
  if (raw.length > LIMITS.phases) fail("Até {n} fases além da primeira.", { n: LIMITS.phases });
  return raw.map((p: unknown) => {
    if (typeof p !== "object" || p === null) fail("Fase inválida.");
    const o = p as Record<string, unknown>;
    const phase: BossPhase = { hpMax: hpMaxOf(o.hpMax) };
    if (typeof o.name === "string" && o.name.trim()) phase.name = requireName(o.name);
    const ac = acOf(o.ac);
    if (typeof ac === "number") phase.ac = ac;
    return phase;
  });
}

function applyPhases(target: { phases?: BossPhase[] }, phases: BossPhase[] | undefined) {
  if (phases === undefined) return;
  if (phases.length > 0) target.phases = phases;
  else delete target.phases;
}

/**
 * Chefe com a vida da fase zerada: começa a próxima, com vida cheia (o dano que sobrou não passa)
 * e, se a fase tiver, nome e CA novos. Avisa no log (só o mestre vê se o chefe estiver oculto ou coberto).
 */
function nextPhase(store: Store, c: Combatant) {
  const next = c.phases?.shift();
  if (!next) return;
  if (c.phases?.length === 0) delete c.phases;
  const before = c.name;
  c.phase = (c.phase ?? 1) + 1;
  c.hpMax = next.hpMax;
  c.hp = next.hpMax;
  // "Orc 2" que vira "Orc furioso" continua o 2: dois chefes iguais não ficam com o mesmo nome (B-84).
  const number = /\s\d+$/.exec(before)?.[0];
  if (next.name) c.name = c.templateId && number && !/\d$/.test(next.name) ? next.name.slice(0, NAME_MAX_LENGTH - number.length).trimEnd() + number : next.name;
  if (next.ac !== undefined) c.ac = next.ac;
  const unseen = !seenByPlayers(store, c);
  if (next.name && c.name !== before)
    logSystem(store, "{name} passou para a fase {n}: agora é {newName}.", { name: before, n: c.phase, newName: c.name }, unseen);
  else logSystem(store, "{name} passou para a fase {n}.", { name: before, n: c.phase }, unseen);
}

/** Tudo o que uma mudança de vida mexe no combatente, inclusive a troca de fase do chefe. */
const HP_FIELDS = ["hp", "tempHp", "hpMax", "phase", "phases", "name", "ac", "deathSaves"] as const satisfies readonly (keyof Combatant)[];
export type HpSnapshot = Pick<Combatant, (typeof HP_FIELDS)[number]>;

const hpSnapshot = ({ hp, tempHp, hpMax, phase, phases, name, ac, deathSaves }: Combatant): HpSnapshot =>
  structuredClone({ hp, tempHp, hpMax, phase, phases, name, ac, deathSaves });

/** Uma mudança de vida que dá para desfazer; `logId`: a rolagem do log que foi aplicada (B-98). */
export interface HpChange {
  before: HpSnapshot;
  after: string;
  logId?: string;
}

const rollTargetKey = (logId: string, targetId: string) => `${logId} ${targetId}`;

/** Muda a vida guardando como estava, para o `hp:undo`. */
function changeRemembered(store: Store, c: Combatant, change: () => void, logId?: string) {
  const before = hpSnapshot(c);
  change();
  const after = JSON.stringify(hpSnapshot(c));
  noteHp(store, c, before.hp);
  const changed = after !== JSON.stringify(before);
  if (changed) store.lastHpChange.set(c.id, { before, after, logId });
  if (!logId) return;
  if (changed) store.idleApplies.delete(rollTargetKey(logId, c.id));
  else store.idleApplies.add(rollTargetKey(logId, c.id));
}

/** Soma uma rolagem do log na vida dos alvos (`roll:apply`); em vários, é um lote, que o `group:hpUndo` desfaz inteiro. */
export function applyRollHp(store: Store, logId: string, targets: Combatant[], delta: number) {
  if (targets.length > 1) changeHpTogether(store, targets, delta, logId);
  else changeHp(store, targets[0], delta, logId);
}

/** A linha do log volta a esperar a escolha para este alvo (a linha pode já ter saído do log). */
function reopenRoll(store: Store, logId: string, targetId: string) {
  store.idleApplies.delete(rollTargetKey(logId, targetId));
  // O lote dessa rolagem não vale mais para ele: a próxima escolha é outra.
  if (store.lastBatchHp.get(targetId)?.logId === logId) store.lastBatchHp.delete(targetId);
  const entry = store.game.log.find(({ id }) => id === logId);
  if (!entry?.applied?.includes(targetId)) return;
  entry.applied = entry.applied.filter((id) => id !== targetId);
  if (entry.applied.length === 0) delete entry.applied;
  delete entry.shares?.[targetId];
  if (entry.shares && Object.keys(entry.shares).length === 0) delete entry.shares;
}

/** O `roll:reopen`: devolve a vida que a rolagem mudou neste alvo e reabre a linha. `untouched`: a escolha não mexia na vida (*Nada*). */
export function undoRollHp(store: Store, logId: string, target: Combatant, untouched: boolean) {
  if (!untouched && !store.idleApplies.has(rollTargetKey(logId, target.id))) {
    const last = store.lastHpChange.get(target.id);
    if (!last || last.logId !== logId || last.after !== JSON.stringify(hpSnapshot(target)))
      fail("A vida de {name} mudou depois: não dá para desfazer.", { name: target.name });
    restoreHp(store, target, last.before);
    store.lastHpChange.delete(target.id);
  }
  reopenRoll(store, logId, target.id);
}

/** O `group:hp` (B-86): como o `changeHp` em cada um, marcando o lote para desfazer todos de uma vez. */
export function changeHpTogether(store: Store, targets: Combatant[], delta: number, logId?: string) {
  const batch = randomUUID();
  for (const target of targets) {
    const before = hpSnapshot(target);
    changeHp(store, target, delta, logId);
    // Guarda também quem não mudou: o desfazer do lote não pode voltar uma mudança antiga dele.
    store.lastBatchHp.set(target.id, { batch, before, after: JSON.stringify(hpSnapshot(target)), logId });
  }
}

function restoreHp(store: Store, combatant: Combatant, before: HpSnapshot) {
  const undone = combatant.hp;
  for (const field of HP_FIELDS) if (before[field] === undefined) delete combatant[field as "tempHp"];
  Object.assign(combatant, Object.fromEntries(Object.entries(before).filter(([, value]) => value !== undefined)));
  noteHpUndone(store, combatant, undone);
}

export function undoHpTogether(store: Store, targets: Combatant[]) {
  const batch = store.lastBatchHp.get(targets[0].id)?.batch;
  const changes = targets.map((target) => {
    const last = store.lastBatchHp.get(target.id) ?? fail("Não há mudança de vida para desfazer.");
    if (last.batch !== batch || last.after !== JSON.stringify(hpSnapshot(target)))
      fail("A vida de {name} mudou depois: não dá para desfazer o grupo.", { name: target.name });
    return { target, logId: last.logId, before: last.before, changed: last.after !== JSON.stringify(last.before) };
  });
  if (!changes.some((change) => change.changed)) fail("Não há mudança de vida para desfazer.");
  for (const { target, logId, before, changed } of changes) {
    store.lastBatchHp.delete(target.id);
    if (logId) reopenRoll(store, logId, target.id);
    if (!changed) continue;
    restoreHp(store, target, before);
    store.lastHpChange.delete(target.id);
  }
}

export function hpDeltaOf(raw: unknown): number {
  return requireInt(raw, "Valor", -LIMITS.hpMax.max * 10, LIMITS.hpMax.max * 10);
}

function clampHp(c: Combatant, value: number) {
  c.hp = Math.max(0, Math.min(c.hpMax, value));
}

/** Muda a vida; voltar a ter vida zera os testes contra a morte. */
function setHp(c: Combatant, value: number) {
  clampHp(c, value);
  if (c.hp > 0) delete c.deathSaves;
}

function setTempHp(c: Combatant, value: number) {
  if (value > 0) c.tempHp = value;
  else delete c.tempHp;
}

function findCombatant(store: Store, rawId: unknown): Combatant {
  return byId(store, requireString(rawId, "Combatente")) ?? fail("Combatente não encontrado.");
}

/** Mestre edita tudo; jogador só os próprios aliados. */
export function canEdit(player: ServerPlayer, c: Combatant): boolean {
  return player.role === "gm" || (c.type === "ally" && c.ownerId === player.id);
}

/**
 * Soma à vida (negativo = dano), como o "-/+" da ficha: o dano tira primeiro da vida temporária, lembra o teste de
 * Concentração e passa a fase do chefe. Também usado pelo dano de efeito no chão (B-27).
 */
export function changeHp(store: Store, c: Combatant, delta: number, logId?: string) {
  changeRemembered(store, c, () => applyHpDelta(store, c, delta), logId);
}

function applyHpDelta(store: Store, c: Combatant, delta: number) {
  let rest = delta;
  // Quem concentra e toma dano: lembrete do teste de Concentração (CD = metade do dano, mínimo 10).
  // Só lembra; quem joga rola e decide. Mob/NPC: só o mestre vê o aviso.
  if (delta < 0 && c.conditions.some((k) => isConcentration(k.name))) {
    const dc = Math.max(10, Math.floor(-delta / 2));
    logSystem(store, "Teste de Concentração para {name}: CD {dc} (resistência de CON).", { name: calledIn(store, c), dc }, c.type !== "ally");
  }
  // Dano tira primeiro da vida temporária; a cura não mexe nela.
  if (delta < 0 && c.tempHp) {
    const absorbed = Math.min(c.tempHp, -delta);
    setTempHp(c, c.tempHp - absorbed);
    rest = delta + absorbed;
  }
  setHp(c, c.hp + rest);
  if (c.hp === 0) nextPhase(store, c);
}

export function editable(store: Store, player: ServerPlayer, rawId: unknown): Combatant {
  const c = findCombatant(store, rawId);
  if (!canEdit(player, c)) fail(NO_PERMISSION);
  return c;
}

/** Marcas opcionais (E21): animal em qualquer combatente; oculto e chefe só em mob/NPC; visão no escuro só em aliado. */
function applyFlags(c: Combatant, input: { animal?: unknown; hidden?: unknown; darkvision?: unknown; boss?: unknown } | undefined) {
  if (typeof input?.animal === "boolean") c.animal = input.animal || undefined;
  if (c.type !== "ally" && typeof input?.boss === "boolean") c.boss = input.boss || undefined;
  if (c.type === "ally" && typeof input?.darkvision === "boolean") c.darkvision = input.darkvision || undefined;
  if (c.type !== "ally" && input?.hidden === true) c.hidden = true;
}

/** Texto opcional: `undefined` = não mexe; vazio = apaga. */
function textOf(raw: unknown, max: number): string | null | undefined {
  if (raw === undefined) return undefined;
  if (raw !== null && typeof raw !== "string") fail("Texto inválido.");
  return raw?.trim().slice(0, max) || null;
}

/** Descrição (pública) e notas do mestre. Só o mestre escreve as notas (o servidor confere aqui). */
function applyTexts(c: Combatant, input: { description?: unknown; gmNotes?: unknown } | undefined, gm: boolean) {
  const description = textOf(input?.description, LIMITS.description);
  const gmNotes = textOf(input?.gmNotes, LIMITS.notes);
  if (gmNotes !== undefined && !gm) fail("Só o mestre escreve notas do mestre.");
  if (description === null) delete c.description;
  else if (description !== undefined) c.description = description;
  if (gmNotes === null) delete c.gmNotes;
  else if (gmNotes !== undefined) c.gmNotes = gmNotes;
}

function newCombatant(type: Combatant["type"], input: CombatantInput, color: string, gm = true): Combatant {
  const hpMax = hpMaxOf(input?.hpMax);
  // Ataques prontos: só o mestre (template, mob ou NPC novo); o jogador monta na ficha.
  const attacks = gm ? attacksOf(input?.attacks) : undefined;
  const ac = acOf(input?.ac);
  const abilities = abilitiesOf(input?.abilities);
  const size = sizeOf(input?.size);
  const c: Combatant = {
    id: randomUUID(),
    name: requireName(input?.name),
    type,
    hp: hpMax,
    hpMax,
    dexMod: dexModOf(input?.dexMod),
    color,
    pos: null,
    initiative: null,
    initRoll: null,
    conditions: [],
  };
  applyStats(c, ac, abilities);
  applySize(c, size);
  applyAvatar(c, input?.avatar);
  applyFlags(c, input);
  applyTexts(c, input, gm);
  if (type !== "ally" && gm) applyPhases(c, phasesOf(input?.phases));
  if (attacks?.length) c.attacks = attacks;
  return c;
}

/** Dados de um template para criar mob/NPC (cópia dos atributos: cada um muda o seu depois). */
function fromTemplate(t: MobTemplate) {
  return {
    hpMax: t.hpMax,
    dexMod: t.dexMod,
    ac: t.ac,
    abilities: t.abilities ? { ...t.abilities } : undefined,
    size: t.size,
    animal: t.animal,
    boss: t.boss,
    description: t.description,
    gmNotes: t.notes,
    phases: t.phases?.map((p) => ({ ...p })),
    attacks: t.attacks,
  };
}

/** Lista onde o combatente mora, pelo tipo. */
function listOf(store: Store, type: Combatant["type"]): Combatant[] {
  const { game } = store;
  return type === "ally" ? game.allies : type === "mob" ? game.battle.mobs : game.battle.npcs;
}

/** Conjurados de alguém (E21). */
export function summonsOf(store: Store, summonerId: string): Combatant[] {
  return allCombatants(store).filter((c) => c.summonerId === summonerId);
}

/** Passa um personagem a outro jogador, com os conjurados dele e os efeitos que ele conjurou. */
function giveAlly(store: Store, ally: Combatant, playerId: string) {
  const from = ally.ownerId;
  const moved = new Set([ally.id, ...store.game.allies.filter((a) => a.summonerId === ally.id).map((a) => a.id)]);
  for (const a of store.game.allies) if (moved.has(a.id)) a.ownerId = playerId;
  for (const e of store.game.battle.storeys.flatMap(({ effects }) => effects)) {
    if (e.casterId && moved.has(e.casterId) && e.ownerId === from) e.ownerId = playerId;
  }
}

/** Nome para os avisos da mesa: com dois personagens de mesmo nome, diz também de quem é (B-84). */
export function calledIn(store: Store, c: Combatant): string {
  const twin = c.type === "ally" && store.game.allies.some((a) => a.id !== c.id && a.name === c.name);
  const owner = twin && c.ownerId ? store.players.get(c.ownerId) : undefined;
  return owner ? `${c.name} (${owner.name})` : c.name;
}

/**
 * Tira um mob/NPC da batalha guardando o que o "Desfazer" precisa. `leaving` = quem mais sai na mesma ação, depois dele:
 * a concentração perdida não dispensa esses (sairiam sem "Desfazer").
 */
function removeForUndo(store: Store, id: string, summonIds?: string[], leaving?: ReadonlySet<string>) {
  const { battle } = store.game;
  const list = battle.mobs.some((m) => m.id === id) ? "mobs" : "npcs";
  const index = battle[list].findIndex((m) => m.id === id);
  if (index < 0) fail("Mob ou NPC não encontrado.");
  const [mob] = battle[list].splice(index, 1);
  // Saiu da batalha: perde a concentração (os efeitos dele não voltam com o "Desfazer").
  endConcentration(store, id, leaving);
  const followerIds = releaseFollowers(store, id);
  const { combat } = battle;
  const wasTurn = combat.active && combat.order[combat.turnIndex] === id;
  const { round, turn } = combat;
  const orderIndex = leaveOrder(store, mob);
  store.removedMobs.set(id, {
    mob,
    list,
    index,
    orderIndex,
    at: Date.now(),
    summonIds,
    followerIds,
    ...(wasTurn && { turn: { round, after: combat.turn, passed: combat.turn !== turn } }),
  });
}

function restoreRemoved(store: Store, id: string) {
  const removed = store.removedMobs.get(id) ?? fail("Não dá mais para desfazer essa remoção.");
  store.removedMobs.delete(id);
  const { combat } = store.game.battle;
  const list = store.game.battle[removed.list];
  list.splice(Math.min(removed.index, list.length), 0, removed.mob);
  // O andar dele foi apagado nesse meio-tempo: volta fora do mapa.
  if (removed.mob.pos && !homeOf(store, removed.mob)) takeOff(removed.mob);
  for (const e of store.game.battle.storeys.flatMap(({ effects }) => effects)) if (removed.followerIds.includes(e.id) && e.casterId === id) e.followId = id;
  // A ordem existe também antes do combate começar (lista de iniciativa já rolada).
  if (removed.orderIndex !== null) {
    const at = Math.min(removed.orderIndex, combat.order.length);
    combat.order.splice(at, 0, id);
    if (combat.active && removed.turn?.after === combat.turn) {
      // Ninguém passou a vez depois da remoção: ela volta para ele, na rodada em que estava.
      const nextId = combat.order[combat.turnIndex + (at <= combat.turnIndex ? 1 : 0)];
      combat.turnIndex = at;
      combat.round = removed.turn.round;
      newTurn(store);
      if (removed.turn.passed && nextId) store.startedTurn = { turn: combat.turn, id: nextId };
    } else if (combat.active && at <= combat.turnIndex && combat.order.length > 1) combat.turnIndex++;
  }
}

/** Quem está na vez por último: ao sair um lote, a vez só passa quando os outros já saíram da ordem. */
export function turnHolderLast(store: Store, ids: string[]): string[] {
  const { combat } = store.game.battle;
  const current = combat.active ? combat.order[combat.turnIndex] : undefined;
  return [...ids].sort((first, second) => Number(first === current) - Number(second === current));
}

/**
 * O `group:remove` (B-86): os mobs e NPCs da lista e os conjurados deles. Os conjurados saem antes, como no
 * `mob:remove`; quem está na vez sai por último, para a vez só passar a quem fica.
 */
export function removeManyForUndo(store: Store, ids: string[]) {
  pruneRemoved(store);
  const { mobs, npcs } = store.game.battle;
  const removable = new Set([...mobs, ...npcs].map((combatant) => combatant.id));
  if (!ids.every((id) => removable.has(id))) fail("Mob ou NPC não encontrado.");
  const summonsBySummoner = new Map(ids.map((id) => [id, summonsOf(store, id).map((summon) => summon.id)]));
  const leaving = new Set([...[...summonsBySummoner.values()].flat(), ...ids]);
  for (const id of turnHolderLast(store, [...leaving])) removeForUndo(store, id, summonsBySummoner.get(id), leaving);
}

/** O `group:restore`: volta na ordem inversa da remoção, e assim cada um cai no mesmo lugar da lista e da iniciativa. */
export function restoreManyRemoved(store: Store, ids: string[]) {
  pruneRemoved(store);
  const wanted = new Set(ids);
  for (const id of ids) {
    const removed = store.removedMobs.get(id) ?? fail("Não dá mais para desfazer essa remoção.");
    for (const summonId of removed.summonIds ?? []) wanted.add(summonId);
  }
  const inRemovalOrder = [...store.removedMobs.keys()].filter((id) => wanted.has(id));
  for (const id of inRemovalOrder.reverse()) restoreRemoved(store, id);
}

/** Aliado sai da sessão de vez (sem "Desfazer"): os conjurados dele vão junto. */
export function removeAlly(store: Store, id: string) {
  const ally = store.game.allies.find((a) => a.id === id);
  if (!ally) return;
  for (const s of summonsOf(store, id)) removeAlly(store, s.id);
  store.game.allies = store.game.allies.filter((a) => a.id !== id);
  leaveOrder(store, ally);
  releaseFollowers(store, id);
  endConcentration(store, id);
}

function pruneRemoved(store: Store, now = Date.now()) {
  for (const [id, r] of store.removedMobs) if (now - r.at > UNDO_WINDOW_MS) store.removedMobs.delete(id);
}

/**
 * Maior número já usado com este nome em qualquer combatente de qualquer cena: "Zumbi 3" → 3;
 * "Zumbi" sozinho conta como 1. Sem ninguém com o nome: 0. Ignora maiúsculas.
 */
export function numberInUse(store: Store, base: string): number {
  const { game } = store;
  const stored = game.scenes.flatMap((s) => (s.stored ? [...s.stored.mobs, ...s.stored.npcs] : []));
  const key = base.trim().toLocaleLowerCase("pt-BR");
  let max = 0;
  for (const c of [...allCombatants(store), ...stored]) {
    const name = c.name.toLocaleLowerCase("pt-BR");
    if (name === key) max = Math.max(max, 1);
    const m = /^(.*\S)\s+(\d+)$/.exec(name);
    if (m && m[1] === key) max = Math.max(max, Number(m[2]));
  }
  return max;
}

export const combatantHandlers: HandlerMap = {
  "template:upsert": (store, player, input) => {
    requireGm(player);
    const { templates } = store.game;
    const fields = {
      name: requireName(input?.name),
      hpMax: hpMaxOf(input?.hpMax),
      dexMod: dexModOf(input?.dexMod),
      notes: typeof input?.notes === "string" ? input.notes.trim().slice(0, LIMITS.notes) || undefined : undefined,
      description: typeof input?.description === "string" ? input.description.trim().slice(0, LIMITS.description) || undefined : undefined,
      animal: input?.animal === true || undefined,
      boss: input?.boss === true || undefined,
    };
    const phases = phasesOf(input?.phases);
    const ac = acOf(input?.ac);
    const abilities = abilitiesOf(input?.abilities);
    const size = sizeOf(input?.size);
    const attacks = attacksOf(input?.attacks);
    avatarOf(input.avatar); // valida antes de alterar

    if (input.id) {
      const t = templates.find((t) => t.id === input.id) ?? fail("Template não encontrado.");
      Object.assign(t, fields);
      applyPhases(t, phases);
      if (isColor(input.color)) t.color = input.color;
      applyStats(t, ac, abilities);
      applySize(t, size);
      applyAvatar(t, input.avatar);
      if (attacks?.length) t.attacks = attacks;
      else if (attacks) delete t.attacks;
      return [t.id];
    }
    const t: MobTemplate = { id: randomUUID(), ...fields, color: colorOf(input.color, MOB_COLORS, templates.length) };
    applyPhases(t, phases);
    applyStats(t, ac, abilities);
    applySize(t, size);
    applyAvatar(t, input.avatar);
    if (attacks?.length) t.attacks = attacks;
    templates.push(t);
    return [t.id];
  },

  "template:remove": (store, player, { id }) => {
    requireGm(player);
    const { game } = store;
    if (!game.templates.some((t) => t.id === id)) fail("Template não encontrado.");
    // Mobs já criados continuam na batalha.
    game.templates = game.templates.filter((t) => t.id !== id);
    store.mobCounters.delete(id);
  },

  "mob:addFromTemplate": (store, player, payload) => {
    requireGm(player);
    const t = store.game.templates.find((t) => t.id === payload?.templateId) ?? fail("Template não encontrado.");
    const qty = requireInt(payload.qty, "Quantidade", LIMITS.qty.min, LIMITS.qty.max);

    // Continua do maior número em uso (o *Conjurar* também numera) e nunca volta atrás (mob removido não "libera" o número).
    let n = Math.max(store.mobCounters.get(t.id) ?? 0, numberInUse(store, t.name));
    const added: Combatant[] = [];
    for (let i = 0; i < qty; i++) {
      n++;
      // O número diferencia os mobs: se o nome passar do limite, encurta o nome base, nunca o número.
      const suffix = ` ${n}`;
      const base = t.name.slice(0, NAME_MAX_LENGTH - suffix.length).trimEnd();
      const mob = newCombatant("mob", { name: base + suffix, ...fromTemplate(t), hidden: payload.hidden }, t.color);
      mob.templateId = t.id;
      if (t.avatar) mob.avatar = t.avatar;
      store.game.battle.mobs.push(mob);
      added.push(mob);
    }
    store.mobCounters.set(t.id, n);
    // Os que entram à vista ficam com os números antes dos ocultos (B-97).
    putHiddenLast(store, added);
    return added.map(({ id }) => id);
  },

  "mob:add": (store, player, input) => {
    requireGm(player);
    const { mobs } = store.game.battle;
    const mob = newCombatant("mob", input, colorOf(input?.color, MOB_COLORS, mobs.length));
    mobs.push(mob);
    return [mob.id];
  },

  "mob:remove": (store, player, { id }) => {
    requireGm(player);
    pruneRemoved(store);
    if (!store.game.battle.mobs.some((m) => m.id === id) && !store.game.battle.npcs.some((m) => m.id === id)) {
      fail("Mob ou NPC não encontrado.");
    }
    // Os conjurados saem junto (E21), antes do conjurador (senão a concentração perdida apagaria
    // os de concentração sem "Desfazer"). O "Desfazer" devolve na ordem inversa: cada um volta ao mesmo lugar.
    const summonIds = summonsOf(store, id).map((s) => s.id);
    for (const s of summonIds) removeForUndo(store, s);
    removeForUndo(store, id, summonIds);
  },

  "mob:restore": (store, player, { id }) => {
    requireGm(player);
    pruneRemoved(store);
    const removed = store.removedMobs.get(id) ?? fail("Não dá mais para desfazer essa remoção.");
    restoreRemoved(store, id);
    for (const s of [...(removed.summonIds ?? [])].reverse()) if (store.removedMobs.has(s)) restoreRemoved(store, s);
    return [id];
  },

  "summon:add": (store, player, payload) => {
    const summoner = editable(store, player, payload?.summonerId);
    if (summoner.summonerId) fail("Um invocado não invoca outro (invoque a partir de quem lançou a magia).");
    requireTurnFor(store, player, "summonOnTurn", "Em combate, só dá para invocar na sua vez.");
    const qty = requireInt(payload.qty, "Quantidade", LIMITS.qty.min, LIMITS.qty.max);
    const { min, max } = LIMITS.conditionRounds;
    const rounds = payload.rounds === undefined || payload.rounds === null ? null : requireInt(payload.rounds, "Duração", min, max);
    const base = requireName(payload.name);
    const list = listOf(store, summoner.type);
    const palette = summoner.type === "ally" ? ALLY_COLORS : summoner.type === "mob" ? MOB_COLORS : NPC_COLORS;
    // Valida o resto (vida, DES, avatar) antes de criar qualquer um.
    const color = colorOf(payload.color, palette, list.length);
    newCombatant(summoner.type, { ...payload, name: base }, color, player.role === "gm");

    const storey = homeOf(store, summoner);
    const occupied = () => (storey ? occupiedCells(onStorey(storey, allCombatants(store)), storey.map.grid) : []);
    const summons: Combatant[] = [];
    // Vários iguais: "Esqueleto 1", "Esqueleto 2"…, continuando do maior número em uso ("Zumbi 4" se já há
    // Zumbi 1 a 3, vindos do bestiário ou de outra conjuração). Um só e sem ninguém com o nome: sem número.
    const used = numberInUse(store, base);
    for (let i = 1; i <= qty; i++) {
      const suffix = qty > 1 || used > 0 ? ` ${used + i}` : "";
      const name = base.slice(0, NAME_MAX_LENGTH - suffix.length).trimEnd() + suffix;
      const s = newCombatant(summoner.type, { ...payload, name, hidden: summoner.hidden }, color, player.role === "gm");
      s.summonerId = summoner.id;
      if (summoner.ownerId) s.ownerId = summoner.ownerId;
      if (payload.concentration === true) s.summonConcentration = true;
      if (rounds !== null) s.summonRounds = rounds;
      // Aparece do lado de quem conjurou (ou fora do mapa, para escolher onde).
      if (storey && summoner.pos && payload.near !== false) putAt(storey, s, freeSpotThisSide(summoner.pos, occupied(), s.size, storey.map.grid, storey.walls));
      list.push(s);
      summons.push(s);
    }
    if (summoner.type !== "ally") putHiddenLast(store, summons);
    if (payload.concentration === true) ensureConcentration(summoner);
    return summons.map(({ id }) => id);
  },

  "npc:add": (store, player, input) => {
    requireGm(player);
    const { npcs } = store.game.battle;
    const npc = newCombatant("npc", input, colorOf(input?.color, NPC_COLORS, npcs.length));
    npcs.push(npc);
    return [npc.id];
  },

  "npc:addFromTemplate": (store, player, payload) => {
    requireGm(player);
    const t = store.game.templates.find((t) => t.id === payload?.templateId) ?? fail("Template não encontrado.");
    const { npcs } = store.game.battle;
    // A cor do template é de mob (tons quentes): o NPC usa a paleta neutra.
    const npc = newCombatant("npc", { name: t.name, ...fromTemplate(t), hidden: payload.hidden }, colorOf(undefined, NPC_COLORS, npcs.length));
    npc.templateId = t.id;
    if (t.avatar) npc.avatar = t.avatar;
    npcs.push(npc);
    return [npc.id];
  },

  "ally:create": (store, player, input) => {
    const { allies } = store.game;
    // Jogador tem um personagem só (conjurados não contam); o mestre cria quantos aliados (NPC) quiser.
    if (player.role === "player" && allies.some((a) => a.ownerId === player.id && !a.summonerId)) {
      fail("Você já tem um personagem. Para mudar nome, vida ou mod. DES, use Editar no painel Selecionado.");
    }
    const ally = newCombatant("ally", input, colorOf(input?.color, ALLY_COLORS, allies.length), player.role === "gm");
    ally.ownerId = player.id;
    allies.push(ally);
    return [ally.id];
  },

  // O personagem fica, sem dono, até o mestre passar a alguém; os efeitos que a pessoa criou ficam com o mestre (B-84).
  "player:remove": (store, player, payload) => {
    requireGm(player);
    const gone = store.players.get(requireString(payload?.id, "Jogador"));
    if (!gone || gone.role !== "player") fail("Jogador não encontrado.");
    if (gone.sockets.size > 0) fail("{player} está na mesa: só dá para tirar da lista quem já saiu.", { player: gone.name });
    const { game } = store;
    for (const ally of game.allies) if (ally.ownerId === gone.id) delete ally.ownerId;
    for (const storey of everyStorey(store)) {
      for (const effect of storey.effects) {
        if (effect.ownerId === gone.id) effect.ownerId = player.id;
        if (effect.revertTo?.ownerId === gone.id) effect.revertTo.ownerId = player.id;
      }
    }
    // Pedido de rolagem que só esperava por quem saiu acaba.
    const { rolls } = game.battle;
    if (rolls.request) {
      rolls.request.playerIds = rolls.request.playerIds.filter((id) => id !== gone.id);
      rolls.request.done = rolls.request.done.filter((id) => id !== gone.id);
      if (rolls.request.done.length >= rolls.request.playerIds.length) rolls.request = null;
    }
    store.players.delete(gone.id);
  },

  "ally:transfer": (store, player, payload) => {
    requireGm(player);
    const ally = findCombatant(store, payload?.id);
    if (ally.type !== "ally") fail("Só personagens dos jogadores passam de dono.");
    if (ally.summonerId) fail("Conjurado acompanha quem conjurou: passe o personagem dele.");
    const target = store.players.get(requireString(payload.playerId, "Jogador"));
    if (!target || target.role !== "player" || target.sockets.size === 0) fail("Escolha um jogador conectado.");
    if (ally.ownerId === target.id) fail("{name} já é de {player}.", { name: ally.name, player: target.name });
    // Um personagem por jogador (como em "ally:create"): o resto do app procura "o" personagem de cada um. Com `swap`,
    // os dois trocam (B-84).
    const theirs = store.game.allies.find((a) => a.ownerId === target.id && !a.summonerId);
    const from = ally.ownerId ? store.players.get(ally.ownerId) : undefined;
    if (theirs && (payload.swap !== true || from?.role !== "player")) fail("{player} já tem um personagem.", { player: target.name });
    giveAlly(store, ally, target.id);
    if (theirs && from) {
      giveAlly(store, theirs, from.id);
      logSystem(store, "{name} agora é de {player}.", { name: theirs.name, player: from.name });
    }
    logSystem(store, "{name} agora é de {player}.", { name: ally.name, player: target.name });
  },

  "ally:remove": (store, player, { id }) => {
    const ally = editable(store, player, id);
    if (ally.type !== "ally") fail("Use a remoção de mob.");
    const summons = summonsOf(store, ally.id).map((summon) => summon.name);
    const called = calledIn(store, ally);
    removeAlly(store, ally.id);
    // Todos ficam sabendo, a dona do personagem também (B-84).
    const who = whoIs(store, player);
    if (summons.length > 0)
      logSystem(store, "{who} excluiu {name} da sessão, com quem estava invocado: {list}.", { who, name: called, list: summons.join(", ") });
    else logSystem(store, "{who} excluiu {name} da sessão.", { who, name: called });
  },

  "combatant:update": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    // Valida tudo antes de alterar, para não aplicar edição pela metade.
    const name = payload.name !== undefined ? requireName(payload.name) : c.name;
    const dexMod = payload.dexMod !== undefined ? dexModOf(payload.dexMod) : c.dexMod;
    const hpMax = payload.hpMax !== undefined ? hpMaxOf(payload.hpMax) : c.hpMax;
    const ac = acOf(payload.ac);
    const abilities = abilitiesOf(payload.abilities);
    const size = sizeOf(payload.size);
    avatarOf(payload.avatar);
    if (payload.gmNotes !== undefined && player.role !== "gm") fail("Só o mestre escreve notas do mestre.");
    const phases = c.type === "ally" ? undefined : phasesOf(payload.phases);
    Object.assign(c, { name, dexMod, hpMax });
    applyPhases(c, phases);
    applyTexts(c, payload, player.role === "gm");
    applyStats(c, ac, abilities);
    // Crescer no mapa e encostar em alguém leva só ele para a casa livre mais próxima (ninguém é empurrado).
    const oldSize = c.size;
    applySize(c, size);
    moveOutIfGrown(store, c, oldSize);
    if (isColor(payload.color)) c.color = payload.color;
    applyAvatar(c, payload.avatar);
    // Ocultar/revelar tem ação própria (mexe na iniciativa): aqui só as marcas de animal, chefe e visão no escuro.
    applyFlags(c, { animal: payload.animal, darkvision: payload.darkvision, boss: payload.boss });
    clampHp(c, c.hp);
    // Mod. DES desempata a iniciativa.
    if (payload.dexMod !== undefined && store.game.battle.combat.order.includes(c.id)) placeInOrder(store, c);
  },

  "hp:change": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    changeHp(store, c, hpDeltaOf(payload.delta));
  },

  "hp:set": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    const value = requireInt(payload.value, "Vida", 0, LIMITS.hpMax.max);
    changeRemembered(store, c, () => {
      setHp(c, value);
      if (c.hp === 0) nextPhase(store, c);
    });
  },

  "hp:full": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    changeRemembered(store, c, () => setHp(c, c.hpMax));
  },

  // Desfaz a última mudança de vida (B-84), só se nada mexeu na vida depois dela; a do log reabre a linha (B-98).
  "hp:undo": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    const last = store.lastHpChange.get(c.id);
    if (!last || last.after !== JSON.stringify(hpSnapshot(c))) fail("Não há mudança de vida para desfazer.");
    restoreHp(store, c, last.before);
    store.lastHpChange.delete(c.id);
    if (last.logId) reopenRoll(store, last.logId, c.id);
  },

  "hp:temp": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    setTempHp(c, requireInt(payload.value, "Vida temporária", 0, LIMITS.hpMax.max));
  },

  "torch:set": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    if (typeof payload.lit !== "boolean") fail("Informe se a tocha fica acesa.");
    if (payload.lit) c.torch = true;
    else delete c.torch;
  },

  "aura:set": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    const feet = payload.feet === null ? null : requireInt(payload.feet, "Alcance", LIMITS.aura.min, LIMITS.aura.max);
    if (payload.color !== undefined && payload.color !== null && !isColor(payload.color)) fail("Cor inválida.");
    if (feet === null) {
      // Sem círculo, sem cor.
      delete c.aura;
      delete c.auraColor;
      return;
    }
    c.aura = feet;
    if (payload.color === null) delete c.auraColor;
    else if (payload.color !== undefined) c.auraColor = payload.color;
  },

  "death:set": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    const successes = requireInt(payload.successes, "Sucessos", 0, 3);
    const failures = requireInt(payload.failures, "Falhas", 0, 3);
    if (c.type !== "ally") fail("Testes contra a morte são dos personagens.");
    if (c.hp > 0) fail("Testes contra a morte só com 0 de vida.");
    if (successes === 0 && failures === 0) delete c.deathSaves;
    else c.deathSaves = { successes, failures };
    noteDeathSaves(store, c);
  },
};
