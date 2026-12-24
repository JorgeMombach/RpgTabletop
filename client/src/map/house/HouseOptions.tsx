import { Box, Button, Checkbox, Group, SimpleGrid, Skeleton, Text, Tooltip, UnstyledButton } from "@mantine/core";
import { IconArrowBackUp, IconDice5, IconRotateClockwise, IconTrash } from "@tabler/icons-react";
import { HOUSE_COVERS, HOUSE_MODELS, refitHouse, type House, type HouseCover, type HouseModel } from "@rpg/shared";
import { memo, useEffect, useRef, useState } from "react";
import { useT, type MessageKey } from "../../i18n";
import { useApp } from "../../store";
import { GroundRenderer } from "../ground/GroundRenderer";
import { useGroundOutputs } from "../ground/groundOutputs";
import { loadIconCache, useIconCache } from "../iconCache";
import { removeHouses, undo, updateHouse, useMapUndo } from "../mapHistory";
import type { HouseLook } from "./houseLayout";
import { houseThumb, THUMB_HEIGHT, THUMB_SEED } from "./houseThumb";
import { nextHouseSeed } from "./houseTool";
import { PICTURE_RETRY_MS } from "./useHousePicture";

const MODEL_LABEL = {
  hut: "house.hut",
  house: "house.house",
  narrow: "house.narrow",
  townhouse: "house.townhouse",
  lshape: "house.lshape",
  inn: "house.inn",
} as const satisfies Record<HouseModel, MessageKey>;
const COVER_LABEL = {
  clay: "house.clay",
  thatch: "house.thatch",
  slate: "house.slate",
  shingle: "house.shingle",
} as const satisfies Record<HouseCover, MessageKey>;

/** Espera até tentar de novo a miniatura que saiu sem as fotos dos telhados. */
const PHOTO_RETRY_MS = 400;

/** Uma casa pequena: a guardada ou a desenhada agora pela placa; sem placa, só o nome. */
function HouseThumb({ look, name }: { look: HouseLook; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const groundFailed = useApp((state) => state.groundFailed);
  // motor novo ou guardadas lidas: tenta de novo
  const makePicture = useGroundOutputs((state) => state.housePicture);
  const cacheLoaded = useIconCache((state) => state.loaded);
  const [ready, setReady] = useState(false);
  const { model, cover, seed } = look;
  useEffect(loadIconCache, []);
  useEffect(() => {
    setReady(false);
    if (!cacheLoaded) return;
    let timer = 0;
    const paint = () => {
      const element = canvas.current;
      const thumb = element && houseThumb({ model, cover, seed });
      if (thumb) {
        element.width = thumb.image.width;
        element.height = thumb.image.height;
        element.getContext("2d")?.drawImage(thumb.image, 0, 0);
        setReady(true);
      }
      if (!thumb?.complete && makePicture) timer = window.setTimeout(paint, thumb ? PHOTO_RETRY_MS : PICTURE_RETRY_MS);
    };
    paint();
    return () => window.clearTimeout(timer);
  }, [makePicture, cacheLoaded, model, cover, seed]);
  if (!GroundRenderer.supported() || groundFailed)
    return (
      <Text size="xs" ta="center" truncate>
        {name}
      </Text>
    );
  return (
    <Box h={THUMB_HEIGHT} style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
      {!ready && <Skeleton h={THUMB_HEIGHT} radius="sm" />}
      <canvas ref={canvas} style={{ display: ready ? "block" : "none", maxWidth: "100%", maxHeight: THUMB_HEIGHT }} aria-hidden />
    </Box>
  );
}

/** Botões com a miniatura de cada opção. */
function ThumbPicker<Option extends string>(props: {
  label: string;
  cols: number;
  options: readonly Option[];
  value: Option;
  nameOf: (option: Option) => string;
  lookOf: (option: Option) => HouseLook;
  onPick: (option: Option) => void;
}) {
  return (
    <>
      <Text size="xs" c="dimmed" mb={4}>
        {props.label}
      </Text>
      <SimpleGrid cols={props.cols} spacing={4} verticalSpacing={4} role="radiogroup" aria-label={props.label}>
        {props.options.map((option) => (
          <Tooltip key={option} label={props.nameOf(option)}>
            <UnstyledButton
              role="radio"
              aria-checked={props.value === option}
              aria-label={props.nameOf(option)}
              onClick={() => props.onPick(option)}
              className="floor-swatch"
              data-active={props.value === option || undefined}
            >
              <HouseThumb look={props.lookOf(option)} name={props.nameOf(option)} />
            </UnstyledButton>
          </Tooltip>
        ))}
      </SimpleGrid>
    </>
  );
}

/**
 * Opções da ferramenta Casa (mestre, docs/design/gerador.md): formato, telhado, giro, *Variar* e *Atrapalha a visão* da próxima casa; com uma
 * escolhida, os mesmos controles mudam a dela, e dá para apagá-la.
 */
export const HouseOptions = memo(function HouseOptions({ selected }: { selected: House | null }) {
  const t = useT();
  const brush = useApp((s) => s.houseBrush);
  const undoCount = useMapUndo((s) => s.house);
  const { model, cover, blocks } = selected ?? brush;
  const setBrush = (changes: Partial<typeof brush>) => useApp.setState((s) => ({ houseBrush: { ...s.houseBrush, ...changes } }));

  function pickModel(next: HouseModel) {
    setBrush({ model: next });
    if (selected && selected.model !== next) void updateHouse(selected, refitHouse(selected, { model: next }));
  }
  function pickCover(next: HouseCover) {
    setBrush({ cover: next });
    if (selected && selected.cover !== next) void updateHouse(selected, { cover: next });
  }
  /** Com uma casa escolhida, muda só ela: a próxima não deixa de tapar sem o mestre notar. */
  function setBlocks(next: boolean) {
    if (selected) void updateHouse(selected, { blocks: next });
    else setBrush({ blocks: next });
  }
  function turn() {
    if (selected) void updateHouse(selected, refitHouse(selected, { rotation: (selected.rotation + 90) % 360 }));
    else setBrush({ rotation: (brush.rotation + 90) % 360 });
  }
  function vary() {
    if (selected) void updateHouse(selected, { seed: Math.floor(Math.random() * 2 ** 16) });
    else nextHouseSeed();
  }

  return (
    <Box>
      <ThumbPicker
        label={t("house.model")}
        cols={3}
        options={HOUSE_MODELS}
        value={model}
        nameOf={(option) => t(MODEL_LABEL[option])}
        lookOf={(option) => ({ model: option, cover, seed: THUMB_SEED })}
        onPick={pickModel}
      />
      <Box mt={8}>
        <ThumbPicker
          label={t("house.cover")}
          cols={4}
          options={HOUSE_COVERS}
          value={cover}
          nameOf={(option) => t(COVER_LABEL[option])}
          lookOf={(option) => ({ model: "hut", cover: option, seed: THUMB_SEED })}
          onPick={pickCover}
        />
      </Box>
      <Group gap="xs" wrap="wrap" align="center" mt={10}>
        <Tooltip label={t("house.turnTip")}>
          <Button size="compact-xs" variant="default" leftSection={<IconRotateClockwise size={12} />} onClick={turn}>
            {t("house.turn")}
          </Button>
        </Tooltip>
        <Tooltip label={t("house.varyTip")}>
          <Button size="compact-xs" variant="default" leftSection={<IconDice5 size={12} />} onClick={vary}>
            {t("props.vary")}
          </Button>
        </Tooltip>
        <Tooltip label={t("house.undoTip")}>
          <Button size="compact-xs" variant="default" disabled={undoCount === 0} leftSection={<IconArrowBackUp size={12} />} onClick={() => void undo("house")}>
            {t("walls.undo")}
          </Button>
        </Tooltip>
        {selected && (
          <Button
            size="compact-xs"
            variant="default"
            color="red"
            leftSection={<IconTrash size={12} />}
            onClick={() => {
              void removeHouses([selected]);
              useApp.setState({ selectedHouseId: null });
            }}
          >
            {t("house.remove")}
          </Button>
        )}
      </Group>
      <Tooltip label={t("house.blocksTip")} multiline maw={260}>
        <Checkbox size="xs" mt={10} w="fit-content" label={t("props.blocks")} checked={blocks} onChange={(event) => setBlocks(event.currentTarget.checked)} />
      </Tooltip>
      <Text size="xs" c="dimmed" mt={6}>
        {t(selected ? "house.hintSelected" : "house.hint")}
      </Text>
    </Box>
  );
});
