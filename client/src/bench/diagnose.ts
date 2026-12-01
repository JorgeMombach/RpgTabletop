import { APP_VERSION, type MapQuality } from "@rpg/shared";
import Konva from "konva";
import { takeGroundPaint } from "../map/frameStats";
import { groundDiagnostics } from "../map/ground/groundDiagnostics";
import { gpuName } from "../map/ground/gpuName";
import { useGroundOutputs } from "../map/ground/groundOutputs";
import { paintTerrainStroke } from "../map/mapHistory";
import { setDicePrefs, useApp } from "../store";
import { dragStage, fitMap, measure, settle, stageContent, wait } from "./bench";
import { buildBenchScene, removeBenchScene } from "./benchScene";

/**
 * Diagnóstico do arraste (B-08, fase 0): na cena pesada, com água na tela em zoom alto (o caso do dono: "fps = 18"),
 * arrasta o mapa com e sem cada peça suspeita do desenho, para saber quanto cada uma pesa na placa de vídeo de quem
 * roda. Roda também no app empacotado (Configurações → Este dispositivo → Teste de desempenho), porque a placa que
 * importa é a integrada fraca do PC de mesa do dono, não a do computador de quem desenvolve.
 */

/** O que muda em cada medida (ordem do relatório). */
export const DIAGNOSIS_VARIANTS = ["still", "drag", "dragNoCopies", "dragGroundOnly", "cssOnly", "dragLight"] as const;
export type DiagnosisVariant = (typeof DIAGNOSIS_VARIANTS)[number];

export interface VariantResult {
  frames: number;
  /** Quadros por segundo pela mediana do intervalo entre quadros. */
  fps: number;
  medianMs: number;
  p95Ms: number;
  worstMs: number;
  /** Média do desenho do chão durante a medida (ms de processador); `null` = o chão não desenhou. */
  groundMs: number | null;
  /** Quantos desenhos do chão houve na medida. */
  groundPaints: number;
}

export interface DiagnosisReport {
  when: string;
  version: string;
  gpu: string | null;
  screen: { width: number; height: number; dpr: number };
  /** Tamanho de uma casa na tela durante as medidas (px CSS): o zoom do teste. */
  cellPx: number;
  /** Camadas do Konva no palco (cada uma é uma tela do tamanho do mapa que o navegador junta a cada quadro). */
  konvaLayers: number;
  variants: Partial<Record<DiagnosisVariant, VariantResult>>;
}

/** O palco do mapa (o maior do Konva). */
function mapStage(): Konva.Stage {
  const stage = [...Konva.stages].sort((a, b) => b.width() * b.height() - a.width() * a.height())[0];
  if (!stage) throw new Error("Mapa não encontrado na tela.");
  return stage;
}

/** Ponto da tela (px do navegador) em cima da casa (col, row) do mapa. */
function screenPointOf(col: number, row: number) {
  const state = useApp.getState().state;
  if (!state) throw new Error("Sem estado do jogo.");
  const grid = state.battle.map;
  const stage = mapStage();
  const box = stage.container().getBoundingClientRect();
  return {
    x: box.left + stage.x() + (grid.offsetX + (col + 0.5) * grid.cellPx) * stage.scaleX(),
    y: box.top + stage.y() + (grid.offsetY + (row + 0.5) * grid.cellPx) * stage.scaleY(),
  };
}

/** Zoom com a rodinha em cima de um ponto da tela (`steps` passos de aproximar). */
async function zoomInAt(point: { x: number; y: number }, steps: number) {
  const content = stageContent();
  for (let step = 0; step < steps; step++) {
    content.dispatchEvent(new WheelEvent("wheel", { clientX: point.x, clientY: point.y, deltaY: -100, bubbles: true, cancelable: true }));
    await wait(16);
  }
}

/** Arrasta para a esquerda e volta (o mapa termina onde começou, com a água na tela). */
async function dragThereAndBack() {
  await dragStage(-1);
  await dragStage(1);
}

/**
 * O mesmo vaivém, mas só pelo CSS: o palco inteiro anda por `translate`, sem o Konva redesenhar e sem o chão desenhar
 * de novo. É o piso do que a fase 1 do B-08 pode dar (o navegador só junta as telas já prontas).
 */
async function cssThereAndBack() {
  const container = mapStage().container();
  const before = container.style.translate;
  try {
    for (const direction of [-1, 1] as const) {
      for (let step = 1; step <= 60; step++) {
        const offset = direction === -1 ? -step * 10 : -600 + step * 10;
        container.style.translate = `${offset}px 0px`;
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      }
    }
  } finally {
    container.style.translate = before;
  }
}

/** Mede `action` e junta o tempo do desenho do chão no mesmo intervalo. */
async function measureVariant(action: () => Promise<void>, tailMs = 500): Promise<VariantResult> {
  takeGroundPaint();
  let paints = 0;
  let paintTotal = 0;
  // o chão anota cada desenho num acumulador só; lido a cada quadro para contar quantos houve
  let reading = true;
  const collect = () => {
    const taken = takeGroundPaint();
    if (taken) {
      paints++;
      paintTotal += taken.average;
    }
    if (reading) requestAnimationFrame(collect);
  };
  requestAnimationFrame(collect);
  const result = await measure(action, tailMs);
  reading = false;
  const round = (value: number) => Math.round(value * 10) / 10;
  return {
    frames: result.frames,
    fps: result.medianMs > 0 ? round(1000 / result.medianMs) : 0,
    medianMs: result.medianMs,
    p95Ms: result.p95Ms,
    worstMs: result.worstMs,
    groundMs: paints > 0 ? round(paintTotal / paints) : null,
    groundPaints: paints,
  };
}

/** Roda o diagnóstico inteiro (~1 min). `onProgress` recebe de 0 a 1. */
export async function diagnose(onProgress?: (done: number) => void): Promise<DiagnosisReport> {
  const prefs = useApp.getState();
  const previous: { showFps: boolean; mapQuality: MapQuality } = { showFps: prefs.showFps, mapQuality: prefs.mapQuality };
  // o medidor de fps lê o mesmo acumulador do chão; a qualidade fixa tira a resolução dinâmica do meio das contas
  setDicePrefs({ showFps: false, mapQuality: "sharp" });
  const variants: Partial<Record<DiagnosisVariant, VariantResult>> = {};
  const scene = await buildBenchScene();
  const hidden: Konva.Layer[] = [];
  try {
    onProgress?.(0.2);
    // o lago (a "primeira água" do teste): mais água na tela
    await paintTerrainStroke({ terrain: "waterDark", radius: 4, strength: 1, points: [14, 30, 16, 30] });
    fitMap();
    await settle(8000);
    // zoom alto em cima do rio, perto do mar (casas 44–52, linhas 4–8 da cena pesada)
    await zoomInAt(screenPointOf(46, 6), 10);
    await settle();
    onProgress?.(0.3);

    variants.still = await measureVariant(() => wait(2000), 0);
    variants.drag = await measureVariant(dragThereAndBack);
    await settle();
    onProgress?.(0.45);

    groundDiagnostics.skipCopies = true;
    try {
      variants.dragNoCopies = await measureVariant(dragThereAndBack);
    } finally {
      groundDiagnostics.skipCopies = false;
    }
    await settle();
    onProgress?.(0.6);

    // só a mesa e o chão: as outras camadas nem são desenhadas pelo Konva nem juntadas pelo navegador
    for (const layer of mapStage().getLayers().slice(2)) {
      if (!layer.visible()) continue;
      layer.visible(false);
      hidden.push(layer);
    }
    variants.dragGroundOnly = await measureVariant(dragThereAndBack);
    for (const layer of hidden.splice(0)) layer.visible(true);
    await settle();
    onProgress?.(0.75);

    variants.cssOnly = await measureVariant(cssThereAndBack);
    await settle();
    onProgress?.(0.85);

    setDicePrefs({ mapQuality: "light" });
    await settle();
    variants.dragLight = await measureVariant(dragThereAndBack);
    onProgress?.(0.95);

    const grid = useApp.getState().state?.battle.map;
    return {
      when: new Date().toISOString(),
      version: APP_VERSION,
      gpu: gpuName(),
      screen: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
      cellPx: grid ? Math.round(grid.cellPx * mapStage().scaleX()) : 0,
      konvaLayers: mapStage().getLayers().length,
      variants,
    };
  } finally {
    for (const layer of hidden) layer.visible(true);
    groundDiagnostics.skipCopies = false;
    useGroundOutputs.setState({ panning: false });
    setDicePrefs(previous);
    await removeBenchScene(scene);
  }
}
