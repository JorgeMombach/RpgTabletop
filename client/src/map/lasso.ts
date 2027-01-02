// O gesto do laço (B-86): Ctrl (Cmd no Mac) + arrastar o fundo. Desenhado direto no Konva, sem redesenhar o mapa no
// React a cada movimento; ouve a janela inteira, para soltar fora do mapa valer e nada ficar preso.
import type Konva from "konva";
import { spendEscape } from "../menuEscape";
import type { LassoRect } from "./groupSelection";
import type { Point } from "./geometry";

/** No Mac a tecla do grupo é a Cmd (`isGroupModifier`). */
export const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/** Quanto o ponteiro anda na tela (px) até virar laço: menos que isso é um clique trêmulo. */
const DRAG_SLOP = 4;

interface LassoStart {
  stage: Konva.Stage;
  /** O retângulo, numa camada que não ouve o ponteiro; fica escondido fora do gesto. */
  shape: Konva.Rect;
  event: PointerEvent;
  /** O arraste passou da folga: o clique que vem junto não é um clique. */
  onDrag: () => void;
  /** Soltou depois de arrastar. */
  onSelect: (rect: LassoRect) => void;
  /** Acabou, de qualquer jeito (solto ou cancelado). */
  onEnd: () => void;
}

/** Começa o laço no aperto do ponteiro. Devolve como cancelar (ferramenta trocada, mapa saindo da tela). */
export function startLasso({ stage, shape, event, onDrag, onSelect, onEnd }: LassoStart): () => void {
  /** Ponto da janela em pixels do mapa, pela visão de agora (o zoom pode mudar no meio). */
  const worldAt = ({ clientX, clientY }: PointerEvent): Point => {
    const box = stage.container().getBoundingClientRect();
    return stage
      .getAbsoluteTransform()
      .copy()
      .invert()
      .point({ x: clientX - box.left, y: clientY - box.top });
  };
  const from = worldAt(event);
  const press = { x: event.clientX, y: event.clientY };
  let dragged = false;

  const move = (moved: PointerEvent) => {
    if (moved.pointerId !== event.pointerId) return;
    // O soltar se perdeu (janela do sistema, menu): acaba aqui.
    if (!(moved.buttons & 1)) return finish(moved);
    if (!dragged && Math.hypot(moved.clientX - press.x, moved.clientY - press.y) < DRAG_SLOP) return;
    if (!dragged) onDrag();
    dragged = true;
    const to = worldAt(moved);
    const scale = stage.scaleX();
    shape.setAttrs({
      x: Math.min(from.x, to.x),
      y: Math.min(from.y, to.y),
      width: Math.abs(to.x - from.x),
      height: Math.abs(to.y - from.y),
      strokeWidth: 1.5 / scale,
      dash: [6 / scale, 4 / scale],
      visible: true,
    });
    shape.getLayer()?.batchDraw();
  };
  const finish = (released: PointerEvent) => {
    if (released.pointerId !== event.pointerId) return;
    const rect = { from, to: worldAt(released) };
    stop();
    if (dragged) onSelect(rect);
  };
  // Esc desiste do laço, e só dele: a seleção de antes fica (por isso a captura, antes dos atalhos do mapa).
  const key = (pressed: KeyboardEvent) => {
    if (pressed.key !== "Escape") return;
    pressed.preventDefault();
    spendEscape(pressed);
    stop();
  };
  const stop = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", stop);
    window.removeEventListener("blur", stop);
    window.removeEventListener("contextmenu", stop);
    window.removeEventListener("keydown", key, true);
    shape.visible(false);
    shape.getLayer()?.batchDraw();
    onEnd();
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", finish);
  window.addEventListener("pointercancel", stop);
  window.addEventListener("blur", stop);
  window.addEventListener("contextmenu", stop);
  window.addEventListener("keydown", key, true);
  return stop;
}
