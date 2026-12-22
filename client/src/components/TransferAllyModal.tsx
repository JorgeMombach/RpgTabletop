import { Button, Group, Modal, Select, Stack, Text } from "@mantine/core";
import type { ClientState, Combatant } from "@rpg/shared";
import { useState } from "react";
import { act } from "../actions";
import { useT } from "../i18n";

/**
 * Mestre: passa o personagem para outro jogador conectado (B-64), com ficha, conjurados e efeitos dele. Quem já tem
 * personagem aparece desligado (um por jogador); o servidor confere tudo de novo.
 */
export function TransferAllyModal({ state, c, opened, onClose }: { state: ClientState; c: Combatant; opened: boolean; onClose: () => void }) {
  const t = useT();
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const withCharacter = new Set(state.allies.filter((ally) => !ally.summonerId && ally.ownerId).map((ally) => ally.ownerId));
  const candidates = state.players.filter((player) => player.role === "player" && player.connected && player.id !== c.ownerId);
  const options = candidates.map((player) => ({
    value: player.id,
    label: withCharacter.has(player.id) ? t("transfer.hasCharacter", { name: player.name }) : player.name,
    disabled: withCharacter.has(player.id),
  }));
  const owner = state.players.find((player) => player.id === c.ownerId);

  function close() {
    setPlayerId(null);
    onClose();
  }

  async function submit() {
    if (!playerId) return;
    setBusy(true);
    const result = await act("ally:transfer", { id: c.id, playerId });
    setBusy(false);
    if (result.ok) close();
  }

  return (
    <Modal opened={opened} onClose={close} title={t("transfer.title", { name: c.name })} size="sm">
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          {owner ? t("transfer.hint", { name: owner.name }) : t("transfer.hintNoOwner")}
        </Text>
        <Select
          label={t("transfer.to")}
          placeholder={candidates.length > 0 ? t("transfer.choose") : t("transfer.none")}
          data={options}
          value={playerId}
          onChange={setPlayerId}
          disabled={candidates.length === 0}
          allowDeselect={false}
          comboboxProps={{ withinPortal: true }}
        />
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={close}>
            {t("common.cancel")}
          </Button>
          <Button disabled={!playerId} loading={busy} onClick={() => void submit()}>
            {t("transfer.submit")}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
