import { shipAt, shipEnds, shipOutline, type MapConfig, type Ship } from "@rpg/shared";
import { useEffect, useMemo, useState } from "react";
import { Circle, Image as KImage, Layer, Line } from "react-konva";
import { useApp } from "../../store";
import { GroundRenderer } from "../ground/GroundRenderer";
import { useGroundOutputs } from "../ground/groundOutputs";
import { ShipFlat } from "./ShipLayer";
import { SHIP_BOX, shipHandleReach, shipLookKey, type ShipLook } from "./shipLayout";
import { cancelShip, commitShipDraft, shipToPlace, turnShip, useShipDraft } from "./shipTool";

type Grid = Pick<MapConfig, "cellPx" | "offsetX" | "offsetY">;

/** Opacidade do navio que vai ser posto ou movido (a das outras prévias do Construir). */
const PREVIEW_OPACITY = 0.55;
const BRONZE = "#d8b47a";
/** Espera entre os pedidos da imagem: cada um adianta uma faixa do desenho na placa. */
const PICTURE_RETRY_MS = 40;

/** A imagem do navio feita pela placa de vídeo (`null` enquanto não fica pronta). */
function useShipPicture(look: ShipLook): HTMLCanvasElement | null {
  const makePicture = useGroundOutputs((state) => state.shipPicture);
  const [picture, setPicture] = useState<{ key: string; canvas: HTMLCanvasElement } | null>(null);
  const { kind, size, seed, rigging } = look;
  useEffect(() => {
    if (!makePicture) return;
    let timer = 0;
    const paint = () => {
      const asked = { kind, size, seed, rigging };
      const canvas = makePicture(asked);
      if (canvas) setPicture({ key: shipLookKey(asked), canvas });
      else timer = window.setTimeout(paint, PICTURE_RETRY_MS);
    };
    paint();
    return () => window.clearTimeout(timer);
  }, [makePicture, kind, size, seed, rigging]);
  return picture?.key === shipLookKey(look) ? picture.canvas : null;
}

/** O navio da prévia: a imagem da placa, movida e girada pelo Konva; sem WebGL 2, o desenho chapado. */
function ShipGhost({ ship, grid, scale }: { ship: Omit<Ship, "id">; grid: Grid; scale: number }) {
  const groundFailed = useApp((state) => state.groundFailed);
  const picture = useShipPicture(ship);
  if (!GroundRenderer.supported() || groundFailed) return <ShipFlat ship={ship} grid={grid} scale={scale} opacity={PREVIEW_OPACITY} />;
  if (!picture) return null;
  const { centerX, reachX, reachY } = SHIP_BOX[ship.size];
  return (
    <KImage
      image={picture}
      x={grid.offsetX + ship.col * grid.cellPx}
      y={grid.offsetY + ship.row * grid.cellPx}
      width={reachX * 2 * grid.cellPx}
      height={reachY * 2 * grid.cellPx}
      offsetX={(reachX - centerX) * grid.cellPx}
      offsetY={reachY * grid.cellPx}
      rotation={ship.rotation}
      opacity={PREVIEW_OPACITY}
      listening={false}
    />
  );
}

/**
 * Ferramenta Navio no alto do palco: a prévia do que o clique vai pôr, o navio sendo movido ou girado e o escolhido, com
 * a alça de giro à frente da proa. Só ela se redesenha com o mouse.
 */
export function ShipEditLayer({ ships, grid, scale }: { ships: Ship[]; grid: Grid; scale: number }) {
  const { hover, free, draft } = useShipDraft();
  const selectedId = useApp((state) => state.selectedShipId);
  // o pincel muda o que a prévia mostra
  const brush = useApp((state) => state.shipBrush);
  useEffect(() => cancelShip, []);
  const selected = ships.find((ship) => ship.id === selectedId) ?? null;
  const toPlace = useMemo(
    // em cima de um navio, o clique escolhe; com um escolhido, só solta: nada vai ser posto
    () => (hover && !selected && !shipAt(ships, hover) ? shipToPlace(hover, free) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `shipToPlace` lê o pincel do estado do app
    [hover, free, selected, ships, brush],
  );
  const ghost = draft ?? toPlace;
  const outlined = ghost ?? selected;
  const px = (point: { x: number; y: number }) => [grid.offsetX + point.x * grid.cellPx, grid.offsetY + point.y * grid.cellPx];
  const handle = (ship: Omit<Ship, "id">) => {
    const angle = (ship.rotation * Math.PI) / 180;
    const reach = shipHandleReach(ship);
    const [x, y] = px({ x: ship.col + Math.cos(angle) * reach, y: ship.row + Math.sin(angle) * reach });
    return { x, y };
  };
  const turning = selected && { ...selected, ...draft };
  return (
    <Layer>
      {ghost && <ShipGhost ship={ghost} grid={grid} scale={scale} />}
      {outlined && (
        <Line points={shipOutline(outlined).flatMap(px)} closed stroke={BRONZE} strokeWidth={2 / scale} dash={[6 / scale, 4 / scale]} listening={false} />
      )}
      {turning && (
        <Line
          points={[...px(shipEnds(turning)[0]), handle(turning).x, handle(turning).y]}
          stroke={BRONZE}
          strokeWidth={1.5 / scale}
          opacity={0.7}
          listening={false}
        />
      )}
      {selected && turning && (
        <Circle
          name="ship-handle"
          {...handle(turning)}
          radius={8 / scale}
          fill={BRONZE}
          stroke="#2a1608"
          strokeWidth={1.5 / scale}
          hitStrokeWidth={12 / scale}
          draggable
          onDragMove={(event) => {
            const node = event.target;
            const [centerX, centerY] = px({ x: selected.col, y: selected.row });
            const degrees = (Math.atan2(node.y() - centerY, node.x() - centerX) * 180) / Math.PI;
            node.position(handle(turnShip(selected, degrees, event.evt.shiftKey)));
          }}
          onDragEnd={() => commitShipDraft(selected)}
        />
      )}
    </Layer>
  );
}
