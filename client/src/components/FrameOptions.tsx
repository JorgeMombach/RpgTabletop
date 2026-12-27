import { Button, Group, Image, NumberInput, SimpleGrid, Stack, Text, UnstyledButton } from "@mantine/core";
import {
  FRAME_SIZE_IDS,
  FRAME_SIZES,
  FRAME_STYLES,
  frameSizeForImage,
  frameSizeIdOf,
  LIMITS,
  NEW_FRAME,
  type FrameSizeId,
  type FrameStyle,
  type MapConfig,
  type SceneFrame,
} from "@rpg/shared";
import { act } from "../actions";
import { useT, type MessageKey } from "../i18n";
import { GroundSwatch } from "../map/GroundSwatch";
import { useApp } from "../store";
import { fitWhen } from "./openCreatedScene";

const FRAME_LABEL: Record<FrameStyle, MessageKey> = {
  wood: "mapPanel.frameWood",
  bronze: "mapPanel.frameBronze",
  iron: "mapPanel.frameIron",
  stone: "mapPanel.frameStone",
};
export const FRAME_SIZE_LABEL: Record<FrameSizeId, MessageKey> = {
  small: "mapPanel.frameSmall",
  medium: "mapPanel.frameMedium",
  large: "mapPanel.frameLarge",
};

/** Tamanho da imagem do mapa (para a moldura abraçar a imagem). */
function imageSize(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = reject;
    image.src = src;
  });
}

/** Manda a moldura e enquadra o mapa nela quando ela chega. */
export async function setFrameAndFit(frame: SceneFrame) {
  const sent = await act("battle:grid", { frame });
  if (!sent.ok) return;
  fitWhen((app) => {
    const now = app.state?.battle.map.frame;
    return now?.cols === frame.cols && now.rows === frame.rows;
  });
}

/**
 * Moldura da cena (docs/design/moldura.md), na barra Construir: diz para que serve, mostra os quatro desenhos (escolher
 * um liga a moldura, ajustada à imagem se houver) e, ligada, os tamanhos prontos e a largura e a altura em casas (mudam
 * ao sair do campo, não a cada tecla: um número pela metade seria recusado).
 */
export function FrameOptions() {
  const map = useApp((s) => s.state?.battle.map);
  return map ? <FrameFields map={map} /> : null;
}

function FrameFields({ map }: { map: MapConfig }) {
  const t = useT();
  const imageSrc = useApp((s) => s.mapImage.image);
  const frame = map.frame;
  const send = (next: SceneFrame | null) => void act("battle:grid", { frame: next });
  async function fitted(style: FrameStyle): Promise<SceneFrame> {
    const size = imageSrc ? frameSizeForImage(await imageSize(imageSrc), map, LIMITS.frameCells) : NEW_FRAME;
    return { cols: size.cols, rows: size.rows, style };
  }
  const commitSize = (key: "cols" | "rows", raw: string) => {
    if (!frame) return;
    const value = Number(raw);
    if (Number.isInteger(value) && value !== frame[key]) send({ ...frame, [key]: value });
  };
  const pickStyle = (style: FrameStyle) => {
    if (frame) send({ ...frame, style });
    else void fitted(style).then(setFrameAndFit);
  };
  const sizeId = frame && frameSizeIdOf(frame);
  return (
    <Stack gap="xs">
      <Text size="xs" c="dimmed" lh={1.4}>
        {t("mapPanel.frameHint")}
      </Text>
      <SimpleGrid cols={2} spacing={6} role="radiogroup" aria-label={t("mapPanel.frame")}>
        {FRAME_STYLES.map((style) => (
          <UnstyledButton
            key={style}
            className="frame-tile"
            role="radio"
            aria-checked={frame?.style === style}
            aria-label={t(FRAME_LABEL[style])}
            onClick={() => pickStyle(style)}
          >
            <GroundSwatch sample={{ kind: "frame", id: style }} fallback={<Image src="terreno/stone_01.webp" h="100%" alt="" />} />
            <Text size="xs" ta="center" mt={4} truncate>
              {t(FRAME_LABEL[style])}
            </Text>
          </UnstyledButton>
        ))}
      </SimpleGrid>
      {frame && (
        <>
          <Group grow gap={4} wrap="nowrap" role="group" aria-label={t("mapPanel.frameSize")}>
            {FRAME_SIZE_IDS.map((id) => {
              const { cols, rows } = FRAME_SIZES[id];
              return (
                <Button
                  key={id}
                  h={42}
                  px={4}
                  variant={sizeId === id ? "filled" : "default"}
                  aria-pressed={sizeId === id}
                  onClick={() => void setFrameAndFit({ ...frame, cols, rows })}
                >
                  <Stack gap={0} align="center">
                    <Text size="xs" fw={700} lh={1.3}>
                      {t(FRAME_SIZE_LABEL[id])}
                    </Text>
                    <Text size="xs" lh={1.3}>
                      {cols} × {rows}
                    </Text>
                  </Stack>
                </Button>
              );
            })}
          </Group>
          <Group grow gap="xs">
            <NumberInput
              key={`cols-${frame.cols}`}
              label={t("mapPanel.frameCols")}
              defaultValue={frame.cols}
              min={LIMITS.frameCells.min}
              max={LIMITS.frameCells.max}
              allowDecimal={false}
              onBlur={(event) => commitSize("cols", event.currentTarget.value)}
              onKeyDown={(event) => event.key === "Enter" && commitSize("cols", event.currentTarget.value)}
            />
            <NumberInput
              key={`rows-${frame.rows}`}
              label={t("mapPanel.frameRows")}
              defaultValue={frame.rows}
              min={LIMITS.frameCells.min}
              max={LIMITS.frameCells.max}
              allowDecimal={false}
              onBlur={(event) => commitSize("rows", event.currentTarget.value)}
              onKeyDown={(event) => event.key === "Enter" && commitSize("rows", event.currentTarget.value)}
            />
          </Group>
          {imageSrc && (
            <Button variant="default" fullWidth onClick={() => void fitted(frame.style).then(setFrameAndFit)}>
              {t("mapPanel.frameFit")}
            </Button>
          )}
          <Button variant="default" fullWidth onClick={() => send(null)}>
            {t("mapPanel.frameRemove")}
          </Button>
        </>
      )}
    </Stack>
  );
}
