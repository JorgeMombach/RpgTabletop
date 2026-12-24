/** Um programa esperando a vaga de compilação: `owner` = o cache que pediu; `rank` maior sai antes. */
interface CompileJob {
  owner: object;
  key: unknown;
  start: () => void;
  rank: number;
}

/**
 * Os programas da placa que esperam a vez de compilar (um por vez, B-49). O preparo em segundo plano pede dezenas ao
 * abrir o mapa; o painel que o mestre abre pede com pressa (`rush`) e passa na frente: sem isso, a amostra de uma ponte
 * (1,5 s de compilação) esperava uns 18 s pelos objetos. Sem WebGL aqui, para testar no Node.
 */
export class CompileQueue {
  private jobs: CompileJob[] = [];
  /** Pressa dos pedidos de agora (0 = nenhuma) e a do último `rush`: o painel aberto por último vem primeiro. */
  private rank = 0;
  private lastRank = 0;
  /** Enquanto devolve `true`, ninguém sai da fila: a placa não entrega a imagem de um painel enquanto compila outra coisa. */
  held: () => boolean = () => false;

  get length(): number {
    return this.jobs.length;
  }

  /** Os pedidos feitos dentro de `request` passam na frente de todos os que esperam. */
  rush(request: () => void) {
    this.rank = ++this.lastRank;
    try {
      request();
    } finally {
      this.rank = 0;
    }
  }

  /** Põe na fila; o que já esperava só ganha a pressa de agora (e não perde a que tinha). */
  add(owner: object, key: unknown, start: () => void) {
    const known = this.jobs.find((job) => job.owner === owner && job.key === key);
    if (known && known.rank >= this.rank) return;
    if (known) this.jobs.splice(this.jobs.indexOf(known), 1);
    const behind = this.jobs.findIndex((job) => job.rank < this.rank);
    this.jobs.splice(behind < 0 ? this.jobs.length : behind, 0, { owner, key, start, rank: this.rank });
  }

  /** Tira o próximo da fila (nenhum enquanto ela está segura). */
  next(): { start: () => void } | undefined {
    return this.held() ? undefined : this.jobs.shift();
  }

  /** Esquece os pedidos de um cache que foi descartado. */
  drop(owner: object) {
    this.jobs = this.jobs.filter((job) => job.owner !== owner);
  }
}
