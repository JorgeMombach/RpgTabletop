import { houseAt, houseCorners, type House, type MapConfig } from "@rpg/shared";
import { useEffect, useMemo } from "react";
import { Circle, Image as KImage, Layer, Line } from "react-konva";
import { useApp } from "../../store";
import { GroundRenderer } from "../ground/GroundRenderer";
import { HouseFlat } from "./HouseLayer";
import { houseHandleReach, houseReach } from "./houseLayout";
import { cancelHouse, commitHouseDraft, houseToPlace, turnHouse, useHouseDraft } from "./houseTool";
import { useHousePicture } from "./useHousePicture";

type Grid = Pick<MapConfig, "cellPx" | "offsetX" | "offsetY">;

/** Opacidade da casa que vai ser posta ou movida (a das outras prévias do Construir). */
const PREVIEW_OPACITY = 0.55;
const BRONZE = "#d8b47a";

/** A casa da prévia: a imagem da placa, movida e girada pelo Konva; sem WebGL 2, o desenho chapado. */
function HouseGhost({ house, grid, scale }: { house: Omit<House, "id">; grid: Grid; scale: number }) {
  const groundFailed = useApp((state) => state.groundFailed);
  const picture = useHousePicture(house);
  if (!GroundRenderer.supported() || groundFailed) return <HouseFlat house={house} grid={grid} scale={scale} opacity={PREVIEW_OPACITY} />;
  if (!picture) return null;
  const { reachX, reachY } = houseReach(house.model);
  return (
    <KImage
      image={picture}
      x={grid.offsetX + house.col * grid.cellPx}
      y={grid.offsetY + house.row * grid.cellPx}
      width={reachX * 2 * grid.cellPx}
      height={reachY * 2 * grid.cellPx}
      offsetX={reachX * grid.cellPx}
      offsetY={reachY * grid.cellPx}
      rotation={house.rotation}
      opacity={PREVIEW_OPACITY}
      listening={false}
    />
  );
}

/**
 * Ferramenta Casa no alto do palco: a prévia do que o clique vai pôr, a casa sendo movida ou girada e a escolhida, com a
 * alça de giro acima dela. Só ela se redesenha com o mouse.
 */
export function HouseEditLayer({ houses, grid, scale }: { houses: House[]; grid: Grid; scale: number }) {
  const { hover, free, draft } = useHouseDraft();
  const selectedId = useApp((state) => state.selectedHouseId);
  // o pincel muda o que a prévia mostra
  const brush = useApp((state) => state.houseBrush);
  useEffect(() => cancelHouse, []);
  const selected = houses.find((house) => house.id === selectedId) ?? null;
  const toPlace = useMemo(
    // em cima de uma casa, o clique escolhe; com uma escolhida, só solta: nada vai ser posto
    () => (hover && !selected && !houseAt(houses, hover) ? houseToPlace(hover, free) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `houseToPlace` lê o pincel do estado do app
    [hover, free, selected, houses, brush],
  );
  const ghost = draft ?? toPlace;
  const outlined = ghost ?? selected;
  const px = (point: { x: number; y: number }) => [grid.offsetX + point.x * grid.cellPx, grid.offsetY + point.y * grid.cellPx];
  const handle = (house: Omit<House, "id">, reach = houseHandleReach(house.model)) => {
    const angle = (house.rotation * Math.PI) / 180;
    const [x, y] = px({ x: house.col + Math.sin(angle) * reach, y: house.row - Math.cos(angle) * reach });
    return { x, y };
  };
  const turning = selected && { ...selected, ...draft };
  return (
    <Layer>
      {ghost && <HouseGhost house={ghost} grid={grid} scale={scale} />}
      {outlined && (
        <Line points={houseCorners(outlined).flatMap(px)} closed stroke={BRONZE} strokeWidth={2 / scale} dash={[6 / scale, 4 / scale]} listening={false} />
      )}
      {turning && (
        <Line
          points={[...Object.values(handle(turning, houseHandleReach(turning.model) - 0.8)), ...Object.values(handle(turning))]}
          stroke={BRONZE}
          strokeWidth={1.5 / scale}
          opacity={0.7}
          listening={false}
        />
      )}
      {selected && turning && (
        <Circle
          name="house-handle"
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
            const degrees = (Math.atan2(node.y() - centerY, node.x() - centerX) * 180) / Math.PI + 90;
            node.position(handle(turnHouse(selected, degrees, event.evt.shiftKey)));
          }}
          onDragEnd={() => commitHouseDraft(selected)}
        />
      )}
    </Layer>
  );
}
