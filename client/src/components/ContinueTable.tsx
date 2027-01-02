import { Button, Divider, Group, Modal, Stack, Text } from "@mantine/core";
import { IconDeviceFloppy, IconPlayerPlay } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { useLang, useT } from "../i18n";
import type { TableCopy } from "../sessionFile";
import { continueFrom, followAutosave, offerToContinue, useTableCopies } from "../tableCopies";
import { EmptyState } from "./EmptyState";

/** Continuar de um salvamento automático (B-73): ao abrir o app, como num jogo, ou pelo painel *Sessão*. */
export function ContinueTable() {
  const t = useT();
  const lang = useLang((language) => language.lang);
  const { window: place, copies } = useTableCopies();
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    followAutosave();
    void offerToContinue();
  }, []);

  async function open(copy: TableCopy) {
    setOpening(copy.name);
    await continueFrom(copy);
    setOpening(null);
  }

  const close = () => useTableCopies.setState({ window: "closed" });
  const when = (copy: TableCopy) =>
    new Date(copy.savedAt).toLocaleString(lang, { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const [latest, ...others] = copies;
  return (
    <Modal opened={place !== "closed"} onClose={close} title={t(place === "start" ? "copies.startTitle" : "copies.title")} closeOnClickOutside={!opening}>
      {latest ? (
        <Stack gap="md">
          <Group justify="space-between" wrap="nowrap" gap="md" className="table-copy latest">
            <CopyText copy={latest} when={when(latest)} />
            <Button
              loading={opening === latest.name}
              disabled={!!opening}
              leftSection={<IconPlayerPlay size={14} />}
              onClick={() => void open(latest)}
              style={{ flex: "none" }}
            >
              {t("copies.continue")}
            </Button>
          </Group>
          {others.length > 0 && (
            <>
              <Divider label={t("copies.others")} labelPosition="left" />
              <Stack gap="xs" mah={240} style={{ overflowY: "auto" }}>
                {others.map((copy) => (
                  <Group key={copy.name} justify="space-between" wrap="nowrap" gap="md" className="table-copy">
                    <CopyText copy={copy} when={when(copy)} />
                    <Button
                      size="compact-sm"
                      variant="default"
                      loading={opening === copy.name}
                      disabled={!!opening}
                      aria-label={`${t("copies.open")}: ${when(copy)}`}
                      onClick={() => void open(copy)}
                      style={{ flex: "none" }}
                    >
                      {t("copies.open")}
                    </Button>
                  </Group>
                ))}
              </Stack>
            </>
          )}
          <Group justify="space-between" wrap="nowrap" gap="md">
            <Text size="xs" c="dimmed">
              {t(place === "start" ? "copies.startHint" : "copies.hint")}
            </Text>
            <Button variant="default" disabled={!!opening} onClick={close} style={{ flex: "none" }}>
              {t(place === "start" ? "copies.newTable" : "common.close")}
            </Button>
          </Group>
        </Stack>
      ) : (
        <EmptyState icon={IconDeviceFloppy} text={t("copies.none")} />
      )}
    </Modal>
  );
}

function CopyText({ copy, when }: { copy: TableCopy; when: string }) {
  const t = useT();
  const characters = copy.characters.length > 0 ? copy.characters.join(", ") : t("copies.noCharacters");
  // Sem cena, o resumo se perdeu: só a data é certa.
  const details = copy.scene && `${copy.scene} · ${characters}`;
  return (
    <Stack gap={2} style={{ minWidth: 0 }}>
      <Text size="sm" fw={600}>
        {when}
      </Text>
      {details && (
        <Text size="xs" c="dimmed" truncate title={details}>
          {details}
        </Text>
      )}
    </Stack>
  );
}
