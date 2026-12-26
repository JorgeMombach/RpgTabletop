import { ActionIcon, Badge, Button, Group, Popover, Stack, Switch, Text, Tooltip } from "@mantine/core";
import { IconFlame, IconLink, IconLinkOff, IconTransform, IconTrash } from "@tabler/icons-react";
import type { ClientState, EffectDamage, MapEffect } from "@rpg/shared";
import { useState, type FormEvent } from "react";
import { act } from "../actions";
import { allCombatants, turnLocked } from "../format";
import { useT } from "../i18n";
import { damageOf, EffectDamageFields, EffectSwatch } from "./FixEffectModal";
import { effectLabel } from "../labels";
import { Panel } from "./Panel";
import { TransformEffectModal } from "./TransformEffectModal";

/** "2d6 fogo": o dano por turno de um efeito (B-27). */
export function damageText(damage: EffectDamage): string {
  return damage.type ? `${damage.dice} ${damage.type}` : damage.dice;
}

/** Mudar ou tirar o dano por turno de um efeito já no mapa (B-27): quem criou ou o mestre. */
function DamageEditor({ effect }: { effect: MapEffect }) {
  const t = useT();
  const [opened, setOpened] = useState(false);
  const [dice, setDice] = useState("");
  const [type, setType] = useState("");
  const label = t("effects.damageOf", { name: effectLabel(effect) });

  function open() {
    setDice(effect.damage?.dice ?? "");
    setType(effect.damage?.type ?? "");
    setOpened(true);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const res = await act("effect:damage", { id: effect.id, damage: damageOf(dice, type) });
    if (res.ok) setOpened(false);
  }

  return (
    <Popover opened={opened} onChange={setOpened} position="bottom-end" withArrow trapFocus withinPortal>
      <Popover.Target>
        <Tooltip label={label} disabled={opened}>
          <ActionIcon
            size="sm"
            variant={effect.damage ? "light" : "subtle"}
            color={effect.damage ? "red" : undefined}
            aria-label={label}
            onClick={() => (opened ? setOpened(false) : open())}
          >
            <IconFlame size={16} />
          </ActionIcon>
        </Tooltip>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack component="form" gap="xs" onSubmit={save} w={240}>
          <EffectDamageFields dice={dice} setDice={setDice} type={type} setType={setType} withHint />
          <Group justify="flex-end" gap="xs">
            <Button variant="default" size="xs" onClick={() => setOpened(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" size="xs">
              {t("common.save")}
            </Button>
          </Group>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}

/** Efeitos persistentes no mapa (E19): quem conjurou, rounds restantes, transformar (E24), ligar/desligar e remover. */
export function EffectsPanel({ state }: { state: ClientState }) {
  const t = useT();
  const gm = state.self.role === "gm";
  const { effects } = state.battle;
  const nameOf = (id: string | null) => (id ? allCombatants(state).find((c) => c.id === id)?.name : undefined);
  const [transforming, setTransforming] = useState<MapEffect | null>(null);
  const effectLocked = turnLocked(state, "effectOnTurn");

  return (
    <Panel
      title={t("effects.title")}
      anchor="effects"
      aside={
        <Badge variant="default" size="sm">
          {effects.length}
        </Badge>
      }
    >
      {effects.length === 0 ? (
        <Text size="xs" c="dimmed">
          {t("effects.none")}
        </Text>
      ) : (
        <Stack gap={6}>
          {effects.map((e) => {
            const canEdit = gm || e.ownerId === state.self.id;
            const caster = nameOf(e.casterId) ?? t("effects.ambient");
            const followed = nameOf(e.followId ?? null);
            const detail =
              `${caster}${e.rounds !== null ? ` · ${t("common.rounds", { n: e.rounds })}` : ""}${e.concentration ? ` · ${t("effects.concentration")}` : ""}` +
              // Quem conjurou já está no começo: preso a ele, basta "anda junto".
              (followed ? ` · ${e.followId === e.casterId ? t("effects.followingCaster") : t("effects.following", { name: followed })}` : "") +
              (e.revertTo ? ` · ${t("effects.revertsTo", { name: e.revertTo.name })}` : "") +
              (e.damage ? ` · ${damageText(e.damage)}` : "");
            const follows = !!e.followId;
            return (
              <Group key={e.id} gap="xs" wrap="nowrap" className="hover-row" style={{ opacity: e.active ? 1 : 0.55 }}>
                <EffectSwatch preset={e.preset} color={e.color} size={24} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Text size="sm" truncate title={effectLabel(e)}>
                    {effectLabel(e)}
                  </Text>
                  <Text size="xs" c="dimmed" truncate title={detail}>
                    {detail}
                  </Text>
                </div>
                {/* Transformar, prender ao token, dano por turno e remover: só com o mouse em cima (B-32). O interruptor fica à vista. */}
                <span className="row-actions">
                  {/* Qualquer um transforma um efeito que vê: é a magia dele agindo na área (E24). */}
                  {(gm || e.active) && (
                    <Tooltip label={effectLocked ? t("rules.effectLocked") : t("effects.transformTip")}>
                      <ActionIcon
                        size="sm"
                        aria-label={t("effects.transformOf", { name: effectLabel(e) })}
                        data-disabled={effectLocked || undefined}
                        onClick={() => !effectLocked && setTransforming(e)}
                      >
                        <IconTransform size={16} />
                      </ActionIcon>
                    </Tooltip>
                  )}
                  {canEdit && e.casterId && (
                    <Tooltip label={t(follows ? "effects.unfollow" : "effects.followTip", { name: caster })}>
                      <ActionIcon
                        size="sm"
                        variant={follows ? "light" : "subtle"}
                        color={follows ? "bronze" : undefined}
                        aria-label={t(follows ? "effects.unfollow" : "effects.followTip", { name: caster })}
                        aria-pressed={follows}
                        onClick={() => act("effect:follow", { id: e.id, follow: !follows })}
                      >
                        {follows ? <IconLink size={16} /> : <IconLinkOff size={16} />}
                      </ActionIcon>
                    </Tooltip>
                  )}
                  {canEdit && <DamageEditor effect={e} />}
                  {canEdit && (
                    <Tooltip label={t("effects.remove")}>
                      <ActionIcon size="sm" aria-label={t("mobs.removeOf", { name: effectLabel(e) })} onClick={() => act("effect:remove", { id: e.id })}>
                        <IconTrash size={16} />
                      </ActionIcon>
                    </Tooltip>
                  )}
                </span>
                {canEdit && (
                  <Tooltip label={e.active ? t("effects.disableTip") : t("effects.enable")}>
                    <Switch
                      size="xs"
                      checked={e.active}
                      onChange={(ev) => void act("effect:toggle", { id: e.id, active: ev.currentTarget.checked })}
                      aria-label={t(e.active ? "effects.disableOf" : "effects.enableOf", { name: effectLabel(e) })}
                    />
                  </Tooltip>
                )}
              </Group>
            );
          })}
        </Stack>
      )}
      {transforming && <TransformEffectModal state={state} effect={transforming} onClose={() => setTransforming(null)} />}
    </Panel>
  );
}
