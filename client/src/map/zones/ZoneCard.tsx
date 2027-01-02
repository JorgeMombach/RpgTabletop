import {
  ActionIcon,
  Badge,
  Button,
  CloseButton,
  Collapse,
  FileButton,
  Group,
  Image,
  MultiSelect,
  Paper,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
  Tooltip,
} from "@mantine/core";
import { IconBolt, IconChevronDown, IconChevronRight, IconLock, IconMapPinShare, IconPhoto, IconShape, IconTrash, IconX } from "@tabler/icons-react";
import { LIMITS, type ClientState, type TriggerZoneView } from "@rpg/shared";
import { useEffect, useRef, useState } from "react";
import { act } from "../../actions";
import { sfxOptions, soundOfKey, soundKey } from "../../components/SoundPanel";
import { escapesMap } from "../../components/Shortcuts";
import { useTypedTexts } from "../../components/useTypedTexts";
import { useT } from "../../i18n";
import { zoneImageFromFile } from "../../images";
import { toast } from "../../notify";
import { spendEscape } from "../../menuEscape";
import { useApp } from "../../store";
import { useKitTool } from "../kits/kitTool";
import { useMarkers } from "../SceneMarkers";
import type { MapView } from "../viewTracker";
import { removeZone, setZoneImage, updateZone, zoneImageSent } from "../mapHistory";
import { boxOfZone } from "./cardSide";
import { useCardSide } from "./useCardSide";
import { revealWith } from "./zoneCells";
import { aimZone, closeZoneStep, drawZone, escapeZone, pickZone, setZoneShape, useZoneTool, type ZoneShape } from "./zoneTool";

interface ZonePanelsProps {
  state: ClientState;
  compact: boolean;
  /** Muda quando o mapa se enquadra. */
  fits: number;
  viewNow: () => MapView;
}

/** As zonas com gatilho fora do palco (só do mestre): a placa do modo de desenhar e o cartão da escolhida. */
export function ZonePanels({ state, compact, fits, viewNow }: ZonePanelsProps) {
  const { step, pickedId, fresh } = useZoneTool();
  const placing = useApp((s) => !!s.placing || s.gathering);
  const tool = useApp((s) => s.tool);
  const otherKit = useKitTool((kit) => kit.step !== null);
  const zone = state.battle.zones.find(({ id }) => id === pickedId);
  const open = step !== null || zone !== undefined;
  // Esc desiste do mais recente, venha de onde vier; o token escolhido fica para o Esc seguinte.
  useEffect(() => {
    if (!open) return;
    const esc = (event: KeyboardEvent) => {
      if (!escapesMap(event)) return;
      spendEscape(event);
      escapeZone();
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [open]);
  // Outra ferramenta, ou outra coisa esperando o clique, larga o modo.
  useEffect(() => {
    if (step && (tool !== "move" || placing)) closeZoneStep();
  }, [step, tool, placing]);
  // Um cartão por vez no canto: o marcador ou o conjunto que abriu fica no lugar deste.
  const otherOpen = useMarkers((markers) => markers.pickedId !== null) || otherKit;
  useEffect(() => {
    if (!otherOpen) return;
    closeZoneStep();
    pickZone(null);
  }, [otherOpen]);
  // A zona é desta cena; sair dela fecha tudo.
  useEffect(
    () => () => {
      closeZoneStep();
      pickZone(null);
    },
    [state.sceneId],
  );
  return (
    <>
      {step && <ZoneHint compact={compact} />}
      {zone && <ZoneCard key={zone.id} state={state} zone={zone} fresh={fresh} compact={compact} fits={fits} viewNow={viewNow} />}
    </>
  );
}

function ZoneHint({ compact }: { compact: boolean }) {
  const t = useT();
  const step = useZoneTool((tool) => tool.step);
  if (!step) return null;
  const drawing = step.kind === "draw";
  const editing = drawing && step.zoneId !== null;
  return (
    <Paper className="map-hint top" px="md" py="sm" shadow="md">
      <Text size="sm" c="bronze.4" ta="center">
        {t(!drawing ? "zones.pickTarget" : `zones.hint.${step.shape}`)} {!compact && t("kits.esc")}
      </Text>
      <Group justify="center" mt={6} gap="xs">
        {drawing && (
          <SegmentedControl
            size="xs"
            aria-label={t("zones.shape")}
            value={step.shape}
            onChange={(shape) => setZoneShape(shape as ZoneShape)}
            data={[
              { value: "rect", label: t("zones.shape.rect") },
              { value: "brush", label: t("zones.shape.brush") },
              ...(editing ? [{ value: "erase", label: t("zones.shape.erase") }] : []),
            ]}
          />
        )}
        <Button size="compact-sm" variant={editing ? "filled" : "default"} onClick={closeZoneStep}>
          {t(editing ? "zones.done" : "place.cancel")}
        </Button>
      </Group>
    </Paper>
  );
}

interface ZoneCardProps {
  state: ClientState;
  zone: TriggerZoneView;
  fresh: boolean;
  compact: boolean;
  fits: number;
  viewNow: () => MapView;
}

function ZoneCard({ state, zone, fresh, compact, fits, viewNow }: ZoneCardProps) {
  const t = useT();
  const card = useRef<HTMLDivElement>(null);
  const side = useCardSide(card, "right", {
    moment: `${zone.id} ${fits}`,
    enabled: !compact,
    others: ".zone-alerts",
    zones: () => [boxOfZone(zone.cells, state.battle.map, viewNow())],
  });
  const groupIds = useApp((s) => s.groupIds);
  const selectedId = useApp((s) => s.selectedId);
  const nameInput = useRef<HTMLInputElement>(null);
  const { written, write, send, forget } = useTypedTexts(
    { name: zone.name, note: zone.note ?? "", title: zone.show?.title ?? "", text: zone.show?.text ?? "" },
    ({ name, note, title, text }, session) =>
      void updateZone(
        zone.id,
        (before) => ({
          ...(name !== undefined && { name }),
          ...(note !== undefined && { note }),
          ...((title !== undefined || text !== undefined) && {
            show: { ...before.show, ...(title !== undefined && { title }), ...(text !== undefined && { text }) },
          }),
        }),
        session,
      ),
  );
  const [showOpen, setShowOpen] = useState(zone.show !== undefined);
  useEffect(() => {
    if (fresh) nameInput.current?.focus();
  }, [fresh]);
  const change = (changes: Partial<TriggerZoneView>) => {
    send();
    void updateZone(zone.id, () => changes);
  };

  // Só quem está oculto se revela; o já escolhido continua na lista, mesmo que já esteja à vista.
  const creatures = [...state.battle.mobs, ...state.battle.npcs];
  const chosen = zone.reveal ?? [];
  const revealable = creatures.filter(({ id, hidden }) => hidden || chosen.includes(id));
  const present = chosen.filter((id) => revealable.some((creature) => creature.id === id));
  const hiddenIds = creatures.filter(({ hidden }) => hidden).map(({ id }) => id);
  const picked = groupIds.length > 0 ? groupIds : selectedId ? [selectedId] : [];
  const addReveal = (more: string[]) => {
    const reveal = revealWith(present, more, LIMITS.zoneReveal);
    change({ reveal });
    const left = more.filter((id) => !reveal.includes(id)).length;
    if (left > 0) toast({ kind: "info", text: t("zones.revealLimit", { n: LIMITS.zoneReveal, left }) });
  };
  const revealShortcuts = [
    { label: t("zones.revealHidden"), ids: hiddenIds },
    { label: t("zones.revealPicked"), ids: hiddenIds.filter((id) => picked.includes(id)) },
  ];
  const files = state.soundLibrary ?? [];

  return (
    <Paper
      ref={card}
      p="sm"
      shadow="lg"
      radius="md"
      withBorder
      component="section"
      aria-label={t("zones.title")}
      className={`marker-card zone-card ${compact ? "compact" : ""} ${side === "left" ? "at-left" : ""}`}
    >
      <Stack gap="sm">
        <Group justify="space-between" wrap="nowrap" gap="xs">
          <Text fw={600}>{t("zones.title")}</Text>
          <CloseButton size={compact ? "lg" : undefined} aria-label={t("common.close")} onClick={() => pickZone(null)} />
        </Group>
        <Group justify="space-between" wrap="nowrap" gap="xs" mih={26}>
          <Badge variant="light" color={zone.spent ? "gray" : "bronze"} leftSection={<IconBolt size={12} />} tt="none">
            {t(zone.spent ? "zones.spent" : "zones.armed")}
          </Badge>
          {zone.spent && (
            <Button size="compact-sm" onClick={() => void act("zone:arm", { id: zone.id, armed: true })}>
              {t("zones.rearm")}
            </Button>
          )}
        </Group>
        <TextInput
          ref={nameInput}
          label={t("worldMap.name")}
          placeholder={t("zones.unnamed")}
          value={written.name}
          maxLength={LIMITS.zoneName}
          onChange={(event) => write({ name: event.currentTarget.value })}
          onBlur={send}
          onKeyDown={(event) => event.key === "Enter" && pickZone(null)}
        />
        <Textarea
          label={
            <Group gap={4} component="span" display="inline-flex">
              <IconLock size={14} aria-hidden />
              {t("zones.note")}
            </Group>
          }
          placeholder={t("zones.noteHint")}
          autosize
          minRows={2}
          maxRows={5}
          value={written.note}
          maxLength={LIMITS.zoneNote}
          onChange={(event) => write({ note: event.currentTarget.value })}
          onBlur={send}
        />
        <Switch
          label={t("zones.always")}
          description={t("zones.alwaysHint")}
          checked={zone.always === true}
          onChange={(event) => change({ always: event.currentTarget.checked ? true : undefined })}
        />
        <Text size="sm" fw={600} c="bronze.4">
          {t("zones.offers")}
        </Text>
        <div>
          <MultiSelect
            label={t("zones.reveal")}
            placeholder={chosen.length === 0 ? t("zones.none") : undefined}
            description={revealable.length === 0 ? t("zones.revealEmpty") : undefined}
            disabled={revealable.length === 0}
            data={revealable.map(({ id, name }) => ({ value: id, label: name }))}
            value={present}
            maxValues={LIMITS.zoneReveal}
            onChange={(reveal) => change({ reveal })}
            comboboxProps={{ withinPortal: true }}
          />
          {revealable.length > 0 && (
            <Group gap={6} mt={6}>
              {revealShortcuts.map(({ label, ids }) => (
                <Button key={label} variant="default" size="compact-sm" disabled={ids.every((id) => present.includes(id))} onClick={() => addReveal(ids)}>
                  {label}
                </Button>
              ))}
            </Group>
          )}
        </div>
        <Select
          label={t("zones.sound")}
          placeholder={t("zones.none")}
          clearable
          searchable
          data={sfxOptions(files, zone.sound)}
          value={zone.sound ? soundKey(zone.sound) : null}
          onChange={(key) => change({ sound: key ? soundOfKey(key) : undefined })}
          comboboxProps={{ withinPortal: true }}
        />
        <div>
          <Text size="sm" fw={500} mb={4}>
            {t("zones.sendTo")}
          </Text>
          <Group gap="xs" wrap="nowrap">
            <Button variant="default" leftSection={<IconMapPinShare size={14} />} style={{ flex: 1 }} onClick={() => aimZone(zone.id)}>
              {t(zone.sendTo ? "zones.sendToChange" : "zones.sendToPick")}
            </Button>
            {zone.sendTo && (
              <Tooltip label={t("zones.sendToNone")}>
                <ActionIcon variant="default" size="lg" aria-label={t("zones.sendToNone")} onClick={() => change({ sendTo: undefined })}>
                  <IconX size={16} />
                </ActionIcon>
              </Tooltip>
            )}
          </Group>
        </div>
        <div>
          <Button
            variant="subtle"
            color="gray"
            size="compact-sm"
            aria-expanded={showOpen}
            leftSection={showOpen ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
            onClick={() => setShowOpen(!showOpen)}
          >
            {t("zones.show")}
          </Button>
          <Collapse expanded={showOpen}>
            <Stack gap="xs" pt="xs">
              <TextInput
                label={t("handout.titleLabel")}
                value={written.title}
                maxLength={LIMITS.handoutTitle}
                onChange={(event) => write({ title: event.currentTarget.value })}
                onBlur={send}
              />
              <Textarea
                label={t("handout.text")}
                placeholder={t("zones.textHint")}
                autosize
                minRows={2}
                maxRows={6}
                value={written.text}
                maxLength={LIMITS.handoutText}
                onChange={(event) => write({ text: event.currentTarget.value })}
                onBlur={send}
              />
              <ZoneImage zone={zone} beforeChange={send} />
            </Stack>
          </Collapse>
        </div>
        <Group gap="xs" grow>
          <Button variant="default" leftSection={<IconShape size={14} />} onClick={() => drawZone(zone.id)}>
            {t("zones.cells")}
          </Button>
          <Button
            variant="default"
            color="red"
            leftSection={<IconTrash size={14} />}
            onClick={() => {
              forget();
              void removeZone(zone);
              pickZone(null);
            }}
          >
            {t("worldMap.delete")}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}

/** A imagem mora no servidor: a miniatura só aparece neste navegador, enquanto a página que a enviou estiver aberta. */
function ZoneImage({ zone, beforeChange }: { zone: TriggerZoneView; beforeChange: () => void }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  async function put(file: File | null) {
    if (!file) return;
    beforeChange();
    setBusy(true);
    try {
      await setZoneImage(zone.id, await zoneImageFromFile(file));
    } catch (problem) {
      toast({ kind: "error", text: problem instanceof Error ? problem.message : t("image.openFailed") });
    }
    setBusy(false);
  }
  const thumbnail = zoneImageSent(zone.id);
  return (
    <Group gap="xs" wrap="nowrap">
      {zone.show?.hasImage && thumbnail && <Image src={thumbnail} alt="" h={44} w={44} radius="sm" fit="cover" />}
      <FileButton onChange={(file) => void put(file)} accept="image/png,image/jpeg,image/webp">
        {(props) => (
          <Button {...props} variant="default" loading={busy} leftSection={<IconPhoto size={14} />} style={{ flex: 1 }}>
            {t(zone.show?.hasImage ? "zones.imageChange" : "handout.image")}
          </Button>
        )}
      </FileButton>
      {zone.show?.hasImage && (
        <Tooltip label={t("handout.removeImage")}>
          <ActionIcon
            variant="default"
            size="lg"
            aria-label={t("handout.removeImage")}
            onClick={() => {
              beforeChange();
              void setZoneImage(zone.id, null);
            }}
          >
            <IconX size={16} />
          </ActionIcon>
        </Tooltip>
      )}
    </Group>
  );
}
