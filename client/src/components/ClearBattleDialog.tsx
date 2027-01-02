import { Button, Checkbox, Group, List, Modal, SimpleGrid, Stack, Text } from "@mantine/core";
import { useState } from "react";
import { create } from "zustand";
import { act } from "../actions";
import { toast } from "../notify";
import { select, setTool, useApp } from "../store";
import { useT } from "../i18n";
import { SceneLossItems } from "./SceneLosses";

const useClearBattle = create<{ open: boolean }>(() => ({ open: false }));
/** Abre a confirmação: da *Iniciativa* e da busca Ctrl+K. */
export const openClearBattle = () => useClearBattle.setState({ open: true });
const onClose = () => useClearBattle.setState({ open: false });

/** Confirmação do "Limpar campo de batalha" (SPEC F7). Montada uma vez, com as janelas da mesa. */
export function ClearBattleDialog() {
  const t = useT();
  const open = useClearBattle((dialog) => dialog.open);
  const otherStoreys = useApp(({ state }) => (state?.storeys?.list.length ?? 1) - 1);
  const [keepTemplates, setKeepTemplates] = useState(true);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    const res = await act("battle:clear", { keepTemplates });
    setBusy(false);
    if (!res.ok) return;
    select(null);
    setTool("move");
    onClose();
    toast({ kind: "info", text: t("clear.done") });
  }

  return (
    <Modal opened={open} onClose={onClose} title={t("clear.title")} size="md">
      <Stack gap="md">
        <SimpleGrid cols={2} spacing="md">
          <div>
            <Text size="xs" fw={600} tt="uppercase" c="dimmed" mb={4}>
              {t("clear.goes")}
            </Text>
            <List size="sm" spacing={2}>
              <SceneLossItems />
              {otherStoreys > 0 && <List.Item>{otherStoreys === 1 ? t("clear.otherStorey") : t("clear.otherStoreys", { n: otherStoreys })}</List.Item>}
              <List.Item>{t("clear.summons")}</List.Item>
              <List.Item>{t("clear.initiative")}</List.Item>
            </List>
          </div>
          <div>
            <Text size="xs" fw={600} tt="uppercase" c="dimmed" mb={4}>
              {t("clear.stays")}
            </Text>
            <List size="sm" spacing={2}>
              <List.Item>{t("clear.players")}</List.Item>
              <List.Item>{t("clear.characters")}</List.Item>
              <List.Item>{t("clear.grid")}</List.Item>
              <List.Item>{t("clear.log")}</List.Item>
              <List.Item>{t("clear.campaign")}</List.Item>
            </List>
          </div>
        </SimpleGrid>
        <Checkbox size="sm" checked={keepTemplates} onChange={(e) => setKeepTemplates(e.currentTarget.checked)} label={t("clear.keepTemplates")} />
        <Text size="sm" fw={600}>
          {t("loss.noUndo")}
        </Text>
        <Group justify="flex-end" gap="sm">
          <Button size="sm" variant="default" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button size="sm" color="red" loading={busy} onClick={confirm}>
            {t("top.clearField")}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
