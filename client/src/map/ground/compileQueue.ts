/**
 * Por quem um programa compila: a cena na tela, a amostra de um painel aberto ou o preparo em segundo plano. Os dois
 * primeiros têm gente esperando: dividem as vagas da frente. O preparo tem uma vaga só, e só com as da frente vazias.
 */
export type CompileFor = "scene" | "sample" | "background";

/** Um programa esperando a vaga de compilação: `owner` = o cache que pediu; `rank` maior sai antes. */
interface CompileJob {
  owner: object;
  key: unknown;
  start: (reason: CompileFor) => void;
  rank: number;
  /** Amostra de um painel aberto: usa as vagas da frente e não espera `held`. */
  sample: boolean;
}

/** Um programa compilando. */
interface RunningCompile {
  program: object;
  finished: () => boolean;
  /** Ocupa uma vaga da frente (da cena ou de um painel aberto). */
  front: boolean;
  /** O último desenho da cena pediu este programa: falta uma parte na tela até ele terminar. */
  needed: boolean;
}

/** Teto das vagas da frente: com 8 no notebook (12 núcleos) a cena sai pouco antes, e os quadros engasgam mais. */
const MAX_FRONT_LANES = 6;

/**
 * Quantos programas com gente esperando compilam ao mesmo tempo: metade dos núcleos do aparelho (o resto fica para a
 * página, o servidor e a placa). A compilação é conta de processador, e uma cidade precisa de uns 55 programas (B-81).
 */
export function frontLanesFor(cores: number | undefined): number {
  return Math.min(MAX_FRONT_LANES, Math.max(1, Math.floor((cores ?? 4) / 2)));
}

/**
 * Os programas da placa que esperam a vez de compilar. Primeiro o que a cena na tela pediu e ainda
 * não tem (`drawScene`, B-81: sem isso ela aparecia por partes, disputando a vaga com os ícones); depois o painel que o
 * mestre abriu (`rush`: a amostra de uma ponte, 1,5 s de compilação, esperava uns 18 s pelos objetos); por último o
 * preparo em segundo plano, que pede dezenas ao abrir o mapa e compila um por vez (B-49: ninguém está esperando, e assim
 * os quadros saem entre um e outro). A cena não espera um programa do preparo que já começou (o da escada leva 30 s).
 * Sem WebGL aqui, para testar no Node.
 */
export class CompileQueue {
  private jobs: CompileJob[] = [];
  /** O que o último desenho da cena pediu e não achou pronto: refeito a cada desenho (outra cena, outra lista). */
  private sceneJobs: CompileJob[] = [];
  private drawing = false;
  private samplingDraw = false;
  private running: RunningCompile[] = [];
  /** Pressa dos pedidos de agora (0 = nenhuma) e a do último `rush`: o painel aberto por último vem primeiro. */
  private rank = 0;
  private lastRank = 0;
  private sampling = false;
  /**
   * Enquanto devolve `true`, o preparo não sai da fila: a placa não entrega a imagem de um painel enquanto compila outra
   * coisa. A cena e as amostras do próprio painel não esperam por isso.
   */
  held: () => boolean = () => false;

  constructor(private readonly frontLanes = 1) {}

  get length(): number {
    return this.jobs.length + this.sceneJobs.length;
  }

  /** A cena na tela ainda espera a vez de algum programa. */
  get sceneWaiting(): boolean {
    return this.sceneJobs.length > 0;
  }

  /** Falta na tela algo que o último desenho da cena pediu: esperando a vez ou compilando. */
  get sceneLoading(): boolean {
    this.releaseFinished();
    return this.sceneWaiting || this.running.some(({ needed }) => needed);
  }

  /** O pedido de agora vem do desenho da cena. */
  get sceneDrawing(): boolean {
    return this.drawing;
  }

  /**
   * Os pedidos feitos dentro de `request` passam na frente dos outros painéis e do preparo. `samples`: são as amostras
   * que o painel aberto mostra, e compilam várias ao mesmo tempo.
   */
  rush(request: () => void, samples = false) {
    this.rank = ++this.lastRank;
    this.sampling = samples;
    try {
      request();
    } finally {
      this.rank = 0;
      this.sampling = false;
    }
  }

  /**
   * Os pedidos feitos dentro de `draw` são da cena na tela e passam na frente de tudo. `partial`: o desenho é só de uma
   * parte (os efeitos), e o que o último desenho inteiro pediu continua valendo.
   */
  drawScene(draw: () => void, partial = false) {
    if (!partial) {
      this.sceneJobs = [];
      for (const compile of this.running) compile.needed = false;
    }
    this.drawing = true;
    try {
      draw();
    } finally {
      this.drawing = false;
    }
  }

  /** O desenho de agora é a amostra de um painel, com os programas do mapa. */
  get sampleDrawing(): boolean {
    return this.samplingDraw;
  }

  /** O que `draw` pedir e não achar pronto falta só para a amostra de um painel, não para o mapa (`PendingPrograms`). */
  drawSample<Result>(draw: () => Result): Result {
    this.samplingDraw = true;
    try {
      return draw();
    } finally {
      this.samplingDraw = false;
    }
  }

  /** Põe na fila; o que já esperava só ganha a pressa de agora (e não perde a que tinha). */
  add(owner: object, key: unknown, start: CompileJob["start"]) {
    if (this.drawing) {
      if (!this.sceneJobs.some((job) => job.owner === owner && job.key === key)) this.sceneJobs.push({ owner, key, start, rank: 0, sample: false });
      return;
    }
    const known = this.jobs.find((job) => job.owner === owner && job.key === key);
    if (known && known.rank >= this.rank) return;
    if (known) this.jobs.splice(this.jobs.indexOf(known), 1);
    const behind = this.jobs.findIndex((job) => job.rank < this.rank);
    this.jobs.splice(behind < 0 ? this.jobs.length : behind, 0, { owner, key, start, rank: this.rank, sample: this.sampling });
  }

  /**
   * Um ícone ou amostra pode começar o programa dele sem passar pela fila? Só com as vagas livres e sem a cena esperando
   * (nem de dentro do desenho dela, que só usa a fila).
   */
  get panelMayStart(): boolean {
    this.releaseFinished();
    return !this.drawing && !this.sceneWaiting && this.running.length === 0;
  }

  /** Um programa começou a compilar: ocupa uma vaga da frente ou a do preparo até `finished`. */
  started(program: object, finished: () => boolean, reason: CompileFor) {
    this.running.push({ program, finished, front: reason !== "background", needed: reason === "scene" });
  }

  /** A cena precisa de um programa que o preparo já tinha começado: passa a esperar por ele. */
  sceneNeeds(program: object) {
    for (const compile of this.running) if (compile.program === program) compile.needed = true;
  }

  /** O programa foi apagado: apagado não termina de compilar, e a vaga não pode ficar presa nele. */
  release(program: object) {
    this.running = this.running.filter((compile) => compile.program !== program);
  }

  /** Livra as vagas dos programas que terminaram (com erro também). */
  private releaseFinished() {
    this.running = this.running.filter(({ finished }) => !finished());
  }

  /** Tira o próximo da fila, se a vaga dele está livre. */
  next(): { start: () => void } | undefined {
    this.releaseFinished();
    if (this.running.filter(({ front }) => front).length >= this.frontLanes) return undefined;
    const sceneJob = this.sceneJobs.shift();
    if (sceneJob) {
      // o mesmo programa pode estar também no preparo: sai de lá
      this.jobs = this.jobs.filter((job) => job.owner !== sceneJob.owner || job.key !== sceneJob.key);
      return { start: () => sceneJob.start("scene") };
    }
    const [first] = this.jobs;
    if (!first || (!first.sample && (this.running.length > 0 || this.held()))) return undefined;
    this.jobs.shift();
    return { start: () => first.start(first.sample ? "sample" : "background") };
  }

  /** Esquece os pedidos de um cache que foi descartado. */
  drop(owner: object) {
    this.jobs = this.jobs.filter((job) => job.owner !== owner);
    this.sceneJobs = this.sceneJobs.filter((job) => job.owner !== owner);
  }
}

/**
 * O aviso de que falta ao mapa um programa de um cache: o mapa se redesenha enquanto ele está ligado, e só o próximo
 * desenho o limpa. O que falta só para a amostra de um painel não liga: com a cena parada, ninguém o desligaria e o chão
 * ficava redesenhando sem parar.
 */
export class PendingPrograms {
  private missing = false;

  constructor(private readonly queue: CompileQueue) {}

  get any(): boolean {
    return this.missing;
  }

  mark() {
    if (!this.queue.sampleDrawing) this.missing = true;
  }

  clear() {
    this.missing = false;
  }
}
