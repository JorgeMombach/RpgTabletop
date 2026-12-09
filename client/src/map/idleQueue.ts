/** Um trabalho da fila: `true` = feito (ou não dá para fazer); `false` = ainda não dá, tentar de novo depois. */
export type IdleJob = () => boolean;

/** Como a fila espera a vez: `delay` em ms antes de pedir um momento ocioso; devolve como cancelar. */
export type IdleScheduler = (run: () => void, delay: number) => () => void;

/**
 * Roda os trabalhos um por vez, cada um num momento ocioso (B-23: preparar as imagens do painel Construir sem travar).
 * O que ainda não dá (um programa compilando) volta para o fim da fila e é tentado de novo, sem desistir; depois de uma
 * volta inteira sem nada pronto, espera `retryMs` antes de perguntar de novo. Devolve como parar.
 */
export function runIdleQueue(jobs: IdleJob[], schedule: IdleScheduler, retryMs: number): () => void {
  const queue = [...jobs];
  let stopped = false;
  let cancel = () => {};
  // trabalhos seguidos que voltaram para a fila sem ficar prontos
  let waiting = 0;
  const step = () => {
    if (stopped) return;
    const job = queue.shift();
    if (!job) return;
    if (job()) waiting = 0;
    else {
      queue.push(job);
      waiting++;
    }
    if (queue.length === 0) return;
    const roundWithoutProgress = waiting >= queue.length;
    if (roundWithoutProgress) waiting = 0;
    cancel = schedule(step, roundWithoutProgress ? retryMs : 0);
  };
  cancel = schedule(step, 0);
  return () => {
    stopped = true;
    cancel();
  };
}
