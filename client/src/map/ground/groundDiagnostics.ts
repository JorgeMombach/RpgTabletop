/**
 * Chaves do diagnóstico de desempenho (B-08, `client/src/bench/diagnose.ts`): ligadas só enquanto o teste roda, para
 * medir quanto pesa cada peça do desenho do mapa. Fora do teste ficam sempre desligadas.
 */
export const groundDiagnostics = {
  /** Não copiar as imagens da placa para as telas 2D (`copyTo`): as camadas mostram a imagem antiga. */
  skipCopies: false,
  // TEMP B-39: passos do chão desligados no A/B da praia
  skipPasses: new Set<string>(),
  /** O vigia de aparelho lento não para a animação (para medir quanto ela pesa na placa). */
  ignoreStall: false,
  /**
   * Tempo de cada passo do desenho completo do chão (ms somados; `paints` = quantos desenhos). Ligado (não `null`),
   * o desenho espera a placa terminar cada passo (lendo um pixel) para medir: fica mais lento, só serve para comparar
   * os passos entre si.
   */
  passTimes: null as Record<string, number> | null,
  /**
   * Cronômetros de processador por peça (B-10): ligado (não `null`), cada `timed` soma vezes, tempo e o pior. Não
   * espera a placa: o que ela faz depois (o desenho de verdade) não entra.
   */
  timers: null as Record<string, PieceTimer> | null,
  /** Contadores ligados junto com os cronômetros (ex.: pedaços calculados por quadro): vezes, soma e o maior. */
  counts: null as Record<string, PieceTimer> | null,
};

/** Soma `amount` ao contador `label` (se os cronômetros estão ligados). */
export function addCount(label: string, amount: number) {
  const counts = groundDiagnostics.counts;
  if (!counts) return;
  accumulate(counts, label, amount);
}

/**
 * Uma peça cronometrada: quantas vezes rodou, o tempo somado e a vez mais longa (ms de processador). Nos contadores,
 * `totalMs` e `worstMs` são a soma e o maior valor contado.
 */
export interface PieceTimer {
  count: number;
  totalMs: number;
  worstMs: number;
}

/** Soma `elapsedMs` ao cronômetro `label` (se os cronômetros estão ligados). */
export function addTime(label: string, elapsedMs: number) {
  const timers = groundDiagnostics.timers;
  if (!timers) return;
  accumulate(timers, label, elapsedMs);
}

function accumulate(into: Record<string, PieceTimer>, label: string, value: number) {
  const timer = (into[label] ??= { count: 0, totalMs: 0, worstMs: 0 });
  timer.count++;
  timer.totalMs += value;
  timer.worstMs = Math.max(timer.worstMs, value);
}

/** Roda `work` cronometrando no `label` (sem custo além de uma checagem com os cronômetros desligados). */
export function timed<Result>(label: string, work: () => Result): Result {
  if (!groundDiagnostics.timers) return work();
  const started = performance.now();
  try {
    return work();
  } finally {
    addTime(label, performance.now() - started);
  }
}
