import { letThrough } from "./letThrough";

const CLICKABLE = "button, a, label, [role='button']";
/** A dica some com uma transição curta: voltar antes disso a faria piscar. */
const FADE_MS = 200;

/**
 * Esc com uma dica aberta (B-98): a dica se fecha com ele e parava a tecla ali, então o mapa não soltava o grupo nem a
 * ferramenta. A pessoa quase sempre tem o mouse em cima do botão que acabou de usar.
 */
function letEscapePastTips() {
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && document.querySelector(".game-tip")) letThrough(event);
    },
    true,
  );
}

/**
 * Clicou, a dica do botão some (B-84): ela ficava por cima do menu ou da placa que o próprio botão abriu. Volta quando
 * o mouse vai para outro lugar. Botão travado fica de fora: a dica dele é que explica o porquê.
 */
export function installTipGuard() {
  letEscapePastTips();
  const root = document.documentElement;
  let pressed: Element | null = null;
  let timer = 0;
  const clickable = (event: Event) => (event.target instanceof Element ? event.target.closest(CLICKABLE) : null);
  document.addEventListener(
    "mousedown",
    (event) => {
      const target = clickable(event);
      if (!target || target.matches(":disabled, [data-disabled], [aria-disabled='true']")) return;
      window.clearTimeout(timer);
      pressed = target;
      root.classList.add("tips-off");
    },
    true,
  );
  document.addEventListener(
    "mouseover",
    (event) => {
      if (!pressed || clickable(event) === pressed) return;
      pressed = null;
      timer = window.setTimeout(() => root.classList.remove("tips-off"), FADE_MS);
    },
    true,
  );
}
