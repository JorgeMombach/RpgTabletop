// Conjuntos prontos (B-89, docs/design/biblioteca-de-cenas.md): um pedaço de cena guardado, para pôr em outro lugar.
import type { MapPoint } from "./events";
import type { Combatant, GridKind, GridPos, SceneContent, StoreyContent } from "./types";
import type { LightPoint } from "./light";
import { geometryOf, translatedCell } from "./gridGeometry";
import { houseCorners } from "./house";
import { sconceHasWall } from "./sconce";
import { shipEnds } from "./ship";

/** Versão do formato do arquivo de conjunto: sobe quando muda de um jeito que versões antigas não leem. */
export const KIT_FILE_FORMAT = 1;

/** O que um conjunto leva. O chão pintado, os desenhos e os marcadores ficam com a cena. */
export const KIT_PARTS = ["mobs", "npcs", "props", "torches", "chests", "effects", "walls", "houses", "bridges", "stairs", "ships"] as const;
export type KitPart = (typeof KIT_PARTS)[number];
export type KitPieces = Pick<SceneContent, "mobs" | "npcs"> & Pick<StoreyContent, Exclude<KitPart, "mobs" | "npcs">>;

/** O que a escolha lê da criatura: serve às do estado do client, que podem vir sem a vida. */
type KitCreature = Pick<Combatant, "id" | "pos" | "size" | "summonerId">;
type Pieces<Creature> = Omit<KitPieces, "mobs" | "npcs"> & { mobs: Creature[]; npcs: Creature[] };

export interface SceneKit {
  id: string;
  name: string;
  /** O grid em que foi montado: as casas de um não encaixam no outro. */
  grid: GridKind;
  /** A casa do meio da área guardada: é ela que vai para onde o mestre clica. */
  anchor: GridPos;
  /** Nas posições de quando foi guardado. */
  pieces: KitPieces;
}

/** O que o mestre recebe no estado; as peças vêm à parte (`kit:export`), porque o estado vai inteiro a cada ação. */
export interface KitSummary {
  id: string;
  name: string;
  grid: GridKind;
  /** Mobs e NPCs. */
  creatures: number;
  /** O resto: objetos, tochas, baús, efeitos e construções. */
  things: number;
}

/** Leva as notas do mestre: só ele baixa. */
export interface KitFile extends Omit<SceneKit, "id"> {
  app: "jamals-tabletop";
  kind: "kit";
  format: number;
  appVersion: string;
  savedAt: string;
}

/** Retângulo no mapa, em casas (como as pontas das paredes). */
export interface KitArea {
  from: MapPoint;
  to: MapPoint;
}

const cent = (value: number) => Math.round(value * 100) / 100;
const at = ({ col, row }: MapPoint): LightPoint => ({ x: col, y: row });
/** As casas de uma pintura (col0, row0, col1, row1…). */
const cellsOf = (flat: number[]): GridPos[] => Array.from({ length: flat.length / 2 }, (_, index) => ({ col: flat[index * 2], row: flat[index * 2 + 1] }));

/** Os pontos que têm que caber (no retângulo ou na moldura) para a peça entrar. Criaturas ficam de fora: elas se ajeitam. */
const POINTS: { [Part in Exclude<KitPart, "mobs" | "npcs">]: (piece: KitPieces[Part][number], grid: GridKind) => LightPoint[] } = {
  props: (prop) => [at(prop)],
  torches: (torch) => [at(torch)],
  chests: (chest, grid) => [geometryOf(grid).center(chest)],
  effects: (effect, grid) => (effect.cells ? cellsOf(effect.cells).map(geometryOf(grid).center) : [at(effect.area.origin)]),
  walls: (wall) => [at(wall.from), at(wall.to)],
  houses: houseCorners,
  bridges: (bridge) => [bridge.from, bridge.to],
  stairs: (stair) => stair.points,
  ships: shipEnds,
};

export function kitThingPoints(pieces: KitPieces, grid: GridKind): LightPoint[] {
  return [
    ...pieces.props.flatMap((prop) => POINTS.props(prop, grid)),
    ...pieces.torches.flatMap((torch) => POINTS.torches(torch, grid)),
    ...pieces.chests.flatMap((chest) => POINTS.chests(chest, grid)),
    ...pieces.effects.flatMap((effect) => POINTS.effects(effect, grid)),
    ...pieces.walls.flatMap((wall) => POINTS.walls(wall, grid)),
    ...pieces.houses.flatMap((house) => POINTS.houses(house, grid)),
    ...pieces.bridges.flatMap((bridge) => POINTS.bridges(bridge, grid)),
    ...pieces.stairs.flatMap((stair) => POINTS.stairs(stair, grid)),
    ...pieces.ships.flatMap((ship) => POINTS.ships(ship, grid)),
  ];
}

export const kitCreatureCount = (pieces: KitPieces) => pieces.mobs.length + pieces.npcs.length;
export const kitThingCount = (pieces: KitPieces) => KIT_PARTS.reduce((total, part) => total + pieces[part].length, 0) - kitCreatureCount(pieces);

/**
 * O que está na área e pode ser guardado, menos o que o mestre desmarcou (`without`). O que depende de outra peça sai
 * junto com ela: a arandela sem a parede, o efeito sem quem o conjurou. Invocações e efeitos de jogador nunca entram.
 */
export function kitPiecesIn<Creature extends KitCreature>(
  content: Pieces<Creature>,
  area: KitArea,
  grid: GridKind | undefined,
  { without, playerIds }: { without: ReadonlySet<string>; playerIds: ReadonlySet<string> },
): Pieces<Creature> {
  const kind = grid ?? "square";
  const geometry = geometryOf(kind);
  const [minX, maxX] = [Math.min(area.from.col, area.to.col), Math.max(area.from.col, area.to.col)];
  const [minY, maxY] = [Math.min(area.from.row, area.to.row), Math.max(area.from.row, area.to.row)];
  // Um centésimo de folga: a parede em cima da borda do retângulo está dentro.
  const inside = (points: LightPoint[]) => points.every(({ x, y }) => x >= minX - 0.01 && x <= maxX + 0.01 && y >= minY - 0.01 && y <= maxY + 0.01);
  const pick = <Piece extends { id: string }>(list: Piece[], points: (piece: Piece, grid: GridKind) => LightPoint[]) =>
    list.filter((piece) => !without.has(piece.id) && inside(points(piece, kind)));
  const creatures = (list: Creature[]) =>
    list.filter(({ id, pos, size, summonerId }) => pos !== null && !summonerId && !without.has(id) && inside([geometry.shapeCenter(pos, size)]));

  const [mobs, npcs, walls] = [creatures(content.mobs), creatures(content.npcs), pick(content.walls, POINTS.walls)];
  const creatureIds = new Set([...mobs, ...npcs].map(({ id }) => id));
  const comesAlong = (id: string | null | undefined) => !id || creatureIds.has(id);
  return {
    mobs,
    npcs,
    walls,
    props: pick(content.props, POINTS.props),
    torches: pick(content.torches, POINTS.torches).filter((torch) => torch.style !== "sconce" || sconceHasWall(at(torch), walls)),
    chests: pick(content.chests, POINTS.chests),
    effects: pick(content.effects, POINTS.effects).filter(
      (effect) => !playerIds.has(effect.ownerId) && comesAlong(effect.casterId) && comesAlong(effect.followId),
    ),
    houses: pick(content.houses, POINTS.houses),
    bridges: pick(content.bridges, POINTS.bridges),
    // O conjunto não é de nenhum andar: a escada vai sem o destino.
    stairs: pick(content.stairs, POINTS.stairs).map(({ link: _link, ...stair }) => stair),
    ships: pick(content.ships, POINTS.ships),
  };
}

/** As peças do conjunto com a casa do meio em `to`. Não muda o conjunto. */
export function kitPiecesAt({ pieces, anchor, grid }: Pick<SceneKit, "pieces" | "anchor" | "grid">, to: GridPos): KitPieces {
  const geometry = geometryOf(grid);
  const [start, end] = [geometry.center(anchor), geometry.center(to)];
  const cell = ({ col, row }: GridPos) => translatedCell({ col, row }, anchor, to, grid);
  const spot = ({ col, row }: MapPoint) => ({ col: cent(col + end.x - start.x), row: cent(row + end.y - start.y) });
  const point = ({ x, y }: LightPoint) => ({ x: cent(x + end.x - start.x), y: cent(y + end.y - start.y) });
  const creature = (combatant: KitPieces["mobs"][number]) => ({ ...combatant, pos: combatant.pos && cell(combatant.pos) });
  return {
    mobs: pieces.mobs.map(creature),
    npcs: pieces.npcs.map(creature),
    props: pieces.props.map((prop) => ({ ...prop, ...spot(prop) })),
    torches: pieces.torches.map((torch) => ({ ...torch, ...spot(torch) })),
    chests: pieces.chests.map((chest) => ({ ...chest, ...cell(chest) })),
    effects: pieces.effects.map((effect) => ({
      ...effect,
      area: { ...effect.area, origin: spot(effect.area.origin) },
      ...(effect.cells && {
        cells: cellsOf(effect.cells)
          .map(cell)
          .flatMap(({ col, row }) => [col, row]),
      }),
    })),
    walls: pieces.walls.map((wall) => ({ ...wall, from: spot(wall.from), to: spot(wall.to) })),
    houses: pieces.houses.map((house) => ({ ...house, ...spot(house) })),
    bridges: pieces.bridges.map((bridge) => ({ ...bridge, from: point(bridge.from), to: point(bridge.to) })),
    stairs: pieces.stairs.map((stair) => ({ ...stair, points: stair.points.map(point) })),
    ships: pieces.ships.map((ship) => ({ ...ship, ...spot(ship) })),
  };
}
