import { undo } from "../map/mapHistory";
import { setTool, useApp } from "../store";
import { screenPointOf, settle, stageContent, wait } from "./bench";

/**
 * Rascunho de ponte e de escada seguindo o mouse (B-12): o rascunho muda a cada movimento, como na mão da pessoa.
 * `bridgeDrag` arrasta uma ponte com a ponta girando em volta do começo; `stairDraft` começa uma escada com caminho e
 * passeia o mouse (o trecho até o mouse segue), sem terminar; `propGhost` passeia com a ferramenta Objetos (o objeto da
 * prévia segue o mouse). Nada fica na cena: a ponte é desfeita, a escada cancelada, o objeto nunca é posto.
 */

/** Evento de ponteiro no palco (o mapa escuta `onPointerDown/Move/Up`); `pressed` = botão apertado. */
function fire(type: string, point: { x: number; y: number }, pressed = type !== "pointerup") {
  stageContent().dispatchEvent(
    new PointerEvent(type, {
      clientX: point.x,
      clientY: point.y,
      bubbles: true,
      cancelable: true,
      button: 0,
      buttons: pressed ? 1 : 0,
      pointerId: 1,
      pointerType: "mouse",
      isPrimary: true,
    }),
  );
}

/** Ponto numa volta de raio `radius` casas em volta de (col, row), na fração `turn` (0 a 1). */
const around = (col: number, row: number, radius: number, turn: number) =>
  screenPointOf(col + Math.cos(turn * Math.PI * 2) * radius, row + Math.sin(turn * Math.PI * 2) * radius);

/** Roda `work` com a ferramenta pedida e devolve a de antes (trocar de ferramenta fica fora da medida). */
export async function withTool<Result>(tool: "bridge" | "stair" | "props" | "walls", work: () => Promise<Result>): Promise<Result> {
  const before = useApp.getState();
  const previousTool = before.tool;
  const previousStair = before.stairBrush;
  const previousProp = { propMode: before.propMode, propKind: before.propKind, selectedPropId: before.selectedPropId };
  setTool(tool);
  if (tool === "stair") useApp.setState({ stairBrush: { ...previousStair, shape: "path" } });
  if (tool === "props") useApp.setState({ propMode: "place", propKind: "tree", selectedPropId: null });
  try {
    // a primeira forma do objeto da prévia é assada fora da medida
    await wait(tool === "props" ? 1500 : 300);
    return await work();
  } finally {
    setTool(previousTool);
    useApp.setState({ stairBrush: previousStair, ...previousProp });
  }
}

/** Passeia o mouse ~2 s com a ferramenta Objetos (pôr), sem clicar: o objeto da prévia segue o mouse (B-12). */
export async function hoverPropGhost() {
  for (let step = 0; step <= 120; step++) {
    fire("pointermove", around(30, 20, 8, step / 120), false);
    await wait(16);
  }
}

/** Arrasta uma ponte por ~2 s: começa em (30, 6), em cima do rio, e a ponta dá uma volta de 6 casas em volta. */
export async function dragBridge() {
  fire("pointerdown", screenPointOf(30, 6));
  for (let step = 0; step <= 120; step++) {
    fire("pointermove", around(30, 6, 6, step / 120));
    await wait(16);
  }
  fire("pointerup", around(30, 6, 6, 1));
}

/** Clica o pé de uma escada em (30, 20) e passeia o mouse ~2 s numa volta de 5 casas; Esc cancela no fim. */
export async function drawStairDraft() {
  const foot = screenPointOf(30, 20);
  fire("pointerdown", foot);
  fire("pointerup", foot);
  for (let step = 0; step <= 120; step++) {
    // sem botão apertado: o mouse só passa (o trecho até ele é o rascunho)
    fire("pointermove", around(30, 20, 5, step / 120), false);
    await wait(16);
  }
  document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
}

/** Desfaz a ponte que o arraste pôs (a resposta do servidor assenta antes). */
export async function undoBridge() {
  await settle();
  await undo("bridge");
  await settle();
}
