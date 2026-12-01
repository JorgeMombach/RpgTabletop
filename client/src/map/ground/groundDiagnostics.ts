/**
 * Chaves do diagnóstico de desempenho (B-08, `client/src/bench/diagnose.ts`): ligadas só enquanto o teste roda, para
 * medir quanto pesa cada peça do desenho do mapa. Fora do teste ficam sempre desligadas.
 */
export const groundDiagnostics = {
  /** Não copiar as imagens da placa para as telas 2D (`copyTo`): as camadas mostram a imagem antiga. */
  skipCopies: false,
  /** O vigia de aparelho lento não para a animação (para medir quanto ela pesa na placa). */
  ignoreStall: false,
  /**
   * Tempo de cada passo do desenho completo do chão (ms somados; `paints` = quantos desenhos). Ligado (não `null`),
   * o desenho espera a placa terminar cada passo (lendo um pixel) para medir: fica mais lento, só serve para comparar
   * os passos entre si.
   */
  passTimes: null as Record<string, number> | null,
};
