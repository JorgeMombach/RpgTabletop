import {
  PROP_DEFAULTS,
  pointInsideFrame,
  propClearance,
  randomPointIn,
  touchesWall,
  type GridKind,
  type MapProp,
  type PropKind,
  type SceneFrame,
  type Wall,
} from "@rpg/shared";

/**
 * Pincel de espalhar (cenário, passo 3): distribui objetos nas casas pintadas, sem encavalar. Cada conjunto diz o
 * que entra e com que peso; cada objeto sai com tamanho, giro e variação sorteados.
 */
export const SCATTER_SETS = ["forest", "grove", "rocks", "rubble", "field"] as const;
export type ScatterSet = (typeof SCATTER_SETS)[number];

interface SetEntry {
  kind: PropKind;
  weight: number;
  size: [number, number];
}

const SETS: Record<ScatterSet, SetEntry[]> = {
  // Floresta: árvores fechadas, arbustos entre elas, um toco ou tronco aqui e ali.
  forest: [
    { kind: "tree", weight: 6, size: [0.85, 1.3] },
    { kind: "pine", weight: 2, size: [0.85, 1.3] },
    { kind: "bush", weight: 3, size: [0.8, 1.3] },
    { kind: "stump", weight: 0.5, size: [0.8, 1.2] },
    { kind: "log", weight: 0.5, size: [0.8, 1.1] },
    { kind: "mushrooms", weight: 0.4, size: [0.8, 1.3] },
    { kind: "flowers", weight: 0.3, size: [0.8, 1.2] },
  ],
  // Bosque ralo: poucas árvores, mais arbustos, tocos e pedras.
  grove: [
    { kind: "tree", weight: 2, size: [0.8, 1.15] },
    { kind: "bush", weight: 4, size: [0.7, 1.2] },
    { kind: "stump", weight: 1.5, size: [0.8, 1.2] },
    { kind: "stones", weight: 1.5, size: [0.8, 1.2] },
    { kind: "flowers", weight: 1, size: [0.8, 1.3] },
    { kind: "mushrooms", weight: 0.5, size: [0.8, 1.2] },
  ],
  // Pedregal: pedregulhos e pedras soltas.
  rocks: [
    { kind: "boulder", weight: 5, size: [0.6, 1.5] },
    { kind: "stones", weight: 2.5, size: [0.8, 1.3] },
  ],
  // Entulho: ruína desabada.
  rubble: [
    { kind: "rubble", weight: 5, size: [0.8, 1.4] },
    { kind: "stones", weight: 2, size: [0.8, 1.2] },
    { kind: "planks", weight: 1.2, size: [0.7, 1] },
    { kind: "boulder", weight: 0.8, size: [0.5, 0.9] },
  ],
  // Campo: grama alta balançando, flores, um ou outro arbusto e pedra (vento nas plantas).
  field: [
    { kind: "tallGrass", weight: 6, size: [0.8, 1.4] },
    { kind: "flowers", weight: 2, size: [0.8, 1.2] },
    { kind: "bush", weight: 1, size: [0.7, 1.1] },
    { kind: "stones", weight: 0.3, size: [0.7, 1] },
  ],
};

/** Quanto cada objeto ocupa (raio em casas, no tamanho 1): é o que não deixa encavalar. */
const ROOM: Record<PropKind, number> = {
  tree: 0.95,
  bush: 0.42,
  boulder: 0.55,
  stones: 0.38,
  log: 0.75,
  stump: 0.3,
  rubble: 0.45,
  barrel: 0.3,
  crate: 0.38,
  crates: 0.6,
  planks: 0.55,
  table: 0.6,
  pillar: 0.45,
  statue: 0.55,
  bones: 0.38,
  altar: 0.75,
  tent: 1.1,
  cart: 1.0,
  well: 0.5,
  shelf: 0.8,
  bed: 0.8,
  sacks: 0.4,
  mushrooms: 0.25,
  flowers: 0.35,
  pine: 0.8,
  palm: 0.85,
  tallGrass: 0.35,
  rowboat: 0.7,
  sailboat: 0.8,
  wreckage: 0.55,
  skeleton: 0.5,
  sword: 0.35,
  axe: 0.3,
  spear: 0.5,
  shield: 0.3,
  arrows: 0.3,
  blood: 0.4,
  campfireOut: 0.4,
  cartTipped: 0.75,
  barrelBroken: 0.4,
  crateBroken: 0.4,
  fence: 0.6,
  signpost: 0.3,
  bedroll: 0.4,
  shackles: 0.35,
  cage: 0.45,
  coins: 0.3,
  pottery: 0.35,
  tapestry: 0.55,
  counter: 0.5,
  bench: 0.45,
  stool: 0.3,
  longTable: 0.75,
  roundTable: 0.6,
  bottleShelf: 0.6,
  aleCask: 0.6,
  fireplace: 0.7,
  kitchenStove: 0.55,
  kitchenTable: 0.65,
  tableware: 0.25,
  cactus: 0.45,
  dryBush: 0.45,
  carcass: 1.3,
  wheat: 1,
  corn: 1,
  vegetables: 1,
  haystack: 0.85,
  hayBales: 0.85,
  trough: 0.75,
  scarecrow: 0.4,
  marketStall: 1.15,
  banner: 0.5,
  weaponRack: 0.85,
  ballista: 1,
  pillory: 0.9,
  fountain: 1.45,
  clothesline: 1.35,
};

/** Aleatório com semente (a mesma pincelada sai igual no protótipo). */
export function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

export type ScatterProp = Omit<MapProp, "id" | "above" | "blocks">;

/**
 * Espalha objetos do conjunto nas casas (`cells` = "col,row"), evitando os que já estão no mapa (`taken`).
 * `density` vai de 0,2 (ralo) a 1 (fechado). Devolve no máximo `max` objetos.
 */
export function scatter(
  set: ScatterSet,
  cells: Set<string>,
  density: number,
  taken: Pick<MapProp, "kind" | "col" | "row" | "size">[],
  random: () => number,
  kind: GridKind | undefined,
  /** Paredes: quem cairia em cima de uma fica de fora (o servidor recusaria o lote). */
  walls: Wall[] = [],
  /** Moldura: quem cairia fora também fica de fora, e o resto da pincelada vale (B-71, caso 15). */
  frame?: SceneFrame,
  max = 300,
): ScatterProp[] {
  const picks = SETS[set];
  const total = picks.reduce((s, p) => s + p.weight, 0);
  const list = [...cells].map((k) => k.split(",").map(Number) as [number, number]);
  if (list.length === 0) return [];
  // Vizinhos já postos (os do mapa e os desta pincelada), para não encavalar.
  const placed = taken.map((p) => ({ col: p.col, row: p.row, r: ROOM[p.kind] * p.size }));
  const out: ScatterProp[] = [];
  // Tentativas proporcionais à área: mais densidade, mais tentativas (e o espaçamento aperta um pouco).
  const tries = Math.round(list.length * (0.6 + density * 2.4));
  const squeeze = 1.15 - density * 0.35;
  // Do maior para o menor: as árvores ocupam o espaço, os arbustos enchem os vãos, as peças pequenas vêm por
  // último. Cada tipo tenta na proporção do peso dele (assim toco não sobra numa floresta rala).
  const roomOf = (pick: SetEntry) => ROOM[pick.kind] * PROP_DEFAULTS[pick.kind].size * (pick.size[0] + pick.size[1]);
  const order = [...picks].sort((a, b) => roomOf(b) - roomOf(a));
  for (const pick of order) {
    const mine = Math.round((tries * pick.weight) / total);
    for (let t = 0; t < mine && out.length < max; t++) {
      const [c, r] = list[Math.floor(random() * list.length)];
      // Um ponto dentro da casa pincelada (no hex, dentro do hexágono).
      const point = randomPointIn({ col: c, row: r }, kind, random);
      const col = point.x;
      const row = point.y;
      // o sorteio do conjunto é em volta do tamanho padrão do tipo (B-15: cogumelo espalhado também sai pequeno)
      const size = Math.round(PROP_DEFAULTS[pick.kind].size * (pick.size[0] + random() * (pick.size[1] - pick.size[0])) * 100) / 100;
      const room = ROOM[pick.kind] * size;
      if (placed.some((p) => Math.hypot(p.col - col, p.row - row) < (p.r + room) * squeeze)) continue;
      // em centésimos, como o servidor guarda (e confere a parede)
      const sentCol = Math.round(col * 100) / 100;
      const sentRow = Math.round(row * 100) / 100;
      if (!pointInsideFrame(frame, sentCol, sentRow)) continue;
      if (touchesWall({ x: sentCol, y: sentRow }, propClearance(pick.kind, size), walls)) continue;
      placed.push({ col, row, r: room });
      out.push({ kind: pick.kind, col: sentCol, row: sentRow, size, rotation: Math.floor(random() * 360), seed: Math.floor(random() * 2 ** 16) });
    }
  }
  return out;
}
