// Juntar edições (B-84): duas pessoas com o mesmo formulário aberto não apagam o que a outra salvou.
import {
  ABILITIES,
  shareEqual,
  type ActionPayloads,
  type AttackElement,
  type Abilities,
  type Ability,
  type BossPhase,
  type Combatant,
  type CombatantInput,
  type InventoryItem,
  type ItemPrice,
  type JournalEntry,
  type JournalTag,
  type SavedAttack,
  type Recharge,
  type Resource,
  type SavedRoll,
  type Size,
  type Spell,
} from "@rpg/shared";

const same = <T>(first: T, second: T): boolean => shareEqual(first, second) === first;

export interface EditMerge<T> {
  /** O que gravar. Nos campos em conflito, por enquanto, o valor de quem está salvando. */
  merged: T;
  /** Campos que os dois mudaram, para valores diferentes. */
  conflicts: (keyof T)[];
}

/**
 * Compara três versões: a de quando o formulário abriu, a digitada e a que está na mesa agora. Campo que só um dos
 * dois mudou fica com a mudança dele; o que os dois mudaram vira conflito.
 */
export function mergeEdit<T extends object>(opened: T, draft: T, current: T): EditMerge<T> {
  const merged = { ...current };
  const conflicts: (keyof T)[] = [];
  for (const field of Object.keys(draft) as (keyof T)[]) {
    if (same(opened[field], draft[field]) || same(current[field], draft[field])) continue;
    merged[field] = draft[field];
    if (!same(opened[field], current[field])) conflicts.push(field);
  }
  return { merged, conflicts };
}

/**
 * Formulário que fica aberto por muito tempo: o que não foi mexido passa a mostrar o que está na mesa. O campo mexido fica
 * como está, com a versão de quando abriu, para o conflito aparecer ao salvar.
 */
export function followTable<T extends object>(opened: T, draft: T, current: T): { opened: T; draft: T } {
  const next = { opened: { ...current }, draft: { ...current } };
  for (const field of Object.keys(draft) as (keyof T)[]) {
    if (same(opened[field], draft[field]) || same(current[field], draft[field])) continue;
    next.opened[field] = opened[field];
    next.draft[field] = draft[field];
  }
  return next;
}

/** Pergunta o que fica em cada conflito: devolve os campos que ficam com o valor da mesa, ou `null` se a pessoa voltou a editar. */
export type AskConflicts<T> = (conflicts: (keyof T)[], draft: T, current: T) => Promise<ReadonlySet<keyof T> | null>;

interface EditToSettle<T> {
  opened: T;
  draft: T;
  /** A versão na mesa, lida na hora; `null` se foi removida (salvar deixa o servidor recusar com o motivo). */
  latest: () => T | null;
  ask: AskConflicts<T>;
}

/** Junta a edição com o que está na mesa, perguntando os conflitos. `null` = a pessoa voltou a editar. */
export async function settleEdit<T extends object>({ opened, draft, latest, ask }: EditToSettle<T>): Promise<T | null> {
  let base = opened;
  let edited = draft;
  // A mesa pode mudar de novo enquanto a pessoa responde: confere outra vez, sem repetir o que já foi decidido.
  for (;;) {
    const current = latest();
    if (!current) return edited;
    const { merged, conflicts } = mergeEdit(base, edited, current);
    if (conflicts.length === 0) return merged;
    const fromTable = await ask(conflicts, edited, current);
    if (!fromTable) return null;
    base = { ...base };
    edited = { ...edited };
    for (const field of conflicts) {
      base[field] = current[field];
      if (fromTable.has(field)) edited[field] = current[field];
    }
  }
}

/** Campos do *Editar* da ficha, um a um (cada atributo é um campo), com o vazio sempre escrito do mesmo jeito. */
export interface SheetFields extends Record<Ability, number | null> {
  name: string;
  hpMax: number;
  ac: number | null;
  dexMod: number;
  size: Size;
  color: string;
  avatar: string | null;
  animal: boolean;
  boss: boolean;
  darkvision: boolean;
  description: string;
  gmNotes: string;
  phases: BossPhase[];
}

const scoresOf = (abilities: Abilities | undefined) =>
  Object.fromEntries(ABILITIES.map((ability) => [ability, abilities?.[ability] ?? null])) as Record<Ability, number | null>;

export function sheetFieldsOf(combatant: Combatant): SheetFields {
  return {
    ...scoresOf(combatant.abilities),
    name: combatant.name,
    hpMax: combatant.hpMax,
    ac: combatant.ac ?? null,
    dexMod: combatant.dexMod,
    size: combatant.size ?? "medium",
    color: combatant.color,
    avatar: combatant.avatar ?? null,
    animal: combatant.animal ?? false,
    boss: combatant.boss ?? false,
    darkvision: combatant.darkvision ?? false,
    description: combatant.description ?? "",
    gmNotes: combatant.gmNotes ?? "",
    phases: combatant.phases ?? [],
  };
}

/** O que saiu do formulário. Campo ausente (não aparece para esta pessoa, ou avatar não trocado) conta como não mexido. */
export function sheetDraftOf(values: CombatantInput, opened: SheetFields): SheetFields {
  return {
    ...scoresOf(values.abilities ?? abilitiesOf(opened)),
    name: values.name,
    hpMax: values.hpMax,
    ac: values.ac === undefined ? opened.ac : values.ac,
    dexMod: values.dexMod,
    size: values.size ?? opened.size,
    color: values.color ?? opened.color,
    avatar: values.avatar === undefined ? opened.avatar : values.avatar,
    animal: values.animal ?? opened.animal,
    boss: values.boss ?? opened.boss,
    darkvision: values.darkvision ?? opened.darkvision,
    description: values.description ?? opened.description,
    gmNotes: values.gmNotes ?? opened.gmNotes,
    phases: values.phases ?? opened.phases,
  };
}

/** Os atributos preenchidos, no formato do jogo. */
function abilitiesOf(fields: Record<Ability, number | null>): Abilities {
  const abilities: Abilities = {};
  for (const ability of ABILITIES) {
    const score = fields[ability];
    if (score !== null) abilities[ability] = score;
  }
  return abilities;
}

/** Só o que muda em relação à mesa (`combatant:update` não mexe no que falta). */
export function sheetUpdateOf(merged: SheetFields, current: SheetFields): Partial<CombatantInput> {
  const update: Partial<CombatantInput> = {};
  // Os atributos vão juntos: o servidor troca todos de uma vez.
  if (ABILITIES.some((ability) => merged[ability] !== current[ability])) update.abilities = abilitiesOf(merged);
  const take = <Field extends Exclude<keyof SheetFields, Ability>>(field: Field) => {
    if (!same(merged[field], current[field])) Object.assign(update, { [field]: merged[field] });
  };
  (["name", "hpMax", "ac", "dexMod", "size", "color", "avatar", "animal", "boss", "darkvision", "description", "gmNotes", "phases"] as const).forEach(take);
  return update;
}

/** Campos do formulário de ataque, com o vazio sempre `null` ou "". */
export interface AttackFields {
  name: string;
  bonus: number | null;
  damage: string;
  element: AttackElement | null;
}

export function attackFieldsOf(attack: Omit<SavedAttack, "id">): AttackFields {
  return { name: attack.name, bonus: attack.bonus ?? null, damage: attack.damage ?? "", element: attack.element ?? null };
}

export interface ItemFields extends AttackFields {
  qty: number;
  note: string;
  /** CA, peso e preço (B-100): só informação; vazio = sem. */
  ac: string;
  weight: number | null;
  price: ItemPrice | null;
}

export function itemFieldsOf(item: InventoryItem): ItemFields {
  const { qty, note, ac, weight, price } = item;
  return { ...attackFieldsOf(item), qty, note: note ?? "", ac: ac ?? "", weight: weight ?? null, price: price ?? null };
}

export type RollFields = Pick<SavedRoll, "name" | "expr">;

export function rollFieldsOf(roll: SavedRoll): RollFields {
  return { name: roll.name, expr: roll.expr };
}

export interface ResourceFields {
  name: string;
  max: number;
  recharge: Recharge;
  rechargeOn: number | null;
  damage: string;
}

export function resourceFieldsOf(resource: Resource): ResourceFields {
  const { name, max, recharge, rechargeOn, damage } = resource;
  return { name, max, recharge, rechargeOn: rechargeOn ?? null, damage: damage ?? "" };
}

export interface SpellFields extends AttackFields {
  level: number;
  note: string;
}

export function spellFieldsOf(spell: Spell): SpellFields {
  return { ...attackFieldsOf(spell), level: spell.level, note: spell.note ?? "" };
}

/** Campos de uma entrada do diário, com o vazio sempre `null` ou "". */
export interface JournalFields {
  title: string;
  tag: JournalTag;
  day: number | null;
  text: string;
  note: string;
  shared: boolean;
  done: boolean;
}

/** O que está digitado no editor do diário (o campo do dia vazio é ""). */
export type JournalForm = Omit<JournalFields, "day"> & { day: number | string };

export function journalFieldsOf(entry: JournalEntry): JournalFields {
  return {
    title: entry.title,
    tag: entry.tag,
    day: entry.day ?? null,
    text: entry.text,
    note: entry.note ?? "",
    shared: entry.shared ?? false,
    done: entry.done ?? false,
  };
}

/** O digitado como o servidor grava (`server/src/actions/journal.ts`): sem isso, um espaço no fim contaria como mudança. */
export function journalDraftOf(form: JournalForm): JournalFields {
  const block = (text: string) => text.replace(/\r\n?/g, "\n").trim();
  return {
    title: form.title.replace(/\s+/g, " ").trim(),
    tag: form.tag,
    day: form.day === "" ? null : Number(form.day),
    text: block(form.text),
    note: block(form.note),
    shared: form.shared,
    done: form.tag === "quest" && form.done,
  };
}

/** O que vai para `journal:upsert`. Só missão pode ser concluída: a etiqueta pode ter mudado de um lado e o *Concluída* do outro. */
export function journalPayloadOf(fields: JournalFields): Omit<ActionPayloads["journal:upsert"], "id"> {
  return { ...fields, done: fields.tag === "quest" && fields.done };
}
