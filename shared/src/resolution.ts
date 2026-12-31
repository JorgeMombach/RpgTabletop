/**
 * Resolução dinâmica do chão (docs/design/desempenho.md): em computador fraco (placa de vídeo integrada), o desenho do
 * chão (terreno, água, luz, clima, névoa) é o que mais pesa, e o peso segue o número de pixels. Com quadros perdidos
 * enquanto o mapa anima, o chão passa a desenhar com menos pixels, um degrau por vez; liso por um tempo, volta a subir.
 * Em computador bom fica sempre em 100%; o telefone tem um teto mais baixo (`autoCeiling`).
 */

/** Degraus da resolução do chão (fração dos pixels da tela, em cada lado), do melhor ao mínimo. */
export const RESOLUTION_STEPS = [1, 0.85, 0.7, 0.6] as const;

/** Janela observada e quanto dela precisa estar cheia para decidir. */
const WINDOW_MS = 2000;
const DECIDE_MS = 1500;
/** Quadro perdido: passou de um quadro a 60 Hz (com folga). */
const MISSED_FRAME_MS = 20;
/** Mais que esta fração de quadros perdidos desce um degrau; menos que `CALM_SHARE` conta como liso. */
const DOWN_SHARE = 0.25;
const CALM_SHARE = 0.05;
/** Quadro maior que isso é a aba voltando do segundo plano, não o aparelho engasgando. */
const IGNORE_FRAME_MS = 1000;
/** Tempo liso antes de tentar subir um degrau; se engasgar logo depois de subir, dobra (até o máximo). */
const UP_WAIT_MS = 8000;
const UP_WAIT_MAX_MS = 120_000;
/** Desceu até este tempo depois de subir: a subida não aguentou. */
const FAILED_UP_MS = 10_000;

export class ResolutionGovernor {
  private level: number;
  private frames: number[] = [];
  private total = 0;
  private calmSince: number | null = null;
  private upWait = UP_WAIT_MS;
  private raisedAt: number | null = null;

  /**
   * `ceiling`: o degrau mais alto deste aparelho (`autoCeiling`); nunca passa dele. `steps`: quantos degraus há.
   * `start`: onde começa (o mais alto, se não disser).
   */
  constructor(
    private readonly ceiling = 0,
    private readonly steps: number = RESOLUTION_STEPS.length,
    start = ceiling,
  ) {
    this.level = start;
  }

  /** O degrau de agora (0 = o melhor). */
  get step(): number {
    return this.level;
  }

  /** Fração dos pixels da tela (em cada lado) com que o chão desenha agora. */
  get scale(): number {
    return RESOLUTION_STEPS[this.level];
  }

  /** O mapa parou de animar (ou a página saiu de vista): a janela recomeça quando voltar. */
  pause() {
    this.frames = [];
    this.total = 0;
    this.calmSince = null;
  }

  /** Registra um quadro de `frameMs` terminado em `now` (mapa animando); `true` = a resolução mudou. */
  tick(frameMs: number, now: number): boolean {
    if (frameMs <= 0 || frameMs > IGNORE_FRAME_MS) return false;
    this.frames.push(frameMs);
    this.total += frameMs;
    while (this.total > WINDOW_MS && this.frames.length > 1) this.total -= this.frames.shift() ?? 0;
    if (this.total < DECIDE_MS) return false;
    const missed = this.frames.filter((duration) => duration > MISSED_FRAME_MS).length / this.frames.length;
    if (missed > DOWN_SHARE) {
      if (this.level >= this.steps - 1) return false;
      // subiu há pouco e já não aguentou: a próxima subida espera mais
      if (this.raisedAt !== null && now - this.raisedAt < FAILED_UP_MS) this.upWait = Math.min(this.upWait * 2, UP_WAIT_MAX_MS);
      this.raisedAt = null;
      this.level++;
      this.pause();
      return true;
    }
    if (missed >= CALM_SHARE) {
      this.calmSince = null;
      return false;
    }
    this.calmSince ??= now;
    if (this.level <= this.ceiling || now - this.calmSince < this.upWait) return false;
    this.level--;
    this.raisedAt = now;
    this.pause();
    return true;
  }
}

/**
 * Qualidade do mapa (Configurações, de cada aparelho): Automática usa o regulador acima; Nítida fica sempre na
 * resolução da tela (quem prefere nitidez a fluidez); Leve desenha desde o começo no degrau mínimo (computador fraco).
 */
export const MAP_QUALITIES = ["auto", "sharp", "light"] as const;
export type MapQuality = (typeof MAP_QUALITIES)[number];

/** Preferência guardada no navegador: o que não for um nível conhecido (antiga, vazia) vira Automática. */
export function parseMapQuality(raw: unknown): MapQuality {
  return MAP_QUALITIES.find((quality) => quality === raw) ?? "auto";
}

/**
 * O degrau mais alto da Automática (B-62). O telefone bom aguenta 100% sem perder quadro, então o regulador nunca baixa,
 * e ele esquenta: lá, a Automática fica em 70% (metade dos pixels). Só com a tela densa, onde quase não se nota.
 */
export function autoCeiling(phone: boolean, density: number): number {
  return phone && density >= 2 ? RESOLUTION_STEPS.indexOf(0.7) : 0;
}

/** Densidade das camadas do Konva: no telefone, no máximo 2, como o chão (com 3, são mais que o dobro dos pixels). */
export function stageDensity(phone: boolean, density: number): number {
  return phone ? Math.min(density, 2) : density;
}

/** A resolução do chão para o nível escolhido; `dynamic` é a do regulador (vale só na Automática). */
export function qualityResolution(quality: MapQuality, dynamic: number): number {
  if (quality === "sharp") return 1;
  if (quality === "light") return RESOLUTION_STEPS[RESOLUTION_STEPS.length - 1];
  return dynamic;
}

/**
 * Resolução do chão durante o arraste e o zoom (B-08, fase 1): na placa integrada fraca, o desenho completo em
 * resolução cheia travava a placa por 100–330 ms a cada vez que o mapa saía da folga; com os pixels da Leve o gesto
 * fica liso. O desenho nítido vem ao soltar. Na Nítida o gesto continua em resolução cheia. Com a placa no limite
 * (`strainedMap`), nem os pixels da Leve bastam num mapa maior que Full HD: o gesto usa `STRAINED_GESTURE` (B-106).
 */
export function gestureResolution(quality: MapQuality, current: number, ceiling: number): number {
  if (quality === "sharp") return current;
  const gesture = strainedMap(quality, current, ceiling) ? STRAINED_GESTURE : RESOLUTION_STEPS[RESOLUTION_STEPS.length - 1];
  return Math.min(current, gesture);
}

/** Resolução do arraste com a placa no limite: medida no notebook com 2400 × 1285 pixels de mapa (B-106). */
export const STRAINED_GESTURE = 0.45;

/**
 * A placa está no limite: na Automática, o regulador já teve de baixar do teto do aparelho (`ceiling`, a fração do
 * degrau mais alto). O regulador não conta os quadros do gesto; este é o sinal de que o gesto precisa pesar menos.
 */
export function strainedMap(quality: MapQuality, current: number, ceiling: number): boolean {
  return quality === "auto" && current < ceiling;
}

/** Intervalo entre os desenhos da animação do chão (30 por segundo). */
export const GROUND_FRAME_MS = 33;

/**
 * Degraus do chão no telão (B-94): do melhor ao mínimo. Primeiro a água e as plantas andam em menos quadros, e só depois
 * o desenho perde pixels: de longe, numa tela que quase não se mexe, a nitidez aparece mais.
 */
export const BIG_SCREEN_STEPS = [
  { resolution: 1, frameMs: GROUND_FRAME_MS },
  { resolution: 1, frameMs: 66 },
  { resolution: 1, frameMs: 100 },
  { resolution: 0.85, frameMs: 100 },
  { resolution: 0.7, frameMs: 100 },
  { resolution: 0.6, frameMs: 100 },
] as const;

/**
 * O regulador do telão. No computador da mesa, os dois mapas dividem a placa de vídeo, e quem cede é o telão: ele começa
 * no mínimo e só sobe enquanto nada engasga. Em aparelho próprio, começa no melhor.
 */
export function bigScreenGovernor(sharesComputer: boolean): ResolutionGovernor {
  return new ResolutionGovernor(0, BIG_SCREEN_STEPS.length, sharesComputer ? BIG_SCREEN_STEPS.length - 1 : 0);
}
