import { create } from "zustand";

/**
 * Hora local do relógio do céu enquanto o mestre gira ou rola (B-38): a luz do mapa dele segue o giro, e o servidor
 * recebe a hora a cada meio segundo e ao soltar. Só o chão assina (`GroundLayer`): o resto do mapa não redesenha a
 * cada movimento. `null` = vale a hora do servidor.
 */
export const useSkyDraft = create<{ minutes: number | null }>(() => ({ minutes: null }));

/**
 * Intervalo mínimo entre duas horas locais no chão. Cada troca de luz redesenha o chão inteiro: a cada quadro, o
 * notebook de teste caía para 30 fps; a cada 120 ms fica em 60 (medido no B-38).
 */
const DRAFT_MS = 120;

let lastPush = -Infinity;
let trailing: number | null = null;
let queued: number | null = null;

/** Hora local nova (no máximo uma a cada `DRAFT_MS`; a última sempre chega). `null` solta na hora. */
export function setSkyDraft(minutes: number | null) {
  if (minutes === null) {
    if (trailing !== null) window.clearTimeout(trailing);
    trailing = null;
    queued = null;
    useSkyDraft.setState({ minutes: null });
    return;
  }
  queued = minutes;
  if (trailing !== null) return;
  const wait = lastPush + DRAFT_MS - performance.now();
  const push = () => {
    trailing = null;
    lastPush = performance.now();
    useSkyDraft.setState({ minutes: queued });
  };
  if (wait <= 0) push();
  else trailing = window.setTimeout(push, wait);
}
