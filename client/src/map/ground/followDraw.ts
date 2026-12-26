/**
 * Desenho pedido por quem segue uma peça arrastada (a sombra e a luz do token ou da tocha). Um desenho do chão inteiro a
 * cada passo do mouse, somado aos da animação (água, tochas, clima), não cabia na placa de vídeo integrada: arrastar um
 * token ia a 32 quadros por segundo (22 com tocha). Aqui o pedido só fica marcado:
 *
 * - com a animação rodando, o próximo quadro dela leva o pedido (`GroundLayer` olha `pending`);
 * - com ela desligada (*Reduzir efeitos*, aparelho lento), um desenho sai no mesmo ritmo, no máximo a cada `everyMs`.
 */
export class FollowDraw {
  private waiting = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private lastDrawn = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly draw: () => void,
    private readonly everyMs: number,
    private readonly clock: () => number = () => performance.now(),
  ) {}

  /** Há peça que andou desde o último desenho completo. */
  get pending(): boolean {
    return this.waiting;
  }

  ask(animationRunning: boolean) {
    this.waiting = true;
    if (animationRunning || this.timer !== null) return;
    const rest = Math.max(0, this.everyMs - (this.clock() - this.lastDrawn));
    this.timer = setTimeout(() => {
      this.timer = null;
      if (this.waiting) this.draw();
    }, rest);
  }

  /** Um desenho completo acabou de sair (por qualquer motivo): ele já levou o que andou. */
  drawn() {
    this.waiting = false;
    this.lastDrawn = this.clock();
  }

  dispose() {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
