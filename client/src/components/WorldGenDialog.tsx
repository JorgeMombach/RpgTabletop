import { Button, Center, Checkbox, FileButton, Group, Loader, Modal, SegmentedControl, Select, Stack, Text, TextInput } from "@mantine/core";
import { IconArrowsShuffle, IconPhoto } from "@tabler/icons-react";
import {
  LIMITS,
  pictureWorldSize,
  WORLD_AMOUNTS,
  WORLD_CLIMATES,
  WORLD_SHAPES,
  WORLD_STYLES,
  type WorldAmount,
  type WorldClimate,
  type WorldGenOptions,
  type WorldPicture,
  type WorldShape,
  type WorldStyle,
} from "@rpg/shared";
import { useEffect, useState } from "react";
import { act } from "../actions";
import { useLang, useT, type MessageKey } from "../i18n";
import { loadImage, mapImageFromFile } from "../images";
import { generatePreview, usePreparedWorld, type WorldPreviewData } from "../map/world/worldClient";
import { toast } from "../notify";
import { useApp } from "../store";
import { openCreatedScene } from "./openCreatedScene";
import { closeWorldGen, pickWorldSource, rerollWorldSeed, useWorldGenOpen, type WorldSource } from "./worldGenStore";
import { WorldViewer } from "./WorldViewer";

const SHAPE_LABEL: Record<WorldShape, MessageKey> = {
  continents: "worldGen.shapeContinents",
  single: "worldGen.shapeSingle",
  archipelago: "worldGen.shapeArchipelago",
  inland: "worldGen.shapeInland",
};
const SEA_LABEL: Record<WorldAmount, MessageKey> = { low: "worldGen.littleMasc", normal: "worldGen.normal", high: "worldGen.muchMasc" };
const MOUNTAIN_LABEL: Record<WorldAmount, MessageKey> = { low: "worldGen.fewFem", normal: "worldGen.normal", high: "worldGen.manyFem" };
const CLIMATE_LABEL: Record<WorldClimate, MessageKey> = {
  cold: "worldGen.climateCold",
  temperate: "worldGen.climateTemperate",
  hot: "worldGen.climateHot",
};
export const STYLE_LABEL: Record<WorldStyle, MessageKey> = { illustrated: "worldGen.styleIllustrated", parchment: "worldGen.styleParchment" };

const SOURCES: readonly WorldSource[] = ["generated", "picture"];
const SOURCE_LABEL: Record<WorldSource, MessageKey> = { generated: "worldGen.sourceGenerated", picture: "worldGen.sourcePicture" };

/** Largura da coluna das escolhas e tamanho da prévia, em pixels: cabe em 1024 × 640 sem rolar. */
const OPTIONS_WIDTH = 260;
const PREVIEW = { width: 624, height: 390 };

const NOTHING: never[] = [];

/** Uma linha de escolhas curtas, com o nome em cima. */
export function Choice<Value extends string>({
  label,
  values,
  text,
  value,
  onChange,
}: {
  label: string;
  values: readonly Value[];
  text: Record<Value, MessageKey>;
  value: Value;
  onChange: (value: Value) => void;
}) {
  const t = useT();
  return (
    <div>
      <Text size="sm" fw={500} mb={4}>
        {label}
      </Text>
      <SegmentedControl
        fullWidth
        aria-label={label}
        value={value}
        onChange={(picked) => {
          const next = values.find((candidate) => candidate === picked);
          if (next) onChange(next);
        }}
        data={values.map((candidate) => ({ value: candidate, label: t(text[candidate]) }))}
      />
    </div>
  );
}

/**
 * Gerar mundo (B-36, docs/design/mundo.md): as terras, o clima e o estilo, com prévia, *Variar* e *Criar mundo*. A prévia
 * sai da mesma função que o servidor roda com a semente, num Worker: o mundo criado é o da prévia. Em *Usar meu mapa*, uma
 * imagem do mestre toma o lugar da terra gerada.
 */
export function WorldGenDialog() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const { open, source, seed } = useWorldGenOpen();
  const fromPicture = source === "picture";
  const worldCount = useApp((s) => s.state?.worlds.length ?? 0);
  const [shape, setShape] = useState<WorldShape>("continents");
  const [sea, setSea] = useState<WorldAmount>("normal");
  const [mountains, setMountains] = useState<WorldAmount>("normal");
  const [climate, setClimate] = useState<WorldClimate>("temperate");
  const [style, setStyle] = useState<WorldStyle>("illustrated");
  const [named, setNamed] = useState(true);
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<WorldPreviewData | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [picture, setPicture] = useState<WorldPicture | null>(null);
  const [reading, setReading] = useState(false);
  const pictureWorld = usePreparedWorld(picture);
  const names: WorldGenOptions["names"] = named ? lang : "none";

  useEffect(() => {
    if (open) setName(null);
    else {
      setPreview(null);
      setPicture(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open || fromPicture) return;
    let alive = true;
    setState("loading");
    generatePreview({ shape, sea, mountains, climate, names, seed }).then(
      (next) => {
        if (!alive) return;
        setPreview(next);
        setState(next ? "ready" : "failed");
      },
      () => alive && setState("failed"),
    );
    return () => {
      alive = false;
    };
  }, [open, fromPicture, shape, sea, mountains, climate, names, seed]);

  const defaultName = worldCount > 0 ? t("worldGen.defaultNameN", { n: worldCount + 1 }) : t("worldGen.defaultName");
  const finalName = (name ?? defaultName).trim() || defaultName;

  async function pickPicture(file: File | null) {
    if (!file) return;
    setReading(true);
    try {
      const image = await mapImageFromFile(file);
      const { width, height } = await loadImage(image);
      setPicture({ image, ...pictureWorldSize(width, height) });
    } catch (error) {
      toast({ kind: "error", text: error instanceof Error ? error.message : t("image.openFailed") });
    } finally {
      setReading(false);
    }
  }

  async function create() {
    const table = useApp.getState().state;
    if (!table || (fromPicture && !picture)) return;
    setBusy(true);
    const result =
      fromPicture && picture
        ? await act("world:import", { ...picture, style, name: finalName })
        : await act("world:generate", { shape, sea, mountains, climate, names, seed, style, name: finalName });
    setBusy(false);
    if (!result.ok) return;
    closeWorldGen();
    const [sceneId] = result.ids ?? [];
    if (sceneId) await openCreatedScene(table, { id: sceneId, name: finalName });
  }

  return (
    <Modal opened={open} onClose={closeWorldGen} title={t("worldGen.title")} size={OPTIONS_WIDTH + PREVIEW.width + 56}>
      <Group align="flex-start" gap="md" wrap="nowrap">
        <Stack gap="xs" w={OPTIONS_WIDTH} style={{ flexShrink: 0 }}>
          <SegmentedControl
            fullWidth
            aria-label={t("worldGen.source")}
            value={source}
            onChange={(picked) => {
              const next = SOURCES.find((candidate) => candidate === picked);
              if (next) pickWorldSource(next);
            }}
            data={SOURCES.map((candidate) => ({ value: candidate, label: t(SOURCE_LABEL[candidate]) }))}
          />
          {fromPicture ? (
            <>
              <FileButton onChange={(file) => void pickPicture(file)} accept="image/png,image/jpeg,image/webp">
                {(props) => (
                  <Button {...props} variant={picture ? "default" : "filled"} loading={reading} leftSection={<IconPhoto size={16} />}>
                    {t(picture ? "worldGen.changePicture" : "worldGen.pickPicture")}
                  </Button>
                )}
              </FileButton>
              <Text size="sm" c="dimmed">
                {t("worldGen.pictureHelp")}
              </Text>
            </>
          ) : (
            <>
              <Select
                label={t("worldGen.shape")}
                data={WORLD_SHAPES.map((id) => ({ value: id, label: t(SHAPE_LABEL[id]) }))}
                value={shape}
                allowDeselect={false}
                onChange={(value) => {
                  const next = WORLD_SHAPES.find((id) => id === value);
                  if (next) setShape(next);
                }}
              />
              <Choice label={t("worldGen.sea")} values={WORLD_AMOUNTS} text={SEA_LABEL} value={sea} onChange={setSea} />
              <Choice label={t("worldGen.mountains")} values={WORLD_AMOUNTS} text={MOUNTAIN_LABEL} value={mountains} onChange={setMountains} />
              <Choice label={t("worldGen.climate")} values={WORLD_CLIMATES} text={CLIMATE_LABEL} value={climate} onChange={setClimate} />
            </>
          )}
          <Choice
            label={t(fromPicture ? "worldGen.styleOfNames" : "worldGen.style")}
            values={WORLD_STYLES}
            text={STYLE_LABEL}
            value={style}
            onChange={setStyle}
          />
          {!fromPicture && <Checkbox mt={4} label={t("worldGen.names")} checked={named} onChange={(event) => setNamed(event.currentTarget.checked)} />}
          <TextInput
            label={t("worldGen.name")}
            value={name ?? defaultName}
            maxLength={LIMITS.sceneName}
            onChange={(event) => setName(event.currentTarget.value)}
          />
        </Stack>
        <Stack gap={4}>
          <div style={{ position: "relative", ...PREVIEW, height: PREVIEW.height + 38 }}>
            {fromPicture && pictureWorld && (
              <WorldViewer
                world={pictureWorld}
                style={style}
                labels={NOTHING}
                places={NOTHING}
                {...PREVIEW}
                label={t("worldGen.picturePreview")}
                hint={t("worldGen.previewHint")}
              />
            )}
            {fromPicture && !pictureWorld && (
              <Center style={{ position: "absolute", inset: 0 }}>{picture || reading ? <Loader /> : <Text c="dimmed">{t("worldGen.noPicture")}</Text>}</Center>
            )}
            {!fromPicture && preview && (
              <WorldViewer
                world={preview.world}
                style={style}
                labels={preview.names.labels}
                places={preview.names.places}
                {...PREVIEW}
                label={t("worldGen.preview")}
                hint={t("worldGen.previewHint")}
              />
            )}
            {!fromPicture && state !== "ready" && (
              <Center style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
                {state === "loading" ? <Loader /> : <Text c="dimmed">{t("worldGen.previewFailed")}</Text>}
              </Center>
            )}
          </div>
        </Stack>
      </Group>
      <Group justify="space-between" mt="md">
        {!fromPicture && (
          <Button variant="default" leftSection={<IconArrowsShuffle size={16} />} onClick={rerollWorldSeed}>
            {t("worldGen.vary")}
          </Button>
        )}
        <Button ml="auto" loading={busy} disabled={fromPicture && !pictureWorld} onClick={() => void create()}>
          {t("worldGen.create")}
        </Button>
      </Group>
    </Modal>
  );
}
