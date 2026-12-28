import { Button, Group, Paper, Text } from "@mantine/core";
import { geometryOf, type ClientState } from "@rpg/shared";
import { useMemo } from "react";
import { Image as KImage, Rect, Shape } from "react-konva";
import { useT } from "../../i18n";
import { cellAt } from "../geometry";
import { usePlaceAim } from "../placeAim";
import { kitOutline, kitPicture } from "./kitPicture";
import { closeKit, kitChoice, useKitTool, type KitStep } from "./kitTool";

/** Dá para ver o chão por baixo, e as peças se reconhecem. */
const GHOST_OPACITY = 0.6;
const BRONZE = "#d8b47a";

interface KitOnMapProps {
  state: ClientState;
  scale: number;
}

/** O que o conjunto mostra no mapa: a área em conferência ou a silhueta no mouse. Só esta peça acompanha o ponteiro. */
export function KitOnMap({ state, scale }: KitOnMapProps) {
  const step = useKitTool((kit) => kit.step);
  if (step?.kind === "review") return <ReviewedArea state={state} step={step} scale={scale} />;
  if (step?.kind === "place") return <KitGhost map={state.battle.map} step={step} />;
  return null;
}

function ReviewedArea({ state, step, scale }: KitOnMapProps & { step: Extract<KitStep, { kind: "review" }> }) {
  const { battle, players } = state;
  const { cellPx, offsetX, offsetY, grid, feetPerCell } = battle.map;
  const outline = useMemo(
    () => kitOutline(kitChoice({ battle, players }, step).chosen, grid ?? "square", feetPerCell),
    [battle, players, step, grid, feetPerCell],
  );
  const { from, to } = step.area;
  return (
    <>
      <Rect
        x={offsetX + from.col * cellPx}
        y={offsetY + from.row * cellPx}
        width={(to.col - from.col) * cellPx}
        height={(to.row - from.row) * cellPx}
        stroke={BRONZE}
        strokeWidth={1.5 / scale}
        dash={[6 / scale, 4 / scale]}
        fill="#d8b47a14"
      />
      <Shape
        x={offsetX}
        y={offsetY}
        sceneFunc={(konva) => {
          const ctx = konva._context as CanvasRenderingContext2D;
          ctx.scale(cellPx, cellPx);
          // o traço claro por cima do escuro lê em qualquer chão
          for (const [color, wide] of [
            ["#1f1b25", 5],
            [BRONZE, 2.5],
          ] as const) {
            ctx.strokeStyle = color;
            ctx.lineWidth = wide / (scale * cellPx);
            ctx.stroke(outline);
          }
        }}
      />
    </>
  );
}

function KitGhost({ map, step }: { map: ClientState["battle"]["map"]; step: Extract<KitStep, { kind: "place" }> }) {
  const at = usePlaceAim((aim) => aim.at);
  const { kit } = step;
  const picture = useMemo(() => kitPicture(kit, map.feetPerCell), [kit, map.feetPerCell]);
  if (!at || !picture) return null;
  const geometry = geometryOf(kit.grid);
  const [start, end] = [geometry.center(kit.anchor), geometry.center(cellAt(at, map))];
  return (
    <KImage
      image={picture.canvas}
      x={map.offsetX + (picture.x + end.x - start.x) * map.cellPx}
      y={map.offsetY + (picture.y + end.y - start.y) * map.cellPx}
      width={picture.width * map.cellPx}
      height={picture.height * map.cellPx}
      opacity={GHOST_OPACITY}
      listening={false}
    />
  );
}

/** A placa que diz o que fazer enquanto o mapa espera o retângulo ou o clique. */
export function KitHint({ compact }: { compact: boolean }) {
  const t = useT();
  const step = useKitTool((kit) => kit.step);
  if (step?.kind !== "area" && step?.kind !== "place") return null;
  return (
    <Paper className="map-hint top" px="md" py="sm" shadow="md">
      <Text size="sm" c="bronze.4" ta="center">
        {step.kind === "area" ? t("kits.drawArea") : t(compact ? "kits.tapPlace" : "kits.clickPlace", { name: step.kit.name })} {!compact && t("kits.esc")}
      </Text>
      <Group justify="center" mt={6}>
        <Button size="compact-sm" variant="default" onClick={closeKit}>
          {t("place.cancel")}
        </Button>
      </Group>
    </Paper>
  );
}
