import { Box, Button, ColorSwatch, Group, SegmentedControl, SimpleGrid, Text, Tooltip, UnstyledButton } from "@mantine/core";
import { IconArrowBackUp, IconTrash } from "@tabler/icons-react";
import {
  STAIR_EXITS,
  STAIR_MATERIALS,
  STAIR_SHAPES,
  type BridgeWidth,
  type Stair,
  type StairExit,
  type StairMaterial,
  type StairShape,
  type StairView,
} from "@rpg/shared";
import { memo } from "react";
import { useT } from "../../i18n";
import { useApp } from "../../store";
import { GroundSwatch } from "../GroundSwatch";
import { removeStairs, undo, updateStair, useMapUndo } from "../mapHistory";
import { STAIR_EXIT_LABEL, STAIR_MATERIAL_LABEL, STAIR_SHAPE_LABEL } from "../../optionLabels";
import { StairDestination } from "./StairDestination";
import { pointsForShape, spiralEdge, STAIR_FLAT_COLOR } from "./stairArt";

const WIDTHS: BridgeWidth[] = [1, 2, 3];
const isShape = (value: string): value is StairShape => STAIR_SHAPES.some((shape) => shape === value);

/**
 * Opções da ferramenta Escada (mestre, docs/design/escadas.md): formato, material (some na de mão), largura ou
 * diâmetro e sentido da próxima escada; com uma escada escolhida, os mesmos controles mudam a dela, e dá para apagá-la.
 * Desfazer e a dica dos cliques.
 */
export const StairOptions = memo(function StairOptions({ selected }: { selected: StairView | null }) {
  const t = useT();
  const brush = useApp((s) => s.stairBrush);
  const undoCount = useMapUndo((s) => s.stair);
  const shape = selected?.shape ?? brush.shape;
  const material = selected?.material ?? brush.material;
  const width = selected?.width ?? brush.width;
  const chosenExit = selected?.exit ?? brush.exit;
  // só a de degraus encosta num piso; nas outras, "encosta" vale como "sobe"
  const exit = shape !== "path" && chosenExit === "landing" ? "up" : chosenExit;

  function pickShape(next: StairShape) {
    useApp.setState((s) => ({ stairBrush: { ...s.stairBrush, shape: next } }));
    if (selected && selected.shape !== next) {
      // a de mão é sempre de madeira e largura 1 (o servidor força): vai junto, para o desfazer devolver os de antes
      const forced: Partial<Pick<Stair, "material" | "width">> = next === "ladder" ? { material: "wood", width: 1 } : {};
      void updateStair(selected, { shape: next, points: pointsForShape(selected, next), ...forced });
    }
  }
  function pickMaterial(next: StairMaterial) {
    useApp.setState((s) => ({ stairBrush: { ...s.stairBrush, material: next } }));
    if (selected && selected.material !== next) void updateStair(selected, { material: next });
  }
  function pickWidth(next: BridgeWidth) {
    useApp.setState((s) => ({ stairBrush: { ...s.stairBrush, width: next } }));
    if (!selected || selected.width === next) return;
    // no caracol, a borda acompanha o raio novo
    const points = selected.shape === "spiral" ? { points: [selected.points[0], spiralEdge(selected.points[0], selected.points[1], next)] } : {};
    void updateStair(selected, { width: next, ...points });
  }
  function pickExit(next: StairExit) {
    useApp.setState((s) => ({ stairBrush: { ...s.stairBrush, exit: next } }));
    if (selected && selected.exit !== next) void updateStair(selected, { exit: next });
  }

  const hint = selected ? "stair.hintSelected" : shape === "path" ? "stair.hintPath" : "stair.hintDrag";
  return (
    <Box>
      <SegmentedControl
        fullWidth
        size="xs"
        data={STAIR_SHAPES.map((option) => ({ value: option, label: t(STAIR_SHAPE_LABEL[option]) }))}
        value={shape}
        onChange={(value) => isShape(value) && pickShape(value)}
        aria-label={t("stair.shape")}
      />
      {shape !== "ladder" && (
        <>
          <SimpleGrid cols={2} spacing={4} mt={8} role="radiogroup" aria-label={t("stair.material")}>
            {STAIR_MATERIALS.map((option) => {
              const active = material === option;
              return (
                <Tooltip key={option} label={t(STAIR_MATERIAL_LABEL[option])}>
                  <UnstyledButton
                    role="radio"
                    aria-checked={active}
                    aria-label={t(STAIR_MATERIAL_LABEL[option])}
                    onClick={() => pickMaterial(option)}
                    className="floor-swatch"
                    data-active={active || undefined}
                  >
                    <GroundSwatch
                      sample={{ kind: "stair", id: option }}
                      fallback={<ColorSwatch color={STAIR_FLAT_COLOR[option]} radius="sm" w="100%" h={28} />}
                    />
                  </UnstyledButton>
                </Tooltip>
              );
            })}
          </SimpleGrid>
          <Group gap={6} wrap="nowrap" mt={8}>
            <Text size="xs" c="dimmed" style={{ flex: "none" }}>
              {t(shape === "spiral" ? "stair.diameter" : "stair.width")}
            </Text>
            <SegmentedControl
              size="xs"
              style={{ flex: 1 }}
              data={WIDTHS.map((value) => ({ value: String(value), label: t("stair.widthValue", { n: value }) }))}
              value={String(width)}
              onChange={(value) => pickWidth(value === "1" ? 1 : value === "3" ? 3 : 2)}
              aria-label={t(shape === "spiral" ? "stair.diameter" : "stair.width")}
            />
          </Group>
        </>
      )}
      <Group gap={6} wrap="nowrap" mt={8}>
        <Text size="xs" c="dimmed" style={{ flex: "none" }}>
          {t("stair.exit")}
        </Text>
        <Tooltip label={t("stair.exitTip")} multiline w={240}>
          <SegmentedControl
            size="xs"
            style={{ flex: 1 }}
            data={STAIR_EXITS.filter((option) => shape === "path" || option !== "landing").map((option) => ({
              value: option,
              label: t(STAIR_EXIT_LABEL[option]),
            }))}
            value={exit}
            onChange={(value) => {
              const next = STAIR_EXITS.find((option) => option === value);
              if (next) pickExit(next);
            }}
            aria-label={t("stair.exit")}
          />
        </Tooltip>
      </Group>
      {selected && <StairDestination stair={selected} />}
      <Group gap="xs" wrap="wrap" align="center" mt={8}>
        <Tooltip label={t("stair.undoTip")}>
          <Button size="compact-xs" variant="default" disabled={undoCount === 0} leftSection={<IconArrowBackUp size={12} />} onClick={() => void undo("stair")}>
            {t("walls.undo")}
          </Button>
        </Tooltip>
        {selected && (
          <Button
            size="compact-xs"
            variant="subtle"
            color="red"
            leftSection={<IconTrash size={12} />}
            onClick={() => {
              void removeStairs([selected]);
              useApp.setState({ selectedStairId: null });
            }}
          >
            {t("stair.remove")}
          </Button>
        )}
      </Group>
      <Text size="xs" c="dimmed" mt={6}>
        {t(hint)}
      </Text>
    </Box>
  );
});
