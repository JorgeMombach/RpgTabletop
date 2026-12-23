import { Alert, Button, Checkbox, Group, NumberInput, Stack, Tooltip } from "@mantine/core";
import { IconFlame } from "@tabler/icons-react";
import { LIMITS, type ClientState, type HazardWarning } from "@rpg/shared";
import { useState } from "react";
import { act } from "../actions";
import { allCombatants } from "../format";
import { useT } from "../i18n";
import { effectLabel } from "../labels";
import { damageText } from "./EffectsPanel";

/**
 * Avisos de efeito no chão (B-27), no painel Iniciativa: quem começou o turno dentro de um efeito com dano ou entrou nele.
 * O servidor só manda os que esta pessoa pode aplicar (mestre: todos; jogador: os dos próprios aliados).
 */
export function HazardWarnings({ state }: { state: ClientState }) {
  const hazards = state.battle.combat.hazards ?? [];
  if (hazards.length === 0) return null;
  const names = new Map(allCombatants(state).map((c) => [c.id, c.name]));
  return (
    <Stack gap={6}>
      {hazards.map((warning) => (
        <HazardCard key={warning.id} warning={warning} name={names.get(warning.combatantId) ?? "?"} />
      ))}
    </Stack>
  );
}

function HazardCard({ warning, name }: { warning: HazardWarning; name: string }) {
  const t = useT();
  const [half, setHalf] = useState(false);
  const [value, setValue] = useState<string | number>("");
  const [busy, setBusy] = useState(false);
  const effect = `${effectLabel({ name: warning.effectName, preset: warning.preset })} (${damageText(warning.damage)})`;
  const typed = value === "" ? undefined : Number(value);

  async function send(run: () => Promise<unknown>) {
    setBusy(true);
    await run();
    setBusy(false);
  }

  return (
    <Alert
      variant="light"
      color="red"
      p="xs"
      icon={<IconFlame size={16} />}
      title={t(warning.reason === "start" ? "hazard.start" : "hazard.enter", { name, effect })}
    >
      <Stack gap={6}>
        <Group gap="xs" wrap="nowrap">
          <Tooltip label={t("hazard.halfTip")}>
            <Checkbox size="xs" label={t("hazard.half")} checked={half} disabled={typed !== undefined} onChange={(e) => setHalf(e.currentTarget.checked)} />
          </Tooltip>
          <Tooltip label={t("hazard.valueTip")}>
            <NumberInput
              size="xs"
              w={72}
              placeholder={t("hazard.value")}
              aria-label={t("hazard.value")}
              min={0}
              max={LIMITS.hpMax.max * 10}
              allowDecimal={false}
              allowNegative={false}
              hideControls
              value={value}
              onChange={setValue}
            />
          </Tooltip>
        </Group>
        <Group gap="xs" wrap="wrap">
          <Button
            size="xs"
            color="red"
            style={{ flex: "1 1 auto" }}
            loading={busy}
            onClick={() => void send(() => act("hazard:apply", typed === undefined ? { id: warning.id, half } : { id: warning.id, value: typed }))}
          >
            {typed === undefined ? t("hazard.roll") : t("hazard.applyValue", { n: typed })}
          </Button>
          <Button size="xs" variant="default" disabled={busy} onClick={() => void send(() => act("hazard:dismiss", { id: warning.id }))}>
            {t("hazard.dismiss")}
          </Button>
        </Group>
      </Stack>
    </Alert>
  );
}
