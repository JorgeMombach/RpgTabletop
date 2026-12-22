import type { MapTorchStyle, PropKind } from "../types";

/**
 * Lugares de mobília da taverna (docs/design/gerador.md, *Taverna: a mobília que falta*): a planta decide **onde**
 * vai cada papel; a tabela `TAVERN_FURNITURE` diz **o que** cada papel vira hoje. Quando o item dos móveis novos
 * (banco, balcão, lareira) chegar, troca-se só a tabela: a planta e as sementes não mudam.
 */
export const TAVERN_ROLES = ["table", "seat", "counter", "fireplace", "shelf", "bed", "barrel", "storage", "stove", "lantern"] as const;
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
 * peça em cada casa do comprimento do lugar (a fileira do balcão).
 */
export type FurniturePiece =
  | { prop: PropKind; along?: number; across?: number; scale?: number; turn?: number; perCell?: boolean }
  | { torch: MapTorchStyle; along?: number; across?: number };

export type TavernFurniture = Record<TavernRole, readonly FurniturePiece[]>;

/** A mobília de hoje, com os objetos que existem (a tabela do plano da fase 2 do B-35). */
export const TAVERN_FURNITURE: TavernFurniture = {
  table: [{ prop: "table" }],
  seat: [{ prop: "barrel", scale: 0.5 }],
  counter: [{ prop: "crate", perCell: true, turn: 0 }],
  fireplace: [
    { torch: "brazier" },
    { prop: "stones", along: -0.9, across: 0.2 },
    { prop: "stones", along: 0.9, across: 0.2 },
    { prop: "stones", across: 0.9, scale: 0.7 },
  ],
  shelf: [{ prop: "shelf" }],
  bed: [{ prop: "bed" }],
  barrel: [{ prop: "barrel" }, { prop: "barrel", along: 0.8, scale: 0.9 }],
  storage: [{ prop: "crates" }, { prop: "sacks", along: 1.1, across: 0.2 }],
  stove: [{ torch: "brazier" }, { prop: "pottery", along: 1, across: 0.1 }],
  // A luz de fora (B-48): dos lados da porta e na frente das alas.
  lantern: [{ torch: "lantern" }],
};
