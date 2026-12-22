/** Agenda `run` depois de `delay` ms; devolve quem cancela. No app é o `window.setTimeout`; no teste, um de mentira. */
export type DraftScheduler = (run: () => void, delay: number) => () => void;

/**
 * Hora local do relógio do céu enquanto o mestre gira ou rola (B-38): a tela responde na hora (`show`), o servidor
 * recebe no máximo uma hora a cada `sendMs` (`send`) e, ao soltar, a última. A hora local só sai (`show(null)`) quando
 * soltou e tudo foi enviado: sair antes faria a mão voltar para a hora velha até a resposta chegar.
 *
 * B-52: um giro que nunca soltava (botão direito, Esc no meio do giro, o navegador tirando o ponteiro) deixava a hora
 * local presa para sempre, e o mapa do mestre parava de seguir o relógio. `abandon` solta sem esperar.
 */
export class HourDraft {
  private dragging = false;
  private pending: number | null = null;
  private cancelTimer: (() => void) | null = null;

  constructor(
    private readonly send: (minutes: number) => void,
    private readonly show: (minutes: number | null) => void,
    private readonly schedule: DraftScheduler,
    private readonly sendMs: number,
  ) {}

  /** Apertou o ponteiro no mostrador: a hora local fica até soltar. */
  grab() {
    this.dragging = true;
  }

  /** Hora nova do giro ou da rodinha. */
  queue(minutes: number) {
    this.show(minutes);
    this.pending = minutes;
    if (this.cancelTimer !== null) return;
    this.flush();
    this.startTimer();
  }

  /** Soltou o ponteiro: a última hora vai na hora (sem esperar o próximo envio); a hora local fica mais um intervalo. */
  release() {
    this.dragging = false;
    if (this.pending !== null && this.cancelTimer !== null) {
      this.stopTimer();
      this.flush();
      this.startTimer();
    }
    this.settle();
  }

  /** O relógio fechou ou saiu da tela no meio do giro: manda o que faltava e a hora local sai já (vale a do servidor). */
  abandon() {
    this.dragging = false;
    this.stopTimer();
    this.flush();
    this.show(null);
  }

  private flush() {
    const value = this.pending;
    this.pending = null;
    if (value !== null) this.send(value);
  }

  private startTimer() {
    this.cancelTimer = this.schedule(() => this.tick(), this.sendMs);
  }

  private stopTimer() {
    this.cancelTimer?.();
    this.cancelTimer = null;
  }

  /** Um envio por intervalo; sem nada pendente, a corrente para e a hora local sai (se já soltou). */
  private tick() {
    this.cancelTimer = null;
    if (this.pending === null) {
      this.settle();
      return;
    }
    this.flush();
    this.startTimer();
  }

  private settle() {
    if (this.dragging || this.pending !== null || this.cancelTimer !== null) return;
    this.show(null);
  }
}

/** Só o botão principal (esquerdo, dedo ou caneta) gira: o direito abre o menu do navegador e o soltar não chegava. */
export const startsDrag = (button: number) => button === 0;

/** Eventos que terminam um arraste preso no relógio: soltar, o navegador cancelar ou tirar o ponteiro do elemento. */
export const DRAG_END_EVENTS = ["pointerup", "pointercancel", "lostpointercapture"] as const;
