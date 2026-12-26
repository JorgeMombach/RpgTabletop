import { useEffect, useRef } from "react";
import { groundRuns, type BridgeKind, type GeneratedScene, type GroundKind, type HouseCover, type PropKind } from "@rpg/shared";
import { useT } from "../i18n";
import { HOUSE_PARTS } from "../map/house/houseShapes";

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
 * Plantas desenhadas como copa (raio em casas no tamanho 1), em verdes mais
 * escuros que a grama: a mata aparece como mata, não como pontos.
 */
const CANOPIES: Partial<Record<PropKind, { radius: number; color: string }>> = {
  tree: { radius: 0.8, color: "#2C4426" },
  pine: { radius: 0.62, color: "#213A2A" },
  bush: { radius: 0.4, color: "#3A5530" },
  palm: { radius: 0.7, color: "#35592C" },
  cactus: { radius: 0.34, color: "#2F5130" },
};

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
  sea: "#1E4A66",
  dirtDark: "#46301F",
  cobble: "#8B8375",
};

/** Em lugar fechado a cena pinta a água quase preta (B-35): a prévia mostra o mesmo, não o azul de fora. */
const INDOOR_WATER: Partial<Record<GroundKind, string>> = { waterShallow: "#16302F", waterDeep: "#0D1F20" };
const groundColor = (scene: GeneratedScene, kind: GroundKind) => (scene.indoor && INDOOR_WATER[kind]) || GROUND_COLORS[kind];

/** Cristas das dunas na prévia (o relevo é da pintura cara): sombra e luz, mais fortes quanto mais alta a duna. */
const DUNE_SHADE = "#7C6440";
const DUNE_LIGHT = "#D9C292";
const DUNE_OPACITY = [0, 0.3, 0.55, 0.8] as const;

/** Ameias: um traço claro interrompido (um bloco por casa), para a passarela não ler como corredor fechado. */
const BATTLEMENT_DASH = [0.54, 0.46];
/** Coisas da cidade como retângulos de cor (comprimento e largura em casas), giradas como no mapa. */
const TOWN_PIECES: Partial<Record<PropKind, { length: number; width: number; color: string }>> = {
  marketStall: { length: 1.8, width: 0.8, color: "#A8443A" },
  banner: { length: 0.6, width: 0.6, color: "#8E2B34" },
  ballista: { length: 1.5, width: 0.35, color: "#3A2817" },
};

/** Tabuleiro da ponte na prévia, pelo tipo. */
const BRIDGE_COLORS: Record<BridgeKind, string> = {
  plank: "#8A6A44",
  stone: "#8A847A",
  rope: "#9C8457",
};

/** Telhados na prévia: a água clara, a escura (do outro lado da cumeeira) e a chaminé. */
const ROOF_COLORS: Record<HouseCover, { light: string; dark: string }> = {
  clay: { light: "#A9583A", dark: "#7E3F2B" },
  thatch: { light: "#B39A5C", dark: "#85703F" },
  slate: { light: "#6C7480", dark: "#4C535E" },
  shingle: { light: "#80644A", dark: "#5C4632" },
};
const CHIMNEY_COLOR = "#2A2422";
const CHIMNEY_SIDE = 0.5;

/** As casas só de telhado, ala por ala, com a cumeeira no meio de cada uma. */
function paintRoofs(context: CanvasRenderingContext2D, scene: GeneratedScene) {
  for (const house of scene.houses ?? []) {
    const { light, dark } = ROOF_COLORS[house.cover];
    const { wings, chimneys } = HOUSE_PARTS[house.model];
    context.save();
    context.translate(house.col, house.row);
    context.rotate((house.rotation * Math.PI) / 180);
    for (const [x, y, halfWidth, halfHeight, ridgeAlongY] of wings) {
      context.fillStyle = light;
      context.fillRect(x - halfWidth, y - halfHeight, halfWidth * 2, halfHeight * 2);
      context.fillStyle = dark;
      if (ridgeAlongY) context.fillRect(x, y - halfHeight, halfWidth, halfHeight * 2);
      else context.fillRect(x - halfWidth, y, halfWidth * 2, halfHeight);
    }
    context.fillStyle = CHIMNEY_COLOR;
    for (const [x, y] of chimneys) context.fillRect(x - CHIMNEY_SIDE / 2, y - CHIMNEY_SIDE / 2, CHIMNEY_SIDE, CHIMNEY_SIDE);
    context.restore();
  }
}

/** Plantações como faixas de 2 × 1 casas (com uma fresta entre elas), giradas como no mapa: o campo lê como campo. */
const CROP_COLORS: Partial<Record<PropKind, string>> = { wheat: "#C49A3C", corn: "#6E8F35", vegetables: "#7FA05A" };
const CROP_STRIP = { length: 1.94, width: 0.74 } as const;

/**
 * Barcos e destroços como casco (meio comprimento e meia largura em casas, no
 * tamanho 1), girados como no mapa: na água, um ponto se perde.
 */
const HULLS: Partial<Record<PropKind, { length: number; beam: number }>> = {
  rowboat: { length: 0.75, beam: 0.3 },
  sailboat: { length: 1.1, beam: 0.4 },
  wreckage: { length: 0.6, beam: 0.35 },
};
const HULL_COLOR = "#5A3E26";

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
/**
 * Do lado do chão, a quina de rocha que a parede diagonal corta (as paredes
 * ligam meios de lado de casa: a quina tem ~0,35 casa de altura). Passa da
 * ponta da quina para tapar o serrilhado onde quatro casas se encontram.
 */
const FLOOR_COVER = 0.5;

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
        if (nextCol < 0 || nextRow < 0 || nextCol >= cols || nextRow >= rows) continue;
        const next = nextRow * cols + nextCol;
        if (steps[next] >= 0) continue;
        steps[next] = steps[index] + 1;
        queue.push(next);
      }
  }
  // Sem chão nenhum, tudo no primeiro tom.
  return Uint8Array.from(steps, (distance) => (distance < 0 ? 0 : ROCK_TONE_STEPS.filter((start) => distance >= start).length));
}

/**
 * Caverna: pinta a rocha nos tons do relevo e tapa, do lado da rocha de cada
 * parede, a quina da casa de chão que a parede corta (a prévia pinta por casa;
 * a cena criada corta a pintura pelas paredes).
 */
function paintRockAround(context: CanvasRenderingContext2D, scene: GeneratedScene) {
  const tones = rockTones(scene);
  const toneAt = (col: number, row: number) => ROCK_TONES[tones[row * scene.cols + col]];
  // Passa da casa (contra o risco do fundo) só para o lado que também é
  // rocha: no chão vizinho, a sobra virava um ponto escuro.
  const overlapToward = (col: number, row: number) => (scene.walkable.get(col, row) ? 0 : SEAM_OVERLAP);
  for (let row = 0; row < scene.rows; row++)
    for (let col = 0; col < scene.cols; col++) {
      if (scene.walkable.get(col, row)) continue;
      const toRight = overlapToward(col + 1, row);
      const toBelow = overlapToward(col, row + 1);
      context.fillStyle = toneAt(col, row);
      context.fillRect(col, row, 1 + toRight, 1);
      context.fillRect(col, row, 1, 1 + toBelow);
      if (toRight && toBelow) context.fillRect(col, row, 1 + toRight, 1 + overlapToward(col + 1, row + 1));
    }
  const rockAt = (x: number, y: number) => {
    const col = Math.floor(x);
    const row = Math.floor(y);
    const inside = col >= 0 && row >= 0 && col < scene.cols && row < scene.rows;
    return inside && !scene.walkable.get(col, row) ? { col, row } : null;
  };
  const diagonals: {
    wall: GeneratedScene["walls"][number];
    towardFloor: { x: number; y: number };
  }[] = [];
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
    const behind = rockAt(middle.x - normal.x * 0.6, middle.y - normal.y * 0.6);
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
    if (alongX !== 0 && alongY !== 0) diagonals.push({ wall, towardFloor: { x: -offsetX, y: -offsetY } });
  }
  // Depois de todas as faixas de rocha: a da parede vizinha pintaria por cima.
  for (const { wall, towardFloor } of diagonals) coverRockCorners(context, scene, wall, towardFloor);
}

/**
 * Parede diagonal: cada meio passo dela corta a quina de uma casa. Quando a
 * casa é de rocha, a quina que sobra do lado do chão ganha a cor do chão
 * vizinho (sem isso, um dente escuro no chão).
 */
function coverRockCorners(
  context: CanvasRenderingContext2D,
  scene: GeneratedScene,
  wall: GeneratedScene["walls"][number],
  towardFloor: { x: number; y: number },
) {
  const alongX = wall.to.col - wall.from.col;
  const alongY = wall.to.row - wall.from.row;
  const pieces = Math.round(Math.abs(alongX) * 2);
  const reach = Math.hypot(towardFloor.x, towardFloor.y);
  if (pieces === 0 || reach === 0) return;
  const cover = {
    x: (towardFloor.x / reach) * FLOOR_COVER,
    y: (towardFloor.y / reach) * FLOOR_COVER,
  };
  const sample = {
    x: (towardFloor.x / reach) * 0.6,
    y: (towardFloor.y / reach) * 0.6,
  };
  // Cada remendo passa um pouco das pontas (sem isso, um ponto escuro do
  // serrilhado na quina). Em fração do pedaço, que anda meia casa: 0,1 casa.
  const stretch = 0.2;
  for (let piece = 0; piece < pieces; piece++) {
    const start = {
      x: wall.from.col + (alongX * (piece - stretch)) / pieces,
      y: wall.from.row + (alongY * (piece - stretch)) / pieces,
    };
    const end = {
      x: wall.from.col + (alongX * (piece + 1 + stretch)) / pieces,
      y: wall.from.row + (alongY * (piece + 1 + stretch)) / pieces,
    };
    const middle = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
    // A casa cortada é a do meio do pedaço; a do chão fica do lado do chão.
    if (scene.walkable.get(Math.floor(middle.x), Math.floor(middle.y))) continue;
    const floorCol = Math.floor(middle.x + sample.x);
    const floorRow = Math.floor(middle.y + sample.y);
    if (!scene.walkable.get(floorCol, floorRow)) continue;
    context.fillStyle = groundColor(scene, scene.ground.get(floorCol, floorRow));
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.lineTo(end.x, end.y);
    context.lineTo(end.x + cover.x, end.y + cover.y);
    context.lineTo(start.x + cover.x, start.y + cover.y);
    context.closePath();
    context.fill();
  }
}

/**
 * As dunas da cena: em cada casa com duna, um traço curvo escuro com um claro logo acima; em casas alternadas de
 * linha em linha, para ler como areia ondulada e não como grade.
 */
function paintDunes(context: CanvasRenderingContext2D, scene: GeneratedScene) {
  const { dunes, cols, rows } = scene;
  if (!dunes) return;
  context.lineCap = "round";
  for (let row = 0; row < rows; row++)
    for (let col = row % 2; col < cols; col += 2) {
      const height = dunes[row * cols + col];
      if (height === 0) continue;
      context.globalAlpha = DUNE_OPACITY[height] ?? 0;
      for (const [color, lift] of [
        [DUNE_SHADE, 0.62],
        [DUNE_LIGHT, 0.42],
      ] as const) {
        context.strokeStyle = color;
        context.lineWidth = 0.16;
        context.beginPath();
        context.moveTo(col - 0.35, row + lift + 0.12);
        context.quadraticCurveTo(col + 0.5, row + lift - 0.3, col + 1.35, row + lift + 0.12);
        context.stroke();
      }
    }
  context.globalAlpha = 1;
}

/**
 * Prévia da cena gerada (docs/design/gerador.md), vista de cima em cores chapadas. É só para escolher: o mapa de
 * verdade é o do motor do chão, depois de criar a cena.
 */
export function ScenePreview({ scene }: { scene: GeneratedScene }) {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cellPx = Math.floor(Math.min(PREVIEW_WIDTH / scene.cols, PREVIEW_HEIGHT / scene.rows));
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
      context.fillStyle = groundColor(scene, kind);
      context.fillRect(fromCol, row, toCol - fromCol + SEAM_OVERLAP, 1 + SEAM_OVERLAP);
    });
    if (scene.wallStyle === "rock") paintRockAround(context, scene);
    paintDunes(context, scene);

    // Pontes: o tabuleiro como uma faixa da largura dela, de ponta a ponta.
    context.lineCap = "butt";
    for (const bridge of scene.bridges) {
      context.strokeStyle = BRIDGE_COLORS[bridge.kind];
      context.lineWidth = bridge.width;
      context.beginPath();
      context.moveTo(bridge.from.x, bridge.from.y);
      context.lineTo(bridge.to.x, bridge.to.y);
      context.stroke();
    }

    context.lineCap = "square";
    for (const wall of scene.walls) {
      context.strokeStyle = wall.door ? COLORS.door : COLORS.wall;
      // A parede mais grossa que o traço (a muralha) aparece na grossura dela.
      context.lineWidth = Math.max(wall.door ? 0.35 : 0.22, wall.thickness ?? 0);
      const battlement = wall.style === "battlement";
      context.lineCap = battlement ? "butt" : "square";
      context.setLineDash(battlement ? BATTLEMENT_DASH : []);
      context.beginPath();
      context.moveTo(wall.from.col, wall.from.row);
      context.lineTo(wall.to.col, wall.to.row);
      context.stroke();
    }
    context.setLineDash([]);
    for (const prop of scene.props) {
      if (CANOPIES[prop.kind]) continue;
      const hull = HULLS[prop.kind];
      if (hull) {
        context.fillStyle = HULL_COLOR;
        context.beginPath();
        context.ellipse(prop.col, prop.row, hull.length * prop.size, hull.beam * prop.size, (prop.rotation * Math.PI) / 180, 0, Math.PI * 2);
        context.fill();
        continue;
      }
      const crop = CROP_COLORS[prop.kind];
      if (crop) {
        context.save();
        context.translate(prop.col, prop.row);
        context.rotate((prop.rotation * Math.PI) / 180);
        context.fillStyle = crop;
        context.fillRect(-CROP_STRIP.length / 2, -CROP_STRIP.width / 2, CROP_STRIP.length, CROP_STRIP.width);
        context.restore();
        continue;
      }
      const piece = TOWN_PIECES[prop.kind];
      if (piece) {
        context.save();
        context.translate(prop.col, prop.row);
        context.rotate((prop.rotation * Math.PI) / 180);
        context.fillStyle = piece.color;
        context.fillRect(-piece.length / 2, -piece.width / 2, piece.length, piece.width);
        context.restore();
        continue;
      }
      context.fillStyle = prop.blocks ? COLORS.blocking : COLORS.prop;
      context.beginPath();
      context.arc(prop.col, prop.row, prop.blocks ? 0.35 : 0.2, 0, Math.PI * 2);
      context.fill();
    }
    paintRoofs(context, scene);
    // Árvores e arbustos por cima, como copa (no mapa a copa cobre os tokens).
    for (const prop of scene.props) {
      const canopy = CANOPIES[prop.kind];
      if (!canopy) continue;
      context.fillStyle = canopy.color;
      context.beginPath();
      context.arc(prop.col, prop.row, canopy.radius * prop.size, 0, Math.PI * 2);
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
          context.lineTo(first.x + Math.cos(angle) * radius, first.y + Math.sin(angle) * radius);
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
