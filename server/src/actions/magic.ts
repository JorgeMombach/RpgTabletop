import { randomUUID } from "node:crypto";
import { LIMITS, SPELL_LEVELS, spellFromEntry, type Combatant, type Spell, type SpellLevel, type SpellSlot } from "@rpg/shared";
import { catalogSpell } from "../catalog/srd51";
import { noteHp } from "../moments";
import type { ServerPlayer, Store } from "../store";
import { fail, requireInt, requireString } from "../validate";
import { langOf } from "./catalog";
import { editable } from "./combatants";
import { damageOf, elementOf } from "./sheet";
import type { HandlerMap } from "./types";

/** Slots e magias são só de aliados; o jogador gerencia livremente (ADR-06). */
function editableAlly(store: Store, player: ServerPlayer, id: unknown): Combatant {
  const c = editable(store, player, id);
  if (c.type !== "ally") fail("Só aliados têm slots e magias.");
  return c;
}

export function emptySlots(): Record<SpellLevel, SpellSlot> {
  return Object.fromEntries(SPELL_LEVELS.map((l) => [l, { max: 0, used: 0 }])) as Record<SpellLevel, SpellSlot>;
}

function slotsOf(c: Combatant) {
  return (c.spellSlots ??= emptySlots());
}

function restoreSlots(c: Combatant) {
  for (const slot of Object.values(slotsOf(c))) slot.used = 0;
}

const bonusOf = (raw: unknown) => (raw === undefined || raw === null ? undefined : requireInt(raw, "Acerto", -20, 40));

const sortSpells = (spells: Spell[]) => spells.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "pt-BR"));

export const magicHandlers: HandlerMap = {
  "slot:set": (store, player, payload) => {
    const c = editableAlly(store, player, payload?.id);
    const level = requireInt(payload.level, "Nível", 1, 9) as SpellLevel;
    const slot = slotsOf(c)[level];
    const max = payload.max !== undefined ? requireInt(payload.max, "Slots", 0, LIMITS.slotMax) : slot.max;
    const used = payload.used !== undefined ? requireInt(payload.used, "Slots usados", 0, LIMITS.slotMax) : slot.used;
    slot.max = max;
    slot.used = Math.min(used, max);
  },

  "slots:restore": (store, player, payload) => {
    restoreSlots(editableAlly(store, player, payload?.id));
  },

  "ally:restoreAll": (store, player, payload) => {
    const c = editableAlly(store, player, payload?.id);
    const before = c.hp;
    c.hp = c.hpMax;
    noteHp(store, c, before);
    restoreSlots(c);
  },

  // Com `spellId`, edita (B-42): troca tudo, e o que veio vazio (acerto, dano, nota, efeito) some. Valida antes de mexer.
  "spell:add": (store, player, payload) => {
    const c = editableAlly(store, player, payload?.id);
    const spells = (c.spells ??= []);
    const editing = payload.spellId !== undefined ? spells.findIndex((s) => s.id === payload.spellId) : -1;
    if (payload.spellId !== undefined && editing < 0) fail("Magia não encontrada.");
    if (editing < 0 && spells.length >= LIMITS.spells) fail("Limite de {n} magias.", { n: LIMITS.spells });
    const name = typeof payload.name === "string" ? payload.name.replace(/\s+/g, " ").trim().slice(0, LIMITS.spellName) : "";
    if (!name) fail("Informe o nome da magia.");
    const note = typeof payload.note === "string" ? payload.note.trim().slice(0, LIMITS.spellNote) : "";
    const bonus = bonusOf(payload.bonus);
    const damage = damageOf(payload.damage);
    const level = requireInt(payload.level, "Nível", 0, 9);
    const element = elementOf(payload.element);
    // O que veio do catálogo (B-90) não está no formulário: continua na magia editada.
    const { source, concentration, area } = editing >= 0 ? spells[editing] : {};
    const spell: Spell = {
      id: editing >= 0 ? spells[editing].id : randomUUID(),
      name,
      level,
      ...(note && { note }),
      ...(bonus !== undefined && { bonus }),
      ...(damage && { damage }),
      ...element,
      ...(source && { source }),
      ...(concentration && { concentration }),
      ...(area && { area }),
    };
    if (editing >= 0) spells[editing] = spell;
    else spells.push(spell);
    sortSpells(spells);
    return [spell.id];
  },

  "spell:addFromCatalog": (store, player, payload) => {
    const c = editableAlly(store, player, payload?.id);
    const entry = catalogSpell(requireString(payload.entryId, "Magia")) ?? fail("Essa magia não está no catálogo.");
    const spells = (c.spells ??= []);
    const existing = spells.find((spell) => spell.source === entry.id);
    if (existing) fail("{name} já está na ficha.", { name: existing.name });
    if (spells.length >= LIMITS.spells) fail("Limite de {n} magias.", { n: LIMITS.spells });
    const bonus = bonusOf(payload.bonus);
    const { damage: usual, ...copied } = spellFromEntry(entry, langOf(payload.lang));
    // Campo apagado na janela = sem dano; campo que não veio = o do catálogo.
    const damage = payload.damage === undefined ? usual : damageOf(payload.damage);
    const spell: Spell = { id: randomUUID(), ...copied, ...(bonus !== undefined && { bonus }), ...(damage && { damage }) };
    spells.push(spell);
    sortSpells(spells);
    return [spell.id];
  },

  "spell:remove": (store, player, payload) => {
    const c = editableAlly(store, player, payload?.id);
    const before = c.spells?.length ?? 0;
    c.spells = (c.spells ?? []).filter((s) => s.id !== payload.spellId);
    if (c.spells.length === before) fail("Magia não encontrada.");
  },
};
