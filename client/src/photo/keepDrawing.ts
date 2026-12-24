/**
 * O navegador para os quadros (`requestAnimationFrame`) e os avisos de tamanho (`ResizeObserver`) da página que não
 * está à vista, e o mestre conversa com a IA justamente com outra janela por cima da mesa. Na janela da foto os dois
 * passam a andar pelo relógio do Worker. Só vale nela: na mesa, parar é o certo.
 */
export function keepDrawing() {
  const waiting = new Map<number, FrameRequestCallback>();
  let lastHandle = 0;
  window.requestAnimationFrame = (callback) => {
    waiting.set(++lastHandle, callback);
    return lastHandle;
  };
  window.cancelAnimationFrame = (handle) => void waiting.delete(handle);
  const clock = new Worker(new URL("./photoClock.ts", import.meta.url), { type: "module" });
  clock.onmessage = () => {
    const due = [...waiting.values()];
    waiting.clear();
    for (const callback of due) callback(performance.now());
  };

  window.ResizeObserver = class extends ResizeObserver {
    private readonly tellSize: (element: Element) => void;

    constructor(callback: ResizeObserverCallback) {
      super(callback);
      this.tellSize = (element) => {
        const contentRect = element.getBoundingClientRect();
        const box = [{ inlineSize: contentRect.width, blockSize: contentRect.height }];
        callback([{ target: element, contentRect, borderBoxSize: box, contentBoxSize: box, devicePixelContentBoxSize: box }], this);
      };
    }

    observe(element: Element, options?: ResizeObserverOptions) {
      super.observe(element, options);
      queueMicrotask(() => this.tellSize(element));
    }
  };
}
