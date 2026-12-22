/** Visão do mapa: deslocamento do palco (pixels da tela) e escala. */
export interface MapView {
  x: number;
  y: number;
  scale: number;
}

/** Ponto da tela, em pixels. */
interface ScreenPoint {
  x: number;
  y: number;
}

/** Zoom por `factor` em volta de um ponto da tela (o ponto do mapa embaixo dele fica parado), dentro dos limites. */
export function zoomAround(view: MapView, point: ScreenPoint, factor: number, minScale: number, maxScale: number): MapView {
  const scale = Math.max(minScale, Math.min(maxScale, view.scale * factor));
  const world = { x: (point.x - view.x) / view.scale, y: (point.y - view.y) / view.scale };
  return { scale, x: point.x - world.x * scale, y: point.y - world.y * scale };
}

/**
 * A visão mais nova do mapa (B-56). O zoom no gesto mexe só no palco e guarda o passo como pendente; a visão vai para
 * o React no fim do gesto ou quando o afastamento sai da folga do chão. Entre mandar ao React e ele redesenhar, a
 * rodinha pode dar mais um passo: ele tem que partir da visão mandada, não da que o React ainda mostra (partindo da
 * antiga, o mapa voltava uns passos e pulava para a frente no redesenho: o "vai e volta" do zoom).
 */
export class ViewTracker {
  /** A última visão mandada ao React (pode ainda não estar desenhada). */
  private requested: MapView;
  /** O passo do gesto em andamento, só no palco. */
  private pending: MapView | null = null;

  constructor(initial: MapView) {
    this.requested = initial;
  }

  /** De onde parte a próxima mudança: o gesto em andamento ou, sem gesto, a última visão mandada ao React. */
  latest(): MapView {
    return this.pending ?? this.requested;
  }

  /** Um passo do gesto (o palco já está nele; o React fica para depois). */
  hold(view: MapView) {
    this.pending = view;
  }

  /** Visão nova para o React, a partir da mais nova (o gesto pendente entra antes, nada pula). Devolve a visão a mandar. */
  request(update: MapView | ((current: MapView) => MapView)): MapView {
    const next = typeof update === "function" ? update(this.latest()) : update;
    this.pending = null;
    this.requested = next;
    return next;
  }

  /** Fim do gesto: o passo pendente vira a visão do React. Devolve a visão a mandar, ou `null` sem gesto. */
  settle(): MapView | null {
    const settled = this.pending;
    if (!settled) return null;
    this.pending = null;
    this.requested = settled;
    return settled;
  }
}
