/** O que decide se um passo do *Desfazer* do mapa ainda vale. Conta pura, para o teste. */
export interface UndoTable {
  sceneId?: string;
  /** O andar à vista. */
  storeyId?: string;
  /** Os andares que esta pessoa conhece. */
  known: readonly string[];
  terrainEpoch: number;
}

/**
 * Trocar de andar não esquece nada: cada passo volta ao andar dele (B-88). Não valem mais os de outra cena, os de um andar
 * apagado e, quando chega um terreno inteiro novo (apagar tudo, *Limpar campo*, arquivo), os de terreno: senão o desfazer
 * de uma borracha que esvaziou um pedaço traria o pedaço de volta num campo limpo.
 */
export function stillValid<Step extends { scope: string; storeyId: string }>(steps: readonly Step[], before: UndoTable, now: UndoTable): Step[] {
  if (before.sceneId !== now.sceneId) return [];
  const kept = steps.filter(({ storeyId }) => now.known.includes(storeyId));
  // O chão inteiro também chega ao trocar de andar. Mas *Limpar campo* apaga os outros andares e leva à entrada.
  const cleared = before.storeyId === now.storeyId || before.known.some((id) => !now.known.includes(id));
  if (before.terrainEpoch === now.terrainEpoch || !cleared) return kept;
  return kept.filter(({ scope, storeyId }) => scope !== "terrain" || storeyId !== now.storeyId);
}
