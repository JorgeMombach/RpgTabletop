import { Avatar, Button, ColorSwatch, Group, Radio, Stack, Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import type { AttackElement, BossPhase, Combatant } from "@rpg/shared";
import { useState, type ReactNode } from "react";
import type { AskConflicts, AttackFields, ItemFields, JournalFields, ResourceFields, RollFields, SheetFields, SpellFields } from "../editMerge";
import { t, useLang, useT, type MessageKey } from "../i18n";
import { priceText, weightText } from "../itemFacts";
import { useApp } from "../store";

/** Um campo em conflito, já pronto para a tela. */
interface ConflictRow {
  id: string;
  label: string;
  mine: ReactNode;
  table: ReactNode;
}

/** O combatente como está na mesa agora (não o de quando o formulário abriu). */
export function combatantNow(id: string): Combatant | null {
  const { state } = useApp.getState();
  if (!state) return null;
  const { allies, battle } = state;
  return ([...allies, ...battle.mobs, ...battle.npcs].find((combatant) => combatant.id === id) as Combatant | undefined) ?? null;
}

/** Abre a pergunta e devolve os campos que ficam com o valor da mesa (`null` = voltar a editar). */
function openQuestion(rows: ConflictRow[]): Promise<ReadonlySet<string> | null> {
  return new Promise((resolve) => {
    const modalId = modals.open({
      title: t("editConflict.title"),
      size: "md",
      onClose: () => resolve(null),
      children: (
        <ConflictQuestion
          rows={rows}
          onBack={() => modals.close(modalId)}
          onSave={(fromTable) => {
            // Antes de fechar: o `onClose` responde `null`, e só a primeira resposta vale.
            resolve(fromTable);
            modals.close(modalId);
          }}
        />
      ),
    });
  });
}

function ConflictQuestion({ rows, onBack, onSave }: { rows: ConflictRow[]; onBack: () => void; onSave: (fromTable: ReadonlySet<string>) => void }) {
  const t = useT();
  const [fromTable, setFromTable] = useState<ReadonlySet<string>>(new Set());
  const choose = (id: string, side: string) =>
    setFromTable((before) => {
      const next = new Set(before);
      if (side === "table") next.add(id);
      else next.delete(id);
      return next;
    });
  return (
    <Stack gap="md">
      <Text size="sm">{t("editConflict.message")}</Text>
      {rows.map(({ id, label, mine, table }) => (
        <Radio.Group key={id} label={label} value={fromTable.has(id) ? "table" : "mine"} onChange={(side) => choose(id, side)}>
          <Stack gap={6} mt={6}>
            <Radio value="mine" label={<Option title={t("editConflict.mine")}>{mine}</Option>} />
            <Radio value="table" label={<Option title={t("editConflict.table")}>{table}</Option>} />
          </Stack>
        </Radio.Group>
      ))}
      <Group justify="flex-end" gap="xs">
        <Button variant="default" onClick={onBack}>
          {t("editConflict.back")}
        </Button>
        <Button onClick={() => onSave(fromTable)}>{t("common.save")}</Button>
      </Group>
    </Stack>
  );
}

function Option({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Group gap={6} align="flex-start">
      <Text span size="sm" c="dimmed">
        {title}
      </Text>
      {typeof children === "string" ? (
        <Text span size="sm" fw={600} className="edit-conflict-value">
          {children}
        </Text>
      ) : (
        children
      )}
    </Group>
  );
}

const textOr = (value: string | number | null) => (value === null || value === "" ? t("editConflict.empty") : String(value));
const yesNo = (value: boolean) => t(value ? "editConflict.yes" : "editConflict.no");
const phaseText = ({ hpMax, name, ac }: BossPhase) =>
  [name, `${t("form.hpMax")} ${hpMax}`, ac !== undefined && `${t("form.ac")} ${ac}`].filter(Boolean).join(", ");
const phasesText = (phases: BossPhase[]) => (phases.length === 0 ? t("editConflict.empty") : phases.map(phaseText).join(" · "));

const SHEET_LABEL = {
  name: "form.name",
  hpMax: "form.hpMax",
  ac: "form.ac",
  dexMod: "form.init",
  size: "form.size",
  color: "form.color",
  avatar: "avatar.label",
  animal: "form.animal",
  boss: "form.boss",
  darkvision: "form.darkvision",
  description: "form.description",
  gmNotes: "form.notes",
  phases: "phases.title",
  str: "ability.str.name",
  dex: "ability.dex.name",
  con: "ability.con.name",
  int: "ability.int.name",
  wis: "ability.wis.name",
  cha: "ability.cha.name",
} as const satisfies Record<keyof SheetFields, string>;

function sheetValue(fields: SheetFields, field: keyof SheetFields): ReactNode {
  switch (field) {
    case "color":
      return <ColorSwatch color={fields.color} size={18} title={fields.color} />;
    case "avatar":
      return fields.avatar ? <Avatar src={fields.avatar} size={36} alt="" /> : t("editConflict.empty");
    case "size":
      return t(`size.${fields.size}`);
    case "animal":
    case "boss":
    case "darkvision":
      return yesNo(fields[field]);
    case "phases":
      return phasesText(fields.phases);
    default:
      return textOr(fields[field]);
  }
}

/** Conflitos do *Editar* da ficha. */
export const askSheetConflicts: AskConflicts<SheetFields> = async (conflicts, draft, current) => {
  const fromTable = await openQuestion(
    conflicts.map((field) => ({ id: field, label: t(SHEET_LABEL[field]), mine: sheetValue(draft, field), table: sheetValue(current, field) })),
  );
  return fromTable && new Set(conflicts.filter((field) => fromTable.has(field)));
};

const spellValue = (fields: SpellFields, field: keyof SpellFields): string => {
  if (field === "level") return fields.level === 0 ? t("magic.cantrip") : t("magic.level", { n: fields.level });
  return field === "element" ? elementName(fields.element) : textOr(fields[field]);
};

const elementName = (element: AttackElement | null) => (element ? t(`element.${element}`) : t("editConflict.empty"));

/** Pergunta de um formulário simples: o rótulo e o valor de cada campo, em texto. */
function askWith<T extends object>(labels: Record<keyof T & string, MessageKey>, valueOf: (fields: T, field: keyof T & string) => string): AskConflicts<T> {
  return async (conflicts, draft, current) => {
    const fields = (Object.keys(labels) as (keyof T & string)[]).filter((field) => conflicts.includes(field));
    const fromTable = await openQuestion(
      fields.map((field) => ({ id: field, label: t(labels[field]), mine: valueOf(draft, field), table: valueOf(current, field) })),
    );
    return fromTable && new Set(fields.filter((field) => fromTable.has(field)));
  };
}

/** Conflitos do formulário de magia. */
export const askSpellConflicts = askWith<SpellFields>(
  {
    name: "magic.nameLabel",
    level: "magic.levelLabel",
    note: "magic.noteLabel",
    bonus: "magic.bonus",
    damage: "magic.damage",
    element: "element.field",
  },
  spellValue,
);

/** Conflitos do formulário de ataque. */
export const askAttackConflicts = askWith<AttackFields>(
  { name: "sheet.attacks.name", bonus: "sheet.attacks.bonus", damage: "sheet.attacks.damage", element: "element.field" },
  (fields, field) => (field === "element" ? elementName(fields.element) : textOr(fields[field])),
);

/** Conflitos do formulário de item. O dado do item é dano ou cura, conforme o efeito: o rótulo diz os dois. */
export const askItemConflicts = askWith<ItemFields>(
  {
    name: "sheet.items.name",
    qty: "sheet.items.qty",
    note: "sheet.items.note",
    bonus: "sheet.items.bonus",
    damage: "editConflict.itemDice",
    element: "element.field",
    ac: "form.ac",
    weight: "items.weight",
    price: "items.price",
  },
  (fields, field) => {
    const { lang } = useLang.getState();
    if (field === "element") return elementName(fields.element);
    if (field === "price") return textOr(fields.price && priceText(fields.price, lang, t));
    if (field === "weight") return textOr(fields.weight === null ? null : weightText(fields.weight, lang));
    return textOr(fields[field]);
  },
);

/** Conflitos do formulário de rolagem salva. */
export const askRollConflicts = askWith<RollFields>({ name: "sheet.rolls.name", expr: "sheet.rolls.expr" }, (fields, field) => fields[field]);

/** Conflitos do formulário de recurso. */
export const askResourceConflicts = askWith<ResourceFields>(
  {
    name: "sheet.resources.name",
    max: "sheet.resources.max",
    recharge: "sheet.resources.recharge",
    rechargeOn: "sheet.resources.rechargeOn",
    damage: "sheet.damageOptional",
  },
  (fields, field) => (field === "recharge" ? t(`sheet.recharge.${fields.recharge}`) : textOr(fields[field])),
);

/** Conflitos de uma entrada do diário. */
export const askJournalConflicts = askWith<JournalFields>(
  {
    title: "journal.fieldTitle",
    tag: "journal.fieldTag",
    day: "journal.fieldDay",
    text: "journal.fieldText",
    note: "journal.note",
    shared: "journal.shared",
    done: "journal.done",
  },
  (fields, field) => {
    if (field === "shared" || field === "done") return yesNo(fields[field]);
    return field === "tag" ? t(`journal.tag.${fields.tag}`) : textOr(fields[field]);
  },
);
