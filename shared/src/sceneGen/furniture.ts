import type { MapTorchStyle, PropKind } from "../types";

/**
 * Lugares de mobília da taverna (docs/design/gerador.md, *Taverna: a mobília que falta*): a planta decide **onde**
 * vai cada papel; a tabela `TAVERN_FURNITURE` diz **o que** cada papel vira. Trocar a tabela não mexe na planta nem nas
 * sementes. A mobília de taverna (B-49) trouxe os papéis da mesa comprida e do banco, dos barris de chope atrás do
 * balcão e da bancada da cozinha.
 */
export const TAVERN_ROLES = [
  "table",
  "seat",
  "counter",
  "fireplace",
  "shelf",
  "bed",
  "barrel",
  "storage",
  "stove",
  "lantern",
  "longTable",
  "bench",
  "tap",
  "worktable",
] as const;
export type TavernRole = (typeof TAVERN_ROLES)[number];

/**
 * Um lugar de mobília: centro em casas e giro em graus (0 = de costas para a parede de cima, como os objetos
 * encostados; 90 = de costas para a direita). `length` só no balcão, em casas, ao longo do giro.
 */
export interface TavernPlace {
  role: TavernRole;
  col: number;
  row: number;
  rotation: number;
  length?: number;
}

/**
 * Uma peça de um papel: um objeto ou uma luz, deslocada do centro do lugar. `along` anda no comprimento (para a
 * direita, no giro 0) e `across` para a frente (para longe da parede, no giro 0); os dois giram com o lugar, em
 * quartos de volta. `scale` multiplica o tamanho padrão do objeto; `turn` soma ao giro do lugar; `perCell` repete a
 * peça em cada casa do comprimento do lugar (a fileira do balcão). `exactSize` não sorteia o tamanho (pedaços que se
 * encostam e móveis com o lugar contado); `variant` escolhe o desenho (`PROP_VARIANTS`); `ends` põe as pontas da
 * fileira nos dois extremos (variações 1 e 2, o meio é a 0); `chance` = a peça entra só às vezes (em cada casa).
 * A arandela (`sconce`) vai para a parede mais perto, virada para fora dela.
 */
export type FurniturePiece =
  | {
      prop: PropKind;
      along?: number;
      across?: number;
      scale?: number;
      turn?: number;
      perCell?: boolean;
      exactSize?: boolean;
      variant?: number;
      ends?: boolean;
      chance?: number;
    }
  | { torch: MapTorchStyle; along?: number; across?: number };

export type TavernFurniture = Record<TavernRole, readonly FurniturePiece[]>;

/** Banquetas altas na frente do balcão: em parte das casas. */
const COUNTER_STOOL_CHANCE = 0.6;

/**
 * A mobília da taverna (B-49): mesa redonda com banquetas baixas, mesa comprida com bancos, balcão de pedaços com
 * banquetas altas, lareira de pedra com uma arandela de cada lado (a luz é a da tocha do mapa, B-48), prateleira de
 * garrafas e barris de chope atrás do balcão, e na cozinha o fogão e a bancada.
 */
export const TAVERN_FURNITURE: TavernFurniture = {
  table: [{ prop: "roundTable" }],
  seat: [{ prop: "stool", variant: 1 }],
  counter: [
    { prop: "counter", perCell: true, ends: true, exactSize: true },
    { prop: "stool", perCell: true, across: 0.95, variant: 0, chance: COUNTER_STOOL_CHANCE },
  ],
  fireplace: [
    { prop: "fireplace", exactSize: true },
    { torch: "sconce", along: -1.15 },
    { torch: "sconce", along: 1.15 },
  ],
  shelf: [{ prop: "bottleShelf", exactSize: true }],
  // o desenho da cama é deitado, com a cabeceira à esquerda: um quarto de volta a encosta na parede (B-84)
  bed: [{ prop: "bed", turn: 90 }],
  barrel: [{ prop: "barrel" }, { prop: "barrel", along: 0.8, scale: 0.9 }],
  storage: [{ prop: "crates" }, { prop: "sacks", along: 1.1, across: 0.2 }],
  stove: [{ prop: "kitchenStove", exactSize: true }],
  // A luz de fora (B-48): dos lados da porta e na frente das alas.
  lantern: [{ torch: "lantern" }],
  longTable: [{ prop: "longTable", exactSize: true }],
  bench: [{ prop: "bench", exactSize: true }],
  tap: [{ prop: "aleCask", exactSize: true }],
  worktable: [{ prop: "kitchenTable", exactSize: true }],
};

/** As mesas (as velas vão em cima delas). */
export const TABLE_KINDS: ReadonlySet<PropKind> = new Set<PropKind>(["table", "roundTable", "longTable"]);
