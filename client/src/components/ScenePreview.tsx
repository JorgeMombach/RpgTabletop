import { useEffect, useRef } from "react";
import {
  groundRuns,
  type GeneratedScene,
  type GroundKind,
} from "@rpg/shared";
import { useT } from "../i18n";

/** Tamanho máximo da prévia, em pixels de tela. */
export const PREVIEW_WIDTH = 480;
const PREVIEW_HEIGHT = 320;
/** Quanto cada trecho de chão passa do fim, em casas, para não sobrar emenda. */
const SEAM_OVERLAP = 0.1;

/** Cores da prévia (guia visual): paredes em pergaminho, portas em bronze, luz em ouro. */
const COLORS = {
  wall: "#ECE4D4",
  door: "#A9844F",
  torch: "#F3CF6A",
  prop: "#8A8073",
  blocking: "#B9AE9C",
} as const;

/**
 * Uma cor chapada por tipo de chão do retrato: rocha em tinta, pedra e laje em cinzas quentes, madeira e tapete
 * nos tons do bronze e do sangue, águas em dois azuis, grama em verde musgo.
 */
const GROUND_COLORS: Record<GroundKind, string> = {
  rock: "#141218",
  stone: "#4E4A47",
  stoneLight: "#6B655E",
  flagstone: "#5B5650",
  plank: "#6E5236",
  carpet: "#6B2A30",
  packedEarth: "#6A5A44",
  waterShallow: "#3E6E86",
  waterDeep: "#24465E",
  sand: "#B39B6E",
  grass: "#4C6B3A",
  grassDry: "#7D7A45",
  dirt: "#5E4B37",
};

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

    // Um retângulo por trecho seguido do mesmo chão (a mesma leitura da pintura da cena criada). Cada um passa um
    // pouco do fim (o próximo pinta por cima): com escala de tela fracionada (125%), a borda borrada de dois
    // retângulos encostados deixava um risco do fundo entre as linhas.
    groundRuns(scene.ground, (kind, row, fromCol, toCol) => {
      context.fillStyle = GROUND_COLORS[kind];
      context.fillRect(fromCol, row, toCol - fromCol + SEAM_OVERLAP, 1 + SEAM_OVERLAP);
    });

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
