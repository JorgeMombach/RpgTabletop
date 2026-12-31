import { ActionIcon, Button, Group, Paper, Select, Text, Tooltip } from "@mantine/core";
import { IconEye, IconFocusCentered, IconStairs, IconX } from "@tabler/icons-react";
import { ANY_PLAYER } from "@rpg/shared";
import { useT } from "../i18n";
import { useApp } from "../store";
import { viewAs } from "../viewAs";

/**
 * Faixa no lugar da barra do mapa enquanto o mestre vê como um jogador (Passo 11): de quem é a visão (dá para
 * trocar), enquadrar e sair. O mapa embaixo é o que o jogador recebe; mover a visão e o zoom continuam.
 */
export function ViewAsBanner({ onFit }: { onFit: () => void }) {
  const t = useT();
  // Os jogadores vêm do estado do mestre (o do "ver como" é o do jogador).
  const players = useApp((s) => s.state?.players);
  const allies = useApp((s) => s.state?.allies);
  const viewingId = useApp((s) => s.viewAsId);
  // Só com mais de um andar na cena (B-88): o dele pode não ser o que o mestre via.
  const storey = useApp(({ preview }) => preview?.storeys?.list.find(({ id }) => id === preview.storeys?.seen)?.name);
  const data = (players ?? [])
    .filter((p) => p.role === "player")
    .map((p) => {
      const char = allies?.find((a) => a.ownerId === p.id && !a.summonerId);
      return { value: p.id, label: char && char.name !== p.name ? `${p.name} (${char.name})` : p.name };
    });
  data.push({ value: ANY_PLAYER, label: t("viewAs.anyone") });

  return (
    <Paper className="map-toolbar view-as-banner" p={4} px="sm" shadow="md" radius="md">
      <Group gap="xs" wrap="nowrap">
        <IconEye size={16} color="var(--mantine-color-player-4)" style={{ flex: "none" }} />
        <Text size="sm" style={{ flex: "none" }}>
          {t("viewAs.viewing")}
        </Text>
        <Select
          size="xs"
          w={170}
          style={{ flex: "0 1 auto", minWidth: 0 }}
          data={data}
          value={viewingId}
          onChange={(v) => v && viewAs(v)}
          allowDeselect={false}
          comboboxProps={{ withinPortal: true }}
          aria-label={t("viewAs.who")}
        />
        {storey && (
          <Group gap={4} wrap="nowrap" c="dimmed" maw={160} title={t("row.storey", { storey })} style={{ flex: "0 0 auto" }}>
            <IconStairs size={14} style={{ flex: "none" }} aria-hidden />
            <Text size="sm" truncate>
              {storey}
            </Text>
          </Group>
        )}
        <Tooltip label={t("map.fit")}>
          <ActionIcon variant="subtle" color="gray" onClick={onFit} aria-label={t("map.fit")}>
            <IconFocusCentered size={16} />
          </ActionIcon>
        </Tooltip>
        <Button size="compact-sm" variant="default" leftSection={<IconX size={12} />} onClick={() => viewAs(null)} style={{ flex: "none" }}>
          {t("viewAs.exit")}
        </Button>
      </Group>
    </Paper>
  );
}
