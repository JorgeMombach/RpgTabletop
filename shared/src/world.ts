/**
 * Mapa do mundo (B-36, docs/design/mundo.md): um mapa de continentes para situar as cenas, aberto numa janela à parte. Não
 * é cena (B-78): não vai para a mesa. A sessão guarda o mundo pronto, e não a semente: a receita do gerador pode mudar
 * entre versões. As medidas são em pontos da grade do mundo (`WORLD_COLS` × `WORLD_ROWS`).
 */

import { FULL_WORLD } from "./worldGen/field";

/** O lado de um mundo de imagem é arredondado para este passo, em pontos. */
export const WORLD_SIDE_STEP = 10;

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

/** O maior mundo com o formato de uma imagem, em passos inteiros. */
export function pictureWorldSize(width: number, height: number): WorldSize {
  const scale = Math.min(FULL_WORLD.cols / width, FULL_WORLD.rows / height);
  const side = (length: number, most: number) => Math.max(WORLD_MIN_SIDE, Math.min(most, Math.round((length * scale) / WORLD_SIDE_STEP) * WORLD_SIDE_STEP));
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
  /** Cena a que leva: só o mestre recebe. */
  sceneId?: string;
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
  id: string;
  name: string;
  style: WorldStyle;
  /** Fora do estado, porque é pesada: vai a quem abre a janela (`world:ground`). */
  ground: WorldGround | WorldPicture;
  labels: WorldLabel[];
  places: WorldPlace[];
  pins: WorldPin[];
}

/** Os itens de um mundo que mudou de tamanho: cada um na mesma posição proporcional, sem passar da beirada. */
export function moveToSize({ labels, places, pins }: Pick<WorldMap, "labels" | "places" | "pins">, from: WorldSize, to: WorldSize) {
  if (from.cols === to.cols && from.rows === to.rows) return { labels, places, pins };
  const across = (x: number) => Math.min(to.cols, (x * to.cols) / from.cols);
  const down = (y: number) => Math.min(to.rows, (y * to.rows) / from.rows);
  const placed = <Item extends { x: number; y: number }>(item: Item): Item => ({ ...item, x: across(item.x), y: down(item.y) });
  return {
    labels: labels.map((label) => ({
      ...placed(label),
      ...(label.path && { path: label.path.map((value, index) => (index % 2 === 0 ? across(value) : down(value))) }),
    })),
    places: places.map(placed),
    pins: pins.map(placed),
  };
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

/**
 * O que vai no estado de um mundo que a pessoa pode abrir na janela *Mapa do mundo*: sem a terra e, para o jogador, sem o
 * que é só do mestre. O mestre recebe todos os da sessão; o jogador, só o que o mestre mostra (no máximo um).
 */
export interface WorldEntry extends Omit<WorldMap, "ground" | "name"> {
  /** Só o mestre recebe. */
  name?: string;
  /** Muda quando a terra muda: é a hora de pedir de novo (`world:ground`). */
  land: string;
  /** Só no mundo de imagem; o gerado tem sempre o mesmo tamanho. */
  size?: WorldSize;
  /** É o que os jogadores abrem pelo botão. */
  shared: boolean;
}
