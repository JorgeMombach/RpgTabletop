import { type PropKind, type Wall } from "@rpg/shared";
import type { StoreyScene } from "../storey";
import type { SceneDraft } from "./draft";
import { refuse } from "./refuse";
import { cellsInShape, insideShape, shapeField, type ShapeInput } from "./shapes";

/** Tirar peças da cena da IA (B-69) e listar as de um pedaço, com o id que `place`, `build` e `remove` usam. */

const cent = (value: number) => Math.round(value * 100) / 100;
const placeText = (col: number, row: number) => `(${cent(col)}, ${cent(row)})`;

/** Grupos que `remove` aceita além dos tipos de objeto. `walls` leva junto as portas e janelas. */
export const REMOVE_GROUPS = ["props", "houses", "lights", "currents", "walls", "doors", "windows", "bridges", "stairs", "ships", "chests", "effects"] as const;
type RemoveGroup = (typeof REMOVE_GROUPS)[number];

export interface RemoveInput {
  ids?: string[];
  kinds?: (PropKind | RemoveGroup)[];
  area?: ShapeInput;
}

interface Place {
  col: number;
  row: number;
}
const fromPlane = ({ x, y }: { x: number; y: number }): Place => ({ col: x, row: y });
const pairs = (numbers: readonly number[]): Place[] => numbers.flatMap((col, index) => (index % 2 === 0 ? [{ col, row: numbers[index + 1] }] : []));
const wallGroup = (wall: Wall): RemoveGroup => (wall.door ? "doors" : wall.window ? "windows" : "walls");

export function remove(draft: SceneDraft, input: RemoveInput): string {
  const { ids, kinds, area } = input;
  const { storey } = draft;
  if (!ids && !kinds) refuse("Diga o que tirar: ids, ou kinds (com area, só naquele pedaço).");
  // efeito que não é pintura é magia de alguém: a IA não vê nem tira
  const painted = storey.effects.filter((effect) => effect.cells);
  const pieces = [
    storey.props,
    storey.houses,
    storey.torches,
    storey.currents,
    storey.walls,
    storey.bridges,
    storey.stairs,
    storey.ships,
    storey.chests,
    painted,
  ];
  const known = new Set(pieces.flatMap((list) => list.map((piece) => piece.id)));
  const missing = (ids ?? []).filter((id) => !known.has(id));
  if (missing.length > 0) refuse(`Não achei: ${missing.join(", ")}. Nada foi tirado.`);
  const field = area ? shapeField(area, storey.map.frame) : null;
  const inArea = ({ col, row }: Place) => !field || insideShape(field, col, row);
  const wants = (id: string, group: PropKind | RemoveGroup, points: readonly Place[]) =>
    ids?.includes(id) || (kinds?.includes(group) && points.some((point) => inArea(point)));

  const removed: string[] = [];
  const notes: string[] = [];
  const count = (label: string, amount: number) => {
    if (amount > 0) removed.push(`${amount} ${label}`);
  };
  const idsOf = (list: readonly { id: string }[]) => list.map((piece) => piece.id);

  const props = storey.props.filter((prop) => wants(prop.id, prop.kind, [prop]) || wants(prop.id, "props", [prop]));
  if (props.length > 0) draft.act("prop:remove", { ids: idsOf(props) });
  count("objeto(s)", props.length);

  const houses = storey.houses.filter((house) => wants(house.id, "houses", [house]));
  if (houses.length > 0) draft.act("house:remove", { ids: idsOf(houses) });
  count("casa(s)", houses.length);

  const currents = storey.currents.filter(({ id, points }) => wants(id, "currents", pairs(points)));
  if (currents.length > 0) draft.act("current:remove", { ids: idsOf(currents) });
  count("correnteza(s)", currents.length);

  // parede sai se está toda na área: a que só passa por ela é de outro lugar
  const walls = storey.walls.filter(
    (wall) => ids?.includes(wall.id) || ((kinds?.includes("walls") || kinds?.includes(wallGroup(wall))) && inArea(wall.from) && inArea(wall.to)),
  );
  if (walls.length === storey.walls.length && walls.length > 0) draft.act("wall:clear", {});
  else for (const wall of walls) draft.act("wall:remove", { id: wall.id });
  count("trecho(s) de parede, porta ou janela", walls.length);
  if (walls.some((wall) => wall.door || wall.window) && walls.length < pieces[4].length) {
    notes.push("Onde havia porta ou janela ficou um vão; para fechar como parede, use build com walls.");
  }

  const torches = storey.torches.filter((torch) => wants(torch.id, "lights", [torch]));
  for (const torch of torches) draft.act("maptorch:remove", { id: torch.id });
  count("luz(es)", torches.length);

  const bridges = storey.bridges.filter(({ id, from, to }) => wants(id, "bridges", [fromPlane(from), fromPlane(to)]));
  if (bridges.length > 0) draft.act("bridge:remove", { ids: idsOf(bridges) });
  count("ponte(s)", bridges.length);

  const stairs = storey.stairs.filter(({ id, points }) => wants(id, "stairs", points.map(fromPlane)));
  if (stairs.length > 0) draft.act("stair:remove", { ids: idsOf(stairs) });
  count("escada(s)", stairs.length);

  const ships = storey.ships.filter((ship) => wants(ship.id, "ships", [ship]));
  if (ships.length > 0) draft.act("ship:remove", { ids: idsOf(ships) });
  count("navio(s)", ships.length);

  const chests = storey.chests.filter((chest) => wants(chest.id, "chests", [{ col: chest.col + 0.5, row: chest.row + 0.5 }]));
  // com loot dentro (ou já aberto por alguém), o baú é do mestre
  const kept = chests.filter((chest) => chest.loot.length > 0 || chest.opened);
  if (kept.some((chest) => ids?.includes(chest.id))) refuse("Esse baú já foi preenchido ou aberto: quem tira é o mestre, no app. Nada foi tirado.");
  const empty = chests.filter((chest) => !kept.includes(chest));
  for (const chest of empty) draft.act("chest:remove", { id: chest.id });
  count("baú(s)", empty.length);
  if (kept.length > 0) notes.push(`${kept.length} baú(s) já preenchido(s) ou aberto(s) ficaram: quem tira é o mestre.`);

  const effects = painted.filter((effect) => ids?.includes(effect.id) || (kinds?.includes("effects") && !field));
  for (const effect of effects) draft.act("effect:remove", { id: effect.id });
  count("efeito(s) pintado(s)", effects.length);
  if (field && kinds?.includes("effects")) {
    const cells = cellsInShape(field);
    if (cells.length > 0) draft.act("effect:paint", { cells: cells.flat(), erase: true });
    removed.push("os efeitos pintados na área");
  }

  return [`Retirados: ${removed.join(", ") || "nada"}.`, ...notes].join("\n");
}

/** Quantas peças a lista de um pedaço da cena mostra. */
const LISTED = 80;

/** As peças de um pedaço, com o id: é por ele que a IA move, muda e tira. */
export function listPieces(content: StoreyScene, area: { col: number; row: number; cols: number; rows: number }): string {
  const inside = ({ col, row }: Place) => col >= area.col && row >= area.row && col <= area.col + area.cols && row <= area.row + area.rows;
  const wallMiddle = (wall: Wall): Place => ({ col: (wall.from.col + wall.to.col) / 2, row: (wall.from.row + wall.to.row) / 2 });
  const walls = content.walls.filter((wall) => [wall.from, wall.to, wallMiddle(wall)].some(inside));
  const span = (from: Place, to: Place) => `de ${placeText(from.col, from.row)} a ${placeText(to.col, to.row)}`;
  const doorState = ({ door, window }: Wall) =>
    [door?.open && "aberta", door?.locked && "trancada", door?.secret && "secreta", window?.closed && "fechada"].filter(Boolean).map((state) => ` ${state}`);
  const pieces = [
    ...content.houses.filter(inside).map((house) => `${house.id} casa ${house.model} ${placeText(house.col, house.row)}`),
    ...content.ships.filter(inside).map((ship) => `${ship.id} navio ${ship.kind} ${ship.size} ${placeText(ship.col, ship.row)} giro ${ship.rotation}`),
    ...content.bridges
      .filter(({ from, to }) => [fromPlane(from), fromPlane(to), { col: (from.x + to.x) / 2, row: (from.y + to.y) / 2 }].some(inside))
      .map(({ id, kind, from, to }) => `${id} ponte ${kind} ${span(fromPlane(from), fromPlane(to))}`),
    ...content.stairs
      .filter(({ points }) => points.map(fromPlane).some(inside))
      .map(({ id, shape, points }) => `${id} escada ${shape} ${span(fromPlane(points[0]), fromPlane(points[points.length - 1]))}`),
    // o nome do baú e o que tem dentro são do mestre
    ...content.chests.filter(inside).map((chest) => `${chest.id} baú ${chest.style} na casa ${placeText(chest.col, chest.row)}`),
    ...content.effects
      .filter(({ cells }) => cells && pairs(cells).some(inside))
      .map(({ id, preset, cells = [] }) => `${id} efeito ${preset} em ${cells.length / 2} casas`),
    ...walls
      .filter((wall) => wall.door || wall.window)
      .map((wall) => `${wall.id} ${wall.door ? "porta" : "janela"}${doorState(wall).join("")} ${span(wall.from, wall.to)}`),
    ...content.torches.filter(inside).map((torch) => `${torch.id} luz ${torch.style} ${placeText(torch.col, torch.row)}`),
    ...content.currents
      .filter(({ points }) => pairs(points).some(inside))
      .map(({ id, points }) => {
        const line = pairs(points);
        return `${id} correnteza ${span(line[0], line[line.length - 1])}`;
      }),
    ...content.props.filter(inside).map((prop) => `${prop.id} ${prop.kind} ${placeText(prop.col, prop.row)}`),
    ...walls.filter((wall) => !wall.door && !wall.window).map((wall) => `${wall.id} parede ${wall.style ?? "da cena"} ${span(wall.from, wall.to)}`),
  ];
  if (pieces.length === 0) return "Peças nesta área: nenhuma.";
  const more = pieces.length > LISTED ? `; e mais ${pieces.length - LISTED} (peça uma área menor)` : "";
  return `Peças nesta área (id tipo lugar): ${pieces.slice(0, LISTED).join("; ")}${more}.`;
}
