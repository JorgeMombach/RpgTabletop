/**
 * Mundo de uma cena (B-36, docs/design/mundo.md): um mapa de continentes no lugar do chão, para situar as cenas. A cena
 * guarda o mundo pronto, e não a semente: a receita do gerador pode mudar entre versões. As medidas são em pontos da
 * grade do mundo (`WORLD_COLS` × `WORLD_ROWS`).
 */

import { FULL_WORLD } from "./worldGen/field";

/** Pontos do mundo por casa da cena: o mundo inteiro tem 64 × 40 casas. */
export const WORLD_POINTS_PER_CELL = 10;

/** Como o mundo é desenhado; troca sem mexer nele. */
export const WORLD_STYLES = ["illustrated", "parchment"] as const;
export type WorldStyle = (typeof WORLD_STYLES)[number];

/** Rio da nascente para o fim: x, y e água de cada ponto, em sequência. `mouth` = termina no mar. */
export interface WorldRiver {
  mouth: boolean;
  points: number[];
}

/** A terra: camadas em base64, um byte por ponto (altura; 0 é mar) ou a cada 2 pontos (as outras), e os rios. */
export interface WorldGround {
  elevation: string;
  moisture: string;
  temperature: string;
  mountain: string;
  rivers: WorldRiver[];
}

/** Largura e altura de um mundo, em pontos: o gerado tem sempre `WORLD_COLS` × `WORLD_ROWS`. */
export interface WorldSize {
  cols: number;
  rows: number;
}

/** O mapa do mestre no lugar da terra gerada: a imagem (dataURL) ocupa o mundo todo, que tem o formato dela. */
export interface WorldPicture extends WorldSize {
  image: string;
}

export const isWorldPicture = (ground: WorldGround | WorldPicture): ground is WorldPicture => "image" in ground;

/** Menor lado de um mundo de imagem, em pontos: tira muito comprida é cortada nas pontas. */
export const WORLD_MIN_SIDE = 100;

/** O maior mundo com o formato de uma imagem, em casas inteiras. */
export function pictureWorldSize(width: number, height: number): WorldSize {
  const scale = Math.min(FULL_WORLD.cols / width, FULL_WORLD.rows / height);
  const side = (length: number, most: number) =>
    Math.max(WORLD_MIN_SIDE, Math.min(most, Math.round((length * scale) / WORLD_POINTS_PER_CELL) * WORLD_POINTS_PER_CELL));
  return { cols: side(width, FULL_WORLD.cols), rows: side(height, FULL_WORLD.rows) };
}

/** O que o nome nomeia: dá a letra e a cor. */
export const WORLD_LABEL_KINDS = ["land", "sea", "range", "region", "isle"] as const;
export type WorldLabelKind = (typeof WORLD_LABEL_KINDS)[number];
export const WORLD_LABEL_SIZES = ["small", "normal", "large"] as const;
export type WorldLabelSize = (typeof WORLD_LABEL_SIZES)[number];

/** Nome escrito no mapa, com o meio em (x, y). */
export interface WorldLabel {
  id: string;
  kind: WorldLabelKind;
  text: string;
  x: number;
  y: number;
  size: WorldLabelSize;
  /** Linha que o nome acompanha (a serra): pares x, y. */
  path?: number[];
  /** Inclinação, em graus (o mestre inclina à mão). */
  turn?: number;
  /** O mestre mexeu: aparece sempre, mesmo por cima de outro. */
  fixed?: true;
  /** Só o mestre vê. */
  hidden?: true;
}

/** Desenhos de lugar, de cidade a mina. */
export const WORLD_SYMBOLS = ["city", "town", "village", "port", "fortress", "tower", "ruins", "temple", "camp", "mine"] as const;
export type WorldSymbol = (typeof WORLD_SYMBOLS)[number];

/** Cidade ou outro lugar, com o pé em (x, y). */
export interface WorldPlace {
  id: string;
  symbol: WorldSymbol;
  /** Vazio = sem nome. */
  text: string;
  x: number;
  y: number;
  /** Variação do desenho: duas vilas não saem iguais. */
  seed: number;
  /** O mestre mexeu: o nome aparece sempre. */
  fixed?: true;
  /** Só o mestre vê. */
  hidden?: true;
}

/** Ícones de marcador. `party` = *O grupo está aqui*: no máximo um por mundo. */
export const WORLD_PIN_ICONS = [
  "battle",
  "dungeon",
  "cave",
  "tavern",
  "ship",
  "camp",
  "death",
  "grave",
  "ghost",
  "monster",
  "spider",
  "treasure",
  "key",
  "throne",
  "temple",
  "castle",
  "bridge",
  "magic",
  "danger",
  "mystery",
  "flag",
  "star",
  "party",
] as const;
export type WorldPinIcon = (typeof WORLD_PIN_ICONS)[number];

/** Inclinação máxima de um nome, para cada lado, em graus. */
export const WORLD_MAX_TURN = 60;

/** Marcador: o que aconteceu ou fica em (x, y), com a ponta no lugar. */
export interface WorldPin {
  id: string;
  icon: WorldPinIcon;
  /** Imagem do mestre no lugar do ícone (dataURL já reduzido no cliente). */
  image?: string;
  /** Vazio = só o ícone. */
  text: string;
  x: number;
  y: number;
  /** Cena a que leva: só o mestre recebe. */
  sceneId?: string;
  /** Entrada do diário: o jogador só recebe se ela estiver liberada. */
  journalId?: string;
  /** Só o mestre vê. */
  hidden?: true;
}

export interface WorldMap {
  style: WorldStyle;
  /** Vai por evento próprio (`world`), fora do estado: é pesada e quase nunca muda. */
  ground: WorldGround | WorldPicture;
  labels: WorldLabel[];
  places: WorldPlace[];
  pins: WorldPin[];
}

/** O que o mestre põe no mundo. */
export interface WorldItems {
  labels: WorldLabel;
  places: WorldPlace;
  pins: WorldPin;
}
export type WorldList = keyof WorldItems;

/** Um item para criar ou mudar: vai inteiro. Sem `id`, é novo; `id` que não está no mundo volta com ele (*Desfazer*). */
export type WorldPut = { [List in WorldList]: { list: List; item: Omit<WorldItems[List], "id"> & { id?: string } } }[WorldList];

/** O que vai no estado: sem a terra e, para o jogador, sem o que é só do mestre. `size` só no mundo de imagem. */
export type WorldView = Omit<WorldMap, "ground"> & { size?: WorldSize };

/**
 * Mundo que a pessoa pode abrir na janela *Mapa do mundo*, com qualquer cena no mapa. O mestre recebe todos os da
 * sessão; o jogador, só o que o mestre mostra (no máximo um).
 */
export interface WorldEntry extends WorldView {
  sceneId: string;
  /** É o que os jogadores abrem pelo botão. */
  shared: boolean;
  /** Só para o jogador, com névoa na cena do mundo: as casas à vista, por linha (como na névoa). Ausente = tudo. */
  uncovered?: Record<string, number[]>;
}
