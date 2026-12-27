import { ActionIcon, Box, Button, ColorSwatch, Group, Image, SegmentedControl, SimpleGrid, Slider, Text, Tooltip } from "@mantine/core";
import { IconArrowBackUp, IconArrowWaveRightUp, IconEraser, IconTrash } from "@tabler/icons-react";
import {
  hasFloorPart,
  isStreetMaterial,
  isWaterTerrain,
  LIMITS,
  STREET_MATERIALS,
  TERRAINS,
  type FloorStroke,
  type StreetMaterial,
  type TerrainId,
} from "@rpg/shared";
import { memo, useMemo } from "react";
import { act } from "../../actions";
import { confirmAction } from "../../confirm";
import { useT, type MessageKey } from "../../i18n";
import { useApp, type TerrainBrushKind } from "../../store";
import { FLOOR_FLAT_COLOR, FLOOR_LABEL } from "../floor/floorArt";
import { undo, useMapUndo } from "../mapHistory";
import { GroundSwatch } from "../GroundSwatch";
import { TERRAIN_ART } from "./terrainArt";
import { TERRAIN_LABEL } from "./terrainLabels";

/**
 * Opções da ferramenta Terreno (mestre, criação de mapa): a amostra de cada terreno (o desenho da placa de vídeo;
 * sem ela, a aquarela com o mesmo ajuste de cor do mapa), borracha, tamanho e força do pincel, desfazer e apagar tudo. Em `memo`, como as outras opções.
 */
/** Retângulo de água não faz sentido: com água, água escura ou mar, só o pincel (B-43). */
export function rectAllowed(terrain: TerrainBrushKind): boolean {
  return !isWaterTerrain(terrain);
}

/** O pincel mexe só no calçamento, sem tocar no terreno. */
export const onlyStreet = (terrain: TerrainBrushKind): terrain is StreetMaterial | "streetErase" => terrain === "streetErase" || isStreetMaterial(terrain);

/** A passada de calçamento do pincel: põe as pedras ou, com outro terreno e com as borrachas, tira as que estiverem ali. */
export function streetStrokeOf(terrain: TerrainBrushKind, shape: FloorStroke["shape"]): FloorStroke {
  return isStreetMaterial(terrain) ? { material: terrain, vertical: false, shape } : { material: "erase", vertical: false, shape, only: "street" };
}

/** Escolhe o terreno do pincel (o botão do painel e a busca Ctrl+K); água só vai com o pincel. */
export function pickTerrain(terrain: TerrainId | StreetMaterial) {
  useApp.setState((s) => ({ terrainBrush: { ...s.terrainBrush, terrain, ...(!rectAllowed(terrain) && { shape: "brush" as const }) } }));
}

/**
 * Ordem dos botões: o calçamento depois das terras, as águas juntas no fim (B-43). Só na tela: `TERRAINS` não muda, porque a posição nele é o canal
 * dos pesos e a ordem de desenho na placa de vídeo.
 */
const PICKER_ORDER: readonly (TerrainId | StreetMaterial)[] = [
  ...TERRAINS.filter((terrain) => !isWaterTerrain(terrain)),
  ...STREET_MATERIALS,
  ...TERRAINS.filter(isWaterTerrain),
];

const HINT: Partial<Record<TerrainBrushKind, MessageKey>> = {
  erase: "terrain.hintErase",
  current: "terrain.currentHint",
  currentErase: "terrain.currentHintErase",
  sett: "terrain.hintStreet",
  cobble: "terrain.hintStreet",
  streetErase: "terrain.hintStreetErase",
};

/** O botão da borracha: liga a do que está escolhido e, de novo, volta a pintar. */
function eraserTurn(terrain: TerrainBrushKind): TerrainBrushKind {
  if (terrain === "current") return "currentErase";
  if (terrain === "currentErase") return "current";
  if (terrain === "streetErase") return STREET_MATERIALS[0];
  if (terrain === "erase") return "grass";
  return isStreetMaterial(terrain) ? "streetErase" : "erase";
}

export const TerrainOptions = memo(function TerrainOptions() {
  const t = useT();
  const brush = useApp((s) => s.terrainBrush);
  const floors = useApp((s) => s.floors);
  const paved = useMemo(() => hasFloorPart(floors, "street"), [floors]);
  const painted = useApp((s) => Object.keys(s.terrain).length > 0) || paved;
  const undoCount = useMapUndo((s) => s.terrain);
  const erase = brush.terrain === "erase";
  // Correnteza (água animada): riscar linhas no sentido em que a água corre, ou apagá-las.
  const current = brush.terrain === "current" || brush.terrain === "currentErase";
  const currentErase = brush.terrain === "currentErase";
  const street = onlyStreet(brush.terrain);
  const streetErase = brush.terrain === "streetErase";
  const erasing = erase || currentErase || streetErase;
  const setBrush = (changes: Partial<typeof brush>) => useApp.setState((s) => ({ terrainBrush: { ...s.terrainBrush, ...changes } }));

  async function clearAll() {
    const ok = await confirmAction({
      title: t("terrain.clearTitle"),
      message: t("terrain.clearMessage"),
      confirmLabel: t("terrain.clearConfirm"),
      danger: true,
    });
    if (!ok) return;
    await act("terrain:clear", {});
    await act("floor:clear", { only: "street" });
  }

  return (
    <Box>
      <SimpleGrid cols={4} spacing={4} role="radiogroup" aria-label={t("terrain.pick")}>
        {PICKER_ORDER.map((terrain) => {
          const active = brush.terrain === terrain;
          const label = t(isStreetMaterial(terrain) ? FLOOR_LABEL[terrain] : TERRAIN_LABEL[terrain]);
          return (
            <Tooltip key={terrain} label={label}>
              <ActionIcon
                variant={active ? "filled" : "default"}
                w="100%"
                h={44}
                p={3}
                role="radio"
                aria-checked={active}
                aria-label={label}
                onClick={() => pickTerrain(terrain)}
              >
                {isStreetMaterial(terrain) ? (
                  <GroundSwatch
                    sample={{ kind: "floor", id: terrain }}
                    fallback={<ColorSwatch color={FLOOR_FLAT_COLOR[terrain]} radius="sm" w="100%" h="100%" />}
                  />
                ) : (
                  <GroundSwatch
                    sample={{ kind: "terrain", id: terrain }}
                    fallback={
                      <Image
                        src={`terreno/${TERRAIN_ART[terrain].image}.webp`}
                        h="100%"
                        w="100%"
                        radius="sm"
                        style={{ filter: TERRAIN_ART[terrain].filter }}
                        alt=""
                      />
                    }
                  />
                )}
              </ActionIcon>
            </Tooltip>
          );
        })}
      </SimpleGrid>
      <Group gap="xs" wrap="wrap" align="center" mt={8}>
        <Button
          size="compact-xs"
          variant={erasing ? "filled" : "default"}
          leftSection={<IconEraser size={12} />}
          aria-pressed={erasing}
          onClick={() => setBrush({ terrain: eraserTurn(brush.terrain) })}
        >
          {t(current ? "terrain.currentEraser" : street ? "terrain.streetEraser" : "terrain.eraser")}
        </Button>
        <Tooltip label={t("terrain.currentTip")}>
          <Button
            size="compact-xs"
            variant={current ? "filled" : "default"}
            leftSection={<IconArrowWaveRightUp size={12} />}
            aria-pressed={current}
            onClick={() => setBrush(current ? { terrain: "water", shape: "brush" } : { terrain: "current" })}
          >
            {t("terrain.current")}
          </Button>
        </Tooltip>
        <Tooltip label={t("terrain.undoTip")}>
          <Button
            size="compact-xs"
            variant="default"
            disabled={undoCount === 0}
            leftSection={<IconArrowBackUp size={12} />}
            onClick={() => void undo("terrain")}
          >
            {t("walls.undo")}
          </Button>
        </Tooltip>
        <Button size="compact-xs" variant="subtle" color="red" disabled={!painted} leftSection={<IconTrash size={12} />} onClick={() => void clearAll()}>
          {t("terrain.clear")}
        </Button>
      </Group>
      {!current && rectAllowed(brush.terrain) && (
        <SegmentedControl
          size="xs"
          fullWidth
          mt={8}
          data={[
            { value: "brush", label: t("terrain.shapeBrush") },
            { value: "rect", label: t("terrain.shapeRect") },
          ]}
          value={brush.shape}
          onChange={(value) => setBrush({ shape: value === "rect" ? "rect" : "brush" })}
          aria-label={t("terrain.shape")}
        />
      )}
      {/* Água e afins: a opção sumia sem explicar (B-84). */}
      {!current && !rectAllowed(brush.terrain) && (
        <Text size="xs" c="dimmed" mt={8}>
          {t("terrain.brushOnly")}
        </Text>
      )}
      {!current && (
        <>
          {brush.shape === "brush" && (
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
          {/* As pedras não se misturam com o chão: cada uma entra inteira. */}
          {!street && (
            <Group gap={6} wrap="nowrap" mt={4}>
              <Text size="xs" c="dimmed" w={44} style={{ flex: "none" }}>
                {t("terrain.strength")}
              </Text>
              <Slider
                size="xs"
                style={{ flex: 1 }}
                min={LIMITS.terrainStrength.min}
                max={LIMITS.terrainStrength.max}
                step={0.05}
                value={brush.strength}
                onChange={(strength) => setBrush({ strength })}
                label={(v) => `${Math.round(v * 100)}%`}
                aria-label={t("terrain.strength")}
              />
            </Group>
          )}
        </>
      )}
      <Text size="xs" c="dimmed" mt={6}>
        {t(HINT[brush.terrain] ?? "terrain.hint")}
      </Text>
    </Box>
  );
});
