/** Relógio da janela da foto, num Worker: ali o tempo não para nem atrasa com a janela do mestre coberta ou minimizada. */
const FRAME_MS = 16;
setInterval(() => postMessage(null), FRAME_MS);
