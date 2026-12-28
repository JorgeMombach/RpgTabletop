import { ActionIcon, Button, FileButton, Group, Image, Modal, MultiSelect, Stack, Text, Textarea, TextInput, Tooltip } from "@mantine/core";
import { IconPhoto, IconPresentation, IconPresentationOff, IconX } from "@tabler/icons-react";
import { LIMITS } from "@rpg/shared";
import { useState } from "react";
import { act } from "../actions";
import { playerLabel } from "../format";
import { useT } from "../i18n";
import { mapImageFromFile } from "../images";
import { toast } from "../notify";
import { dismissHandout, useApp } from "../store";
import { Panel } from "./Panel";

/** Fecha para todos, e no telão (B-98). */
const stopShowing = () => void act("handout:close", {});

/**
 * O que o mestre está mostrando para a mesa, aberto por cima da tela de cada um (inclusive do mestre).
 * Cada um fecha o seu, e o mestre tem também o *Parar de mostrar*; enquanto o mestre continuar mostrando, o botão do topo (HandoutButton) reabre.
 */
export function HandoutModal() {
  const t = useT();
  const gm = useApp((s) => s.state?.self.role === "gm");
  const handout = useApp((s) => s.handout);
  const dismissed = useApp((s) => s.handoutDismissed);
  const open = !!handout && dismissed !== handout.id;
  return (
    <Modal
      opened={open}
      onClose={() => handout && dismissHandout(handout.id)}
      title={handout?.title}
      size="lg"
      centered
      styles={{ title: { fontFamily: "var(--mantine-font-family-headings)", fontWeight: 700 } }}
    >
      {handout && (
        <Stack gap="sm">
          {handout.image && <Image src={handout.image} alt={handout.title ?? ""} radius="sm" fit="contain" mah="70vh" />}
          {handout.text && <Text style={{ whiteSpace: "pre-wrap" }}>{handout.text}</Text>}
          {gm && (
            <Group justify="flex-end">
              <Button variant="default" leftSection={<IconPresentationOff size={16} />} onClick={stopShowing}>
                {t("handout.stop")}
              </Button>
            </Group>
          )}
        </Stack>
      )}
    </Modal>
  );
}

/** Botão do topo: reabre o que o mestre está mostrando, depois de fechado. Some quando ele para de mostrar. */
export function HandoutButton({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const gm = useApp((s) => s.state?.self.role === "gm");
  const handout = useApp((s) => s.handout);
  const dismissed = useApp((s) => s.handoutDismissed);
  if (!handout || dismissed !== handout.id) return null;
  const reopen = () => dismissHandout(null);
  const reopenButton = (
    <Tooltip label={t("handout.reopenTip")}>
      {compact ? (
        <ActionIcon variant="default" size="lg" onClick={reopen} aria-label={t("handout.reopen")}>
          <IconPresentation size={18} />
        </ActionIcon>
      ) : (
        <Button variant="light" color="bronze" leftSection={<IconPresentation size={14} />} onClick={reopen}>
          {t(gm ? "handout.showingNow" : "handout.reopen")}
        </Button>
      )}
    </Tooltip>
  );
  if (!gm) return reopenButton;
  return (
    <Group gap={4} wrap="nowrap">
      {reopenButton}
      <Tooltip label={t("handout.stop")}>
        <ActionIcon variant="default" size={compact ? "lg" : undefined} onClick={stopShowing} aria-label={t("handout.stop")}>
          <IconPresentationOff size={compact ? 18 : 14} />
        </ActionIcon>
      </Tooltip>
    </Group>
  );
}

/** Painel do mestre (aba Mesa): título, texto e/ou imagem e "Mostrar para todos" (ou só para os escolhidos, B-92); "Parar de mostrar" fecha para todos. */
export function HandoutPanel() {
  const t = useT();
  const showing = useApp((s) => s.handout);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [who, setWho] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  // Em texto (id e nome de cada jogador), para só renderizar de novo quando muda.
  const playersKey = useApp((s) =>
    (s.state?.players ?? [])
      .filter((player) => player.role === "player")
      .map((player) => `${player.id}\t${s.state ? playerLabel(s.state, player.id) : player.name}`)
      .join("\n"),
  );
  const players = playersKey
    ? playersKey.split("\n").map((line) => {
        const [value, label] = line.split("\t");
        return { value, label };
      })
    : [];
  const nameOf = (id: string) => players.find((player) => player.value === id)?.label ?? "?";
  // Quem saiu da mesa com o painel aberto deixa de estar escolhido.
  const chosen = who.filter((id) => players.some((player) => player.value === id));

  async function pick(file: File | null) {
    if (!file) return;
    try {
      setImage(await mapImageFromFile(file));
    } catch (err) {
      toast({ kind: "error", text: (err as Error).message });
    }
  }

  async function show() {
    setBusy(true);
    const res = await act("handout:show", { title, text, ...(image && { image }), ...(chosen.length > 0 && { playerIds: chosen }) });
    setBusy(false);
    if (res.ok) {
      setTitle("");
      setText("");
      setImage(null);
      setWho([]);
    }
  }

  return (
    <Panel title={t("handout.title")} anchor="handout">
      {showing && (
        <Group gap="xs" wrap="nowrap" justify="space-between">
          <Text size="xs" c="bronze.4" truncate title={showing.title}>
            {t("handout.showing", { title: showing.title ?? t("handout.untitled") })}
          </Text>
          <Button size="compact-sm" variant="default" color="red" onClick={stopShowing} style={{ flex: "none" }}>
            {t("handout.stop")}
          </Button>
        </Group>
      )}
      {showing?.playerIds && (
        <Text size="xs" c="dimmed">
          {t("handout.onlyFor", { names: showing.playerIds.map(nameOf).join(", ") })}
        </Text>
      )}
      <TextInput
        label={t("handout.titleLabel")}
        placeholder={t("handout.titlePlaceholder")}
        maxLength={LIMITS.handoutTitle}
        value={title}
        onChange={(e) => setTitle(e.currentTarget.value)}
      />
      <Textarea
        label={t("handout.text")}
        placeholder={t("handout.textPlaceholder")}
        maxLength={LIMITS.handoutText}
        autosize
        minRows={2}
        maxRows={8}
        value={text}
        onChange={(e) => setText(e.currentTarget.value)}
      />
      {image ? (
        <Group gap="xs" wrap="nowrap">
          <Image src={image} alt="" h={56} w={56} radius="sm" fit="cover" />
          <Text size="xs" c="dimmed" style={{ flex: 1 }}>
            {t("handout.imageReady")}
          </Text>
          <Tooltip label={t("handout.removeImage")}>
            <ActionIcon size="sm" color="red" aria-label={t("handout.removeImage")} onClick={() => setImage(null)}>
              <IconX size={14} />
            </ActionIcon>
          </Tooltip>
        </Group>
      ) : (
        <FileButton onChange={(f) => void pick(f)} accept="image/png,image/jpeg,image/webp">
          {(props) => (
            <Button {...props} variant="default" leftSection={<IconPhoto size={14} />}>
              {t("handout.image")}
            </Button>
          )}
        </FileButton>
      )}
      {players.length > 0 && (
        <MultiSelect
          label={t("handout.who")}
          placeholder={chosen.length === 0 ? t("handout.everyone") : undefined}
          data={players}
          value={chosen}
          onChange={setWho}
          comboboxProps={{ withinPortal: true }}
        />
      )}
      <Button leftSection={<IconPresentation size={14} />} loading={busy} disabled={!title.trim() && !text.trim() && !image} onClick={() => void show()}>
        {t(chosen.length > 0 ? "handout.showChosen" : "handout.show")}
      </Button>
    </Panel>
  );
}
