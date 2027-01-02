import { Alert, Button, CloseButton, Group, Paper, SegmentedControl, Select, Stack, Text, Textarea, TextInput } from "@mantine/core";
import { IconLock, IconTrash } from "@tabler/icons-react";
import { LIMITS, type SceneMarker } from "@rpg/shared";
import { useEffect, useRef } from "react";
import { act } from "../actions";
import { PinIconGrid, ReadJournal } from "../components/PinFields";
import { escapesMap } from "../components/Shortcuts";
import { useTypedTexts } from "../components/useTypedTexts";
import { useT } from "../i18n";
import { spendEscape } from "../menuEscape";
import { useApp } from "../store";
import { removeMarker, updateMarker } from "./mapHistory";
import { pickMarker, useMarkerName, useMarkers } from "./SceneMarkers";

/** Cartão do marcador escolhido (B-91): o mestre muda; o jogador lê. No celular, embaixo e na largura da tela. */
export function MarkerCard({ markers, gm, compact }: { markers: readonly SceneMarker[]; gm: boolean; compact: boolean }) {
  const t = useT();
  const nameOf = useMarkerName();
  const { pickedId, fresh } = useMarkers();
  const marker = markers.find(({ id }) => id === pickedId);
  const open = marker !== undefined;
  // Esc fecha só o cartão, venha de onde vier; o token escolhido fica para o Esc seguinte. Uma lista ou janela aberta
  // por cima (o Diário, a escolha da entrada) trata o dela antes.
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (!escapesMap(event)) return;
      spendEscape(event);
      pickMarker(null);
    };
    window.addEventListener("keydown", close, true);
    return () => window.removeEventListener("keydown", close, true);
  }, [open]);
  if (!marker) return null;
  return (
    <Paper
      key={marker.id}
      p="sm"
      shadow="lg"
      radius="md"
      withBorder
      component="section"
      aria-label={gm ? t("marker.title") : nameOf(marker)}
      className={compact ? "marker-card compact" : "marker-card"}
    >
      <Stack gap="sm">
        <Group justify="space-between" wrap="nowrap" align="flex-start" gap="xs">
          <Text fw={600} style={{ overflowWrap: "anywhere" }}>
            {gm ? t("marker.title") : nameOf(marker)}
          </Text>
          <CloseButton size={compact ? "lg" : undefined} aria-label={t("worldMap.card.close")} onClick={() => pickMarker(null)} />
        </Group>
        {gm ? (
          <EditFields marker={marker} fresh={fresh} />
        ) : (
          <>
            {marker.text && <Text style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{marker.text}</Text>}
            <ReadJournal entryId={marker.journalId} />
          </>
        )}
      </Stack>
    </Paper>
  );
}

function EditFields({ marker, fresh }: { marker: SceneMarker; fresh: boolean }) {
  const t = useT();
  const nameOf = useMarkerName();
  const journal = useApp((s) => s.journal);
  // entrada apagada depois: o marcador fica, sem a ligação
  const entry = journal.find(({ id }) => id === marker.journalId);
  const { written, write, send, forget } = useTypedTexts(
    { name: marker.name, text: marker.text, note: marker.note ?? "" },
    (changes, session) => void updateMarker(marker.id, changes, session),
  );
  const nameInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (fresh) nameInput.current?.focus();
  }, [fresh]);
  const change = (changes: Partial<SceneMarker>) => {
    send();
    void updateMarker(marker.id, changes);
  };

  return (
    <>
      <TextInput
        ref={nameInput}
        label={t("worldMap.name")}
        placeholder={nameOf({ icon: marker.icon, name: "" })}
        value={written.name}
        maxLength={LIMITS.markerName}
        onChange={(event) => write({ name: event.currentTarget.value })}
        onBlur={send}
        onKeyDown={(event) => event.key === "Enter" && pickMarker(null)}
      />
      <PinIconGrid chosen={marker.icon} onPick={(icon) => change({ icon })} />
      <Textarea
        label={t("marker.text")}
        placeholder={t("marker.textHint")}
        autosize
        minRows={2}
        maxRows={6}
        value={written.text}
        maxLength={LIMITS.markerText}
        onChange={(event) => write({ text: event.currentTarget.value })}
        onBlur={send}
      />
      <Textarea
        label={
          <Group gap={4} component="span" display="inline-flex">
            <IconLock size={14} aria-hidden />
            {t("marker.note")}
          </Group>
        }
        placeholder={t("marker.noteHint")}
        autosize
        minRows={2}
        maxRows={6}
        value={written.note}
        maxLength={LIMITS.markerNote}
        onChange={(event) => write({ note: event.currentTarget.value })}
        onBlur={send}
      />
      <Select
        label={t("worldMap.journal")}
        placeholder={t("worldMap.none")}
        clearable
        searchable
        data={journal.map(({ id, title }) => ({ value: id, label: title }))}
        value={entry?.id ?? null}
        onChange={(journalId) => change({ journalId: journalId ?? undefined })}
      />
      <ReadJournal entryId={entry?.id} />
      <div>
        <Text size="sm" fw={500} mb={4}>
          {t("worldMap.who")}
        </Text>
        <SegmentedControl
          fullWidth
          aria-label={t("worldMap.who")}
          value={marker.shared ? "all" : "me"}
          onChange={(value) => change({ shared: value === "all" ? true : undefined })}
          data={[
            { value: "me", label: t("worldMap.who.me") },
            { value: "all", label: t("worldMap.who.all") },
          ]}
        />
      </div>
      {marker.shared && entry && !entry.shared && (
        <Alert color="bronze" p="xs">
          <Text size="sm" mb={6}>
            {t("marker.entryClosed")}
          </Text>
          <Button size="xs" variant="default" onClick={() => void act("journal:share", { id: entry.id, shared: true })}>
            {t("marker.releaseEntry")}
          </Button>
        </Alert>
      )}
      <Button
        variant="default"
        color="red"
        leftSection={<IconTrash size={14} />}
        onClick={() => {
          forget();
          void removeMarker(marker);
          pickMarker(null);
        }}
      >
        {t("worldMap.delete")}
      </Button>
    </>
  );
}
