import type { MapConfig, SceneMarker } from "@rpg/shared";
import Konva from "konva";
import { useEffect, useMemo, useRef } from "react";
import { Image as KImage, Shape as KShape } from "react-konva";
import { create } from "zustand";
import { useT } from "../i18n";
import { toCellUnits, toWorld, type Point } from "./geometry";
import { addMarker, updateMarker } from "./mapHistory";
import { markerPicture } from "./markerPicture";
import { showPointer } from "./world/WorldPins";

// Marcadores na cena (B-91, docs/design/marcadores-cena.md): a camada do mapa e a dica com o nome.

export const MARKER_NODE = "scene-marker";
/** Nome da camada dos tokens, onde os marcadores são clicados. */
export const TOKEN_LAYER = "token-layer";

/** O marcador com o cartão aberto e o que está sob o mouse, só nesta tela. */
export const useMarkers = create<{ pickedId: string | null; fresh: boolean; hoverId: string | null }>(() => ({ pickedId: null, fresh: false, hoverId: null }));

/** `fresh`: acabou de nascer, o cartão abre com o nome pronto para escrever. */
export const pickMarker = (pickedId: string | null, fresh = false) => useMarkers.setState({ pickedId, fresh, hoverId: null });

/** Põe um marcador (só do mestre até ele liberar) no ponto dado, em casas, e abre o cartão. */
export async function placeMarker(col: number, row: number) {
  const result = await addMarker({ col, row, icon: "flag", name: "", text: "" });
  if (result.ok && result.ids?.[0]) pickMarker(result.ids[0], true);
}

export function useMarkerName(): (marker: Pick<SceneMarker, "name" | "icon">) => string {
  const t = useT();
  return (marker) => marker.name || t(`worldMap.icon.${marker.icon}`);
}

interface SceneMarkersProps {
  markers: readonly SceneMarker[];
  grid: MapConfig;
  /** Zoom do palco: o marcador tem sempre o mesmo tamanho na tela. */
  scale: number;
  clickable: boolean;
  draggable: boolean;
  onPick: (marker: SceneMarker) => void;
}

/**
 * Onde se clica e arrasta, na camada dos tokens e por baixo deles; entre si, o de baixo no mapa cobre o de cima. Não
 * aparecem aqui: a luz da cena os apagaria à noite. Quem os desenha é `MarkerFaces`, acima dela.
 */
export function SceneMarkers({ markers, scale, ...rest }: SceneMarkersProps) {
  const pickedId = useMarkers((s) => s.pickedId);
  const ordered = useMemo(() => [...markers].sort((first, second) => first.row - second.row), [markers]);
  return (
    <>
      {ordered.map((marker) => (
        <MarkerNode key={marker.id} marker={marker} picked={marker.id === pickedId} scale={scale} {...rest} />
      ))}
    </>
  );
}

function MarkerNode({
  marker,
  picked,
  grid,
  scale,
  clickable,
  draggable,
  onPick,
}: Omit<SceneMarkersProps, "markers"> & { marker: SceneMarker; picked: boolean }) {
  // Ctrl + arrastar é o laço do grupo (B-86): o marcador fica onde está.
  const lassoing = useRef(false);
  const picture = markerPicture({ icon: marker.icon, shared: marker.shared === true, picked });
  if (!picture) return null;
  const tip = toWorld({ x: marker.col, y: marker.row }, grid);
  const pick = () => onPick(marker);
  return (
    <KImage
      name={MARKER_NODE}
      id={marker.id}
      image={picture.canvas}
      x={tip.x}
      y={tip.y}
      offsetX={-picture.left}
      offsetY={-picture.top}
      width={picture.width}
      height={picture.height}
      scaleX={1 / scale}
      scaleY={1 / scale}
      opacity={0}
      listening={clickable}
      draggable={draggable}
      dragDistance={4}
      onClick={(event) => event.evt.button === 0 && pick()}
      onTap={pick}
      onMouseEnter={(event) => {
        showPointer(event, "pointer");
        useMarkers.setState({ hoverId: marker.id });
      }}
      onMouseLeave={(event) => {
        showPointer(event, "");
        useMarkers.setState({ hoverId: null });
      }}
      onDragStart={(event) => {
        useMarkers.setState({ hoverId: null });
        lassoing.current = event.evt.ctrlKey || event.evt.metaKey;
        if (lassoing.current) event.target.stopDrag();
      }}
      onDragEnd={(event) => {
        const { target } = event;
        const spot = toCellUnits(target.position(), grid);
        const stay = () => target.position(tip);
        if (lassoing.current) stay();
        // recusado (fora da moldura): volta para onde estava
        else void updateMarker(marker.id, { col: spot.x, row: spot.y }).then((moved) => !moved && stay());
      }}
    />
  );
}

/** Um token a menos que isto do marcador (casas do tamanho dele e pixels da tela) pode cobrir o desenho. */
const COVER_CELLS = 3;
const COVER_PX = 60;

/**
 * O desenho dos marcadores, numa camada acima da luz (legível à noite), com os pixels dos tokens recortados: o token
 * continua na frente, com nome, vida e selos. Segue os nós de `SceneMarkers`, também no meio do arraste.
 */
export function MarkerFaces({ cellPx, scale }: { cellPx: number; scale: number }) {
  const ref = useRef<Konva.Shape>(null);
  const reach = useRef(0);
  reach.current = cellPx * COVER_CELLS + COVER_PX / scale;
  useEffect(() => {
    const layer = ref.current?.getLayer();
    const tokenLayer = layer?.getStage()?.findOne(`.${TOKEN_LAYER}`);
    if (!layer || !(tokenLayer instanceof Konva.Layer)) return;
    let drawn: unknown[] = [];
    let covered = false;
    const follow = () => {
      const nodes = tokenLayer.find<Konva.Image>(`.${MARKER_NODE}`);
      const now = nodes.flatMap((node) => [node.x(), node.y(), node.image()]);
      // Token longe de todo marcador (a vez pulsando, alguém andando): nada a redesenhar.
      const near =
        nodes.length > 0 &&
        tokenLayer.find(".token").some((token) => nodes.some((node) => Math.hypot(token.x() - node.x(), token.y() - node.y()) < reach.current));
      const same = now.length === drawn.length && now.every((value, index) => value === drawn[index]);
      const wasCovered = covered;
      [drawn, covered] = [now, near];
      if (!same || near || wasCovered) layer.draw();
    };
    follow();
    tokenLayer.on("draw.markers", follow);
    return () => void tokenLayer.off("draw.markers");
  }, []);
  return (
    <KShape
      ref={ref}
      listening={false}
      sceneFunc={(context, shape) => {
        const nodes = shape.getStage()?.find<Konva.Image>(`.${MARKER_NODE}`) ?? [];
        const tokens = nodes[0]?.getLayer()?.getCanvas();
        if (!tokens) return;
        const pen = context._context as CanvasRenderingContext2D;
        const ratio = tokens.getPixelRatio();
        // Do ponto do marcador, em pixels da tela: no meio da rodinha só o palco muda de escala, e pela dos nós (a do
        // React, que chega quando ela para) o marcador cresceria junto com o zoom.
        const spots = nodes.map((node) => {
          const tip = node.getLayer()?.getAbsoluteTransform().point(node.position()) ?? { x: 0, y: 0 };
          return {
            node,
            x: Math.round((tip.x - node.offsetX()) * ratio),
            y: Math.round((tip.y - node.offsetY()) * ratio),
            width: node.width() * ratio,
            height: node.height() * ratio,
          };
        });
        // Em pixels da tela, onde as duas camadas coincidem.
        pen.save();
        pen.setTransform(1, 0, 0, 1, 0, 0);
        for (const { node, x, y, width, height } of spots) {
          const picture = node.image();
          if (picture) pen.drawImage(picture, x, y, width, height);
        }
        pen.globalCompositeOperation = "destination-out";
        pen.beginPath();
        for (const { x, y, width, height } of spots) pen.rect(x, y, width, height);
        pen.clip();
        pen.drawImage(tokens._canvas, 0, 0);
        pen.restore();
      }}
    />
  );
}

/** O nome do marcador sob o mouse, em cima dele. No toque, o nome está no cartão. */
export function MarkerTip({ markers, grid, view }: { markers: readonly SceneMarker[]; grid: MapConfig; view: Point & { scale: number } }) {
  const t = useT();
  const nameOf = useMarkerName();
  const hoverId = useMarkers((s) => s.hoverId);
  const marker = markers.find(({ id }) => id === hoverId);
  const picture = marker && markerPicture({ icon: marker.icon, shared: marker.shared === true, picked: false });
  if (!marker || !picture) return null;
  const tip = toWorld({ x: marker.col, y: marker.row }, grid);
  return (
    <div className="game-tip marker-tip" style={{ left: view.x + tip.x * view.scale, top: view.y + tip.y * view.scale + picture.top - 4 }}>
      {nameOf(marker)}
      {!marker.shared && <small>{t("marker.onlyYou")}</small>}
    </div>
  );
}
