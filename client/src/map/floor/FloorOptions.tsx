import { Box, Button, ColorSwatch, Group, SegmentedControl, SimpleGrid, Slider, Text, Tooltip, UnstyledButton } from "@mantine/core";
import { IconArrowBackUp, IconTrash } from "@tabler/icons-react";
import { FLOOR_ON_WATER, hasFloorPart, INDOOR_MATERIALS, LIMITS, type FloorMaterial, type FloorStroke } from "@rpg/shared";
import { memo, useMemo } from "react";
import { act } from "../../actions";
import { confirmAction } from "../../confirm";
import { useT, type MessageKey } from "../../i18n";
import { useApp, type FloorBrush } from "../../store";
import { GroundSwatch } from "../GroundSwatch";
import { forgetSteps, undo, useMapUndo } from "../mapHistory";
import { FLOOR_FLAT_COLOR, FLOOR_LABEL, PLANK_MATERIALS } from "./floorArt";

const MODE_HINT: Record<FloorBrush["mode"], MessageKey> = {
  room: "floor.hintRoom",
  rect: "floor.hintRect",
  brush: "floor.hintBrush",
  erase: "floor.hintErase",
};

/** O que o material faz sobre a água (B-25): píer, cais, ou não vai (a pintura pula a água). */
const WATER_HINT: Record<"pier" | "quay" | "landOnly", MessageKey> = {
  pier: "floor.pierHint",
  quay: "floor.quayHint",
  landOnly: "floor.landOnlyHint",
};

/** A passada de piso com a forma dada (o material e o sentido vêm do pincel; a borracha apaga). */
export function floorStrokeOf(brush: FloorBrush, shape: FloorStroke["shape"]): FloorStroke {
  return {
    material: brush.mode === "erase" ? "erase" : brush.material,
    vertical: brush.vertical,
    shape,
    // o calçamento é da ferramenta Terreno, com a borracha dela
    ...(brush.mode === "erase" && { only: "indoor" as const }),
  };
}

/** Escolhe o material do piso (o botão do painel e a busca Ctrl+K); com a borracha, volta ao pincel. */
export function pickFloor(material: FloorMaterial) {
  useApp.setState((s) => ({ floorBrush: { ...s.floorBrush, material, ...(s.floorBrush.mode === "erase" && { mode: "brush" as const }) } }));
}

/**
 * Opções da ferramenta Piso (mestre, docs/design/pisos.md): o material (com amostra), o sentido das tábuas, o modo
 * (cômodo, retângulo, pincel ou borracha), o tamanho do pincel, desfazer e apagar tudo. Em `memo`, como as outras.
 */
export const FloorOptions = memo(function FloorOptions() {
  const t = useT();
  const brush = useApp((s) => s.floorBrush);
  const floors = useApp((s) => s.floors);
  const painted = useMemo(() => hasFloorPart(floors, "indoor"), [floors]);
  const undoCount = useMapUndo((s) => s.floor);
  const setBrush = (changes: Partial<FloorBrush>) => useApp.setState((s) => ({ floorBrush: { ...s.floorBrush, ...changes } }));

  async function clearAll() {
    const ok = await confirmAction({
      title: t("floor.clearTitle"),
      message: t("floor.clearMessage"),
      confirmLabel: t("floor.clearConfirm"),
      danger: true,
    });
    if (ok) void act("floor:clear", { only: "indoor" }).then((result) => result.ok && forgetSteps("floor"));
  }

  const sized = brush.mode === "brush" || brush.mode === "erase";
  return (
    <Box>
      <SimpleGrid cols={3} spacing={4} role="radiogroup" aria-label={t("floor.material")}>
        {INDOOR_MATERIALS.map((material) => {
          const active = brush.material === material && brush.mode !== "erase";
          return (
            <Tooltip key={material} label={t(FLOOR_LABEL[material])}>
              <UnstyledButton
                role="radio"
                aria-checked={active}
                aria-label={t(FLOOR_LABEL[material])}
                onClick={() => pickFloor(material)}
                className="floor-swatch"
                data-active={active || undefined}
              >
                <GroundSwatch
                  sample={{ kind: "floor", id: material }}
                  fallback={<ColorSwatch color={FLOOR_FLAT_COLOR[material]} radius="sm" w="100%" h={28} />}
                />
              </UnstyledButton>
            </Tooltip>
          );
        })}
      </SimpleGrid>
      {PLANK_MATERIALS.includes(brush.material) && brush.mode !== "erase" && (
        <SegmentedControl
          size="xs"
          fullWidth
          mt={6}
          data={[
            { value: "horizontal", label: t("floor.horizontal") },
            { value: "vertical", label: t("floor.vertical") },
          ]}
          value={brush.vertical ? "vertical" : "horizontal"}
          onChange={(value) => setBrush({ vertical: value === "vertical" })}
          aria-label={t("floor.direction")}
        />
      )}
      <SegmentedControl
        size="xs"
        fullWidth
        mt={6}
        data={[
          { value: "room", label: t("floor.room") },
          { value: "rect", label: t("floor.rect") },
          { value: "brush", label: t("floor.brush") },
          { value: "erase", label: t("floor.erase") },
        ]}
        value={brush.mode}
        onChange={(value) =>
          setBrush({
            mode: value === "room" || value === "rect" || value === "erase" ? value : "brush",
          })
        }
        aria-label={t("floor.mode")}
      />
      {sized && (
        <Group gap={6} wrap="nowrap" mt={8}>
          <Text size="xs" c="dimmed" w={44} style={{ flex: "none" }}>
            {t("terrain.size")}
          </Text>
          <Slider
            size="xs"
            style={{ flex: 1 }}
            min={LIMITS.terrainRadius.min}
            max={LIMITS.terrainRadius.max}
            step={0.5}
            value={brush.radius}
            onChange={(radius) => setBrush({ radius })}
            label={(v) => t("terrain.sizeValue", { n: v })}
            aria-label={t("terrain.size")}
          />
        </Group>
      )}
      <Group gap="xs" wrap="wrap" align="center" mt={8}>
        <Tooltip label={t("floor.undoTip")}>
          <Button size="compact-xs" variant="default" disabled={undoCount === 0} leftSection={<IconArrowBackUp size={12} />} onClick={() => void undo("floor")}>
            {t("walls.undo")}
          </Button>
        </Tooltip>
        <Button size="compact-xs" variant="subtle" color="red" disabled={!painted} leftSection={<IconTrash size={12} />} onClick={() => void clearAll()}>
          {t("floor.clear")}
        </Button>
      </Group>
      <Text size="xs" c="dimmed" mt={6}>
        {t(MODE_HINT[brush.mode])}
      </Text>
      {brush.mode !== "erase" && (
        <Text size="xs" c="dimmed" mt={4}>
          {t(WATER_HINT[FLOOR_ON_WATER[brush.material] ?? "landOnly"])}
        </Text>
      )}
    </Box>
  );
});
