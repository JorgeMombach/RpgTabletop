import { Button, Group, NumberInput, Stack, Switch, Text, TextInput } from "@mantine/core";
import { IconMoon, IconPlus, IconRoute } from "@tabler/icons-react";
import { LIMITS, type GameClock } from "@rpg/shared";
import { useState } from "react";
import { act } from "../actions";
import { useT } from "../i18n";
import { Panel } from "./Panel";

export const clockTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** "14:30" → minutos; inválido → null. */
function parseTime(raw: string): number | null {
  const m = /^(\d{1,2})(?::(\d{2}))?$/.exec(raw.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

/**
 * Mestre (Passo 15): calendário e hora do jogo; descanso e viagem avançam o relógio. Relógio único (B-32): é a mesma hora
 * do relógio do céu e da luz de todas as cenas, sempre existe; o interruptor só decide se o topo da mesa a mostra.
 */
export function ClockPanel({ clock }: { clock: GameClock }) {
  const t = useT();
  const set = (next: GameClock) => void act("clock:set", { clock: next });
  const advance = (minutes: number) => void act("clock:advance", { minutes });
  const [hours, setHours] = useState<number | string>(4);
  const [editing, setEditing] = useState(false);
  const [day, setDay] = useState<number | string>(clock.day);
  const [time, setTime] = useState(clockTime(clock.minutes));
  const parsed = parseTime(time);

  return (
    <Panel title={t("clock.title")} anchor="clock">
      <Stack gap="xs">
        <Group justify="space-between" wrap="nowrap">
          <Text ff="heading" fz={20} c="bronze.4" fw={700}>
            {t("clock.now", { day: clock.day, time: clockTime(clock.minutes) })}
          </Text>
          <Button
            size="compact-sm"
            variant="subtle"
            onClick={() => {
              // Abrindo, os campos partem da hora de agora (o relógio do céu pode tê-la mudado).
              if (!editing) {
                setDay(clock.day);
                setTime(clockTime(clock.minutes));
              }
              setEditing((open) => !open);
            }}
          >
            {t(editing ? "common.close" : "clock.adjust")}
          </Button>
        </Group>
        {editing && (
          <Group gap="xs" align="flex-end" wrap="nowrap">
            <NumberInput w={90} label={t("clock.day")} min={1} max={LIMITS.clockDay} allowDecimal={false} allowNegative={false} value={day} onChange={setDay} />
            <TextInput
              w={90}
              label={t("clock.time")}
              placeholder="14:30"
              value={time}
              onChange={(e) => setTime(e.currentTarget.value)}
              error={parsed === null}
            />
            <Button
              variant="default"
              disabled={parsed === null || !Number(day)}
              onClick={() => {
                if (parsed !== null) set({ day: Number(day), minutes: parsed, shown: clock.shown });
                setEditing(false);
              }}
            >
              {t("common.apply")}
            </Button>
          </Group>
        )}
        <Group gap={6}>
          <Button size="compact-sm" variant="default" leftSection={<IconPlus size={14} />} onClick={() => advance(60)}>
            {t("clock.plusHour")}
          </Button>
          {/* Só passa a hora: o descanso das fichas fica nos aliados e na ficha (B-32). */}
          <Button size="compact-sm" variant="default" leftSection={<IconMoon size={14} />} onClick={() => advance(8 * 60)}>
            {t("clock.plus8Hours")}
          </Button>
        </Group>
        <Group gap="xs" align="flex-end" wrap="nowrap">
          <NumberInput
            w={90}
            label={t("clock.travelHours")}
            min={1}
            max={LIMITS.clockAdvance / 60}
            allowDecimal={false}
            allowNegative={false}
            value={hours}
            onChange={setHours}
          />
          <Button variant="default" leftSection={<IconRoute size={14} />} disabled={!Number(hours)} onClick={() => advance(Number(hours) * 60)}>
            {t("clock.travel")}
          </Button>
        </Group>
        <Switch
          label={t("clock.shown")}
          description={t("clock.shownHint")}
          checked={clock.shown}
          onChange={(e) => set({ ...clock, shown: e.currentTarget.checked })}
        />
      </Stack>
    </Panel>
  );
}
