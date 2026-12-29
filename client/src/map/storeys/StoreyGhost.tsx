import type { MapConfig, Stair, Wall } from "@rpg/shared";
import type Konva from "konva";
import { useEffect, useMemo, useRef } from "react";
import { Shape } from "react-konva";
import { cutOut, GhostSheets, type GhostSheet, type Under } from "./ghostSheets";

/** Força do contorno (página de teste aprovada em 2026-12-29: docs/design/andares-teste.html). */
const STRENGTH = 0.38;

/**
 * Contorno do andar de baixo (B-88, docs/design/andares.md), só para o mestre: as paredes, portas e escadas de lá, sem cor e
 * transparentes, para alinhar as deste andar. Sai por cima do chão que a placa desenha; por isso, onde este andar tem parede
 * ou escada, o contorno é recortado, e ela aparece inteira.
 */
export function StoreyGhost({ under, walls, stairs, grid }: { under: Under; walls: readonly Wall[]; stairs: readonly Stair[]; grid: MapConfig }) {
  const shape = useRef<Konva.Shape>(null);
  const sheets = useMemo(() => new GhostSheets(under, grid, () => shape.current?.getLayer()?.batchDraw()), [under, grid]);
  useEffect(() => () => sheets.dispose(), [sheets]);
  /** O recorte de cada imagem: mudou uma parede deste andar, só ele é refeito. */
  const cuts = useMemo(() => {
    const done = new WeakMap<GhostSheet, HTMLCanvasElement>();
    return (sheet: GhostSheet) => {
      const canvas = done.get(sheet) ?? cutOut(sheet, walls, stairs, grid);
      done.set(sheet, canvas);
      return canvas;
    };
  }, [walls, stairs, grid]);

  return (
    <Shape
      ref={shape}
      listening={false}
      sceneFunc={(konva) => {
        const ctx = konva._context;
        if (ctx.canvas.width === 0 || ctx.canvas.height === 0) return;
        const sheet = sheets.sheetFor(ctx);
        if (!sheet) return;
        const { left, top, right, bottom } = sheet.area;
        ctx.save();
        ctx.globalAlpha = STRENGTH;
        ctx.drawImage(cuts(sheet), left, top, right - left, bottom - top);
        ctx.restore();
      }}
    />
  );
}
