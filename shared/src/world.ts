/**
 * Mundo de uma cena (B-36, docs/design/mundo.md): um mapa de continentes no lugar do chão, para situar as cenas. A cena
 * guarda o mundo pronto, e não a semente: a receita do gerador pode mudar entre versões. As medidas são em pontos da
 * grade do mundo (`WORLD_COLS` × `WORLD_ROWS`).
 */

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
  /** Só o mestre vê. */
  hidden?: true;
}

export interface WorldMap {
  style: WorldStyle;
  /** Vai por evento próprio (`world`), fora do estado: é pesada e quase nunca muda. */
  ground: WorldGround;
  labels: WorldLabel[];
  places: WorldPlace[];
}

/** O que vai no estado: sem a terra e, para o jogador, sem o que é só do mestre. */
export type WorldView = Omit<WorldMap, "ground">;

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
