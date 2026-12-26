import { ActionIcon, Center, Group, Loader, Paper, Stack, Text, Tooltip } from "@mantine/core";
import { IconFocusCentered, IconMinus, IconPlus } from "@tabler/icons-react";
import { type WorldSize, type WorldStyle } from "@rpg/shared";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type Konva from "konva";
import { Layer, Stage } from "react-konva";
import { useT } from "../i18n";
import { zoomAround, type MapView } from "../map/viewTracker";
import type { PreparedWorld } from "../map/world/worldJobs";
import type { WorldName, WorldSpot } from "../map/world/worldSheet";
import { WorldImages, type PaintedNames } from "../map/world/WorldImages";

/** Quantas vezes dá para aproximar além do mundo inteiro na tela. */
const CLOSEST = 12;
const ZOOM_STEP = 1.25;
const CORNER = { x: 0, y: 0 };

interface WorldViewerProps {
  world: PreparedWorld;
  style: WorldStyle;
  labels: readonly WorldName[];
  places: readonly WorldSpot[];
  width: number;
  height: number;
  label: string;
  /** Legenda embaixo do mapa; com ela, os botões ficam ao lado e não cobrem a prévia. */
  hint?: string;
  /** O que fica por cima da folha, no palco (marcadores e a edição), em pontos do mundo. */
  overlay?: (view: MapView) => ReactNode;
  onPainted?: (painted: PaintedNames) => void;
  /** Clique ou toque no mapa, fora do que o `overlay` pega. */
  onSpot?: (spot: { x: number; y: number }) => void;
  /** O próximo clique põe algo: a mira no lugar da seta. */
  aiming?: boolean;
}

const fitScale = ({ cols, rows }: WorldSize, width: number, height: number) => Math.min(width / cols, height / rows);
const wholeWorld = (size: WorldSize, width: number, height: number): MapView => {
  const scale = fitScale(size, width, height);
  return { scale, x: (width - size.cols * scale) / 2, y: (height - size.rows * scale) / 2 };
};

/** Não deixa o mundo fugir da janela: cabe inteiro, fica no meio; maior que ela, cobre a janela toda. */
function keepInside({ cols, rows }: WorldSize, view: MapView, width: number, height: number): MapView {
  const along = (start: number, length: number, room: number) => (length <= room ? (room - length) / 2 : Math.min(0, Math.max(room - length, start)));
  return { scale: view.scale, x: along(view.x, cols * view.scale, width), y: along(view.y, rows * view.scale, height) };
}

/** O mapa do mundo numa janela (prévia e *Mapa do mundo*): arrasta, aproxima com a roda, os botões ou dois dedos. */
export function WorldViewer({ world, style, labels, places, width, height, label, hint, overlay, onPainted, onSpot, aiming }: WorldViewerProps) {
  const t = useT();
  const { size } = world;
  const frame = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<MapView>(() => wholeWorld(size, width, height));
  useEffect(() => setView(wholeWorld(size, width, height)), [size, width, height]);

  // O primeiro desenho demora alguns segundos (B-84): sem isto, a janela parecia vazia.
  const [painted, setPainted] = useState(false);

  const zoomAt = (point: { x: number; y: number }, factor: number) =>
    setView((current) => {
      const least = fitScale(size, width, height);
      return keepInside(size, zoomAround(current, point, factor, least, least * CLOSEST), width, height);
    });
  const zoomRef = useRef(zoomAt);
  zoomRef.current = zoomAt;

  // Pinça: em captura e sem `passive`, para o navegador não aproximar a página inteira.
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    let last: { distance: number; x: number; y: number } | null = null;
    const move = (event: TouchEvent) => {
      if (event.touches.length !== 2) return;
      event.preventDefault();
      event.stopPropagation();
      const box = element.getBoundingClientRect();
      const [first, second] = [event.touches[0], event.touches[1]];
      const now = {
        distance: Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY),
        x: (first.clientX + second.clientX) / 2 - box.left,
        y: (first.clientY + second.clientY) / 2 - box.top,
      };
      if (last && last.distance > 0) zoomRef.current(now, now.distance / last.distance);
      last = now;
    };
    const end = () => {
      last = null;
    };
    element.addEventListener("touchmove", move, { capture: true, passive: false });
    element.addEventListener("touchend", end, { capture: true });
    element.addEventListener("touchcancel", end, { capture: true });
    return () => {
      element.removeEventListener("touchmove", move, { capture: true });
      element.removeEventListener("touchend", end, { capture: true });
      element.removeEventListener("touchcancel", end, { capture: true });
    };
  }, []);

  const press = (event: Konva.KonvaEventObject<Event>) => {
    const spot = event.currentTarget.getStage()?.getRelativePointerPosition();
    if (spot) onSpot?.(spot);
  };

  const middle = { x: width / 2, y: height / 2 };
  const buttons = [
    { text: t("map.zoomIn"), icon: IconPlus, run: () => zoomAt(middle, ZOOM_STEP) },
    { text: t("map.zoomOut"), icon: IconMinus, run: () => zoomAt(middle, 1 / ZOOM_STEP) },
    { text: t("map.fit"), icon: IconFocusCentered, run: () => setView(wholeWorld(size, width, height)) },
  ];
  const controls = buttons.map(({ text, icon: Icon, run }) => (
    <Tooltip key={text} label={text} position={hint ? "top" : "right"}>
      <ActionIcon variant="subtle" color="gray" size="lg" aria-label={text} onClick={run}>
        <Icon size={16} />
      </ActionIcon>
    </Tooltip>
  ));
  const map = (
    <div
      ref={frame}
      role="img"
      aria-label={label}
      style={{ position: "relative", width, height, overflow: "hidden", borderRadius: 4, touchAction: "none", cursor: aiming ? "crosshair" : undefined }}
    >
      <Stage
        width={width}
        height={height}
        x={view.x}
        y={view.y}
        scaleX={view.scale}
        scaleY={view.scale}
        draggable
        dragBoundFunc={(position) => {
          const { x, y } = keepInside(size, { ...position, scale: view.scale }, width, height);
          return { x, y };
        }}
        onClick={press}
        onTap={press}
        onDragMove={(event) => {
          // um marcador ou nome arrastado também avisa o palco
          if (event.target !== event.currentTarget) return;
          const { x, y } = event.currentTarget.position();
          setView((current) => ({ ...current, x, y }));
        }}
        onWheel={(event) => {
          event.evt.preventDefault();
          const pointer = event.currentTarget.getStage()?.getPointerPosition();
          if (pointer) zoomAt(pointer, event.evt.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP);
        }}
      >
        <Layer listening={false}>
          <WorldImages
            world={world}
            style={style}
            labels={labels}
            places={places}
            view={view}
            size={{ width, height }}
            origin={CORNER}
            pointPx={1}
            onPainted={(names) => {
              setPainted(true);
              onPainted?.(names);
            }}
          />
        </Layer>
        {overlay?.(view)}
      </Stage>
      {!painted && (
        <Center style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <Stack align="center" gap="xs">
            <Loader />
            <Text size="sm" c="dimmed">
              {t("worldMap.drawing.wait")}
            </Text>
          </Stack>
        </Center>
      )}
      {!hint && (
        <Paper p={2} shadow="md" radius="md" style={{ position: "absolute", left: 8, bottom: 8 }}>
          <Stack gap={2}>{controls}</Stack>
        </Paper>
      )}
    </div>
  );
  if (!hint) return map;
  return (
    <>
      {map}
      <Group justify="space-between" wrap="nowrap" mt={4}>
        <Text size="xs" c="dimmed">
          {hint}
        </Text>
        <Group gap={2} wrap="nowrap">
          {controls}
        </Group>
      </Group>
    </>
  );
}
