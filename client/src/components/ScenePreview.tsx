import { useEffect, useRef } from "react";
import type { GeneratedScene } from "@rpg/shared";
import { useT } from "../i18n";

/** Tamanho máximo da prévia, em pixels de tela. */
export const PREVIEW_WIDTH = 480;
const PREVIEW_HEIGHT = 320;

/** Cores da prévia (guia visual): rocha em tinta, chão em pedra, paredes em pergaminho, portas em bronze, luz em ouro. */
const COLORS = {
  rock: "#141218",
  floor: "#5B5650",
  wall: "#ECE4D4",
  door: "#A9844F",
  torch: "#F3CF6A",
  prop: "#8A8073",
  blocking: "#B9AE9C",
} as const;

/**
 * Prévia da cena gerada (docs/design/gerador.md), vista de cima em cores chapadas. É só para escolher: o mapa de
 * verdade é o do motor do chão, depois de *Criar cena*.
 */
export function ScenePreview({ scene }: { scene: GeneratedScene }) {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cellPx = Math.floor(
    Math.min(PREVIEW_WIDTH / scene.cols, PREVIEW_HEIGHT / scene.rows),
  );
  const width = scene.cols * cellPx;
  const height = scene.rows * cellPx;

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const pixelRatio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio * cellPx, 0, 0, pixelRatio * cellPx, 0, 0);

    context.fillStyle = COLORS.rock;
    context.fillRect(0, 0, scene.cols, scene.rows);
    context.fillStyle = COLORS.floor;
    for (let row = 0; row < scene.rows; row++)
      for (let col = 0; col < scene.cols; col++)
        if (scene.walkable.get(col, row)) context.fillRect(col, row, 1, 1);

    context.lineCap = "square";
    for (const wall of scene.walls) {
      context.strokeStyle = wall.door ? COLORS.door : COLORS.wall;
      context.lineWidth = wall.door ? 0.35 : 0.22;
      context.beginPath();
      context.moveTo(wall.from.col, wall.from.row);
      context.lineTo(wall.to.col, wall.to.row);
      context.stroke();
    }
    for (const prop of scene.props) {
      context.fillStyle = prop.blocks ? COLORS.blocking : COLORS.prop;
      context.beginPath();
      context.arc(prop.col, prop.row, prop.blocks ? 0.35 : 0.2, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = COLORS.torch;
    for (const torch of scene.torches) {
      context.beginPath();
      context.arc(torch.col, torch.row, 0.3, 0, Math.PI * 2);
      context.fill();
    }
  }, [scene, cellPx, width, height]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={t("sceneGen.preview")}
      style={{
        width,
        height,
        display: "block",
        margin: "0 auto",
        borderRadius: 4,
      }}
    />
  );
}
