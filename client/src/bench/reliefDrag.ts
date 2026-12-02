import { groundDiagnostics, type PieceTimer } from "../map/ground/groundDiagnostics";
import { setTool, useApp } from "../store";
import { screenPointOf, stageContent, wait } from "./bench";

/**
 * Pintar relevo arrastando o mouse (B-10): o caminho da queixa ("o fps cai abaixo de 20 enquanto pinto relevo"). O
 * cenário `relief` manda traços prontos pela ação e não passa pela prévia do pincel; este arrasta o pincel pelo mapa
 * como a pessoa faz, com os cronômetros das peças do relevo e os quadros longos do navegador ligados.
 */

/** Uma peça no relatório: vezes, média, soma e o pior (ms; nos contadores, a média, a soma e o maior contado). */
export interface PieceSummary {
  count: number;
  averageMs: number;
  totalMs: number;
  worstMs: number;
}

/** Quadros longos do navegador (≥ 50 ms) durante o arraste e de onde veio o tempo deles. */
export interface LongFramesSummary {
  count: number;
  totalMs: number;
  /** Tempo de desenho do navegador (estilo, layout e pintura) somado nesses quadros. */
  renderMs: number;
  /** Os scripts que mais ocuparam esses quadros (função@arquivo → ms somados), do maior ao menor. */
  scripts: Record<string, number>;
}

export interface ReliefDragDetail {
  timers: Record<string, PieceSummary>;
  counts: Record<string, PieceSummary>;
  longFrames: LongFramesSummary | null;
}

const round = (value: number) => Math.round(value * 10) / 10;

function summarize(pieces: Record<string, PieceTimer>): Record<string, PieceSummary> {
  const summary: Record<string, PieceSummary> = {};
  const sorted = Object.entries(pieces).sort(([, first], [, second]) => second.totalMs - first.totalMs);
  for (const [label, piece] of sorted) summary[label] = { count: piece.count, averageMs: round(piece.totalMs / Math.max(1, piece.count)), totalMs: round(piece.totalMs), worstMs: round(piece.worstMs) };
  return summary;
}

/** O que interessa de um script de um quadro longo (a API ainda não está nos tipos do TypeScript). */
interface LongFrameScript {
  duration: number;
  sourceFunctionName: string;
  sourceURL: string;
  invoker: string;
}

function scriptsOf(entry: PerformanceEntry): LongFrameScript[] {
  const scripts: unknown = Reflect.get(entry, "scripts");
  if (!Array.isArray(scripts)) return [];
  return scripts.map((script: unknown) => ({
    duration: Number(Reflect.get(Object(script), "duration")) || 0,
    sourceFunctionName: String(Reflect.get(Object(script), "sourceFunctionName") ?? ""),
    sourceURL: String(Reflect.get(Object(script), "sourceURL") ?? ""),
    invoker: String(Reflect.get(Object(script), "invoker") ?? ""),
  }));
}

/** Observa os quadros longos enquanto `action` roda (`null` se o navegador não tem a API). */
async function watchLongFrames(action: () => Promise<void>): Promise<LongFramesSummary | null> {
  if (!PerformanceObserver.supportedEntryTypes.includes("long-animation-frame")) {
    await action();
    return null;
  }
  const summary: LongFramesSummary = { count: 0, totalMs: 0, renderMs: 0, scripts: {} };
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      summary.count++;
      summary.totalMs += entry.duration;
      const renderStart = Number(Reflect.get(entry, "renderStart")) || 0;
      if (renderStart > 0) summary.renderMs += entry.startTime + entry.duration - renderStart;
      for (const script of scriptsOf(entry)) {
        const file = script.sourceURL.split("/").pop()?.split("?")[0] ?? "";
        const label = `${script.sourceFunctionName || script.invoker || "?"}@${file}`;
        summary.scripts[label] = (summary.scripts[label] ?? 0) + script.duration;
      }
    }
  });
  observer.observe({ type: "long-animation-frame", buffered: false });
  try {
    await action();
    // as últimas entradas chegam depois do quadro
    await wait(100);
  } finally {
    observer.disconnect();
  }
  const top = Object.entries(summary.scripts)
    .sort(([, first], [, second]) => second - first)
    .slice(0, 12);
  return { count: summary.count, totalMs: round(summary.totalMs), renderMs: round(summary.renderMs), scripts: Object.fromEntries(top.map(([label, ms]) => [label, round(ms)])) };
}

/**
 * Arrasta o pincel de relevo (nível 3, suave, raio 3) em zigue-zague pela cena pesada, em ~2 s, com o mapa
 * enquadrado. Ao soltar, o traço vai ao servidor como o da pessoa. Devolve a ferramenta e o pincel de antes.
 */
export async function dragReliefBrush() {
  const before = useApp.getState();
  const previousTool = before.tool;
  const previousBrush = before.reliefBrush;
  setTool("relief");
  useApp.setState({ reliefBrush: { ...previousBrush, level: 3, soft: true, radius: 3, mode: "level" } });
  // a ferramenta nova chega ao mapa num redesenho do React
  await wait(100);
  const content = stageContent();
  // Eventos de ponteiro: o mapa escuta `onPointerDown/Move/Up`, e o Konva só os dispara para eventos de ponteiro (os
  // de mouse viram `mousedown` etc., que o pincel não escuta).
  const fire = (type: string, point: { x: number; y: number }) => {
    content.dispatchEvent(new PointerEvent(type, { clientX: point.x, clientY: point.y, bubbles: true, cancelable: true, button: 0, buttons: type === "pointerup" ? 0 : 1, pointerId: 1, pointerType: "mouse", isPrimary: true }));
  };
  // zigue-zague: ida pela linha 14 e volta pela 20 (casas 12 a 44), 120 passos de 16 ms
  const path: [number, number][] = [];
  for (let step = 0; step <= 60; step++) path.push([12 + (step / 60) * 32, 14 + (step / 60) * 2]);
  for (let step = 0; step <= 60; step++) path.push([44 - (step / 60) * 32, 20 - (step / 60) * 2]);
  try {
    const [firstCol, firstRow] = path[0];
    fire("pointerdown", screenPointOf(firstCol, firstRow));
    for (const [col, row] of path.slice(1)) {
      fire("pointermove", screenPointOf(col, row));
      await wait(16);
    }
    const [lastCol, lastRow] = path[path.length - 1];
    fire("pointerup", screenPointOf(lastCol, lastRow));
  } finally {
    setTool(previousTool);
    useApp.setState({ reliefBrush: previousBrush });
  }
}

/** Liga os cronômetros e o observador de quadros longos enquanto `action` roda e devolve o que eles juntaram. */
export async function withReliefTimers(action: () => Promise<void>): Promise<ReliefDragDetail> {
  groundDiagnostics.timers = {};
  groundDiagnostics.counts = {};
  try {
    const longFrames = await watchLongFrames(action);
    return { timers: summarize(groundDiagnostics.timers), counts: summarize(groundDiagnostics.counts), longFrames };
  } finally {
    groundDiagnostics.timers = null;
    groundDiagnostics.counts = null;
  }
}
