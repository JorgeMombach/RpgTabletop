/** Manda um passo; `false` = recusado, ou não há como andar. */
export type SendStep<Key> = (key: Key) => Promise<boolean>;

/** Espera `delay` ms e roda; devolve como cancelar. */
export type StepTimer = (run: () => void, delay: number) => () => void;

/**
 * Decide os passos do token com as setas (B-82). A repetição do teclado só diz que a tecla ficou segurada; o ritmo é
 * daqui: um passo por vez, e segurando o próximo só sai `restMs` depois da resposta do anterior (o tempo do deslize).
 * Antes, cada repetição era um passo: a posição corria na frente do desenho e o token disparava ao soltar.
 *
 * - Cada toque é um passo, mesmo solto antes de sair; toques seguidos esperam só a resposta, não o ritmo.
 * - Com duas setas, vale a última apertada; soltou, volta para a que continua segurada.
 * - Passo recusado: aquela tecla para até ser apertada de novo (um aviso só contra um obstáculo).
 */
export class HeldSteps<Key> {
  /** Teclas segurando, da mais antiga para a mais nova. */
  private held: Key[] = [];
  /** Toques que ainda não viraram passo. */
  private taps: Key[] = [];
  /** Alguma tecla já repetiu: é segurar, não um toque. */
  private walking = false;
  /** Passo enviado, sem resposta ainda. */
  private sending = false;
  private cancelRest: (() => void) | null = null;
  /** Muda a cada `stop`: a resposta de um passo de antes não mexe nas teclas de agora. */
  private round = 0;

  constructor(
    private readonly send: SendStep<Key>,
    private readonly restMs: number,
    private readonly timer: StepTimer,
  ) {}

  press(key: Key, repeat: boolean) {
    if (repeat) {
      // Repetição de uma tecla que já parou (recusa, janela que perdeu o foco): só anda se apertar de novo.
      if (!this.held.includes(key)) return;
      this.walking = true;
    } else {
      this.held = [...this.held.filter((other) => other !== key), key];
      this.taps.push(key);
    }
    this.next();
  }

  release(key: Key) {
    this.held = this.held.filter((other) => other !== key);
    if (this.held.length === 0) this.walking = false;
  }

  /** Para tudo (janela sem foco, outro token): só o passo já enviado termina. */
  stop() {
    this.round++;
    this.held = [];
    this.taps = [];
    this.walking = false;
    this.cancelRest?.();
    this.cancelRest = null;
  }

  private next() {
    if (this.sending) return;
    const tap = this.taps.shift();
    if (tap !== undefined) return void this.step(tap);
    const heldKey = this.held.at(-1);
    if (this.walking && !this.cancelRest && heldKey !== undefined) void this.step(heldKey);
  }

  private async step(key: Key) {
    this.cancelRest?.();
    this.cancelRest = null;
    this.sending = true;
    const { round } = this;
    const moved = await this.send(key).catch(() => false);
    this.sending = false;
    if (round === this.round) {
      if (moved) {
        this.cancelRest = this.timer(() => {
          this.cancelRest = null;
          this.next();
        }, this.restMs);
      } else {
        this.release(key);
        this.taps = this.taps.filter((other) => other !== key);
      }
    }
    this.next();
  }
}
