/** Manda um passo, com uma tecla ou duas juntas (na diagonal); `false` = recusado, ou não há como andar. */
export type SendStep<Key> = (keys: readonly Key[]) => Promise<boolean>;

/** Espera `delay` ms e roda; devolve como cancelar. */
export type StepTimer = (run: () => void, delay: number) => () => void;

/** Quando duas teclas viram um passo só: `active` = neste mapa; `joins` = estas duas. */
export interface KeyPairs<Key> {
  active: () => boolean;
  joins: (one: Key, other: Key) => boolean;
}

/** Duas teclas nunca descem nem sobem no mesmo instante: até aqui (ms), contam como juntas. */
export const JOIN_MS = 60;

/** Um toque que ainda não virou passo. */
interface Tap<Key> {
  key: Key;
  /** A outra tecla da diagonal. `held`: já vinha segurada; solta antes de o toque fechar, sai dele. */
  pair: { key: Key; held: boolean } | null;
  /** Ainda esperando a outra tecla. */
  open: boolean;
}

/**
 * Decide os passos do token com as setas (B-82). A repetição do teclado só diz que a tecla ficou segurada; o ritmo é
 * daqui: um passo por vez, e segurando o próximo só sai `restMs` depois da resposta do anterior (o tempo do deslize).
 * Antes, cada repetição era um passo: a posição corria na frente do desenho e o token disparava ao soltar.
 *
 * - Cada toque é um passo, mesmo solto antes de sair; toques seguidos esperam só a resposta, não o ritmo.
 * - Duas setas que se juntam andam na diagonal (B-85). Senão, vale a última; soltou, volta para a que continua segurada.
 * - Passo recusado: aquelas teclas param até ser apertadas de novo (um aviso só contra um obstáculo).
 */
export class HeldSteps<Key> {
  /** Teclas segurando, da mais antiga para a mais nova. */
  private held: Key[] = [];
  /** Toques que ainda não viraram passo; só o último pode estar aberto. */
  private taps: Tap<Key>[] = [];
  /** Alguma tecla já repetiu: é segurar, não um toque. */
  private walking = false;
  /** Passo enviado, sem resposta ainda. */
  private sending = false;
  private cancelRest: (() => void) | null = null;
  /** Fecha o toque aberto. */
  private cancelJoin: (() => void) | null = null;
  /** Soltou uma de duas: espera para ver se a outra sobe também, senão sobraria um passo reto. */
  private cancelSettle: (() => void) | null = null;
  /** Muda a cada `stop`: a resposta de um passo de antes não mexe nas teclas de agora. */
  private round = 0;

  constructor(
    private readonly send: SendStep<Key>,
    private readonly restMs: number,
    private readonly timer: StepTimer,
    private readonly pairs: KeyPairs<Key>,
  ) {}

  press(key: Key, repeat: boolean) {
    if (repeat) {
      // Repetição de uma tecla que já parou (recusa, janela que perdeu o foco): só anda se apertar de novo.
      if (!this.held.includes(key)) return;
      this.walking = true;
    } else {
      this.held = [...this.held.filter((other) => other !== key), key];
      this.tap(key);
    }
    this.next();
  }

  release(key: Key) {
    const waiting = this.taps.at(-1);
    if (waiting?.open) {
      if (waiting.key === key) this.closeTap();
      else if (waiting.pair?.key === key) waiting.pair = null;
    }
    this.drop(key);
    if (this.walking && this.pairs.active()) {
      this.cancelSettle?.();
      this.cancelSettle = this.timer(() => {
        this.cancelSettle = null;
        this.next();
      }, JOIN_MS);
    }
    this.next();
  }

  /** Para tudo (janela sem foco, outro token): só o passo já enviado termina. */
  stop() {
    this.round++;
    this.held = [];
    this.taps = [];
    this.walking = false;
    this.cancelRest?.();
    this.cancelRest = null;
    this.cancelJoin?.();
    this.cancelJoin = null;
    this.cancelSettle?.();
    this.cancelSettle = null;
  }

  private drop(key: Key) {
    this.held = this.held.filter((other) => other !== key);
    if (this.held.length === 0) this.walking = false;
  }

  /** Guarda o toque de `key`: junto com o que ainda está aberto, ou num novo. */
  private tap(key: Key) {
    if (!this.pairs.active()) return void this.taps.push({ key, pair: null, open: false });
    const waiting = this.taps.at(-1);
    const joinsWaiting = waiting?.open && !waiting.pair && this.pairs.joins(waiting.key, key);
    this.closeTap();
    if (waiting && joinsWaiting) {
      waiting.pair = { key, held: false };
      return;
    }
    const partner = this.partnerOf(key);
    this.taps.push({ key, pair: partner === undefined ? null : { key: partner, held: true }, open: true });
    this.cancelJoin = this.timer(() => {
      this.closeTap();
      this.next();
    }, JOIN_MS);
  }

  private closeTap() {
    this.cancelJoin?.();
    this.cancelJoin = null;
    const waiting = this.taps.at(-1);
    if (waiting) waiting.open = false;
  }

  /** A segurada mais nova que se junta com `key`. */
  private partnerOf(key: Key): Key | undefined {
    return this.pairs.active() ? this.held.filter((other) => other !== key && this.pairs.joins(other, key)).at(-1) : undefined;
  }

  private next() {
    if (this.sending) return;
    const tap = this.taps[0];
    if (tap) {
      if (tap.open) return;
      this.taps.shift();
      const { key, pair } = tap;
      return void this.step(!pair ? [key] : pair.held ? [pair.key, key] : [key, pair.key]);
    }
    const heldKey = this.held.at(-1);
    if (!this.walking || this.cancelRest || this.cancelSettle || heldKey === undefined) return;
    const partner = this.partnerOf(heldKey);
    void this.step(partner === undefined ? [heldKey] : [partner, heldKey]);
  }

  private async step(keys: readonly Key[]) {
    this.cancelRest?.();
    this.cancelRest = null;
    this.sending = true;
    const { round } = this;
    const moved = await this.send(keys).catch(() => false);
    this.sending = false;
    if (round === this.round) {
      if (moved) {
        this.cancelRest = this.timer(() => {
          this.cancelRest = null;
          this.next();
        }, this.restMs);
      } else {
        for (const key of keys) this.drop(key);
        // Os toques iguais que esperavam bateriam no mesmo obstáculo.
        this.taps = this.taps.filter((tap) => {
          const waiting = tap.pair ? [tap.key, tap.pair.key] : [tap.key];
          return tap.open || waiting.length !== keys.length || !waiting.every((key) => keys.includes(key));
        });
      }
    }
    this.next();
  }
}
