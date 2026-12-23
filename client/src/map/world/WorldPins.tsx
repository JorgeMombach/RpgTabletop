import type { WorldPin } from "@rpg/shared";
import type Konva from "konva";
import { useMemo } from "react";
import { Group, Image as KImage } from "react-konva";
import { useImage } from "../useImage";
import { pinPicture } from "./pinPicture";
import { crowding } from "./worldLabels";

/** O que o mestre faz com um marcador na janela; nas cenas, só clicar. */
export interface PinHandlers {
  onPick?: (pin: WorldPin) => void;
  onDragStart?: (pin: WorldPin) => void;
  onDragMove?: (pin: WorldPin, spot: { x: number; y: number }) => void;
  onDragEnd?: (pin: WorldPin, spot: { x: number; y: number }) => void;
}

interface WorldPinsProps extends PinHandlers {
  pins: readonly WorldPin[];
  pickedId?: string | null;
  /** Zoom do palco: o marcador tem sempre o mesmo tamanho na tela. */
  scale: number;
  /** Onde fica o canto do mundo no palco, e quantos pixels do palco tem um ponto. */
  origin: { x: number; y: number };
  pointPx: number;
}

/** Os marcadores do mundo (B-36), de cima para baixo no mapa: o de baixo cobre o de cima. */
export function WorldPins({ pins, pickedId, scale, origin, pointPx, ...handlers }: WorldPinsProps) {
  const ordered = useMemo(() => [...pins].sort((first, second) => first.y - second.y), [pins]);
  const size = crowding({ scale: scale * pointPx, pixelRatio: 1 }) / scale;
  return (
    <>
      {ordered.map((pin) => (
        <PinNode key={pin.id} pin={pin} picked={pin.id === pickedId} size={size} origin={origin} pointPx={pointPx} {...handlers} />
      ))}
    </>
  );
}

interface PinNodeProps extends PinHandlers, Pick<WorldPinsProps, "origin" | "pointPx"> {
  pin: WorldPin;
  picked: boolean;
  /** Pixels do palco por pixel de CSS do desenho. */
  size: number;
}

function PinNode({ pin, picked, size, origin, pointPx, onPick, onDragStart, onDragMove, onDragEnd }: PinNodeProps) {
  const image = useImage(pin.image);
  const { icon, hidden } = pin;
  const picture = useMemo(() => pinPicture({ icon, image, hidden: hidden === true, picked }), [icon, image, hidden, picked]);
  if (!picture) return null;
  const spotOf = (node: Konva.Node) => ({ x: (node.x() - origin.x) / pointPx, y: (node.y() - origin.y) / pointPx });
  const pick = (event: Konva.KonvaEventObject<Event>) => {
    if (!onPick) return;
    event.cancelBubble = true;
    onPick(pin);
  };
  return (
    <Group
      x={origin.x + pin.x * pointPx}
      y={origin.y + pin.y * pointPx}
      listening={onPick !== undefined}
      draggable={onDragMove !== undefined}
      dragDistance={4}
      onClick={pick}
      onTap={pick}
      onMouseEnter={(event) => showPointer(event, "pointer")}
      onMouseLeave={(event) => showPointer(event, "")}
      onDragStart={() => onDragStart?.(pin)}
      onDragMove={(event) => onDragMove?.(pin, spotOf(event.target))}
      onDragEnd={(event) => onDragEnd?.(pin, spotOf(event.target))}
    >
      <KImage image={picture.canvas} x={picture.left * size} y={picture.top * size} width={picture.width * size} height={picture.height * size} />
    </Group>
  );
}

/** Mãozinha em cima do que se clica. */
export function showPointer(event: Konva.KonvaEventObject<Event>, cursor: "pointer" | "") {
  const container = event.target.getStage()?.container();
  if (container) container.style.cursor = cursor;
}
