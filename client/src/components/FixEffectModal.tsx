import { Button, Checkbox, ColorInput, Group, Image, Modal, NumberInput, Select, Stack, Text, TextInput } from "@mantine/core";
import { EFFECT_PRESETS, LIMITS, type Area, type ClientState, type EffectDamage, type EffectPreset } from "@rpg/shared";
import { useState, type FormEvent } from "react";
import { act } from "../actions";
import { allCombatants } from "../format";
import { useT } from "../i18n";
import { presetLabel } from "../labels";
import { useApp } from "../store";
import { effectPreview } from "../map/effectTextures";

export const PRESETS = Object.keys(EFFECT_PRESETS) as EffectPreset[];
const NO_CASTER = "__ambiente";

export function Swatch({ preset, color, size = 20 }: { preset: EffectPreset; color: string; size?: number }) {
  return <Image src={effectPreview(preset, color)} w={size} h={size} radius="sm" style={{ border: `1px solid ${color}`, flex: "none" }} alt="" />;
}

/** Dano por turno para enviar (B-27): sem dado, o efeito não dá dano. */
export function damageOf(dice: string, type: string): EffectDamage | null {
  return dice.trim() ? { dice: dice.trim(), type: type.trim() } : null;
}

/** Dado e tipo do dano por turno (B-27), lado a lado: no formulário do efeito e no painel Efeitos. */
export function EffectDamageFields(props: {
  dice: string;
  setDice: (dice: string) => void;
  type: string;
  setType: (type: string) => void;
  withHint?: boolean;
}) {
  const t = useT();
  return (
    <Stack gap={4}>
      <Group gap="xs" align="flex-end" wrap="nowrap">
        <TextInput
          label={t("effects.damage")}
          placeholder="2d6"
          maxLength={LIMITS.dice.exprLength}
          value={props.dice}
          onChange={(e) => props.setDice(e.currentTarget.value)}
          style={{ flex: 1 }}
        />
        <TextInput
          label={t("effects.damageType")}
          placeholder={t("effects.damageTypePlaceholder")}
          maxLength={LIMITS.effectDamageType}
          value={props.type}
          onChange={(e) => props.setType(e.currentTarget.value)}
          w={110}
        />
      </Group>
      {props.withHint && (
        <Text size="xs" c="dimmed">
          {t("effects.damageHint")}
        </Text>
      )}
    </Stack>
  );
}

/** Campos de um efeito (tipo, nome, cor, conjurador, duração, concentração, dano): fixar (E19) e transformar (E24). */
export function useEffectForm(state: ClientState, initialPreset: EffectPreset) {
  const gm = state.self.role === "gm";
  // Jogador conjura com o próprio personagem; o mestre, com qualquer combatente ou "ambiente".
  const casters = gm ? allCombatants(state) : state.allies.filter((a) => a.ownerId === state.self.id);
  const [preset, setPreset] = useState<EffectPreset>(initialPreset);
  const [name, setName] = useState("");
  const [color, setColor] = useState<string>(EFFECT_PRESETS.custom.color);
  const [casterId, setCasterId] = useState<string>(gm ? NO_CASTER : (casters[0]?.id ?? ""));
  const [rounds, setRounds] = useState<string | number>("");
  const [concentration, setConcentration] = useState(false);
  const [follow, setFollow] = useState(false);
  const [damageDice, setDamageDice] = useState("");
  const [damageType, setDamageType] = useState("");
  const hasCaster = casterId !== NO_CASTER && casterId !== "";

  return {
    gm,
    casters,
    fields: {
      preset,
      setPreset,
      name,
      setName,
      color,
      setColor,
      casterId,
      setCasterId,
      rounds,
      setRounds,
      concentration,
      setConcentration,
      follow,
      setFollow,
      hasCaster,
      damageDice,
      setDamageDice,
      damageType,
      setDamageType,
    },
    /** Valores para enviar ao servidor. */
    values: () => ({
      // Sem nome próprio vai vazio: cada tela mostra o tipo no idioma dela.
      name: name.trim(),
      preset,
      color: preset === "custom" ? color : undefined,
      casterId: hasCaster ? casterId : null,
      rounds: rounds === "" ? null : Number(rounds),
      concentration: hasCaster && concentration,
      damage: damageOf(damageDice, damageType),
    }),
    /** Jogador sem personagem não conjura. */
    blocked: !gm && casters.length === 0,
  };
}

type EffectForm = ReturnType<typeof useEffectForm>;

/** Os campos na tela. `suggested` = tipos que aparecem primeiro (transformações comuns). */
export function EffectFormFields({ form, suggested = [], withFollow = false }: { form: EffectForm; suggested?: EffectPreset[]; withFollow?: boolean }) {
  const t = useT();
  const { gm, casters } = form;
  const f = form.fields;
  const item = (p: EffectPreset) => ({ value: p, label: presetLabel(p) });
  const others = PRESETS.filter((p) => !suggested.includes(p));
  const data =
    suggested.length > 0
      ? [
          { group: t("effects.suggested"), items: suggested.map(item) },
          { group: t("effects.others"), items: others.map(item) },
        ]
      : PRESETS.map(item);

  return (
    <>
      <Select
        label={t("effects.effect")}
        data={data}
        value={f.preset}
        onChange={(v) => v && f.setPreset(v as EffectPreset)}
        allowDeselect={false}
        leftSection={<Swatch preset={f.preset} color={f.color} />}
        renderOption={({ option }) => (
          <Group gap="xs" wrap="nowrap">
            <Swatch preset={option.value as EffectPreset} color={f.color} />
            <Text size="sm">{option.label}</Text>
          </Group>
        )}
        comboboxProps={{ withinPortal: true }}
      />
      {f.preset === "custom" && <ColorInput label={t("form.color")} value={f.color} onChange={f.setColor} format="hex" />}
      <TextInput
        label={t("effects.name")}
        placeholder={presetLabel(f.preset)}
        maxLength={LIMITS.effectName}
        value={f.name}
        onChange={(e) => f.setName(e.currentTarget.value)}
      />
      {form.blocked ? (
        <Text size="sm" c="red.4">
          {t("effects.needCharacter")}
        </Text>
      ) : (
        <Select
          label={t("effects.caster")}
          description={t("effects.casterHint")}
          data={[...(gm ? [{ value: NO_CASTER, label: t("effects.noCaster") }] : []), ...casters.map((c) => ({ value: c.id, label: c.name }))]}
          value={f.casterId}
          onChange={(v) => v && f.setCasterId(v)}
          allowDeselect={false}
          comboboxProps={{ withinPortal: true }}
        />
      )}
      <NumberInput
        label={t("conditions.duration")}
        placeholder={t("effects.noDuration")}
        min={LIMITS.conditionRounds.min}
        max={LIMITS.conditionRounds.max}
        allowDecimal={false}
        allowNegative={false}
        clampBehavior="strict"
        value={f.rounds}
        onChange={f.setRounds}
      />
      <EffectDamageFields dice={f.damageDice} setDice={f.setDamageDice} type={f.damageType} setType={f.setDamageType} withHint />
      <Checkbox
        checked={f.concentration && f.hasCaster}
        disabled={!f.hasCaster}
        onChange={(e) => f.setConcentration(e.currentTarget.checked)}
        label={t("condition.concentration")}
        description={f.hasCaster ? t("effects.concentrationHint") : t("effects.pickCaster")}
      />
      {withFollow && (
        <Checkbox
          checked={f.follow && f.hasCaster}
          disabled={!f.hasCaster}
          onChange={(e) => f.setFollow(e.currentTarget.checked)}
          label={t("effects.follow")}
          description={f.hasCaster ? t("effects.followHint") : t("effects.pickCaster")}
        />
      )}
    </>
  );
}

/** Fixar a área desenhada como efeito no mapa (E19). */
export function FixEffectModal({ state, area, onClose, onFixed }: { state: ClientState; area: Area; onClose: () => void; onFixed: () => void }) {
  const t = useT();
  const form = useEffectForm(state, useApp.getState().areaPreset ?? "web");

  async function submit(e: FormEvent) {
    e.preventDefault();
    const res = await act("effect:add", { ...form.values(), area, follow: form.fields.hasCaster && form.fields.follow });
    if (res.ok) onFixed();
  }

  return (
    <Modal opened onClose={onClose} title={t("effects.fixTitle")} centered>
      <Stack component="form" gap="sm" onSubmit={submit}>
        <EffectFormFields form={form} withFollow />
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={form.blocked}>
            {t("effects.fix")}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

export { Swatch as EffectSwatch };
