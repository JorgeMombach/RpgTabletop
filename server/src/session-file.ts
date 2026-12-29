import { randomUUID } from "node:crypto";
import {
  emptyFog,
  FIRST_STOREY_NAME,
  isAttackElement,
  ABILITIES,
  APP_VERSION,
  COINS,
  EFFECT_PRESETS,
  LIMITS,
  SESSION_FILE_APP,
  SESSION_FILE_FORMAT,
  KIT_FILE_FORMAT,
  SCENE_FILE_FORMAT,
  SHEET_FILE_FORMAT,
  characterSheet,
  templateSheet,
  type CharacterSheet,
  type SheetKind,
  SIZES,
  SPELL_LEVELS,
  NATURAL_ROLLS,
  TURN_ACTIONS,
  isColor,
  type Abilities,
  type Coins,
  type Combatant,
  type CombatState,
  type InventoryItem,
  type Recharge,
  type SavedAttack,
  type Condition,
  type EffectPreset,
  type EffectState,
  type GameState,
  type GridPos,
  type MapEffect,
  type Scene,
  type KitPieces,
  type SceneContent,
  type StairLink,
  type Storey,
  type StoreyContent,
  type StoreyPos,
  type SceneKit,
  type MobTemplate,
  type OutsideRolls,
  type Role,
  type SessionFile,
  type TurnAction,
  type Size,
  type Spell,
  type SpellLevel,
  type SpellSlot,
  type FogState,
  type BossPhase,
  type TableRules,
  type RollTable,
  type JournalEntry,
  type FightPerson,
  type SessionMoment,
  type WorldMap,
  WALL_STYLES,
} from "@rpg/shared";
import { parseDrawing } from "./actions/drawings";
import { parseCurrent } from "./actions/currents";
import { effectDamage } from "./actions/effects";
import { itemInfoOf, secretOf } from "./actions/sheet";
import { normalizeExpression } from "./dice";
import { frameOf, gridColorOf, gridKindOf, tableStyleOf } from "./actions/map";
import { markFloors, parseFloorChunks } from "./actions/floor";
import { markRelief, parseReliefChunks } from "./actions/relief";
import { markTerrain, parseTerrainChunks } from "./actions/terrain";
import { parseChest } from "./actions/chests";
import { parseProp } from "./actions/props";
import { parseBridge } from "./actions/bridges";
import { parseHouse } from "./actions/houses";
import { parseShip } from "./actions/ships";
import { parseStair } from "./actions/stairs";
import { parseWall } from "./actions/walls";
import { parseWorld } from "./actions/world";
import { parseTable } from "./tables";
import { parseClock, syncLight } from "./actions/clock";
import { parseJournalEntry } from "./actions/journal";
import { parseSceneMarker } from "./actions/markers";
import { parseZone } from "./actions/zones";
import { parseMapTorch } from "./actions/mapTorches";
import { weatherFromFile } from "./actions/weather";
import type { ServerPlayer, Store } from "./store";
import { entryStorey, everyStorey, nextImageVersion, sceneWeather } from "./storey";
import { fail, requireImage, requireInt, requireName, requireNumber, requireString, validArea, validSpellArea } from "./validate";

/** Estado atual em formato de arquivo (ADR-17). Sem tokens nem chave de mestre. */
function withoutHazards({ hazards: _hazards, ...combat }: CombatState): CombatState {
  return combat;
}

export function exportSession(store: Store): SessionFile {
  return {
    app: SESSION_FILE_APP,
    format: SESSION_FILE_FORMAT,
    appVersion: APP_VERSION,
    savedAt: new Date().toISOString(),
    players: [...store.players.values()].map((p) => ({ id: p.id, name: p.name, role: p.role })),
    mobCounters: Object.fromEntries(store.mobCounters),
    game: {
      ...store.game,
      // O log é da sessão de jogo, não da mesa (B-54): não vai no arquivo. O campo fica, vazio, para versões
      // anteriores (que exigem a lista) continuarem abrindo o arquivo.
      log: [],
      // Pedido de rolagem e reações valem só para o turno em que estavam.
      // Os avisos de efeito no chão (B-27) também: somem quando a vez passa.
      battle: {
        ...store.game.battle,
        combat: withoutHazards(store.game.battle.combat),
        rolls: { request: null, reactions: [], outside: store.game.battle.rolls.outside },
      },
    },
  };
}

// ---------- Validação ----------
// O arquivo vem de fora: cada campo é conferido e copiado; nada do objeto original é reaproveitado.

type Obj = Record<string, unknown>;

function obj(raw: unknown, what: string): Obj {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) fail("Arquivo inválido: {what}.", { what });
  return raw as Obj;
}

function list(raw: unknown, what: string, max: number): unknown[] {
  if (!Array.isArray(raw)) fail("Arquivo inválido: {what}.", { what });
  if (raw.length > max) fail("Arquivo inválido: {what} demais.", { what });
  return raw;
}

function text(raw: unknown, what: string, max: number): string {
  if (typeof raw !== "string") fail("Arquivo inválido: {what}.", { what });
  return raw.slice(0, max);
}

function optText(raw: unknown, what: string, max: number): string | undefined {
  return raw === undefined ? undefined : text(raw, what, max);
}

function tableRules(raw: unknown): TableRules {
  const r = obj(raw, "regras da mesa");
  return {
    moveOnTurn: bool(r.moveOnTurn ?? false, "regra da mesa"),
    summonOnTurn: bool(r.summonOnTurn ?? false, "regra da mesa"),
    effectOnTurn: bool(r.effectOnTurn ?? false, "regra da mesa"),
    hideFoeHits: bool(r.hideFoeHits ?? false, "regra da mesa"),
    hideFoeInitiative: bool(r.hideFoeInitiative ?? false, "regra da mesa"),
    darkReminder: bool(r.darkReminder ?? false, "regra da mesa"),
  };
}

function outsideRolls(raw: unknown): OutsideRolls {
  if (raw === undefined) return "free";
  return raw === "free" || raw === "request" || raw === "locked" ? raw : fail("Arquivo inválido: modo das rolagens.");
}

function bool(raw: unknown, what: string): boolean {
  if (typeof raw !== "boolean") fail("Arquivo inválido: {what}.", { what });
  return raw;
}

function int(raw: unknown, what: string, min: number, max: number): number {
  if (typeof raw !== "number" || !Number.isInteger(raw)) fail("Arquivo inválido: {what}.", { what });
  return requireInt(raw, what, min, max);
}

function nullableInt(raw: unknown, what: string, min: number, max: number): number | null {
  return raw === null ? null : int(raw, what, min, max);
}

function pos(raw: unknown): GridPos | null {
  if (raw === null) return null;
  const p = obj(raw, "posição");
  const lim = LIMITS.gridCoord;
  return { col: int(p.col, "posição", -lim, lim), row: int(p.row, "posição", -lim, lim) };
}

function condition(raw: unknown): Condition {
  const k = obj(raw, "condição");
  const { min, max } = LIMITS.conditionRounds;
  return {
    id: requireString(k.id, "Condição"),
    name: text(k.name, "condição", LIMITS.conditionName) || fail("Arquivo inválido: condição sem nome."),
    rounds: nullableInt(k.rounds, "duração da condição", min, max),
  };
}

function spellSlots(raw: unknown): Record<SpellLevel, SpellSlot> {
  const s = obj(raw, "slots de magia");
  const out = {} as Record<SpellLevel, SpellSlot>;
  for (const level of SPELL_LEVELS) {
    const slot = obj(s[level], "slots de magia");
    const max = int(slot.max, "slots de magia", 0, LIMITS.slotMax);
    out[level] = { max, used: int(slot.used, "slots usados", 0, max) };
  }
  return out;
}

function spell(raw: unknown): Spell {
  const s = obj(raw, "magia");
  const out: Spell = {
    id: requireString(s.id, "Magia"),
    name: text(s.name, "magia", LIMITS.spellName) || fail("Arquivo inválido: magia sem nome."),
    level: int(s.level, "nível da magia", 0, 9),
  };
  const note = optText(s.note, "nota da magia", LIMITS.spellNote);
  if (note) out.note = note;
  if (s.bonus !== undefined) out.bonus = int(s.bonus, "acerto da magia", -20, 40);
  const damage = optText(s.damage, "dano da magia", LIMITS.dice.exprLength);
  if (damage) out.damage = damage;
  // Efeito no mapa (B-30); arquivos antigos não têm, e valor desconhecido é ignorado.
  if (isAttackElement(s.element)) out.element = s.element;
  // Do catálogo (B-90): origem que este app não conhece fica, e a ficha só não abre o texto.
  const source = optText(s.source, "origem da magia", 64);
  if (source) out.source = source;
  if (s.concentration === true) out.concentration = true;
  const area = validSpellArea(s.area);
  if (area) out.area = area;
  return out;
}

function savedAttack(raw: unknown): SavedAttack {
  const a = obj(raw, "ataque");
  const out: SavedAttack = { id: requireString(a.id, "Ataque"), name: text(a.name, "ataque", LIMITS.spellName) || fail("Arquivo inválido: ataque sem nome.") };
  if (a.bonus !== undefined) out.bonus = int(a.bonus, "ataque", -20, 40);
  const damage = optText(a.damage, "ataque", LIMITS.dice.exprLength);
  if (damage) out.damage = damage;
  if (isAttackElement(a.element)) out.element = a.element;
  return out;
}

function combatant(raw: unknown, type: Combatant["type"]): Combatant {
  const c = obj(raw, "combatente");
  if (c.type !== type) fail("Arquivo inválido: tipo de combatente.");
  const hpMax = int(c.hpMax, "vida máxima", LIMITS.hpMax.min, LIMITS.hpMax.max);
  const out: Combatant = {
    id: requireString(c.id, "Combatente"),
    name: requireName(c.name),
    type,
    hp: int(c.hp, "vida", 0, hpMax),
    hpMax,
    dexMod: int(c.dexMod, "mod. DES", LIMITS.dexMod.min, LIMITS.dexMod.max),
    color: isColor(c.color) ? c.color : fail("Arquivo inválido: cor."),
    pos: pos(c.pos),
    initiative: nullableInt(c.initiative, "iniciativa", LIMITS.initiative.min, LIMITS.initiative.max),
    initRoll: nullableInt(c.initRoll, "dado da iniciativa", 1, 20),
    conditions: list(c.conditions ?? [], "condições", LIMITS.conditions).map(condition),
  };
  // conferido com os andares da cena em `storeyIdFrom`
  if (out.pos && c.storeyId !== undefined) out.storeyId = requireString(c.storeyId, "Andar");
  stats(out, c);
  sheet(out, c);
  if (c.turnUsed !== undefined) {
    const used = list(c.turnUsed, "ações do turno", TURN_ACTIONS.length);
    if (used.some((a) => !(TURN_ACTIONS as readonly unknown[]).includes(a))) fail("Arquivo inválido: ações do turno.");
    out.turnUsed = used as TurnAction[];
  }
  if (c.walked !== undefined) out.walked = int(c.walked, "quanto andou", 1, LIMITS.walked);
  if (c.tempHp !== undefined) out.tempHp = int(c.tempHp, "vida temporária", 1, LIMITS.hpMax.max);
  if (c.aura !== undefined) out.aura = int(c.aura, "alcance", LIMITS.aura.min, LIMITS.aura.max);
  if (c.auraColor !== undefined) out.auraColor = isColor(c.auraColor) ? c.auraColor : fail("Arquivo inválido: cor do alcance.");
  if (c.deathSaves !== undefined) {
    const d = obj(c.deathSaves, "testes contra a morte");
    out.deathSaves = { successes: int(d.successes, "testes contra a morte", 0, 3), failures: int(d.failures, "testes contra a morte", 0, 3) };
  }
  if (c.ownerId !== undefined) out.ownerId = requireString(c.ownerId, "Dono");
  if (c.templateId !== undefined) out.templateId = requireString(c.templateId, "Template");
  if (c.avatar !== undefined) out.avatar = requireImage(c.avatar, "Avatar", LIMITS.avatarChars);
  if (c.spellSlots !== undefined) out.spellSlots = spellSlots(c.spellSlots);
  if (c.spells !== undefined) out.spells = list(c.spells, "magias", LIMITS.spells).map(spell);
  // Marcas do E21: arquivos da 2.0 não têm (ausente = não).
  if (c.animal !== undefined && bool(c.animal, "animal")) out.animal = true;
  if (c.darkvision !== undefined && bool(c.darkvision, "visão no escuro")) out.darkvision = true;
  if (c.torch !== undefined && bool(c.torch, "tocha")) out.torch = true;
  // Altura e direção (2.13): arquivos antigos não têm.
  if (c.elevation !== undefined) out.elevation = int(c.elevation, "altura", LIMITS.elevation.min, LIMITS.elevation.max);
  if (c.facing !== undefined) out.facing = int(c.facing, "direção", 0, 359);
  if (c.boss !== undefined && bool(c.boss, "chefe")) out.boss = true;
  if (c.phases !== undefined) out.phases = bossPhases(c.phases);
  if (c.phase !== undefined) out.phase = int(c.phase, "fase do chefe", 1, LIMITS.phases + 1);
  const description = optText(c.description, "descrição", LIMITS.description);
  if (description) out.description = description;
  const gmNotes = optText(c.gmNotes, "notas do mestre", LIMITS.notes);
  if (gmNotes) out.gmNotes = gmNotes;
  if (c.hidden !== undefined && bool(c.hidden, "oculto") && type !== "ally") out.hidden = true;
  if (out.hidden && c.keepNumber !== undefined && bool(c.keepNumber, "número do oculto")) out.keepNumber = true;
  if (c.summonerId !== undefined) out.summonerId = requireString(c.summonerId, "Invocador");
  if (c.summonConcentration !== undefined && bool(c.summonConcentration, "concentração do invocado")) out.summonConcentration = true;
  if (c.summonRounds !== undefined) out.summonRounds = int(c.summonRounds, "duração do invocado", LIMITS.conditionRounds.min, LIMITS.conditionRounds.max);
  return out;
}

/** Ficha pessoal: recursos, ataques salvos, inventário e moedas (arquivos de antes não têm). */
function sheet(out: Combatant, c: Obj) {
  const recharges = ["short", "long", "none", "turn", "dice"];
  if (c.resources !== undefined) {
    out.resources = list(c.resources, "recursos", LIMITS.resources).map((raw) => {
      const r = obj(raw, "recurso");
      const max = int(r.max, "recurso", 1, LIMITS.resourceMax);
      if (typeof r.recharge !== "string" || !recharges.includes(r.recharge)) fail("Arquivo inválido: recurso.");
      const damage = optText(r.damage, "dano do recurso", LIMITS.dice.exprLength);
      return {
        id: requireString(r.id, "Recurso"),
        name: text(r.name, "recurso", LIMITS.spellName) || fail("Arquivo inválido: recurso sem nome."),
        max,
        used: int(r.used, "recurso", 0, max),
        recharge: r.recharge as Recharge,
        ...(r.rechargeOn !== undefined && { rechargeOn: int(r.rechargeOn, "recarga", 2, 6) }),
        ...(damage && { damage }),
      };
    });
  }
  if (c.attacks !== undefined) {
    out.attacks = list(c.attacks, "ataques", LIMITS.attacks).map(savedAttack);
  }
  if (c.inventory !== undefined) {
    out.inventory = list(c.inventory, "inventário", LIMITS.items).map((raw) => {
      const i = obj(raw, "item");
      const out: InventoryItem = {
        id: requireString(i.id, "Item"),
        name: text(i.name, "item", LIMITS.spellName) || fail("Arquivo inválido: item sem nome."),
        qty: int(i.qty, "item", 0, LIMITS.itemQty),
      };
      const note = optText(i.note, "item", LIMITS.spellNote);
      if (note) out.note = note;
      // Arma no inventário (depois da 2.11); arquivos antigos não têm.
      if (i.bonus !== undefined) out.bonus = int(i.bonus, "item", -20, 40);
      const damage = optText(i.damage, "item", LIMITS.dice.exprLength);
      if (damage) out.damage = damage;
      if (isAttackElement(i.element)) out.element = i.element;
      if ((out.bonus !== undefined || out.damage) && i.wielded !== undefined && bool(i.wielded, "item")) out.wielded = true;
      // Origem, CA, peso e preço (B-100); arquivos antigos não têm.
      const source = optText(i.source, "origem do item", 64);
      if (source) out.source = source;
      return Object.assign(out, itemInfoOf(i), secretOf(i.secret));
    });
  }
  // Rolagens salvas (2.13): arquivos antigos não têm.
  if (c.rolls !== undefined) {
    out.rolls = list(c.rolls, "rolagens salvas", LIMITS.savedRolls).map((raw) => {
      const r = obj(raw, "rolagem salva");
      return {
        id: requireString(r.id, "Rolagem"),
        name: text(r.name, "rolagem salva", LIMITS.spellName) || fail("Arquivo inválido: rolagem salva sem nome."),
        expr: normalizeExpression(text(r.expr, "rolagem salva", LIMITS.dice.exprLength)),
      };
    });
  }
  if (c.coins !== undefined) {
    const raw = obj(c.coins, "moedas");
    const coins: Coins = {};
    for (const k of COINS) if (raw[k] !== undefined) coins[k] = int(raw[k], "moedas", 0, LIMITS.coins);
    out.coins = coins;
  }
}

/** CA, atributos e tamanho; arquivos de antes não têm (ficam sem: médio). */
function stats(out: { ac?: number; abilities?: Abilities; size?: Size }, raw: Obj) {
  if (raw.size !== undefined) {
    if (typeof raw.size !== "string" || !(raw.size in SIZES)) fail("Arquivo inválido: tamanho.");
    if (raw.size !== "medium") out.size = raw.size as Size;
  }
  if (raw.ac !== undefined) out.ac = int(raw.ac, "CA", LIMITS.ac.min, LIMITS.ac.max);
  if (raw.abilities === undefined) return;
  const a = obj(raw.abilities, "atributos");
  const abilities: Abilities = {};
  for (const key of ABILITIES) if (a[key] !== undefined) abilities[key] = int(a[key], "atributo", LIMITS.abilityScore.min, LIMITS.abilityScore.max);
  if (Object.keys(abilities).length > 0) out.abilities = abilities;
}

function template(raw: unknown): MobTemplate {
  const t = obj(raw, "template");
  const out: MobTemplate = {
    id: requireString(t.id, "Template"),
    name: requireName(t.name),
    hpMax: int(t.hpMax, "vida máxima", LIMITS.hpMax.min, LIMITS.hpMax.max),
    dexMod: int(t.dexMod, "mod. DES", LIMITS.dexMod.min, LIMITS.dexMod.max),
    color: isColor(t.color) ? t.color : fail("Arquivo inválido: cor."),
  };
  stats(out, t);
  if (t.avatar !== undefined) out.avatar = requireImage(t.avatar, "Avatar", LIMITS.avatarChars);
  const notes = optText(t.notes, "notas", LIMITS.notes);
  if (notes) out.notes = notes;
  if (t.animal !== undefined && bool(t.animal, "animal")) out.animal = true;
  if (t.boss !== undefined && bool(t.boss, "chefe")) out.boss = true;
  const description = optText(t.description, "descrição", LIMITS.description);
  if (description) out.description = description;
  if (t.phases !== undefined) out.phases = bossPhases(t.phases);
  // Arquivos anteriores à 2.12 não têm.
  if (t.attacks !== undefined) out.attacks = list(t.attacks, "ataques do template", LIMITS.attacks).map(savedAttack);
  // Origem no catálogo (2.13); arquivos antigos não têm.
  const source = optText(t.source, "origem do template", 64);
  if (source) out.source = source;
  return out;
}

/** Ficha de personagem de um arquivo de fichas (Fase 4): os campos de ficha, validados como os do combatente. */
function characterOf(raw: unknown): CharacterSheet {
  const c = obj(raw, "ficha");
  const hpMax = int(c.hpMax, "vida máxima", LIMITS.hpMax.min, LIMITS.hpMax.max);
  const out: Combatant = {
    id: requireString(c.id, "Ficha"),
    name: requireName(c.name),
    type: "ally",
    hp: hpMax,
    hpMax,
    dexMod: int(c.dexMod, "mod. DES", LIMITS.dexMod.min, LIMITS.dexMod.max),
    color: isColor(c.color) ? c.color : fail("Arquivo inválido: cor."),
    pos: null,
    initiative: null,
    initRoll: null,
    conditions: [],
  };
  stats(out, c);
  sheet(out, c);
  if (c.aura !== undefined) out.aura = int(c.aura, "alcance", LIMITS.aura.min, LIMITS.aura.max);
  if (c.auraColor !== undefined) out.auraColor = isColor(c.auraColor) ? c.auraColor : fail("Arquivo inválido: cor do alcance.");
  if (c.avatar !== undefined) out.avatar = requireImage(c.avatar, "Avatar", LIMITS.avatarChars);
  if (c.spellSlots !== undefined) out.spellSlots = spellSlots(c.spellSlots);
  if (c.spells !== undefined) out.spells = list(c.spells, "magias", LIMITS.spells).map(spell);
  if (c.animal !== undefined && bool(c.animal, "animal")) out.animal = true;
  if (c.darkvision !== undefined && bool(c.darkvision, "visão no escuro")) out.darkvision = true;
  const description = optText(c.description, "descrição", LIMITS.description);
  if (description) out.description = description;
  const gmNotes = optText(c.gmNotes, "notas do mestre", LIMITS.notes);
  if (gmNotes) out.gmNotes = gmNotes;
  const s = characterSheet(out);
  if (c.summon !== undefined && bool(c.summon, "invocação")) s.summon = true;
  return s;
}

/** Lê e valida um arquivo de fichas inteiro (personagens ou monstros). Lança `ActionError` se algo não bater. */
export function parseSheetFile(raw: unknown): { kind: SheetKind; items: CharacterSheet[] | MobTemplate[] } {
  const f = obj(raw, "não é um objeto JSON");
  if (f.app !== SESSION_FILE_APP || (f.kind !== "characters" && f.kind !== "monsters")) fail("Este arquivo não é uma ficha do Jamal's Tabletop.");
  if (typeof f.format !== "number" || !Number.isInteger(f.format) || f.format < 1) fail("Arquivo inválido: versão do formato.");
  if (f.format > SHEET_FILE_FORMAT) {
    fail("Este arquivo foi salvo por uma versão mais nova do app (formato {format}). Atualize o Jamal's Tabletop para abrir.", { format: String(f.format) });
  }
  const items = f.kind === "characters" ? list(f.items, "fichas", 200).map(characterOf) : list(f.items, "monstros", 500).map((t) => templateSheet(template(t)));
  if (items.length === 0) fail("O arquivo não tem nenhuma ficha.");
  if (new Set(items.map((i) => i.id)).size !== items.length) fail("Arquivo inválido: fichas repetidas.");
  return f.kind === "characters" ? { kind: "characters", items: items as CharacterSheet[] } : { kind: "monsters", items: items as MobTemplate[] };
}

/** Fases de chefe (as próximas): vida, e nome e CA se tiverem. */
function bossPhases(raw: unknown): BossPhase[] {
  return list(raw, "fases do chefe", LIMITS.phases).map((r) => {
    const p = obj(r, "fase do chefe");
    const out: BossPhase = { hpMax: int(p.hpMax, "vida da fase", LIMITS.hpMax.min, LIMITS.hpMax.max) };
    if (p.name !== undefined) out.name = requireName(p.name);
    if (p.ac !== undefined) out.ac = int(p.ac, "CA da fase", LIMITS.ac.min, LIMITS.ac.max);
    return out;
  });
}

function effect(raw: unknown, combatantIds: Set<string>): MapEffect {
  const e = obj(raw, "efeito");
  const out: MapEffect = {
    id: requireString(e.id, "Efeito"),
    ...effectState(e, combatantIds),
    area: validArea(e.area) ?? fail("Arquivo inválido: área do efeito."),
    active: bool(e.active, "efeito ligado"),
  };
  // Efeito que anda com o token: se o combatente não existe mais, só fica parado.
  if (e.followId !== undefined && combatantIds.has(requireString(e.followId, "Efeito"))) out.followId = e.followId as string;
  // Estado de antes de "Transformar" (E24); arquivos da 2.x anteriores não têm.
  if (e.revertTo !== undefined) out.revertTo = effectState(obj(e.revertTo, "efeito"), combatantIds);
  // Pintura do pincel (2.12): pares de casas inteiras.
  if (e.cells !== undefined) {
    const cells = list(e.cells, "casas da pintura", LIMITS.paintNumbers);
    if (cells.length === 0 || cells.length % 2 !== 0 || !cells.every((n) => Number.isInteger(n) && Math.abs(n as number) <= LIMITS.gridCoord))
      fail("Arquivo inválido: casas da pintura.");
    out.cells = cells as number[];
  }
  return out;
}

/** Tipo, nome, cor, dono, conjurador, duração e concentração de um efeito (o atual ou o de antes). */
function effectState(e: Obj, combatantIds: Set<string>): EffectState {
  if (typeof e.preset !== "string" || !(e.preset in EFFECT_PRESETS)) fail("Arquivo inválido: efeito.");
  // Quem conjurou pode já ter saído da batalha (o efeito dele fica no mapa): o efeito passa a ser do ambiente.
  const savedCaster = e.casterId === null ? null : requireString(e.casterId, "Conjurador");
  const casterId = savedCaster && combatantIds.has(savedCaster) ? savedCaster : null;
  const { min, max } = LIMITS.conditionRounds;
  // Dano por turno (B-27); arquivos anteriores à 2.18 não têm.
  const damage = effectDamage(e.damage);
  return {
    // Vazio = sem nome próprio (a tela mostra o tipo).
    name: text(e.name, "efeito", LIMITS.effectName),
    preset: e.preset as EffectPreset,
    color: isColor(e.color) ? e.color : fail("Arquivo inválido: cor do efeito."),
    ownerId: requireString(e.ownerId, "Dono do efeito"),
    casterId,
    rounds: nullableInt(e.rounds, "duração do efeito", min, max),
    concentration: bool(e.concentration, "concentração") && casterId !== null,
    ...(damage && { damage }),
  };
}

/** Tabelas aleatórias (Passo 13), conferidas como se o mestre as criasse; nomes não se repetem. */
function rollTables(raw: unknown): RollTable[] {
  const out = list(raw, "tabelas", LIMITS.tables).map((r): RollTable => {
    const t = obj(r, "tabela");
    return { id: requireString(t.id, "Tabela"), ...parseTable(t), ...(t.public === true && { public: true }) };
  });
  if (new Set(out.map((t) => t.id)).size !== out.length || new Set(out.map((t) => t.name.toLowerCase())).size !== out.length)
    fail("Arquivo inválido: {what}.", { what: "tabelas" });
  return out;
}

/** Diário da campanha (Passo 14), conferido como se o mestre o escrevesse; ids não se repetem. */
function journalEntries(raw: unknown): JournalEntry[] {
  const out = list(raw, "diário", LIMITS.journal).map((r): JournalEntry => {
    const e = obj(r, "diário");
    return { id: requireString(e.id, "Diário"), ...parseJournalEntry(e), updatedAt: int(e.updatedAt, "diário", 0, Number.MAX_SAFE_INTEGER) };
  });
  if (new Set(out.map((e) => e.id)).size !== out.length) fail("Arquivo inválido: {what}.", { what: "diário" });
  return out;
}

const MOMENT = "resumo da sessão";
const COMBATANT_TYPES = ["ally", "mob", "npc"] as const satisfies readonly Combatant["type"][];

/** Um dos valores da lista, ou recusa o arquivo. */
function oneOf<Value>(raw: unknown, values: readonly Value[]): Value {
  return values.find((value) => value === raw) ?? fail("Arquivo inválido: {what}.", { what: MOMENT });
}

function sessionMoments(raw: unknown): SessionMoment[] {
  const moments = list(raw, MOMENT, LIMITS.moments).map(sessionMoment);
  if (new Set(moments.map(({ id }) => id)).size !== moments.length) fail("Arquivo inválido: {what}.", { what: MOMENT });
  // Só um combate pode estar em andamento.
  if (moments.filter((moment) => moment.kind === "fight" && moment.open).length > 1) fail("Arquivo inválido: {what}.", { what: MOMENT });
  return moments;
}

function sessionMoment(raw: unknown): SessionMoment {
  const moment = obj(raw, MOMENT);
  const id = requireString(moment.id, "Resumo");
  const name = () => text(moment.name, MOMENT, LIMITS.spellName);
  const round = (value: unknown) => int(value, MOMENT, 0, 1e6);
  const secret = moment.secret === true && { secret: true as const };
  const during = {
    ...(moment.fight !== undefined && { fight: requireString(moment.fight, "Resumo") }),
    ...(moment.round !== undefined && { round: round(moment.round) }),
  };
  switch (moment.kind) {
    case "fight":
      return {
        kind: "fight",
        id,
        scene: text(moment.scene, MOMENT, LIMITS.sceneName),
        from: round(moment.from),
        to: round(moment.to),
        people: list(moment.people, MOMENT, LIMITS.momentPeople).map((rawPerson): FightPerson => {
          const person = obj(rawPerson, MOMENT);
          return {
            id: requireString(person.id, "Resumo"),
            name: text(person.name, MOMENT, LIMITS.spellName),
            type: oneOf(person.type, COMBATANT_TYPES),
            ...(person.secret === true && { secret: true }),
          };
        }),
        ...(moment.open === true && { open: true }),
        ...(moment.continued === true && { continued: true }),
      };
    case "fall":
      return {
        kind: "fall",
        id,
        who: requireString(moment.who, "Resumo"),
        name: name(),
        type: oneOf(moment.type, COMBATANT_TYPES),
        ...secret,
        ...during,
        ...(moment.up === true && { up: true }),
        ...(moment.upRound !== undefined && { upRound: round(moment.upRound) }),
        ...(moment.dead === true && { dead: true }),
      };
    case "natural":
      return {
        kind: "natural",
        id,
        name: name(),
        value: oneOf(moment.value, [20, 1] as const),
        roll: oneOf(moment.roll, NATURAL_ROLLS),
        ...(moment.what !== undefined && { what: text(moment.what, MOMENT, LIMITS.spellName) }),
        ...secret,
        ...during,
      };
    case "loot":
      return { kind: "loot", id, name: name(), what: text(moment.what, MOMENT, 500), chest: text(moment.chest, MOMENT, LIMITS.spellName) };
    case "rest":
      return {
        kind: "rest",
        id,
        rest: oneOf(moment.rest, ["short", "long"] as const),
        names: list(moment.names, MOMENT, 200).map((rawName) => text(rawName, MOMENT, LIMITS.spellName)),
      };
    default:
      return fail("Arquivo inválido: {what}.", { what: MOMENT });
  }
}

function combat(raw: unknown, combatantIds: Set<string>): CombatState {
  const c = obj(raw, "combate");
  const order = list(c.order, "ordem de iniciativa", 1000).map((id) => requireString(id, "Ordem"));
  if (order.some((id) => !combatantIds.has(id))) fail("Arquivo inválido: ordem de iniciativa com combatente que não existe.");
  return {
    active: bool(c.active, "combate"),
    round: int(c.round, "round", 0, 1e6),
    turnIndex: int(c.turnIndex, "vez", 0, Math.max(0, order.length - 1)),
    order,
    turn: int(c.turn, "turno", 0, 1e9),
  };
}

export interface ParsedSession {
  players: SessionFile["players"];
  mobCounters: Map<string, number>;
  game: GameState;
}

/** Lê e valida o arquivo inteiro. Lança `ActionError` (mensagem pronta) se algo não bater. */
export function parseSession(raw: unknown): ParsedSession {
  const f = obj(raw, "não é um objeto JSON");
  if (f.app !== SESSION_FILE_APP) fail("Este arquivo não é uma sessão do Jamal's Tabletop.");
  if (typeof f.format !== "number" || !Number.isInteger(f.format) || f.format < 1) fail("Arquivo inválido: versão do formato.");
  if (f.format > SESSION_FILE_FORMAT) {
    fail("Este arquivo foi salvo por uma versão mais nova do app (formato {format}). Atualize o Jamal's Tabletop para abrir.", { format: String(f.format) });
  }

  const players = list(f.players, "jogadores", 1000).map((raw) => {
    const p = obj(raw, "jogador");
    const role: Role = p.role === "gm" ? "gm" : p.role === "player" ? "player" : fail("Arquivo inválido: papel do jogador.");
    return { id: requireString(p.id, "Jogador"), name: requireName(p.name), role };
  });

  const g = obj(f.game, "jogo");
  const b = obj(g.battle, "batalha");
  const allies = list(g.allies, "aliados", 200).map((c) => combatant(c, "ally"));
  const active = sceneContent(b, allies);
  for (const ally of allies) if (ally.pos) ally.storeyId = storeyIdFrom(ally.storeyId, active.storeys);

  // Cenas (2.8+). Arquivo mais antigo: uma cena só, a do mapa salvo.
  const rawScenes = g.scenes === undefined ? null : list(g.scenes, "cenas", LIMITS.scenes);
  const sceneId = rawScenes ? requireString(g.sceneId, "Cena") : randomUUID();
  const allyIds = new Set(allies.map((a) => a.id));
  const scenes: Scene[] = rawScenes
    ? rawScenes.map((raw) => {
        const sc = obj(raw, "cena");
        const id = requireString(sc.id, "Cena");
        const name = text(sc.name, "cena", LIMITS.sceneName) || fail("Arquivo inválido: cena sem nome.");
        // A cena ativa é a que está em `battle`; só as outras vêm guardadas.
        const ai = sc.ai === true && { ai: true as const };
        if (id === sceneId) return { id, name, ...ai };
        const st = obj(sc.stored, "cena guardada");
        const content = sceneContent(st, allies);
        return { id, name, ...ai, stored: { ...content, allyPos: allyPositions(st.allyPos, allyIds, content.storeys) } };
      })
    : [{ id: sceneId, name: "Cena 1" }];
  if (new Set(scenes.map((sc) => sc.id)).size !== scenes.length) fail("Arquivo inválido: cenas repetidas.");
  if (!scenes.some((sc) => sc.id === sceneId)) fail("Arquivo inválido: cena atual.");

  // Nenhum combatente se repete, nem de uma cena para outra.
  const everyone = [...allies, ...active.mobs, ...active.npcs, ...scenes.flatMap((sc) => (sc.stored ? [...sc.stored.mobs, ...sc.stored.npcs] : []))];
  if (new Set(everyone.map((c) => c.id)).size !== everyone.length) fail("Arquivo inválido: combatentes repetidos.");

  const worlds = list(g.worlds ?? [], "mapas do mundo", LIMITS.worlds).map(parseWorld);
  if (new Set(worlds.map(({ id }) => id)).size !== worlds.length) fail("Mundo inválido.");

  const game: GameState = {
    templates: list(g.templates, "templates", 500).map(template),
    allies,
    battle: {
      ...active,
      // Oculto não fica na ordem de iniciativa (E21).
      combat: combat(b.combat, new Set([...allies, ...active.mobs, ...active.npcs].filter((c) => !c.hidden).map((c) => c.id))),
      rolls: { request: null, reactions: [], outside: outsideRolls(obj(b.rolls ?? {}, "rolagens").outside) },
    },
    // Cada sessão de jogo tem as próprias rolagens (B-54): carregar começa com o log vazio. Arquivos de antes
    // trazem o log; ele fica de fora sem ser lido (nem conferido: um log estranho não impede de abrir a mesa).
    log: [],
    scenes,
    sceneId,
    // Arquivos anteriores aos mapas do mundo: nenhum.
    worlds,
    sharedWorldId: sharedWorld(g.sharedWorldId ?? null, worlds),
    // Arquivo de antes das regras da mesa: tudo desligado.
    rules: tableRules(g.rules ?? {}),
    // Arquivos anteriores aos baús: 20 segundos.
    turnSeconds: g.turnSeconds === undefined ? 0 : int(g.turnSeconds, "tempo por turno", LIMITS.turnSeconds.min, LIMITS.turnSeconds.max),
    lootSeconds: g.lootSeconds === undefined ? 20 : int(g.lootSeconds, "tempo do loot", LIMITS.lootSeconds.min, LIMITS.lootSeconds.max),
    // Arquivos anteriores às tabelas aleatórias (Passo 13): nenhuma.
    tables: rollTables(g.tables ?? []),
    // Arquivos anteriores aos conjuntos prontos (2.24): nenhum.
    kits: sceneKits(g.kits ?? []),
    // Hora do jogo (Passo 15). Arquivo sem ela (antigo, ou de quando era desligável): dia 1, na hora da cena ativa, sem
    // aparecer no topo. Com ela, a hora do jogo manda na luz (relógio único, B-32), mesmo que a cena guarde outra.
    clock: parseClock(g.clock) ?? { day: 1, minutes: active.weather.minutes, shown: false },
    // Diário da campanha (Passo 14); arquivos antigos: vazio.
    journal: journalEntries(g.journal ?? []),
    // Resumo da sessão (B-95); arquivos de antes: nada anotado.
    moments: sessionMoments(g.moments ?? []),
  };

  const counters = obj(f.mobCounters ?? {}, "numeração dos mobs");
  const mobCounters = new Map<string, number>();
  for (const [tid, n] of Object.entries(counters)) mobCounters.set(tid, int(n, "numeração dos mobs", 0, 1e6));
  return { players, mobCounters, game };
}

/** Conjuntos prontos (B-89); ids e nomes não se repetem. */
function sceneKits(raw: unknown): SceneKit[] {
  const kits = list(raw, "conjuntos", LIMITS.kits).map((rawKit): SceneKit => {
    const kit = obj(rawKit, "conjunto");
    return { id: requireString(kit.id, "Conjunto"), ...sceneKit(kit) };
  });
  const repeated = (values: string[]) => new Set(values).size !== values.length;
  if (repeated(kits.map(({ id }) => id)) || repeated(kits.map(({ name }) => name.toLocaleLowerCase("pt-BR"))))
    fail("Arquivo inválido: {what}.", { what: "conjuntos" });
  return kits;
}

function sceneKit(kit: Obj): Omit<SceneKit, "id"> {
  const pieces = obj(kit.pieces, "conjunto");
  const { ids, mobs, npcs } = creaturesOf(pieces, []);
  // o conjunto não é de nenhum andar
  for (const creature of [...mobs, ...npcs]) delete creature.storeyId;
  return {
    name: text(kit.name, "conjunto", LIMITS.kitName).trim() || fail("Dê um nome ao conjunto."),
    grid: gridKindOf(kit.grid) ?? "square",
    anchor: pos(kit.anchor) ?? fail("Posição inválida."),
    pieces: { mobs, npcs, ...piecesOf(pieces, ids) },
  };
}

/** Lê e valida um arquivo de conjunto (B-89) inteiro, com as regras do arquivo de sessão. */
export function parseKitFile(raw: unknown): Omit<SceneKit, "id"> {
  const file = obj(raw, "não é um objeto JSON");
  if (file.app !== SESSION_FILE_APP || file.kind !== "kit") fail("Este arquivo não é um conjunto do Jamal's Tabletop.");
  requireKnownFormat(file, KIT_FILE_FORMAT);
  return sceneKit(file);
}

/** Recusa o arquivo salvo por uma versão mais nova do app. */
function requireKnownFormat(file: Obj, known: number) {
  const format = int(file.format, "versão do formato", 1, Number.MAX_SAFE_INTEGER);
  if (format > known) {
    fail("Este arquivo foi salvo por uma versão mais nova do app (formato {format}). Atualize o Jamal's Tabletop para abrir.", { format: String(format) });
  }
}

/** Lê e valida um arquivo de cena (B-89) inteiro, com as regras das cenas do arquivo de sessão. */
export function parseSceneFile(raw: unknown): { name: string; scene: SceneContent } {
  const file = obj(raw, "não é um objeto JSON");
  if (file.app !== SESSION_FILE_APP || file.kind !== "scene") fail("Este arquivo não é uma cena do Jamal's Tabletop.");
  requireKnownFormat(file, SCENE_FILE_FORMAT);
  const name = text(file.name, "cena", LIMITS.sceneName).trim() || fail("Arquivo inválido: cena sem nome.");
  return { name, scene: sceneContent(obj(file.scene, "cena"), []) };
}

/** O mundo que os jogadores abrem: um dos do arquivo, ou nenhum. */
function sharedWorld(raw: unknown, worlds: WorldMap[]): string | null {
  if (raw === null) return null;
  return worlds.find((world) => world.id === raw)?.id ?? fail("Mundo inválido.");
}

/** As criaturas de uma cena ou de um conjunto (B-89), validadas; `ids` tem também as dos aliados. */
function creaturesOf(b: Obj, allies: Combatant[]): { mobs: Combatant[]; npcs: Combatant[]; ids: Set<string> } {
  const mobs = list(b.mobs, "mobs", LIMITS.sceneCreatures).map((c) => combatant(c, "mob"));
  const npcs = list(b.npcs ?? [], "NPCs", LIMITS.sceneCreatures).map((c) => combatant(c, "npc"));
  const all = [...allies, ...mobs, ...npcs];
  const ids = new Set(all.map((c) => c.id));
  if (ids.size !== all.length) fail("Arquivo inválido: combatentes repetidos.");
  // Conjurado (E21): o conjurador existe e é do mesmo lado.
  for (const c of all) {
    if (!c.summonerId) continue;
    const by = all.find((o) => o.id === c.summonerId);
    if (!by || by.type !== c.type || by.summonerId) fail("Arquivo inválido: invocado sem invocador.");
  }
  return { mobs, npcs, ids };
}

/** As peças de um andar ou de um conjunto (B-89), validadas: efeitos, objetos e construções. */
function piecesOf(b: Obj, ids: Set<string>): Omit<KitPieces, "mobs" | "npcs"> {
  return {
    effects: list(b.effects ?? [], "efeitos", LIMITS.effects).map((e) => effect(e, ids)),
    // Arquivos anteriores à 2.8 não têm paredes.
    walls: list(b.walls ?? [], "paredes", LIMITS.walls).map((w) => ({ id: requireString(obj(w, "parede").id, "Parede"), ...parseWall(w) })),
    // Arquivos de antes das tochas fixas: nenhuma.
    torches: list(b.torches ?? [], "tochas", LIMITS.mapTorches).map((t) => ({ id: requireString(obj(t, "tocha").id, "Tocha"), ...parseMapTorch(t) })),
    // Arquivos de antes dos baús (2.12): nenhum.
    chests: list(b.chests ?? [], "baús", LIMITS.chests).map(parseChest),
    // Objetos do cenário (2.13); arquivos anteriores não têm.
    props: list(b.props ?? [], "objetos", LIMITS.props).map((p) => ({ id: requireString(obj(p, "objeto").id, "Objeto"), ...parseProp(p) })),
    // Pontes (docs/design/pontes.md); arquivos anteriores não têm.
    bridges: list(b.bridges ?? [], "pontes", LIMITS.bridges).map((bridge) => ({ id: requireString(obj(bridge, "ponte").id, "Ponte"), ...parseBridge(bridge) })),
    // Navios (docs/design/navio.md); arquivos anteriores não têm.
    ships: list(b.ships ?? [], "navios", LIMITS.ships).map((ship) => ({ id: requireString(obj(ship, "navio").id, "Navio"), ...parseShip(ship) })),
    houses: list(b.houses ?? [], "casas de telhado", LIMITS.houses).map((house) => ({
      id: requireString(obj(house, "casa de telhado").id, "Casa de telhado"),
      ...parseHouse(house),
    })),
    // Escadas (docs/design/escadas.md); arquivos anteriores não têm.
    stairs: list(b.stairs ?? [], "escadas", LIMITS.stairs).map((stair) => ({ id: requireString(obj(stair, "escada").id, "Escada"), ...parseStair(stair) })),
  };
}

/** Conteúdo de uma cena (a ativa ou uma guardada), validado: os andares, as criaturas e o clima. */
function sceneContent(b: Obj, allies: Combatant[]): SceneContent {
  const { mobs, npcs, ids } = creaturesOf(b, allies);
  const weather = weatherFromFile(b.weather);
  const storeys = storeysFromFile(b, ids, weather.indoor);
  for (const creature of [...mobs, ...npcs]) if (creature.pos) creature.storeyId = storeyIdFrom(creature.storeyId, storeys);
  return { storeys, mobs, npcs, weather: sceneWeather(weather) };
}

/** Os andares da cena. Arquivo de antes dos andares (até a 2.25): um só, com o mapa e as peças que estavam na cena. */
function storeysFromFile(b: Obj, ids: Set<string>, indoor: boolean | undefined): Storey[] {
  if (b.storeys === undefined) return [{ id: randomUUID(), name: FIRST_STOREY_NAME, ...storeyContent(b, ids), ...(indoor && { indoor: true as const }) }];
  const storeys = list(b.storeys, "andares", LIMITS.storeys).map((raw): Storey => {
    const storey = obj(raw, "andar");
    return {
      id: requireString(storey.id, "Andar"),
      name: text(storey.name, "andar", LIMITS.storeyName).trim() || fail("Arquivo inválido: {what}.", { what: "andar" }),
      ...storeyContent(storey, ids),
      ...(storey.entry !== undefined && bool(storey.entry, "andar") && { entry: true as const }),
      ...(storey.indoor !== undefined && bool(storey.indoor, "andar") && { indoor: true as const }),
    };
  });
  if (storeys.length === 0 || new Set(storeys.map(({ id }) => id)).size !== storeys.length) fail("Arquivo inválido: {what}.", { what: "andares" });
  // Só um é o de entrada: num arquivo mexido à mão com dois, vale o primeiro.
  const entry = storeys.find((storey) => storey.entry);
  for (const storey of storeys) if (storey !== entry) delete storey.entry;
  // A escada diz a que andar leva: só dá para conferir com todos lidos.
  const rawStoreys = list(b.storeys, "andares", LIMITS.storeys).map((raw) => obj(raw, "andar"));
  for (const [index, storey] of storeys.entries()) {
    const rawStairs = list(rawStoreys[index].stairs ?? [], "escadas", LIMITS.stairs);
    for (const [place, stair] of storey.stairs.entries()) {
      const link = stairLink(obj(rawStairs[place], "escada").link, storey, storeys);
      if (link) stair.link = link;
    }
  }
  return storeys;
}

/** O destino de uma escada. Andar que não está no arquivo: ela fica só como desenho, sem recusar a sessão inteira. */
function stairLink(raw: unknown, storey: Storey, storeys: Storey[]): StairLink | undefined {
  if (raw === undefined) return undefined;
  const link = obj(raw, "escada");
  const arrival = pos(link.pos) ?? fail("Arquivo inválido: {what}.", { what: "escada" });
  const target = storeys.find(({ id }) => id === link.storeyId);
  if (!target || target === storey) return undefined;
  return { storeyId: target.id, pos: arrival, ...(link.open !== undefined && bool(link.open, "escada") && { open: true as const }) };
}

/** O andar em que alguém está: o do arquivo ou, sem ele (arquivo antigo), o de entrada. */
function storeyIdFrom(raw: unknown, storeys: Storey[]): string {
  if (raw === undefined) return entryStorey({ storeys }).id;
  return storeys.find(({ id }) => id === raw)?.id ?? fail("Arquivo inválido: {what}.", { what: "andar" });
}

function storeyContent(b: Obj, ids: Set<string>): StoreyContent {
  const m = obj(b.map, "mapa");
  const rotation = int(m.rotation ?? 0, "rotação do mapa", 0, 270);
  // Arquivos anteriores ao grid hex não têm (quadrado).
  const grid = m.grid !== undefined ? gridKindOf(m.grid) : undefined;
  if (rotation % 90 !== 0) fail("Arquivo inválido: rotação do mapa.");
  return {
    map: {
      image: m.image === null ? null : requireImage(m.image, "Mapa", LIMITS.mapImageChars),
      imageVersion: 0,
      showGrid: bool(m.showGrid, "grid"),
      cellPx: requireNumber(m.cellPx, "Tamanho do quadrado", LIMITS.cellPx.min, LIMITS.cellPx.max),
      offsetX: offsetOf(m.offsetX, "Deslocamento X"),
      offsetY: offsetOf(m.offsetY, "Deslocamento Y"),
      feetPerCell: requireNumber(m.feetPerCell, "Pés por quadrado", 1, 100),
      rotation,
      imageScale: requireNumber(m.imageScale ?? 1, "Escala do mapa", LIMITS.imageScale.min, LIMITS.imageScale.max),
      // Arquivos anteriores à 2.10 não têm (pedra lavrada).
      // A cena gerada de campo ou deserto tem cerca ou muro baixo, que não se escolhem no painel: aqui valem todos.
      ...(m.wallStyle !== undefined &&
        m.wallStyle !== "stone" && { wallStyle: WALL_STYLES.find((style) => style === m.wallStyle) ?? fail("Estilo de parede inválido.") }),
      ...(m.tableStyle !== undefined && { tableStyle: tableStyleOf(m.tableStyle) }),
      // Arquivos anteriores à 2.12 não têm (preto).
      ...(m.gridColor !== undefined && { gridColor: gridColorOf(m.gridColor) }),
      ...(grid && { grid }),
      // Arquivos anteriores à moldura não têm (sem moldura).
      ...(m.frame !== undefined && { frame: frameOf(m.frame) }),
    },
    ...piecesOf(b, ids),
    // Arquivos anteriores à 2.8 não têm desenhos.
    drawings: list(b.drawings ?? [], "desenhos", LIMITS.drawings).map((d) => {
      const raw = obj(d, "desenho");
      // Seta de jogador: guarda de quem é (religado ao carregar, como os donos).
      return {
        id: requireString(raw.id, "Desenho"),
        ...parseDrawing(d),
        ...(raw.authorId !== undefined && { authorId: requireString(raw.authorId, "Desenho") }),
      };
    }),
    // Arquivos de antes dos marcadores (2.24): nenhum.
    markers: list(b.markers ?? [], "marcadores", LIMITS.sceneMarkers).map(parseSceneMarker),
    // Arquivos de antes das zonas com gatilho (2.24): nenhuma.
    zones: list(b.zones ?? [], "zonas", LIMITS.zones).map(parseZone),
    // Correnteza da água; arquivos anteriores não têm.
    currents: list(b.currents ?? [], "correntezas", LIMITS.currents).map((c) => ({
      id: requireString(obj(c, "correnteza").id, "Correnteza"),
      ...parseCurrent(c),
    })),
    // Arquivos anteriores à névoa: sem névoa.
    fog: b.fog === undefined ? emptyFog() : fogFromFile(b.fog),
    // Arquivos anteriores ao terreno pintado não têm.
    ...(b.terrain !== undefined && { terrain: parseTerrainChunks(b.terrain) }),
    ...(b.relief !== undefined && { relief: parseReliefChunks(b.relief) }),
    // Arquivos anteriores aos pisos não têm.
    ...(b.floors !== undefined && { floors: parseFloorChunks(b.floors) }),
  };
}

/** Névoa da cena: intervalos de colunas por linha, conferidos (ordenados, sem sobreposição). */
function fogFromFile(raw: unknown): FogState {
  const f = obj(raw, "névoa");
  return {
    enabled: bool(f.enabled, "névoa"),
    revealed: fogRows(f.revealed),
    // Arquivos da parte 1 e 2 da névoa: sem visão dos personagens.
    vision: bool(f.vision ?? false, "névoa"),
    explored: fogRows(f.explored),
    lastSeen: list(f.lastSeen ?? [], "névoa", 500).map((raw) => {
      const m = obj(raw, "névoa");
      const pos = obj(m.pos, "névoa");
      const lim = LIMITS.gridCoord;
      return {
        id: requireString(m.id, "névoa"),
        name: requireName(m.name),
        pos: { col: int(pos.col, "névoa", -lim, lim), row: int(pos.row, "névoa", -lim, lim) },
        span: int(m.span, "névoa", 1, 4),
      };
    }),
    // Arquivos de antes do alcance por cena: pela luz do clima.
    range: f.range === undefined || f.range === null ? null : int(f.range, "névoa", LIMITS.visionFeet.min, LIMITS.visionFeet.max),
    // Arquivos de antes: nenhum NPC encontrado ainda.
    foundNpcs: list(f.foundNpcs ?? [], "névoa", 500).map((id) => requireString(id, "névoa")),
  };
}

function fogRows(raw: unknown): Record<string, number[]> {
  const rows = obj(raw ?? {}, "névoa");
  const lim = LIMITS.gridCoord;
  const out: Record<string, number[]> = {};
  for (const [key, value] of Object.entries(rows)) {
    const row = Number(key);
    if (!Number.isInteger(row) || Math.abs(row) > lim) fail("Arquivo inválido: névoa.");
    const nums = list(value, "névoa", 2000).map((n) => int(n, "névoa", -lim, lim + 1));
    if (nums.length === 0 || nums.length % 2 !== 0) fail("Arquivo inválido: névoa.");
    for (let i = 1; i < nums.length; i++) if (nums[i] <= nums[i - 1]) fail("Arquivo inválido: névoa.");
    out[String(row)] = nums;
  }
  return out;
}

/** Onde cada aliado estava numa cena guardada (aliado que não existe mais é ignorado). */
function allyPositions(raw: unknown, allyIds: Set<string>, storeys: Storey[]): Record<string, StoreyPos> {
  const out: Record<string, StoreyPos> = {};
  for (const [id, p] of Object.entries(obj(raw ?? {}, "posições dos aliados"))) {
    const at = pos(p);
    if (allyIds.has(id) && at) out[id] = { ...at, storeyId: storeyIdFrom(obj(p, "posições dos aliados").storeyId, storeys) };
  }
  return out;
}

function offsetOf(raw: unknown, label: string): number {
  return requireNumber(raw, label, -LIMITS.cellPx.max, LIMITS.cellPx.max);
}

/**
 * Troca o estado atual pelo do arquivo. Os donos são religados pelo nome:
 * mestre do arquivo → mestre atual; jogador com o mesmo nome já na sessão → ele;
 * os demais voltam como jogadores offline que o primeiro a entrar com aquele nome reassume.
 */
export function importSession(store: Store, gm: ServerPlayer, raw: unknown) {
  const parsed = parseSession(raw);
  const remap = new Map<string, string>();
  for (const p of parsed.players) {
    if (p.role === "gm") {
      remap.set(p.id, gm.id);
      continue;
    }
    const sameName = [...store.players.values()].find((x) => x.role === "player" && x.name.toLocaleLowerCase("pt-BR") === p.name.toLocaleLowerCase("pt-BR"));
    if (sameName) {
      remap.set(p.id, sameName.id);
    } else if (!store.players.has(p.id)) {
      store.players.set(p.id, { id: p.id, name: p.name, role: "player", token: randomUUID(), sockets: new Set(), claimByName: true });
    }
  }
  const owner = (id: string) => remap.get(id) ?? id;
  const { game } = parsed;
  for (const a of game.allies) if (a.ownerId) a.ownerId = owner(a.ownerId);
  const storeys = everyStorey(parsed);
  for (const e of storeys.flatMap(({ effects }) => effects)) {
    e.ownerId = owner(e.ownerId);
    // O estado de antes de Transformar também tem dono: ao voltar a ele, continua com quem controlava.
    if (e.revertTo) e.revertTo.ownerId = owner(e.revertTo.ownerId);
  }
  for (const d of storeys.flatMap(({ drawings }) => drawings)) if (d.authorId) d.authorId = owner(d.authorId);

  // A versão nova faz o servidor reenviar a imagem do mapa a todos.
  const imageVersion = nextImageVersion(store);
  for (const [index, { map }] of game.battle.storeys.entries()) map.imageVersion = imageVersion + index;
  store.game = game;
  syncLight(store);
  // O diário (Passo 14) também vai à parte: a versão nova faz cada um receber o do arquivo.
  store.journalVersion++;
  for (const storey of game.battle.storeys) {
    markTerrain(store, storey, "all");
    markRelief(store, storey, "all");
    markFloors(store, storey, "all");
  }
  // Disputa de loot não vai no arquivo: o baú volta aberto, no modo Pegar.
  store.lootCount = null;
  store.turnClock = null;
  store.lootResults = null;
  store.mobCounters = parsed.mobCounters;
  store.removedMobs.clear();
  store.kitPlacements.clear();
  store.zoneAlerts = [];
  store.removedZones.clear();
  store.startedTurn = null;
  store.rewound = [];
  store.sheetUndo.clear();
}
