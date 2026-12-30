/**
 * A mesa confere de tempos em tempos se a janela do log ainda está lá (`logWindow.ts`). Aqui, só a conta: sem DOM, para o
 * teste do servidor importar.
 */
export interface LogWatch {
  /** Respondeu desde a última conferência. */
  answered: boolean;
  /** Até quando a janela que acabou de abrir pode ficar sem responder: ela ainda está carregando. */
  openingUntil: number;
}

/** Folga para a janela nova carregar num computador lento. */
export const OPENING_MS = 20_000;

export const watchFrom = (now: number): LogWatch => ({ answered: false, openingUntil: now + OPENING_MS });
export const watchAnswered = (): LogWatch => ({ answered: true, openingUntil: 0 });

/** Uma conferência: `null` quando a janela sumiu; senão, o que levar até a próxima. */
export function checkWatch(watch: LogWatch, now: number): LogWatch | null {
  if (!watch.answered && now >= watch.openingUntil) return null;
  return { ...watch, answered: false };
}
