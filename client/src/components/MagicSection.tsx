import { ActionIcon, Button, Divider, Group, NumberInput, Paper, Select, SimpleGrid, Stack, Text, TextInput, Tooltip, UnstyledButton } from "@mantine/core";
import { IconPencil, IconSparkles, IconX } from "@tabler/icons-react";
import { LIMITS, SPELL_LEVELS, elementFor, type AttackElement, type Combatant, type Spell, type SpellLevel, type SpellSlot } from "@rpg/shared";
import { useState, type FormEvent, type ReactNode } from "react";
import { act } from "../actions";
import { settleEdit, spellFieldsOf, type SpellFields } from "../editMerge";
import { t as tr, useT } from "../i18n";
import { AREA_LABEL } from "../optionLabels";
import { repeatedSpell } from "../spellSearch";
import { aimSpellArea, concentrate, isConcentrating } from "../spellActions";
import { useUnsaved } from "../useUnsaved";
import { AimButton } from "./AimButton";
import { AttackRollButton } from "./AttackRollButton";
import { DamageRollButton } from "./DamageRollButton";
import { askSpellConflicts, combatantNow } from "./EditConflict";
import { ElementSelect } from "./ElementSelect";
import { RestButton } from "./RestButton";
import { openSpellCatalog } from "./SpellCatalogWindow";
import { Abbr } from "./Abbr";

/** "Truque", "1º", "2º"… no idioma de quem lê. */
const ordinal = (l: number) => (l === 0 ? tr("magic.cantrip") : tr("magic.level", { n: l }));
const EMPTY: SpellSlot = { max: 0, used: 0 };

function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <Group justify="space-between" gap="xs" wrap="nowrap">
      <Text size="xs" fw={600} tt="uppercase" c="dimmed" style={{ letterSpacing: "0.04em" }}>
        {children}
      </Text>
      {aside}
    </Group>
  );
}

/** Bolinhas dos espaços de magia (só os círculos que existem): clicar gasta ou recupera um. Também no cartão de combate. */
export function SlotPips({ c, editable }: { c: Combatant; editable: boolean }) {
  const t = useT();
  const slot = (l: SpellLevel) => c.spellSlots?.[l] ?? EMPTY;
  const levels = SPELL_LEVELS.filter((l) => slot(l).max > 0);
  return (
    <Stack gap={6}>
      {levels.map((l) => {
        const { max, used } = slot(l);
        return (
          <Group key={l} gap="sm" wrap="nowrap">
            <Text size="xs" fw={600} c="dimmed" w={34}>
              <Abbr title={t("magic.slotsOf", { level: ordinal(l) })}>{ordinal(l)}</Abbr>
            </Text>
            <Group gap={6} style={{ flex: 1 }}>
              {Array.from({ length: max }, (_, i) => {
                // Disponíveis primeiro, gastos depois: clicar gasta ou recupera um slot.
                const spent = i >= max - used;
                return (
                  <UnstyledButton
                    key={i}
                    className={`pip ${spent ? "spent" : ""}`}
                    disabled={!editable}
                    title={editable ? (spent ? t("magic.restoreSlot") : t("magic.spendSlot")) : undefined}
                    aria-label={t(spent ? "magic.slotSpent" : "magic.slotFree", { level: ordinal(l), n: i + 1 })}
                    onClick={() => act("slot:set", { id: c.id, level: l, used: spent ? used - 1 : used + 1 })}
                  />
                );
              })}
            </Group>
            <Text size="xs" c="dimmed">
              {max - used}/{max}
            </Text>
          </Group>
        );
      })}
    </Stack>
  );
}

/** Slots e magias de um aliado. O dono gerencia tudo livremente (SPEC F3). `wide`: ficha completa, magias agrupadas por círculo. */
export function MagicSection({ c, editable, wide = false }: { c: Combatant; editable: boolean; wide?: boolean }) {
  const t = useT();
  const [editingSlots, setEditingSlots] = useState(false);
  const slot = (l: SpellLevel) => c.spellSlots?.[l] ?? EMPTY;
  const levels = SPELL_LEVELS.filter((l) => slot(l).max > 0);
  const anyUsed = levels.some((l) => slot(l).used > 0);

  return (
    <Stack gap="sm">
      <Divider />
      <SectionTitle
        aside={
          editable && (
            <Button variant={editingSlots ? "filled" : "default"} onClick={() => setEditingSlots((v) => !v)}>
              {editingSlots ? t("magic.done") : t("magic.adjust")}
            </Button>
          )
        }
      >
        {t("magic.slots")}
      </SectionTitle>

      {editingSlots ? (
        <SimpleGrid cols={3} spacing="xs" verticalSpacing="xs">
          {SPELL_LEVELS.map((l) => (
            <NumberInput
              key={l}
              leftSection={<Text size="xs">{ordinal(l)}</Text>}
              min={0}
              max={LIMITS.slotMax}
              allowDecimal={false}
              allowNegative={false}
              clampBehavior="strict"
              value={slot(l).max}
              onChange={(v) => void act("slot:set", { id: c.id, level: l, max: Number(v) || 0 })}
              aria-label={t("magic.slotsOf", { level: ordinal(l) })}
            />
          ))}
        </SimpleGrid>
      ) : levels.length === 0 ? (
        <Text size="xs" c="dimmed">
          {editable ? t("magic.noSlotsEdit") : t("magic.noSlots")}
        </Text>
      ) : (
        <SlotPips c={c} editable={editable} />
      )}

      {editable && (
        <Group gap="xs" wrap="wrap">
          <Button variant="default" style={{ flex: "1 1 auto" }} disabled={!anyUsed} onClick={() => act("slots:restore", { id: c.id })}>
            {t("magic.restore")}
          </Button>
          <RestButton who={c} kind="long" style={{ flex: "1 1 auto" }} />
        </Group>
      )}

      {c.spells !== undefined || editable ? <SpellList c={c} editable={editable} wide={wide} /> : null}
    </Stack>
  );
}

function SpellList({ c, editable, wide }: { c: Combatant; editable: boolean; wide: boolean }) {
  const t = useT();
  const [adding, setAdding] = useState(false);
  // Magia em edição (B-42): o formulário aparece no lugar da linha dela.
  const [editing, setEditing] = useState<string | null>(null);
  const spells = c.spells ?? [];
  const row = (s: Spell, showLevel: boolean) =>
    editing === s.id ? (
      <SpellForm key={s.id} c={c} spell={s} onClose={() => setEditing(null)} />
    ) : (
      <SpellRow key={s.id} c={c} s={s} editable={editable} showLevel={showLevel} labelled={wide} onEdit={() => setEditing(s.id)} />
    );

  return (
    <Stack gap="sm">
      <Divider />
      <SectionTitle
        aside={
          editable && (
            // Mira (B-30) quando há magia com dano para rolar: o efeito sai do conjurador até os alvos.
            <Group gap={4} wrap="nowrap">
              {spells.some((s) => s.damage) && <AimButton />}
              <Button variant="default" onClick={() => openSpellCatalog(c.id)}>
                {t("spells.open")}
              </Button>
              {!adding && (
                <Button variant="default" onClick={() => setAdding(true)}>
                  {t("magic.add")}
                </Button>
              )}
            </Group>
          )
        }
      >
        {t("magic.spells")}
      </SectionTitle>

      {adding && <SpellForm c={c} onClose={() => setAdding(false)} />}

      {spells.length === 0 ? (
        !adding && (
          <Text size="xs" c="dimmed">
            {t("magic.none")}
          </Text>
        )
      ) : wide ? (
        // Ficha completa: um bloco por círculo, em duas colunas.
        <SimpleGrid cols={2} spacing="lg" verticalSpacing="sm">
          {[...new Set(spells.map((s) => s.level))]
            .sort((a, b) => a - b)
            .map((l) => (
              <Stack key={l} gap={6}>
                <Text size="xs" fw={700} c="bronze.4">
                  {l === 0 ? t("magic.cantrips") : t("magic.circle", { n: l })}
                </Text>
                {spells.filter((s) => s.level === l).map((s) => row(s, false))}
              </Stack>
            ))}
        </SimpleGrid>
      ) : (
        spells.map((s) => row(s, true))
      )}
    </Stack>
  );
}

/**
 * Criar ou editar magia (B-42). Acerto é opcional: magia de salvaguarda só tem dano. O *Efeito* tem rótulo
 * visível para ser achado (é ele que aparece no mapa com a mira). Criando, o formulário fica aberto e limpa para
 * a próxima; editando, fecha ao salvar.
 */
function SpellForm({ c, spell, onClose }: { c: Combatant; spell?: Spell; onClose: () => void }) {
  const t = useT();
  const [name, setName] = useState(spell?.name ?? "");
  const [level, setLevel] = useState<string | null>(String(spell?.level ?? 1));
  const [note, setNote] = useState(spell?.note ?? "");
  const [damage, setDamage] = useState(spell?.damage ?? "");
  const [bonus, setBonus] = useState<string | number>(spell?.bonus ?? "");
  const [element, setElement] = useState<AttackElement | null>(spell?.element ?? null);
  // Efeito cura (escolhido ou pelo nome, B-67): o dado é a cura, e o botão da ficha rola cura.
  const healing = elementFor({ name, element: element ?? undefined, spell: true }) === "cura";
  const repeated = repeatedSpell(c.spells, name, spell?.id);
  // Criando, o círculo fica escolhido para a próxima magia: sozinho, não é algo a perder.
  useUnsaved({ name, level: spell && level, note, damage, bonus, element });
  // A magia de quando o formulário abriu: ao salvar, o que outra pessoa mudou desde então não volta atrás (B-84).
  const [opened] = useState(() => spell && spellFieldsOf(spell));
  const [busy, setBusy] = useState(false);

  async function save(): Promise<boolean> {
    const draft: SpellFields = { name, level: Number(level ?? 0), note, bonus: bonus === "" ? null : Number(bonus), damage: damage.trim(), element };
    if (!spell || !opened) return (await act("spell:add", { id: c.id, ...draft })).ok;
    const latest = () => {
      const now = combatantNow(c.id)?.spells?.find((candidate) => candidate.id === spell.id);
      return now ? spellFieldsOf(now) : null;
    };
    const merged = await settleEdit({ opened, draft, latest, ask: askSpellConflicts });
    return merged !== null && (await act("spell:add", { id: c.id, spellId: spell.id, ...merged })).ok;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const saved = await save();
    setBusy(false);
    if (!saved) return;
    if (spell) {
      onClose();
      return;
    }
    setName("");
    setElement(null);
    setNote("");
    setDamage("");
    setBonus("");
  }

  return (
    <Paper component="form" onSubmit={submit} p="sm" bg="dark.7">
      <Stack gap="xs">
        <Group gap="xs" wrap="nowrap" align="flex-end">
          <TextInput
            style={{ flex: 1 }}
            label={t("magic.nameLabel")}
            autoFocus
            required
            placeholder={t("magic.name")}
            maxLength={LIMITS.spellName}
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
          />
          <Select
            w={92}
            label={t("magic.levelLabel")}
            data={Array.from({ length: 10 }, (_, l) => ({ value: String(l), label: ordinal(l) }))}
            value={level}
            onChange={setLevel}
            allowDeselect={false}
          />
        </Group>
        {repeated && (
          <Text size="xs" c="bronze.4" role="status">
            {t("magic.repeated", { name: c.name, spell: repeated.name })}
          </Text>
        )}
        <Group gap="xs" grow wrap="nowrap" align="flex-start">
          <Tooltip label={t("magic.bonusLabel")}>
            <NumberInput label={t("magic.bonus")} placeholder="+5" allowDecimal={false} min={-20} max={40} value={bonus} onChange={setBonus} />
          </Tooltip>
          <TextInput
            label={t(healing ? "magic.heal" : "magic.damage")}
            placeholder={healing ? "1d8+3" : "8d6"}
            maxLength={LIMITS.dice.exprLength}
            value={damage}
            onChange={(e) => setDamage(e.currentTarget.value)}
            aria-label={t(healing ? "magic.healLabel" : "magic.damageLabel")}
          />
        </Group>
        <TextInput
          label={t("magic.noteLabel")}
          placeholder={t("magic.note")}
          maxLength={LIMITS.spellNote}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
        <ElementSelect value={element} onChange={setElement} name={name} spell />
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onClose}>
            {t(spell ? "common.cancel" : "common.close")}
          </Button>
          <Button type="submit" loading={busy}>
            {t(spell ? "common.save" : "common.add")}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}

/** Selo C: lembra que a magia pede concentração; clicar põe a condição. Cheio enquanto o personagem está concentrado. */
function ConcentrationSeal({ c, spellName, disabled, labelled }: { c: Combatant; spellName: string; disabled: boolean; labelled: boolean }) {
  const t = useT();
  const active = isConcentrating(c);
  const common = {
    variant: active ? "filled" : "default",
    color: "bronze",
    disabled,
    "aria-label": t("spells.concentrateOn", { spell: spellName }),
    "aria-pressed": active,
    onClick: () => void concentrate(c, spellName),
  };
  return (
    <Tooltip label={t(active ? "spells.alreadyConcentrating" : "spells.concentrate", { name: c.name })} multiline maw={260}>
      {labelled ? (
        <Button size="compact-sm" {...common}>
          {t("spells.concentrateShort")}
        </Button>
      ) : (
        <ActionIcon radius="xl" {...common}>
          <Text span size="xs" fw={700}>
            {t("spells.seal")}
          </Text>
        </ActionIcon>
      )}
    </Tooltip>
  );
}

/** `labelled` (ficha completa, B-98): os botões ganham nome e descem para baixo da magia; na coluna estreita, só ícones. */
function SpellRow({
  c,
  s,
  editable,
  showLevel,
  labelled,
  onEdit,
}: {
  c: Combatant;
  s: Spell;
  editable: boolean;
  showLevel: boolean;
  labelled: boolean;
  onEdit: () => void;
}) {
  const t = useT();
  const { area } = s;
  const aim = area && {
    disabled: !editable,
    "aria-label": t("spells.aimAreaOf", { name: s.name }),
    onClick: () => void aimSpellArea(c, area, s.name),
  };
  const uses = (
    <>
      {s.concentration && <ConcentrationSeal c={c} spellName={s.name} disabled={!editable} labelled={labelled} />}
      {area && (
        <Tooltip label={t("spells.aimArea", { shape: t(AREA_LABEL[area.kind]), feet: area.feet })}>
          {labelled ? (
            <Button size="compact-sm" variant="default" leftSection={<IconSparkles size={14} />} {...aim}>
              {t("map.area")}
            </Button>
          ) : (
            <ActionIcon variant="default" {...aim}>
              <IconSparkles size={16} />
            </ActionIcon>
          )}
        </Tooltip>
      )}
      {s.bonus !== undefined && <AttackRollButton c={c} name={s.name} bonus={s.bonus} disabled={!editable} element={s.element} spell labelled={labelled} />}
      {s.damage && <DamageRollButton c={c} name={s.name} expr={s.damage} disabled={!editable} element={s.element} spell labelled={labelled} />}
    </>
  );
  const hasUses = s.concentration || area || s.bonus !== undefined || !!s.damage;
  return (
    <Group gap="sm" wrap="nowrap" align="flex-start">
      {showLevel && (
        <Text size="xs" fw={600} c="dimmed" w={44} pt={2}>
          {s.level === 0 ? (
            <Abbr title={t("magic.cantripTip")}>{ordinal(0)}</Abbr>
          ) : (
            <Abbr title={t("magic.spellOf", { level: ordinal(s.level) })}>{ordinal(s.level)}</Abbr>
          )}
        </Text>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        {s.source ? (
          // Do catálogo (B-90): o nome abre o texto completo.
          <Tooltip label={t("spells.read")}>
            <UnstyledButton className="spell-link" onClick={() => openSpellCatalog(c.id, s.source)}>
              {s.name}
            </UnstyledButton>
          </Tooltip>
        ) : (
          <Text size="sm">{s.name}</Text>
        )}
        {s.note && (
          <Text size="xs" c="dimmed">
            {s.note}
          </Text>
        )}
        {labelled && hasUses && (
          <Group gap={6} mt={4}>
            {uses}
          </Group>
        )}
      </div>
      {!labelled && uses}
      {editable && (
        <>
          <Tooltip label={t("selected.edit")}>
            <ActionIcon size="sm" variant="subtle" aria-label={t("magic.editOf", { name: s.name })} onClick={onEdit}>
              <IconPencil size={14} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label={t("common.remove")}>
            <ActionIcon size="sm" aria-label={t("mobs.removeOf", { name: s.name })} onClick={() => act("spell:remove", { id: c.id, spellId: s.id })}>
              <IconX size={14} />
            </ActionIcon>
          </Tooltip>
        </>
      )}
    </Group>
  );
}
