import {
  BIOMES,
  FULL_WORLD,
  WORLD_COLS,
  WORLD_ROWS,
  type SceneKind,
  type WorldItems,
  type WorldLabelKind,
  type WorldList,
  type WorldPlace,
  type WorldSize,
} from "@rpg/shared";

// O que a edição do mundo precisa saber sem tela nem servidor: juntar mudanças e adivinhar pelo chão.

/** Um nome, lugar ou marcador e a lista em que mora. */
export type Placed = { [List in WorldList]: { list: List; item: WorldItems[List] } }[WorldList];
/** O que esta pessoa mudou e o servidor ainda não devolveu, por `id`; `null` = apagou. */
export type Overrides = { [List in WorldList]: Readonly<Record<string, WorldItems[List] | null>> };

export const NO_OVERRIDES: Overrides = { labels: {}, places: {}, pins: {} };

/** Conteúdo igual, sem olhar a ordem dos campos nem os vazios. */
export function sameItem(first: object, second: object): boolean {
  const flat = (item: object) =>
    JSON.stringify(
      Object.entries(item)
        .filter(([, value]) => value !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : 1)),
    );
  return flat(first) === flat(second);
}

/** A lista do servidor com as mudanças desta pessoa por cima. */
export function mergeItems<Item extends { id: string }>(items: readonly Item[], overrides: Readonly<Record<string, Item | null>>): Item[] {
  const known = new Set(items.map(({ id }) => id));
  const kept = items.flatMap((item) => {
    const change = overrides[item.id];
    return change === undefined ? [item] : change ? [change] : [];
  });
  const added = Object.values(overrides).filter((item): item is Item => item !== null && !known.has(item.id));
  return [...kept, ...added];
}

/** O que ainda falta o servidor devolver; o mesmo objeto se nada mudou. */
export function stillPending<Item extends { id: string }>(items: readonly Item[], overrides: Readonly<Record<string, Item | null>>) {
  const left = Object.entries(overrides).filter(([id, change]) => {
    const item = items.find((candidate) => candidate.id === id);
    return change ? !item || !sameItem(item, change) : item !== undefined;
  });
  return left.length === Object.keys(overrides).length ? overrides : Object.fromEntries(left);
}

const round = (value: number) => Math.round(value * 10) / 10;
const inside = (value: number, most: number) => round(Math.max(0, Math.min(most, value)));

/** O item em outro ponto, sem sair do mundo. Nome que seguia a serra fica reto; o que o mestre moveu aparece sempre. */
export function moved(placed: Placed, spot: { x: number; y: number }, size: WorldSize = FULL_WORLD): Placed {
  const at = { x: inside(spot.x, size.cols), y: inside(spot.y, size.rows) };
  switch (placed.list) {
    case "labels":
      return { list: "labels", item: { ...placed.item, ...at, path: undefined, fixed: true } };
    case "places":
      return { list: "places", item: { ...placed.item, ...at, fixed: true } };
    case "pins":
      return { list: "pins", item: { ...placed.item, ...at } };
  }
}

/** Como o servidor guarda o texto. */
export const tidyText = (text: string) => text.replace(/\s+/g, " ").trim();

const pointAt = (x: number, y: number) =>
  Math.max(0, Math.min(WORLD_ROWS - 1, Math.floor(y))) * WORLD_COLS + Math.max(0, Math.min(WORLD_COLS - 1, Math.floor(x)));

/** Até onde uma montanha, um rio ou um lugar conta como "aqui", em pontos do mundo. */
const NEAR = { peak: 9, river: 5, place: 9 };
const COAST_WIDTH = 4;

const near = (first: { x: number; y: number }, second: { x: number; y: number }, reach: number) => Math.hypot(first.x - second.x, first.y - second.y) < reach;
const mountainous = ({ glyphs }: Land, spot: { x: number; y: number }) => glyphs.some((glyph) => glyph.kind === "peak" && near(glyph, spot, NEAR.peak));

/** O que se lê de um mundo pronto (`PreparedWorld`) para adivinhar pelo chão. */
interface Land {
  /** Vazia no mapa do mestre: ali só se sabe dos lugares. */
  coast: Float32Array;
  tint: Uint8Array;
  glyphs: readonly { kind: string; x: number; y: number }[];
  rivers: readonly { points: readonly { x: number; y: number }[] }[];
}

/** O que o nome novo provavelmente é, pelo chão do ponto; dá para trocar no cartão. */
export function labelKindAt(world: Land, spot: { x: number; y: number }): WorldLabelKind {
  if (world.coast.length === 0) return "region";
  if (world.coast[pointAt(spot.x, spot.y)] < 0) return "sea";
  return mountainous(world, spot) ? "range" : "region";
}

const PLACE_SCENE: Record<WorldPlace["symbol"], SceneKind> = {
  city: "tavern",
  town: "tavern",
  village: "tavern",
  port: "coast",
  fortress: "dungeon",
  tower: "dungeon",
  ruins: "dungeon",
  temple: "dungeon",
  camp: "clearing",
  mine: "cave",
};
const BIOME_SCENE: Partial<Record<(typeof BIOMES)[number], SceneKind>> = {
  taiga: "forest",
  forest: "forest",
  jungle: "forest",
  swamp: "forest",
  desert: "desert",
};

/** O tipo de cena que combina com um ponto: o lugar que está ali; senão, mar, costa, rio, serra ou o bioma. */
export function sceneKindAt(world: Land, places: readonly Pick<WorldPlace, "symbol" | "x" | "y">[], spot: { x: number; y: number }): SceneKind {
  const here = places
    .filter((place) => near(place, spot, NEAR.place))
    .sort((a, b) => Math.hypot(a.x - spot.x, a.y - spot.y) - Math.hypot(b.x - spot.x, b.y - spot.y));
  if (here.length > 0) return PLACE_SCENE[here[0].symbol];
  if (world.coast.length === 0) return "field";
  const at = pointAt(spot.x, spot.y);
  if (Math.abs(world.coast[at]) <= COAST_WIDTH) return "coast";
  if (world.coast[at] < 0) return "sea";
  if (world.rivers.some(({ points }) => points.some((point) => near(point, spot, NEAR.river)))) return "river";
  if (mountainous(world, spot)) return "cave";
  return BIOME_SCENE[BIOMES[world.tint[at]]] ?? "field";
}
