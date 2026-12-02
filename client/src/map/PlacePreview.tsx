import { PROP_DEFAULTS, type MapChest, type MapConfig } from "@rpg/shared";
import { useEffect, useState } from "react";
import { Image as KImage, Shape } from "react-konva";
import { useShallow } from "zustand/react/shallow";
import { useApp } from "../store";
import { drawChest } from "./chestArt";
import { cellAt, cellCenter } from "./geometry";
import { useGroundOutputs } from "./ground/groundOutputs";
import { propSpot } from "./MapProps";
import { TORCH_CELLS } from "./MapTorches";
import { drawMapTorch } from "./mapTorchArt";
import { usePlaceAim } from "./placeAim";
import { drawProp } from "./propArt";
import { PROP_EXTENT } from "./props/propLayout";

/** Opacidade da peça que vai ser posta (aprovada na página de teste do B-12). */
const PREVIEW_OPACITY = 0.5;
/** Lado da imagem do objeto da prévia, em pixels da tela: em degraus (o zoom não refaz a cada passo) e com teto. */
const GHOST_STEP = 32;
const GHOST_MAX = 512;

/**
 * Objeto que vai ser posto, seguindo o mouse: a imagem dele feita uma vez pela placa de vídeo (o mesmo caminho do
 * ícone do painel, na variação que o clique vai pôr), só movida pelo Konva. Desenhar ele no chão refazia as camadas
 * de objetos e o chão a cada movimento (~15 fps na cena pesada do notebook). De dia, sem sombra nem relevo. Sem WebGL 2
 * (ou enquanto a imagem não sai), o desenho 2D do objeto.
 */
function PropGhost({ grid, scale }: { grid: MapConfig; scale: number }) {
  const { at, shift, seed } = usePlaceAim(useShallow((aim) => ({ at: aim.at, shift: aim.shift, seed: aim.propSeed })));
  const kind = useApp((state) => state.propKind);
  const groundFailed = useApp((state) => state.groundFailed);
  const gpuIcon = useGroundOutputs((state) => state.propIcon);
  // no tamanho com que o clique põe (B-15: o padrão do tipo)
  const cellSide = grid.cellPx * PROP_DEFAULTS[kind].size;
  const mapSide = 2 * PROP_EXTENT[kind] * cellSide;
  const pixels = Math.min(GHOST_MAX, Math.max(GHOST_STEP, Math.ceil((mapSide * scale * window.devicePixelRatio) / GHOST_STEP) * GHOST_STEP));
  const [image, setImage] = useState<{ kind: string; seed: number; canvas: HTMLCanvasElement } | null>(null);
  useEffect(() => {
    if (!gpuIcon || groundFailed) return;
    // programa compilando: tenta de novo daqui a pouco (como o ícone do painel)
    let timer = 0;
    let tries = 0;
    const paint = () => {
      const canvas = gpuIcon(kind, pixels, seed);
      if (canvas) setImage({ kind, seed, canvas });
      else if (tries++ < 20) timer = window.setTimeout(paint, 400);
    };
    paint();
    return () => window.clearTimeout(timer);
  }, [kind, pixels, seed, gpuIcon, groundFailed]);
  if (!at) return null;
  const spot = propSpot(at.x, at.y, grid, shift);
  const x = grid.offsetX + spot.col * grid.cellPx;
  const y = grid.offsetY + spot.row * grid.cellPx;
  // a imagem de outra variação ou outro tipo não serve; a de outro tamanho (zoom) serve até a nova sair
  const usable = image && image.kind === kind && image.seed === seed ? image.canvas : null;
  if (usable) return <KImage image={usable} x={x} y={y} width={mapSide} height={mapSide} offsetX={mapSide / 2} offsetY={mapSide / 2} opacity={PREVIEW_OPACITY} listening={false} />;
  return <Shape x={x} y={y} opacity={PREVIEW_OPACITY} listening={false} sceneFunc={(konva) => drawProp(konva._context as CanvasRenderingContext2D, kind, cellSide, seed)} />;
}

/**
 * Objeto, baú e tocha que vão ser postos, seguindo o mouse meio transparentes (B-12): o objeto onde o clique cai (com
 * Shift, no centro da casa), o baú na casa do clique, a tocha no ponto do clique. A arandela tem a prévia dela
 * (`SconcePreview`, grudada na parede). A tocha da prévia é o desenho 2D (o da reserva sem WebGL 2): não acende luz.
 * Só o mestre, com a ferramenta aberta. Passar o mouse redesenha só esta peça, não o mapa.
 */
export function PlacePreview({ grid, scale, chests }: { grid: MapConfig; scale: number; chests: MapChest[] }) {
  const at = usePlaceAim((state) => state.at);
  const { tool, propMode, selectedPropId, chestStyle, torchStyle, torchErase } = useApp(
    useShallow((state) => ({ tool: state.tool, propMode: state.propMode, selectedPropId: state.selectedPropId, chestStyle: state.chestStyle, torchStyle: state.torchStyle, torchErase: state.torchErase })),
  );
  if (!at) return null;
  const side = grid.cellPx;
  // com um objeto escolhido, o clique no vazio só tira a escolha: nada vai ser posto
  if (tool === "props") return propMode === "place" && !selectedPropId ? <PropGhost grid={grid} scale={scale} /> : null;
  if (tool === "chests") {
    const cell = cellAt(at, grid);
    // em cima de um baú, o clique abre o editor dele: nada vai ser posto
    if (chests.some((chest) => chest.col === cell.col && chest.row === cell.row)) return null;
    const center = cellCenter(cell, grid);
    // a base do desenho um pouco abaixo do centro da casa, como o baú posto (ChestShape)
    return <Shape x={center.x} y={center.y + side * 0.42} opacity={PREVIEW_OPACITY} listening={false} sceneFunc={(konva) => drawChest(konva._context as CanvasRenderingContext2D, chestStyle, 0, 0, side, "closed")} />;
  }
  if (tool === "torches" && !torchErase && torchStyle !== "sconce") {
    const size = side * TORCH_CELLS[torchStyle];
    return <Shape x={at.x} y={at.y} opacity={PREVIEW_OPACITY} listening={false} sceneFunc={(konva) => drawMapTorch(konva._context as CanvasRenderingContext2D, torchStyle, 0, 0, size, 0, 0)} />;
  }
  return null;
}
