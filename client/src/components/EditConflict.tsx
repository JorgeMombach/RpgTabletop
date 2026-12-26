import { Avatar, Button, ColorSwatch, Group, Radio, Stack, Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import type { BossPhase, Combatant } from "@rpg/shared";
import { useState, type ReactNode } from "react";
import type { AskConflicts, SheetFields, SpellFields } from "../editMerge";
import { t, useT } from "../i18n";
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
        <Text span size="sm" fw={600} lineClamp={4} title={children} style={{ overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>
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

const SPELL_LABEL = {
  name: "magic.nameLabel",
  level: "magic.levelLabel",
  note: "magic.noteLabel",
  bonus: "magic.bonus",
  damage: "magic.damage",
  element: "element.field",
} as const satisfies Record<keyof SpellFields, string>;

function spellValue(fields: SpellFields, field: keyof SpellFields): string {
  if (field === "element") return fields.element ? t(`element.${fields.element}`) : t("editConflict.empty");
  if (field === "level") return fields.level === 0 ? t("magic.cantrip") : t("magic.level", { n: fields.level });
  return textOr(fields[field]);
}

/** Conflitos do formulário de magia. */
export const askSpellConflicts: AskConflicts<SpellFields> = async (conflicts, draft, current) => {
  const fromTable = await openQuestion(
    conflicts.map((field) => ({ id: field, label: t(SPELL_LABEL[field]), mine: spellValue(draft, field), table: spellValue(current, field) })),
  );
  return fromTable && new Set(conflicts.filter((field) => fromTable.has(field)));
};
