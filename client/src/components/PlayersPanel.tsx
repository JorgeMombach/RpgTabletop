import { ActionIcon, Badge, Box, Button, Group, Stack, Text, Tooltip } from "@mantine/core";
import { IconDeviceTv, IconEye, IconUserMinus, IconUserPlus } from "@tabler/icons-react";
import type { ClientState, PublicPlayer } from "@rpg/shared";
import { act } from "../actions";
import { confirmAction } from "../confirm";
import { playerLabel } from "../format";
import { useT } from "../i18n";
import { openGameMenu } from "../gameMenu";
import { Panel } from "./Panel";
import { useApp } from "../store";
import { viewAs } from "../viewAs";

export function PlayersPanel({ state }: { state: ClientState }) {
  const t = useT();
  const online = state.players.filter((p) => p.role === "player" && p.connected).length;
  const gm = state.self.role === "gm";
  const viewingId = useApp((s) => s.viewAsId);

  async function remove(player: PublicPlayer) {
    const character = state.allies.find((ally) => ally.ownerId === player.id && !ally.summonerId);
    const ok = await confirmAction({
      title: t("players.removeTitle", { name: player.name }),
      message: character ? t("players.removeTextCharacter", { character: character.name, name: player.name }) : t("players.removeText"),
      confirmLabel: t("players.removeConfirm"),
      danger: true,
    });
    if (ok) void act("player:remove", { id: player.id });
  }

  return (
    <Panel
      title={t("players.title")}
      anchor="players"
      aside={
        <Group gap="xs" wrap="nowrap">
          <Text size="xs" c="dimmed">
            {t("players.count", { n: online, max: state.maxPlayers })}
          </Text>
          {gm && state.host && (
            <Button size="compact-xs" variant="default" leftSection={<IconUserPlus size={14} />} onClick={() => openGameMenu("invite")}>
              {t("players.invite")}
            </Button>
          )}
        </Group>
      }
    >
      <Stack gap={6}>
        {state.players.map((p) => (
          <Group key={p.id} gap="sm" wrap="nowrap">
            <Box
              w={8}
              h={8}
              bg={p.connected ? "copper.4" : "dark.3"}
              style={{ borderRadius: "50%", flex: "none" }}
              aria-label={p.connected ? "online" : "offline"}
            />
            <Text size="sm" c={p.connected ? undefined : "dimmed"} truncate title={playerLabel(state, p.id)} style={{ flex: 1, minWidth: 0 }}>
              {playerLabel(state, p.id)}
              {p.id === state.self.id && (
                <Text span size="xs" c="dimmed">
                  {" "}
                  {t("players.you")}
                </Text>
              )}
            </Text>
            {gm && p.role === "player" && (
              <Tooltip label={t("viewAs.tip", { name: p.name })}>
                <ActionIcon
                  variant={viewingId === p.id ? "filled" : "subtle"}
                  color={viewingId === p.id ? undefined : "gray"}
                  size="sm"
                  aria-label={t("viewAs.tip", { name: p.name })}
                  aria-pressed={viewingId === p.id}
                  onClick={() => viewAs(viewingId === p.id ? null : p.id)}
                >
                  <IconEye size={14} />
                </ActionIcon>
              </Tooltip>
            )}
            {!p.connected && (
              <Text size="xs" c="dimmed">
                offline
              </Text>
            )}
            {gm && !p.connected && p.role === "player" && (
              <Tooltip label={t("players.remove", { name: p.name })}>
                <ActionIcon variant="subtle" color="red" size="sm" aria-label={t("players.remove", { name: p.name })} onClick={() => void remove(p)}>
                  <IconUserMinus size={14} />
                </ActionIcon>
              </Tooltip>
            )}
            {p.role === "gm" && (
              <Badge size="xs" variant="light">
                {t("common.gm")}
              </Badge>
            )}
          </Group>
        ))}
        {state.screens > 0 && (
          <Group gap="sm" wrap="nowrap" title={t("players.screensTip")}>
            <Box w={8} h={8} bg="copper.4" style={{ borderRadius: "50%", flex: "none" }} aria-hidden />
            <Text size="sm" style={{ flex: 1, minWidth: 0 }}>
              {state.screens === 1 ? t("players.screen") : t("players.screens", { n: state.screens })}
            </Text>
            <IconDeviceTv size={16} color="var(--mantine-color-dimmed)" style={{ flex: "none" }} />
          </Group>
        )}
      </Stack>
    </Panel>
  );
}
