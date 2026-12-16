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
/** Degraus desenhados no caracol da prévia. */
const STAIR_PREVIEW_STEPS = 8;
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
 * Rocha em volta da caverna, do pé do paredão para cima: um tom por patamar do
 * relevo (a prévia não tem o relevo, que é da pintura cara).
 */
const ROCK_TONES = ["#1B1820", "#23202A", "#2C2833"] as const;
/** Casas (até o chão mais perto) onde começa o 2º e o 3º tom. */
const ROCK_TONE_STEPS = [4, 7] as const;
/**
 * Quanto a faixa de rocha passa para fora de cada parede, em casas: cobre a
 * quina da casa que a parede diagonal corta (até ~0,6 casa).
 */
const ROCK_COVER = 0.65;

/** Tom da rocha pela distância (em casas, 8 vizinhos) até o chão. */
function rockTones(scene: GeneratedScene): Uint8Array {
  const { cols, rows } = scene;
  const steps = new Int32Array(cols * rows).fill(-1);
  const queue: number[] = [];
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++)
      if (scene.walkable.get(col, row)) {
        steps[row * cols + col] = 0;
        queue.push(row * cols + col);
      }
  for (let head = 0; head < queue.length; head++) {
    const index = queue[head];
    const col = index % cols;
    const row = (index - col) / cols;
    for (let stepRow = -1; stepRow <= 1; stepRow++)
      for (let stepCol = -1; stepCol <= 1; stepCol++) {
        const nextCol = col + stepCol;
        const nextRow = row + stepRow;
        if (nextCol < 0 || nextRow < 0 || nextCol >= cols || nextRow >= rows)
          continue;
        const next = nextRow * cols + nextCol;
        if (steps[next] >= 0) continue;
        steps[next] = steps[index] + 1;
        queue.push(next);
      }
  }
  // Sem chão nenhum, tudo no primeiro tom.
  return Uint8Array.from(steps, (distance) =>
    distance < 0
      ? 0
      : ROCK_TONE_STEPS.filter((start) => distance >= start).length,
  );
}

/**
 * Caverna: pinta a rocha nos tons do relevo e tapa, do lado da rocha de cada
 * parede, a quina da casa de chão que a parede corta (a prévia pinta por casa;
 * a cena criada corta a pintura pelas paredes).
 */
function paintRockAround(
  context: CanvasRenderingContext2D,
  scene: GeneratedScene,
) {
  const tones = rockTones(scene);
  const toneAt = (col: number, row: number) =>
    ROCK_TONES[tones[row * scene.cols + col]];
  for (let row = 0; row < scene.rows; row++)
    for (let col = 0; col < scene.cols; col++) {
      if (scene.walkable.get(col, row)) continue;
      context.fillStyle = toneAt(col, row);
      context.fillRect(col, row, 1 + SEAM_OVERLAP, 1 + SEAM_OVERLAP);
    }
  const rockAt = (x: number, y: number) => {
    const col = Math.floor(x);
    const row = Math.floor(y);
    const inside =
      col >= 0 && row >= 0 && col < scene.cols && row < scene.rows;
    return inside && !scene.walkable.get(col, row) ? { col, row } : null;
  };
  for (const wall of scene.walls) {
    if (wall.door) continue;
    const alongX = wall.to.col - wall.from.col;
    const alongY = wall.to.row - wall.from.row;
    const length = Math.hypot(alongX, alongY);
    if (length === 0) continue;
    const normal = { x: -alongY / length, y: alongX / length };
    const middle = {
      x: (wall.from.col + wall.to.col) / 2,
      y: (wall.from.row + wall.to.row) / 2,
    };
    // A rocha fica do lado em que a casa logo atrás da parede não é chão.
    const ahead = rockAt(middle.x + normal.x * 0.6, middle.y + normal.y * 0.6);
    const behind = rockAt(
      middle.x - normal.x * 0.6,
      middle.y - normal.y * 0.6,
    );
    if (!ahead === !behind) continue;
    const side = ahead ? 1 : -1;
    const rockCell = ahead ?? behind;
    if (!rockCell) continue;
    const offsetX = normal.x * side * ROCK_COVER;
    const offsetY = normal.y * side * ROCK_COVER;
    context.fillStyle = toneAt(rockCell.col, rockCell.row);
    context.beginPath();
    context.moveTo(wall.from.col, wall.from.row);
    context.lineTo(wall.to.col, wall.to.row);
    context.lineTo(wall.to.col + offsetX, wall.to.row + offsetY);
    context.lineTo(wall.from.col + offsetX, wall.from.row + offsetY);
    context.closePath();
    context.fill();
  }
}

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
    if (scene.wallStyle === "rock") paintRockAround(context, scene);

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
    // A entrada por cima: o caracol como um círculo de degraus em leque; a
    // escada de mão (e o caminho) como uma linha com travessas.
    context.strokeStyle = COLORS.wall;
    context.lineWidth = 0.12;
    for (const stair of scene.stairs) {
      const [first, second] = stair.points;
      context.beginPath();
      if (stair.shape === "spiral") {
        const radius = stair.width / 2;
        context.arc(first.x, first.y, radius, 0, Math.PI * 2);
        for (let step = 0; step < STAIR_PREVIEW_STEPS; step++) {
          const angle = (step / STAIR_PREVIEW_STEPS) * Math.PI * 2;
          context.moveTo(first.x, first.y);
          context.lineTo(
            first.x + Math.cos(angle) * radius,
            first.y + Math.sin(angle) * radius,
          );
        }
      } else {
        for (const point of stair.points) context.lineTo(point.x, point.y);
        const length = Math.hypot(second.x - first.x, second.y - first.y);
        const rungs = Math.max(2, Math.round(length * 3));
        // Meia travessa, de lado ao traço (0,3 casa para cada lado).
        const half = {
          x: ((first.y - second.y) / (length || 1)) * 0.3,
          y: ((second.x - first.x) / (length || 1)) * 0.3,
        };
        for (let rung = 0; rung <= rungs; rung++) {
          const along = {
            x: first.x + ((second.x - first.x) * rung) / rungs,
            y: first.y + ((second.y - first.y) * rung) / rungs,
          };
          context.moveTo(along.x - half.x, along.y - half.y);
          context.lineTo(along.x + half.x, along.y + half.y);
        }
      }
      context.stroke();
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
