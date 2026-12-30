import { ActionIcon, Button, Group, Paper, Text, Tooltip } from "@mantine/core";
import { IconCrosshair, IconX } from "@tabler/icons-react";
import { clearAim, countInMarkedArea, toggleAiming } from "../aim";
import { allCombatants } from "../format";
import { useT } from "../i18n";
import { effectLabel } from "../labels";
import { isMobileLayoutNow } from "../layout";
import { useApp } from "../store";
import { showMobileTab } from "./mobileTab";

/** Liga a mira; no celular, já leva ao mapa, onde se toca no alvo (B-84). */
function startAiming() {
  toggleAiming();
  const { aiming, state } = useApp.getState();
  if (aiming && isMobileLayoutNow(state?.self.role === "gm")) showMobileTab("map");
}

/** Celular: com a mira ligada, o mapa diz quem está na mira e leva aos dados. */
export function AimBar() {
  const t = useT();
  const aiming = useApp((s) => s.aiming);
  const names = useAimNames();
  if (!aiming) return null;
  return (
    <Paper className="map-hint top" px="md" py="sm" shadow="md">
      <Text size="sm" c="bronze.4" ta="center">
        {names.length > 0 ? names.join(", ") : t("aim.tap")}
      </Text>
      <Group justify="center" mt={6} gap="xs">
        <Button size="compact-sm" variant="default" onClick={clearAim}>
          {t("common.cancel")}
        </Button>
        {names.length > 0 && (
          <Button
            size="compact-sm"
            onClick={() => {
              useApp.setState({ aiming: false });
              showMobileTab("dice");
            }}
          >
            {t("dice.requestedGo")}
          </Button>
        )}
      </Group>
    </Paper>
  );
}

/** Com uma área marcada no mapa, diz que o dano vai listar quem está nela (B-97). */
export function MarkedAreaHint() {
  const t = useT();
  const inside = useApp((s) => countInMarkedArea(s.state, s.markedArea));
  if (inside === null) return null;
  return (
    <Text size="xs" c="bronze.4">
      {t("aim.markedArea", { n: inside })}
    </Text>
  );
}

/** Nomes de quem está na mira (em texto, para só renderizar de novo quando mudam). */
function useAimNames(): string[] {
  const namesKey = useApp((s) => {
    const present = s.state ? allCombatants(s.state) : [];
    const area = s.aimEffectId ? s.state?.battle.effects.find((effect) => effect.id === s.aimEffectId) : undefined;
    return [...s.aimIds.map((id) => present.find((c) => c.id === id)?.name ?? ""), area ? effectLabel(area) : ""].filter(Boolean).join("\n");
  });
  return namesKey ? namesKey.split("\n") : [];
}

/**
 * Mira do ataque (B-30): liga a mira (o próximo clique num token ou numa área do mapa marca ou desmarca) e mostra o que está na mira,
 * com o × para limpar. Os alvos valem para as rolagens seguintes de ataque e dano, até o turno passar.
 */
export function AimButton() {
  const t = useT();
  const aiming = useApp((s) => s.aiming);
  const names = useAimNames();
  const label = names.length === 0 ? null : names.length === 1 ? names[0] : t("aim.targets", { n: names.length });
  return (
    <Group gap={4} wrap="nowrap" style={{ minWidth: 0 }}>
      <Tooltip label={aiming ? t("aim.onTip") : t("aim.offTip")}>
        <ActionIcon variant={aiming ? "filled" : "default"} size="input-sm" onClick={startAiming} aria-label={t("aim.button")} aria-pressed={aiming}>
          <IconCrosshair size={18} />
        </ActionIcon>
      </Tooltip>
      {label && (
        <>
          <Text className="aim-name" size="xs" c="dimmed" truncate title={names.join(", ")} style={{ minWidth: 0 }}>
            {label}
          </Text>
          <Tooltip label={`${t("aim.clear")}: ${names.join(", ")}`} multiline maw={260}>
            <ActionIcon variant="subtle" color="gray" size="sm" onClick={clearAim} aria-label={t("aim.clear")}>
              <IconX size={14} />
            </ActionIcon>
          </Tooltip>
        </>
      )}
    </Group>
  );
}
