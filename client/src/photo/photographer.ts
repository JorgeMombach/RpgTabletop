import type { PhotoAnswer, PhotoRequest } from "@rpg/shared";
import { CAN_POP_OUT, IS_LOG_WINDOW } from "../logWindow";
import { socket } from "../socket";
import { PHOTO_WINDOW_QUERY, type PhotoWindowMessage, type PhotoWindowOrder } from "./photoMode";

/** O lado da mesa: abre o quadro invisível, entrega a cena, devolve a foto ao servidor e fecha o quadro. */

/** O quadro fica aberto entre um ajuste e outro (a segunda foto não recompila nada) e depois devolve a memória. */
const IDLE_MS = 90_000;
/** Um pouco antes do servidor desistir (`PHOTO_WAIT_MS`). */
const GIVE_UP_MS = 43_000;
/** Tamanho do quadro: o de uma tela de computador, para o mapa não usar o desenho de celular. */
const FRAME_SIZE = { width: 1440, height: 1440 };

let frame: HTMLIFrameElement | null = null;
let frameReady: Promise<void> = Promise.resolve();
let idleTimer = 0;
let lastId = 0;
let queue: Promise<unknown> = Promise.resolve();

/** Espera uma mensagem do quadro que `pick` aceite. */
function hearFrame<Result>(target: HTMLIFrameElement, pick: (message: PhotoWindowMessage) => Result | undefined): Promise<Result> {
  return new Promise((resolve, reject) => {
    const stop = () => {
      window.clearTimeout(timer);
      window.removeEventListener("message", hear);
    };
    const hear = (event: MessageEvent<PhotoWindowMessage>) => {
      if (event.origin !== location.origin || event.source !== target.contentWindow) return;
      const result = pick(event.data);
      if (result === undefined) return;
      stop();
      resolve(result);
    };
    const timer = window.setTimeout(() => {
      stop();
      reject(new Error("O quadro da foto não respondeu."));
    }, GIVE_UP_MS);
    window.addEventListener("message", hear);
  });
}

function openFrame(): HTMLIFrameElement {
  const opened = document.createElement("iframe");
  opened.src = `${location.pathname}${PHOTO_WINDOW_QUERY}`;
  opened.tabIndex = -1;
  opened.setAttribute("aria-hidden", "true");
  // com `display: none` o quadro não teria tamanho para desenhar
  Object.assign(opened.style, {
    position: "fixed",
    left: "0",
    top: "0",
    width: `${FRAME_SIZE.width}px`,
    height: `${FRAME_SIZE.height}px`,
    border: "0",
    opacity: "0",
    pointerEvents: "none",
    zIndex: "-1",
  });
  frameReady = hearFrame(opened, (message) => (message.kind === "photo:ready" ? true : undefined)).then(() => undefined);
  document.body.append(opened);
  return opened;
}

function closeFrame() {
  frame?.remove();
  frame = null;
}

async function photograph(request: PhotoRequest): Promise<PhotoAnswer> {
  window.clearTimeout(idleTimer);
  try {
    const target = (frame ??= openFrame());
    await frameReady.catch((err: unknown) => {
      closeFrame();
      throw err;
    });
    const id = ++lastId;
    const answer = hearFrame(target, (message) => (message.kind === "photo:done" && message.id === id ? { jpeg: message.jpeg } : undefined));
    const order: PhotoWindowOrder = { kind: "photo:draw", id, request };
    target.contentWindow?.postMessage(order, location.origin);
    // demorou demais: o quadro fica, para terminar de compilar o desenho e a próxima sair rápida
    idleTimer = window.setTimeout(closeFrame, IDLE_MS + GIVE_UP_MS);
    const { jpeg } = await answer;
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(closeFrame, IDLE_MS);
    if (jpeg !== null) return { ok: true, jpeg };
    closeFrame();
  } catch (err) {
    console.error("[foto]", err);
  }
  return { ok: false };
}

socket.on("photo:take", (request, ack) => {
  queue = queue.then(async () => ack(await photograph(request)));
});

/** Ao entrar como mestre: esta página pode fotografar. Celular, tablet e a janela do log, não. */
export function offerPhotos() {
  if (!IS_LOG_WINDOW && CAN_POP_OUT) socket.emit("photo:offer");
}
