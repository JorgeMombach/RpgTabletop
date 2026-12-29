// Busca no catálogo de magias (B-90), sem tela nem rede.
import type { CatalogLang, Spell, SpellClass, SpellEntry, SpellSchool } from "@rpg/shared";
import { fold } from "./palette/search";

export interface SpellFilter {
  query: string;
  level: number | null;
  school: SpellSchool | null;
  spellClass: SpellClass | null;
}

/** As magias que passam no filtro, por círculo e em ordem alfabética. O nome em inglês também acha. */
export function spellsByLevel(spells: readonly SpellEntry[], filter: SpellFilter, lang: CatalogLang): { level: number; spells: SpellEntry[] }[] {
  const query = fold(filter.query.trim());
  const groups = new Map<number, SpellEntry[]>();
  for (const spell of spells) {
    if (filter.level !== null && spell.level !== filter.level) continue;
    if (filter.school && spell.school !== filter.school) continue;
    if (filter.spellClass && !spell.classes.includes(filter.spellClass)) continue;
    if (query && !fold(spell.name[lang]).includes(query) && !fold(spell.name.en).includes(query)) continue;
    const group = groups.get(spell.level);
    if (group) group.push(spell);
    else groups.set(spell.level, [spell]);
  }
  return [...groups]
    .sort(([one], [other]) => one - other)
    .map(([level, found]) => ({ level, spells: found.sort((one, other) => one.name[lang].localeCompare(other.name[lang], lang)) }));
}

/** A outra magia da ficha com esse nome, sem olhar acento nem maiúscula. `exceptId`: a que está em edição. */
export function repeatedSpell(spells: readonly Spell[] | undefined, name: string, exceptId?: string): Spell | undefined {
  const typed = fold(name.trim());
  return typed ? spells?.find((spell) => spell.id !== exceptId && fold(spell.name.trim()) === typed) : undefined;
}

/** O acerto que a pessoa já usa nas magias dela: o app não sabe o bônus do personagem (ADR-06). */
export const usualSpellBonus = (spells: readonly Spell[] | undefined): number | undefined => spells?.find((spell) => spell.bonus !== undefined)?.bonus;
