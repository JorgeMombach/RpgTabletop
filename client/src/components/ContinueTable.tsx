import { Button, Divider, Group, Modal, Stack, Text } from "@mantine/core";
import { IconDeviceFloppy, IconPlayerPlay } from "@tabler/icons-react";
import { useEffect, useState, type ReactNode } from "react";
import { useLang, useT } from "../i18n";
import type { TableCopy } from "../sessionFile";
import { continueFrom, followAutosave, offerToContinue, useTableCopies } from "../tableCopies";
import { EmptyState } from "./EmptyState";

/** Ao abrir o app, como num jogo: *Continuar de onde parou?* (B-73). */
export function ContinueTable() {
  const t = useT();
  const asking = useTableCopies((saved) => saved.asking);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    followAutosave();
    void offerToContinue();
  }, []);

  const close = () => useTableCopies.setState({ asking: false });
  return (
    <Modal opened={asking} onClose={close} title={t("copies.startTitle")} closeOnClickOutside={!busy}>
      <TableCopies hint={t("copies.startHint")} onBusy={setBusy}>
        <Button variant="default" disabled={busy} onClick={close} style={{ flex: "none" }}>
          {t("copies.newTable")}
        </Button>
      </TableCopies>
    </Modal>
  );
}

/** Os salvamentos automáticos, o último em destaque: na pergunta ao abrir o app e no menu do jogo. */
export function TableCopies({ hint, onBusy, children }: { hint: string; onBusy?: (busy: boolean) => void; children?: ReactNode }) {
  const t = useT();
  const lang = useLang((language) => language.lang);
  const copies = useTableCopies((saved) => saved.copies);
  const [opening, setOpening] = useState<string | null>(null);

  async function open(copy: TableCopy) {
    setOpening(copy.name);
    onBusy?.(true);
    await continueFrom(copy);
    setOpening(null);
    onBusy?.(false);
  }

  const when = (copy: TableCopy) =>
    new Date(copy.savedAt).toLocaleString(lang, { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const [latest, ...others] = copies;
  return latest ? (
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
          {hint}
        </Text>
        {children}
      </Group>
    </Stack>
  ) : (
    <EmptyState icon={IconDeviceFloppy} text={t("copies.none")} />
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
