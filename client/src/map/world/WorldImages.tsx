import { WORLD_COLS, WORLD_ROWS } from "@rpg/shared";
import { useEffect, useRef, useState } from "react";
import { Image as KImage } from "react-konva";
import type { MapView } from "../viewTracker";
import type { PreparedWorld } from "./worldJobs";
import { paintSheet, runSheet, type SheetContent, type SheetView } from "./worldSheet";

/** Lado da folha de fundo (o mundo inteiro, sem nomes), em pixels por ponto do mundo. */
const BACK_SCALE = 2;
/** Folga da folha nítida em volta da tela, em fração dela: o arraste anda por ela sem redesenhar. */
const MARGIN = 0.2;
/** Com menos folga que isto, refaz a folha antes que a beirada apareça. */
const MARGIN_LEFT = 0.08;
/** Espera depois de mudar o zoom: a rodinha manda vários passos seguidos. */
const ZOOM_WAIT_MS = 120;

interface Sheet {
  canvas: HTMLCanvasElement;
  view: SheetView;
}

/** Uma folha com nomes ficou pronta: o que ela mostra e a caixa de cada nome, em pontos do mundo. */
export interface PaintedNames {
  labels: WorldImagesProps["labels"];
  places: WorldImagesProps["places"];
  boxes: Map<string, WorldBox>;
}

export interface WorldBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface WorldImagesProps {
  world: PreparedWorld;
  style: SheetContent["style"];
  labels: NonNullable<SheetContent["names"]>["labels"];
  places: NonNullable<SheetContent["names"]>["places"];
  /** Visão do palco, em pixels de CSS. */
  view: MapView;
  size: { width: number; height: number };
  /** Onde fica o canto do mundo no palco, e quantos pixels do palco tem um ponto. */
  origin: { x: number; y: number };
  pointPx: number;
  onPainted?: (painted: PaintedNames) => void;
}

/** Trecho [de, até) da tela que a folha cobre num eixo, em pixels, sem sair do mundo. */
function cover(worldStart: number, worldLength: number, screen: number): [number, number] {
  const from = Math.max(Math.floor(worldStart), Math.floor(-screen * MARGIN));
  const to = Math.min(Math.ceil(worldStart + worldLength), Math.ceil(screen * (1 + MARGIN)));
  return [from, to];
}

/** A folha que esta visão pede, com os pixels casados com os da tela; `null` com o mundo fora dela. */
function sheetFor({ view, size, origin, pointPx }: Pick<WorldImagesProps, "view" | "size" | "origin" | "pointPx">): SheetView | null {
  const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
  const scale = pointPx * view.scale * pixelRatio;
  const startX = (view.x + origin.x * view.scale) * pixelRatio;
  const startY = (view.y + origin.y * view.scale) * pixelRatio;
  const [left, right] = cover(startX, WORLD_COLS * scale, size.width * pixelRatio);
  const [top, bottom] = cover(startY, WORLD_ROWS * scale, size.height * pixelRatio);
  if (right <= left || bottom <= top) return null;
  return { x: (left - startX) / scale, y: (top - startY) / scale, scale, width: right - left, height: bottom - top, pixelRatio };
}

/** A folha pronta ainda serve: mesmo zoom e a tela dentro dela, com um resto de folga (ou no fim do mundo). */
function stillCovers(sheet: SheetView, wanted: SheetView, size: { width: number; height: number }): boolean {
  if (Math.abs(sheet.scale / wanted.scale - 1) > 1e-6 || sheet.pixelRatio !== wanted.pixelRatio) return false;
  const spare = MARGIN - MARGIN_LEFT;
  const slackX = (size.width * spare * wanted.pixelRatio + 2) / wanted.scale;
  const slackY = (size.height * spare * wanted.pixelRatio + 2) / wanted.scale;
  const { x, y, scale } = wanted;
  return (
    sheet.x <= x + slackX &&
    sheet.y <= y + slackY &&
    sheet.x + sheet.width / scale >= x + wanted.width / scale - slackX &&
    sheet.y + sheet.height / scale >= y + wanted.height / scale - slackY
  );
}

/**
 * O mundo no palco do Konva (B-36, docs/design/mundo.md): duas imagens prontas. Atrás, o mundo inteiro sem nomes; na
 * frente, o que a tela mostra, em resolução cheia. Andar e aproximar só movem as imagens; a da frente é refeita, um
 * pouco por quadro, quando o gesto termina ou a folga dela acaba. Parado, não custa nada.
 */
export function WorldImages({ world, style, labels, places, view, size, origin, pointPx, onPainted }: WorldImagesProps) {
  const painted = useRef(onPainted);
  painted.current = onPainted;
  const [back, setBack] = useState<Sheet | null>(null);
  const [front, setFront] = useState<Sheet | null>(null);
  /** O canvas que saiu da tela, para a próxima folha. */
  const spare = useRef<HTMLCanvasElement | null>(null);
  const shown = useRef<{ sheet: Sheet; content: unknown[] } | null>(null);
  /** A folha sendo feita (ou à espera de começar). */
  const job = useRef<{ view: SheetView; content: unknown[]; cancel: () => void } | null>(null);

  // outro mundo: nada do anterior fica na tela
  useEffect(() => {
    setFront(null);
    shown.current = null;
    setBack(null);
  }, [world]);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    const sheetView: SheetView = { x: 0, y: 0, scale: BACK_SCALE, width: WORLD_COLS * BACK_SCALE, height: WORLD_ROWS * BACK_SCALE, pixelRatio: 1 };
    return runSheet(paintSheet(canvas, { world, style, names: null }, sheetView), () => setBack({ canvas, view: sheetView }));
  }, [world, style]);

  const { x: viewX, y: viewY, scale: viewScale } = view;
  const { width, height } = size;
  useEffect(() => {
    const wanted = sheetFor({ view: { x: viewX, y: viewY, scale: viewScale }, size: { width, height }, origin: { x: origin.x, y: origin.y }, pointPx });
    if (!wanted) return;
    const content = [world, style, labels, places];
    const current = shown.current;
    const sameContent = current !== null && content.every((item, index) => item === current.content[index]);
    const pending = job.current;
    if (pending) {
      if (content.every((item, index) => item === pending.content[index]) && stillCovers(pending.view, wanted, { width, height })) return;
      pending.cancel();
      job.current = null;
    }
    if (sameContent && stillCovers(current.sheet.view, wanted, { width, height })) return;
    const start = () => {
      const canvas = spare.current ?? document.createElement("canvas");
      spare.current = null;
      const stop = runSheet(paintSheet(canvas, { world, style, names: { labels, places } }, wanted), (names) => {
        const sheet = { canvas, view: wanted };
        spare.current = shown.current?.sheet.canvas ?? null;
        shown.current = { sheet, content };
        job.current = null;
        setFront(sheet);
        const boxes = new Map<string, WorldBox>();
        for (const { id, box } of names) {
          const [left, top, right, bottom] = box.map((pixels, side) => (side % 2 ? wanted.y : wanted.x) + pixels / wanted.scale);
          if (id) boxes.set(id, { left, top, right, bottom });
        }
        painted.current?.({ labels, places, boxes });
      });
      job.current = {
        view: wanted,
        content,
        cancel: () => {
          stop();
          spare.current = canvas;
        },
      };
    };
    const zooming = sameContent && Math.abs(current.sheet.view.scale / wanted.scale - 1) > 1e-6;
    const timer = window.setTimeout(start, zooming ? ZOOM_WAIT_MS : 0);
    job.current = { view: wanted, content, cancel: () => window.clearTimeout(timer) };
  }, [world, style, labels, places, viewX, viewY, viewScale, width, height, origin.x, origin.y, pointPx]);

  useEffect(
    () => () => {
      job.current?.cancel();
      job.current = null;
    },
    [],
  );

  const place = ({ canvas, view: sheetView }: Sheet) => ({
    image: canvas,
    x: origin.x + sheetView.x * pointPx,
    y: origin.y + sheetView.y * pointPx,
    width: (sheetView.width / sheetView.scale) * pointPx,
    height: (sheetView.height / sheetView.scale) * pointPx,
  });
  return (
    <>
      {back && <KImage {...place(back)} listening={false} />}
      {front && <KImage {...place(front)} listening={false} />}
    </>
  );
}
