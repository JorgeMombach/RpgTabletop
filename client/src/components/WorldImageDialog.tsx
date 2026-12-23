import { Button, Center, Group, Loader, Modal, Stack, Text } from "@mantine/core";
import { FULL_WORLD, moveToSize, type WorldEntry, type WorldPicture } from "@rpg/shared";
import { useMemo, useState } from "react";
import { Layer } from "react-konva";
import { act } from "../actions";
import { useT } from "../i18n";
import { usePreparedWorld } from "../map/world/worldClient";
import { WorldPins } from "../map/world/WorldPins";
import { toast } from "../notify";
import { WorldViewer } from "./WorldViewer";

/** Cabe em 1024 × 640 sem rolar. */
const PREVIEW = { width: 720, height: 390 };
const CORNER = { x: 0, y: 0 };
/** Quanto tempo dá para desfazer: a imagem antiga fica só no aviso e sai da memória com ele. */
const UNDO_MS = 20_000;

interface WorldImageDialogProps {
  entry: WorldEntry;
  /** A imagem de agora, para o *Desfazer*. */
  current: WorldPicture;
  next: WorldPicture;
  onClose: () => void;
}

/** Trocar a imagem de um mapa do mundo (B-74): a nova com tudo o que já está no mapa por cima, antes de valer. */
export function WorldImageDialog({ entry, current, next, onClose }: WorldImageDialogProps) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const world = usePreparedWorld(next);
  const from = entry.size ?? FULL_WORLD;
  const sameShape = from.cols === next.cols && from.rows === next.rows;
  // a mesma conta que o servidor faz ao trocar
  const items = useMemo(() => moveToSize(entry, entry.size ?? FULL_WORLD, next), [entry, next]);

  async function change() {
    setBusy(true);
    const { id } = entry;
    const result = await act("world:image", { id, ...next });
    setBusy(false);
    if (!result.ok) return;
    onClose();
    toast(
      { kind: "success", text: t("worldMap.imageChanged"), action: { label: t("common.undo"), run: () => void act("world:image", { id, ...current }) } },
      UNDO_MS,
    );
  }

  return (
    <Modal opened onClose={onClose} title={t("worldMap.replaceTitle")} size={PREVIEW.width + 40}>
      <Stack gap="sm">
        <div style={{ position: "relative", ...PREVIEW, height: PREVIEW.height + 38 }}>
          {world ? (
            <WorldViewer
              world={world}
              style={entry.style}
              labels={items.labels}
              places={items.places}
              {...PREVIEW}
              label={t("worldGen.picturePreview")}
              hint={t("worldGen.previewHint")}
              overlay={(view) => (
                <Layer listening={false}>
                  <WorldPins pins={items.pins} scale={view.scale} origin={CORNER} pointPx={1} />
                </Layer>
              )}
            />
          ) : (
            <Center h="100%">
              <Loader />
            </Center>
          )}
        </div>
        <Text size="sm">{t(sameShape ? "worldMap.replaceSame" : "worldMap.replaceOther")}</Text>
        {entry.shared && (
          <Text size="sm" c="dimmed">
            {t("worldMap.replaceShared")}
          </Text>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button loading={busy} disabled={!world} onClick={() => void change()}>
            {t("worldGen.changePicture")}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
