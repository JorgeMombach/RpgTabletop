import {
  Box,
  Button,
  Checkbox,
  Collapse,
  ColorInput,
  Group,
  NumberInput,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import { IconChevronDown } from "@tabler/icons-react";
import {
  ABILITIES,
  abilityMod,
  LIMITS,
  NAME_MAX_LENGTH,
  SIZES,
  type Abilities,
  type Ability,
  type CombatantInput,
  type SavedAttack,
  type Size,
} from "@rpg/shared";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { allCombatants, fmtMod } from "../format";
import { useT } from "../i18n";
import { readDraft, restoreFields, writeDraft } from "../formDraft";
import { useApp } from "../store";
import { useUnsaved } from "../useUnsaved";
import { Abbr } from "./Abbr";
import { AvatarPicker } from "./AvatarPicker";
import { AttacksField, fromAttackRows, toAttackRows, type AttackRow } from "./AttacksField";
import { fromPhaseInputs, PhasesField, toPhaseInputs, type PhaseInput } from "./PhasesField";

export interface FormValues extends CombatantInput {
  notes?: string;
}

interface Props {
  initial?: Partial<Omit<FormValues, "attacks">> & { ac?: number | null; phase?: number; attacks?: SavedAttack[] };
  palette: string[];
  submitLabel: string;
  withNotes?: boolean;
  /** Caixa "Já entra oculto" (criar mob ou NPC, E21). */
  withHidden?: boolean;
  /** Marca de visão no escuro (personagem de jogador). */
  withDarkvision?: boolean;
  /** Fases de chefe (mestre: mob, NPC e template). */
  withPhases?: boolean;
  /** Ataques prontos (mestre: template, e mob ou NPC novos). */
  withAttacks?: boolean;
  /** Campos a mais antes dos botões (ex.: quantidade e concentração ao invocar). */
  extra?: ReactNode;
  onSubmit: (values: FormValues) => Promise<boolean>;
  onCancel?: () => void;
  /** Guarda o que foi digitado nesta aba do navegador, com esta chave, até criar ou cancelar. */
  draftKey?: string;
}

/** Primeira cor da paleta que ninguém na mesa usa (B-84): dois personagens novos nasciam iguais. */
function freeColor(palette: string[]): string {
  const { state } = useApp.getState();
  const used = new Set(state ? allCombatants(state).map((c) => c.color) : []);
  return palette.find((option) => !used.has(option)) ?? palette[used.size % palette.length];
}

type ScoreInputs = Record<Ability, string | number>;

const emptyScores = (a?: Abilities): ScoreInputs => Object.fromEntries(ABILITIES.map((k) => [k, a?.[k] ?? ""])) as ScoreInputs;

/**
 * Formulário de mob, NPC, template, aliado ou conjurado: nome, vida máxima, CA, bônus de iniciativa,
 * atributos (opcionais), cor, avatar e marca de animal. Com DES preenchida, o bônus de iniciativa
 * acompanha o modificador dela até a pessoa mexer nele à mão (talento, item mágico…).
 */
export function CombatantForm({
  initial,
  palette,
  submitLabel,
  withNotes,
  withHidden,
  withDarkvision,
  withPhases,
  withAttacks,
  extra,
  draftKey,
  onSubmit,
  onCancel,
}: Props) {
  const t = useT();
  // Página recarregada com o formulário aberto (B-84): volta o que foi digitado.
  const [start] = useState(() =>
    restoreFields(
      {
        name: initial?.name ?? "",
        hpMax: (initial?.hpMax ?? "") as string | number,
        ac: (initial?.ac ?? "") as string | number,
        dexMod: (initial?.dexMod ?? 0) as string | number,
        scores: emptyScores(initial?.abilities),
        description: initial?.description ?? "",
        notes: initial?.notes ?? initial?.gmNotes ?? "",
      },
      draftKey ? readDraft(draftKey) : null,
    ),
  );
  const [name, setName] = useState(start.name);
  const [hpMax, setHpMax] = useState(start.hpMax);
  const [ac, setAc] = useState(start.ac);
  const [dexMod, setDexMod] = useState(start.dexMod);
  const [scores, setScores] = useState<ScoreInputs>(start.scores);
  // Iniciativa segue a DES só enquanto ninguém a digitou (e se ela já batia com a DES ao abrir).
  const [initFollowsDex, setInitFollowsDex] = useState(() => initial?.abilities?.dex === undefined || abilityMod(initial.abilities.dex) === initial.dexMod);
  const [showAbilities, setShowAbilities] = useState(() => Object.values(start.scores).some((score) => score !== ""));
  const [size, setSize] = useState<Size>(initial?.size ?? "medium");
  const [color, setColor] = useState(() => initial?.color ?? freeColor(palette));
  // Notas do mestre: no template são `notes`; num combatente, `gmNotes` (o form manda as duas e cada ação usa a sua).
  const [notes, setNotes] = useState(start.notes);
  const [description, setDescription] = useState(start.description);
  const [avatar, setAvatar] = useState<string | null>(initial?.avatar ?? null);
  const [avatarChanged, setAvatarChanged] = useState(false);
  const [animal, setAnimal] = useState(initial?.animal ?? false);
  const [boss, setBoss] = useState(initial?.boss ?? false);
  const [darkvision, setDarkvision] = useState(initial?.darkvision ?? false);
  const [phases, setPhases] = useState<PhaseInput[]>(() => toPhaseInputs(initial?.phases));
  const [attacks, setAttacks] = useState<AttackRow[]>(() => toAttackRows(initial?.attacks));
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  // O avatar entra só como "mudou": a imagem é pesada para comparar a cada tecla.
  useUnsaved({ name, hpMax, ac, dexMod, scores, size, color, notes, description, avatarChanged, animal, boss, darkvision, phases, attacks, hidden });

  useEffect(() => {
    if (draftKey) writeDraft(draftKey, { name, hpMax, ac, dexMod, scores, description, notes });
  }, [draftKey, name, hpMax, ac, dexMod, scores, description, notes]);
  // Criou ou cancelou: o rascunho acaba junto com o formulário.
  useEffect(() => () => (draftKey ? writeDraft(draftKey, null) : undefined), [draftKey]);

  function setScore(key: Ability, value: string | number) {
    setScores((s) => ({ ...s, [key]: value }));
    if (key === "dex" && initFollowsDex && value !== "" && Number.isFinite(Number(value))) setDexMod(abilityMod(Number(value)));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const abilities: Abilities = {};
    for (const k of ABILITIES) if (scores[k] !== "") abilities[k] = Number(scores[k]);
    const ok = await onSubmit({
      name,
      hpMax: Number(hpMax),
      ac: ac === "" ? null : Number(ac),
      dexMod: Number(dexMod),
      abilities,
      size,
      color,
      notes: withNotes ? notes : undefined,
      gmNotes: withNotes ? notes : undefined,
      description,
      animal,
      // Chefe vai junto com as fases: só em mob, NPC e template.
      boss: withPhases ? boss : undefined,
      darkvision: withDarkvision ? darkvision : undefined,
      phases: withPhases ? fromPhaseInputs(phases) : undefined,
      attacks: withAttacks ? fromAttackRows(attacks) : undefined,
      hidden: withHidden ? hidden : undefined,
      // Só envia o avatar se mudou: é o campo mais pesado do formulário.
      avatar: avatarChanged ? avatar : undefined,
    });
    setBusy(false);
    if (ok && !initial) {
      setName("");
      setHpMax("");
      setAc("");
      setDexMod(0);
      setScores(emptyScores());
      setInitFollowsDex(true);
      setSize("medium");
      setColor(freeColor([...palette.filter((option) => option !== color), color]));
      setNotes("");
      setAvatar(null);
      setAvatarChanged(false);
      setAnimal(false);
      setBoss(false);
      setDarkvision(false);
      setPhases([]);
      setAttacks([]);
    }
  }

  return (
    <Paper component="form" onSubmit={submit} p="sm" bg="dark.7">
      <Stack gap="sm">
        <TextInput label={t("form.name")} autoFocus required value={name} maxLength={NAME_MAX_LENGTH} onChange={(e) => setName(e.currentTarget.value)} />
        <Group grow gap="sm" align="flex-start">
          <NumberInput
            label={<Abbr title={t("form.hpMaxTitle")}>{t("form.hpMax")}</Abbr>}
            required
            min={LIMITS.hpMax.min}
            max={LIMITS.hpMax.max}
            allowDecimal={false}
            value={hpMax}
            onChange={setHpMax}
          />
          <NumberInput
            label={<Abbr title={t("form.acTitle")}>{t("form.ac")}</Abbr>}
            min={LIMITS.ac.min}
            max={LIMITS.ac.max}
            allowDecimal={false}
            allowNegative={false}
            value={ac}
            onChange={setAc}
          />
          <NumberInput
            label={<Abbr title={t("form.initTitle")}>{t("form.init")}</Abbr>}
            required
            min={LIMITS.dexMod.min}
            max={LIMITS.dexMod.max}
            allowDecimal={false}
            value={dexMod}
            // O zero de fábrica sai ao digitar: 2 virava 02.
            onFocus={(event) => event.currentTarget.select()}
            onChange={(v) => {
              setDexMod(v);
              setInitFollowsDex(false);
            }}
          />
        </Group>

        <UnstyledButton mih={24} onClick={() => setShowAbilities((s) => !s)} aria-expanded={showAbilities}>
          <Group gap={4}>
            <IconChevronDown size={14} className={`chevron ${showAbilities ? "" : "collapsed"}`} aria-hidden />
            <Text size="sm" fw={500}>
              {t("form.abilities")}
            </Text>
          </Group>
        </UnstyledButton>
        <Collapse expanded={showAbilities}>
          <SimpleGrid cols={3} spacing="xs" verticalSpacing="xs">
            {ABILITIES.map((k) => {
              const v = scores[k];
              const mod = v === "" || !Number.isFinite(Number(v)) ? null : abilityMod(Number(v));
              return (
                <NumberInput
                  key={k}
                  label={<Abbr title={t(`ability.${k}.name`)}>{t(`ability.${k}`)}</Abbr>}
                  min={LIMITS.abilityScore.min}
                  max={LIMITS.abilityScore.max}
                  allowDecimal={false}
                  allowNegative={false}
                  value={v}
                  onChange={(value) => setScore(k, value)}
                  rightSection={
                    mod === null ? null : (
                      <Text size="xs" c="dimmed">
                        {fmtMod(mod)}
                      </Text>
                    )
                  }
                  rightSectionWidth={32}
                />
              );
            })}
          </SimpleGrid>
          <Text size="xs" c="dimmed" mt={4}>
            {t("form.abilitiesHint")}
          </Text>
        </Collapse>

        <Tooltip label={t("form.sizeTip")}>
          <Select
            label={t("form.size")}
            data={(Object.keys(SIZES) as Size[]).map((s) => ({ value: s, label: t(`size.${s}`) }))}
            value={size}
            onChange={(v) => v && setSize(v as Size)}
            allowDeselect={false}
            comboboxProps={{ withinPortal: true }}
          />
        </Tooltip>
        <ColorInput
          label={t("form.color")}
          format="hex"
          value={color}
          onChange={setColor}
          swatches={palette}
          swatchesPerRow={palette.length}
          withEyeDropper={false}
        />
        <AvatarPicker
          value={avatar}
          color={color}
          onChange={(a) => {
            setAvatar(a);
            setAvatarChanged(true);
          }}
        />
        <Group gap="md">
          <Tooltip label={t("form.animalTip")}>
            <Box>
              <Checkbox label={t("form.animal")} checked={animal} onChange={(e) => setAnimal(e.currentTarget.checked)} />
            </Box>
          </Tooltip>
          {withPhases && (
            <Tooltip label={t("form.bossTip")}>
              <Box>
                <Checkbox label={t("form.boss")} checked={boss} onChange={(e) => setBoss(e.currentTarget.checked)} />
              </Box>
            </Tooltip>
          )}
          {withDarkvision && (
            <Tooltip label={t("form.darkvisionTip")}>
              <Box>
                <Checkbox label={t("form.darkvision")} checked={darkvision} onChange={(e) => setDarkvision(e.currentTarget.checked)} />
              </Box>
            </Tooltip>
          )}
          {withHidden && (
            <Tooltip label={t("form.hiddenTip")}>
              <Box>
                <Checkbox label={t("form.hidden")} checked={hidden} onChange={(e) => setHidden(e.currentTarget.checked)} />
              </Box>
            </Tooltip>
          )}
        </Group>
        <Textarea
          label={t("form.description")}
          description={t("form.descriptionHint")}
          maxLength={LIMITS.description}
          autosize
          minRows={2}
          maxRows={6}
          value={description}
          onChange={(e) => setDescription(e.currentTarget.value)}
        />
        {withNotes && (
          <Textarea
            label={t("form.notes")}
            description={t("form.notesHint")}
            maxLength={LIMITS.notes}
            autosize
            minRows={2}
            maxRows={6}
            value={notes}
            onChange={(e) => setNotes(e.currentTarget.value)}
          />
        )}
        {withAttacks && <AttacksField rows={attacks} onChange={setAttacks} />}
        {withPhases && <PhasesField phases={phases} onChange={setPhases} current={initial?.phase ?? 1} />}
        {extra}
        <Group justify="flex-end" gap="xs">
          {onCancel && (
            <Button variant="default" onClick={onCancel}>
              {t("common.cancel")}
            </Button>
          )}
          <Button type="submit" loading={busy}>
            {submitLabel}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}
