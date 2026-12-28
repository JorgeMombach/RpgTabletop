import type { GridPos } from "@rpg/shared";

/**
 * Os tokens desenhados, por id, para o arraste do grupo (B-86) mexer nos companheiros direto no Konva, sem redesenhar o
 * React a cada quadro. Cada `Token` se registra e troca o `current` a cada desenho.
 */
export interface TokenHandle {
  /** Vai na mão junto de outro: sobe e passa para cima. */
  pick(): void;
  /** Anda com a mão: deslocamento (pixels do mapa) a partir da casa em que o estado o põe. */
  follow(dx: number, dy: number): void;
  /** Largado: encaixa na casa prevista. */
  drop(cell: GridPos): void;
  /** Cancelado ou recusado: volta já para onde o estado atual diz que está. */
  home(): void;
  /** Aceito: quem o servidor pôs em outra casa desliza até ela. */
  reconcile(): void;
}

const handles = new Map<string, { readonly current: TokenHandle | null }>();

export function registerTokenHandle(id: string, handle: { readonly current: TokenHandle | null }): () => void {
  handles.set(id, handle);
  return () => {
    if (handles.get(id) === handle) handles.delete(id);
  };
}

/** Faz `action` em cada um que ainda está desenhado; quem saiu do mapa no meio do arraste é pulado. */
export function eachToken(ids: readonly string[], action: (handle: TokenHandle, id: string) => void) {
  for (const id of ids) {
    const handle = handles.get(id)?.current;
    if (handle) action(handle, id);
  }
}
