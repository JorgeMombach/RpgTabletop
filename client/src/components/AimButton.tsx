import { ActionIcon, Group, Text, Tooltip } from "@mantine/core";
import { IconCrosshair, IconX } from "@tabler/icons-react";
import { clearAim, toggleAiming } from "../aim";
import { allCombatants } from "../format";
import { useT } from "../i18n";
import { effectLabel } from "../labels";
import { useApp } from "../store";

/**
 * Mira do ataque (B-30): liga a mira (o próximo clique num token ou numa área do mapa marca ou desmarca) e mostra o que está na mira,
 * com o × para limpar. Os alvos valem para as rolagens seguintes de ataque e dano, até o turno passar.
 */
export function AimButton() {
  const t = useT();
  const aiming = useApp((s) => s.aiming);
  // Nomes de quem está na mira (em texto, para só renderizar de novo quando mudam).
  const namesKey = useApp((s) => {
    const present = s.state ? allCombatants(s.state) : [];
    const area = s.aimEffectId ? s.state?.battle.effects.find((effect) => effect.id === s.aimEffectId) : undefined;
    return [...s.aimIds.map((id) => present.find((c) => c.id === id)?.name ?? ""), area ? effectLabel(area) : ""].filter(Boolean).join("\n");
  });
  const names = namesKey ? namesKey.split("\n") : [];
  const label = names.length === 0 ? null : names.length === 1 ? names[0] : t("aim.targets", { n: names.length });
  return (
    <Group gap={4} wrap="nowrap" style={{ minWidth: 0 }}>
      <Tooltip label={aiming ? t("aim.onTip") : t("aim.offTip")}>
        <ActionIcon variant={aiming ? "filled" : "default"} size="input-sm" onClick={toggleAiming} aria-label={t("aim.button")} aria-pressed={aiming}>
          <IconCrosshair size={18} />
        </ActionIcon>
      </Tooltip>
      {label && (
        <>
          <Text size="xs" c="dimmed" truncate title={names.join(", ")} style={{ minWidth: 0 }}>
            {label}
          </Text>
          <Tooltip label={t("aim.clear")}>
            <ActionIcon variant="subtle" color="gray" size="sm" onClick={clearAim} aria-label={t("aim.clear")}>
              <IconX size={14} />
            </ActionIcon>
          </Tooltip>
        </>
      )}
    </Group>
  );
}
