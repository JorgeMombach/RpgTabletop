const CLICKABLE = "button, a, input, label, [role='button'], [role='menuitem'], [role='option']";
/** Tempo em que um botão que acabou de aparecer embaixo do mouse parado não aceita clique. */
const SHIFT_MS = 350;

const clickable = (event: Event) => (event.target instanceof Element ? event.target.closest(CLICKABLE) : null);

/**
 * Clique que cairia em outra coisa (B-84). Dois casos: o segundo clique de um clique duplo, quando o primeiro tirou o
 * botão do lugar, e o botão que mudou de lugar porque outra pessoa agiu (a lixeira do vizinho). Nos dois, o clique é
 * ignorado: a pessoa vê o que mudou e clica de novo.
 */
export function installClickGuard() {
  let first: Element | null = null;
  let hovered: Element | null = null;
  let pointer = { x: -1, y: -1 };
  let shiftedAt = -Infinity;
  let scrolledAt = -Infinity;

  document.addEventListener(
    "mousemove",
    (event) => {
      // Com o mouse parado, o navegador repete o movimento quando a tela muda: só vale o que saiu do lugar.
      if (event.clientX === pointer.x && event.clientY === pointer.y) return;
      pointer = { x: event.clientX, y: event.clientY };
      hovered = clickable(event);
      shiftedAt = -Infinity;
    },
    true,
  );
  document.addEventListener(
    "mouseover",
    (event) => {
      if (event.clientX !== pointer.x || event.clientY !== pointer.y) return;
      const now = clickable(event);
      if (now && now !== hovered && performance.now() - scrolledAt > SHIFT_MS) shiftedAt = performance.now();
      hovered = now;
    },
    true,
  );
  document.addEventListener("scroll", () => (scrolledAt = performance.now()), { capture: true, passive: true });
  document.addEventListener(
    "click",
    (event) => {
      // `detail` conta os cliques seguidos no mesmo ponto; o do teclado (Enter, espaço) vem com 0 e sempre vale.
      if (event.detail === 0) return;
      const target = clickable(event);
      const second = event.detail > 1 && first !== null && target !== null && target !== first;
      const shifted = target !== null && target === hovered && performance.now() - shiftedAt < SHIFT_MS;
      if (second || shifted) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (event.detail === 1) first = target;
    },
    true,
  );
}
