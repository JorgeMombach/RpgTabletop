import { Alert, Button, Group, Stack, Text, Tooltip } from "@mantine/core";
import { IconMapPin, IconSwords } from "@tabler/icons-react";
import type { ClientState } from "@rpg/shared";
import { act } from "../actions";
import { joiningFight } from "../placeOffer";
import { isPlaced } from "../combatants";
import { turnLocked } from "../format";
import { useT } from "../i18n";
import { toast } from "../notify";
import { setPlacing } from "../store";
import { DieIcon } from "./DieIcon";

/**
 * Jogador que chega com o combate andando: o personagem sem iniciativa ou fora do mapa ganha uma faixa
 * no topo da ficha com o que falta (rolar a iniciativa, colocar no mapa). Some quando estiver tudo feito.
 */
export function JoinFightBanner({ state }: { state: ClientState }) {
  const t = useT();
  const pending = joiningFight(state);
  if (pending.length === 0) return null;
  const moveLocked = turnLocked(state, "moveOnTurn");

  return (
    // flex: none: na coluna (flex) a faixa encolheria até sumir.
    <Alert variant="light" color="bronze" p="xs" icon={<IconSwords size={18} />} title={t("joinFight.title")} style={{ flex: "none" }}>
      <Stack gap="xs">
        {pending.map((c) => (
          <Stack key={c.id} gap={4}>
            <Text size="xs">
              {t(c.initiative === null && !isPlaced(c) ? "joinFight.both" : c.initiative === null ? "joinFight.init" : "joinFight.map", { name: c.name })}
            </Text>
            <Group gap="xs" wrap="wrap">
              {c.initiative === null && (
                <Button size="compact-sm" leftSection={<DieIcon faces={20} size={16} />} onClick={() => void act("init:roll", { id: c.id })}>
                  {t("joinFight.rollInit")}
                </Button>
              )}
              {!isPlaced(c) && (
                <Tooltip label={t("rules.moveLocked")} disabled={!moveLocked}>
                  <Button
                    size="compact-sm"
                    variant={c.initiative === null ? "default" : "filled"}
                    leftSection={<IconMapPin size={14} />}
                    data-disabled={moveLocked || undefined}
                    onClick={() => (moveLocked ? toast({ kind: "info", text: t("rules.moveLocked") }) : setPlacing({ ids: [c.id] }))}
                  >
                    {t("selected.onMap")}
                  </Button>
                </Tooltip>
              )}
            </Group>
          </Stack>
        ))}
      </Stack>
    </Alert>
  );
}
