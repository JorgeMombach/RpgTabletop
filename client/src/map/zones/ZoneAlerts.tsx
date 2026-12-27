import { ActionIcon, Avatar, Button, Group, Paper, Stack, Text, Tooltip } from "@mantine/core";
import {
  IconArrowBackUp,
  IconBolt,
  IconCheck,
  IconCurrentLocation,
  IconEye,
  IconLock,
  IconMapPinShare,
  IconPlayerPlay,
  IconPresentation,
} from "@tabler/icons-react";
import { type ActionResult, type ClientState, type TriggerZoneView, type ZoneAlert } from "@rpg/shared";
import { useEffect, useState, type ReactNode } from "react";
import { act } from "../../actions";
import { CombatantAvatar } from "../../components/CombatantAvatar";
import { fireSfx, soundName } from "../../components/SoundPanel";
import { useT } from "../../i18n";
import { useApp } from "../../store";
import { middleOf } from "./zoneCells";
import { useZoneTool } from "./zoneTool";

/** Mais nomes que isso no botão vira a conta. */
const NAMES_ON_BUTTON = 2;

/**
 * Os cartões de quem entrou numa zona com gatilho (B-93), só do mestre. O app avisa; cada botão é o mestre que aperta
 * (ADR-06). Lê o estado direto: o mapa não se redesenha quando só os cartões mudam.
 */
export function ZoneAlerts({ compact }: { compact: boolean }) {
  const state = useApp((s) => s.state);
  if (!state) return null;
  const { zones, zoneAlerts } = state.battle;
  return (
    <div className={compact ? "zone-alerts compact" : "zone-alerts"} role="status">
      {zoneAlerts.map((alert) => {
        const zone = zones.find(({ id }) => id === alert.zoneId);
        // Entrou mais alguém: o que já foi feito não valeu para quem chegou agora.
        const entered = alert.entries.map(({ combatantId, entrance }) => `${combatantId}:${entrance.col},${entrance.row}`).join(" ");
        return zone && <AlertCard key={`${alert.id} ${entered}`} state={state} zone={zone} alert={alert} />;
      })}
    </div>
  );
}

type Deed = "sound" | "show" | "target" | "entrance";

function AlertCard({ state, zone, alert }: { state: ClientState; zone: TriggerZoneView; alert: ZoneAlert }) {
  const t = useT();
  const [done, setDone] = useState<ReadonlySet<Deed>>(new Set());
  const [busy, setBusy] = useState(false);
  const { battle } = state;
  const { sound } = zone;
  const entered = alert.entries.flatMap((entry) => {
    const member = state.allies.find(({ id }) => id === entry.combatantId);
    return member ? [{ entry, member }] : [];
  });
  const onMap = entered.some(({ member }) => member.pos);
  const wentPast = entered.some(({ entry, member }) => entry.stepsPast > 0 && member.pos);
  const creatures = [...battle.mobs, ...battle.npcs].filter(({ id }) => zone.reveal?.includes(id));
  const hidden = creatures.filter((creature) => creature.hidden);

  const point = (hoverId: string | null) => useZoneTool.setState({ hoverId });
  // O cartão some debaixo do mouse sem avisar que ele saiu.
  useEffect(
    () => () => {
      if (useZoneTool.getState().hoverId === zone.id) point(null);
    },
    [zone.id],
  );

  const run = async (deed: Deed | null, work: Promise<ActionResult | boolean>) => {
    setBusy(true);
    const result = await work;
    setBusy(false);
    if (deed && (typeof result === "boolean" ? result : result.ok)) setDone((before) => new Set(before).add(deed));
  };
  const deedButton = (deed: Deed, icon: ReactNode, label: string, work: () => Promise<ActionResult | boolean>, disabled = false) => (
    <Button
      variant="default"
      justify="flex-start"
      disabled={busy || disabled}
      leftSection={done.has(deed) ? <IconCheck size={16} color="var(--mantine-color-copper-4)" aria-label={t("zones.alert.done")} /> : icon}
      onClick={() => void run(deed, work())}
    >
      {label}
    </Button>
  );

  return (
    <Paper
      p="sm"
      shadow="lg"
      radius="md"
      withBorder
      component="section"
      aria-label={zone.name || t("zones.unnamed")}
      className="zone-alert"
      onMouseEnter={() => point(zone.id)}
      onMouseLeave={() => point(null)}
    >
      <Stack gap="xs">
        <Group justify="space-between" wrap="nowrap" gap="xs">
          <Group gap={6} wrap="nowrap" miw={0}>
            <IconBolt size={18} className="zone-alert-mark" aria-hidden />
            <Text fw={600} truncate title={zone.name || undefined}>
              {zone.name || t("zones.unnamed")}
            </Text>
          </Group>
          <Tooltip label={t("zones.alert.find")}>
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label={t("zones.alert.find")}
              onClick={() =>
                useApp.setState((before) => ({ lookAt: { at: middleOf(zone.cells, battle.map.grid), seq: Math.min(before.lookAt?.seq ?? 0, 0) - 1 } }))
              }
            >
              <IconCurrentLocation size={18} />
            </ActionIcon>
          </Tooltip>
        </Group>
        <Group gap="xs" wrap="nowrap" align="center">
          <Avatar.Group spacing="xs">
            {entered.slice(0, 4).map(({ member }) => (
              <CombatantAvatar key={member.id} c={member} size={30} />
            ))}
          </Avatar.Group>
          <Text size="sm" style={{ overflowWrap: "anywhere" }} lineClamp={3}>
            {t("zones.alert.entered", { names: entered.map(({ member }) => member.name).join(", ") })}
          </Text>
        </Group>
        {zone.note && (
          <Group gap={6} wrap="nowrap" align="flex-start" className="zone-alert-note">
            <IconLock size={14} style={{ flex: "none", marginTop: 3 }} aria-label={t("zones.note")} />
            <Text size="sm" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              {zone.note}
            </Text>
          </Group>
        )}
        {creatures.length > 0 && (
          <Button
            variant="default"
            justify="flex-start"
            disabled={busy || hidden.length === 0}
            leftSection={hidden.length === 0 ? <IconCheck size={16} /> : <IconEye size={16} />}
            onClick={() => void run(null, act("group:hidden", { ids: hidden.map(({ id }) => id), hidden: false }))}
          >
            {hidden.length === 0
              ? t("zones.alert.revealed")
              : hidden.length <= NAMES_ON_BUTTON
                ? t("zones.alert.reveal", { names: hidden.map(({ name }) => name).join(", ") })
                : t("zones.alert.revealMany", { n: hidden.length })}
          </Button>
        )}
        {sound && deedButton("sound", <IconPlayerPlay size={16} />, t("zones.alert.play", { name: soundName(sound) }), () => fireSfx(sound))}
        {zone.show && deedButton("show", <IconPresentation size={16} />, t("zones.alert.show"), () => act("zone:show", { id: alert.id }))}
        {zone.sendTo &&
          deedButton("target", <IconMapPinShare size={16} />, t("zones.alert.send"), () => act("zone:send", { id: alert.id, to: "target" }), !onMap)}
        {wentPast && deedButton("entrance", <IconArrowBackUp size={16} />, t("zones.alert.stop"), () => act("zone:send", { id: alert.id, to: "entrance" }))}
        <Group gap="xs" grow>
          {zone.spent && (
            <Button variant="subtle" color="gray" onClick={() => void act("zone:arm", { id: zone.id, armed: true })}>
              {t("zones.rearm")}
            </Button>
          )}
          <Button onClick={() => void act("zone:dismiss", { id: alert.id })}>{t("zones.alert.dismiss")}</Button>
        </Group>
      </Stack>
    </Paper>
  );
}
