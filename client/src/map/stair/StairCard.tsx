import { Button, Group, Paper, Text, Tooltip } from "@mantine/core";
import type { ClientState } from "@rpg/shared";
import { useEffect, useRef, useState } from "react";
import { turnLocked } from "../../format";
import { useT } from "../../i18n";
import { useApp } from "../../store";
import { onStairsNow, waysFrom } from "../storeys/storeyList";
import { climbStair } from "../storeys/storeyActions";
import { WAY_ICON, WAY_LABEL } from "./wayLabel";

/** Depois de subir ou descer, a escada de volta aparece no mesmo lugar: o segundo toque de um toque duplo não volta. */
const SETTLE_MS = 800;

/** Jogador (B-88): com o personagem numa escada que o mestre liberou, o botão de subir ou descer, embaixo no mapa. */
export function StairCard({ state }: { state: ClientState }) {
  const t = useT();
  const selectedId = useApp((app) => app.selectedId);
  const [busy, setBusy] = useState(false);
  const settling = useRef(0);
  useEffect(() => () => window.clearTimeout(settling.current), []);
  const standing = onStairsNow(state, selectedId);
  if (!standing) return null;
  const locked = turnLocked(state, "moveOnTurn");

  async function go(stairId: string, combatantId: string) {
    setBusy(true);
    await climbStair(stairId, combatantId);
    settling.current = window.setTimeout(() => setBusy(false), SETTLE_MS);
  }

  return (
    <Paper className="map-hint stair-card" px="md" py="sm" shadow="md">
      <Text size="sm" c="bronze.4" ta="center">
        {t("stair.standing", { name: standing.name })}
      </Text>
      <Group justify="center" mt={6} gap="xs">
        {waysFrom(state, standing).map(({ id, up, name }) => {
          const Icon = WAY_ICON[up ? "up" : "down"];
          return (
            <Tooltip key={id} label={t("rules.moveLocked")} disabled={!locked}>
              <Button leftSection={<Icon size={16} />} data-disabled={locked || undefined} disabled={busy} onClick={() => !locked && void go(id, standing.id)}>
                {t(WAY_LABEL[up ? "up" : "down"], { storey: name })}
              </Button>
            </Tooltip>
          );
        })}
      </Group>
      {locked && (
        <Text size="xs" c="dimmed" ta="center" mt={6}>
          {t("rules.moveLocked")}
        </Text>
      )}
    </Paper>
  );
}
