import { APP_VERSION, type MapQuality } from "@rpg/shared";
import { groundDiagnostics } from "../map/ground/groundDiagnostics";
import { gpuName } from "../map/ground/gpuName";
import { useGroundOutputs } from "../map/ground/groundOutputs";
import { resumeStalledAnimation } from "../map/windStall";
import { setDicePrefs, useApp } from "../store";
import { centerOf, checkConnections, fitMap, mapStage, screenPointOf, settle, stageContent, wait } from "./bench";
import { buildBenchScene, fillBeachScene, removeBenchScene } from "./benchScene";
import { dragThereAndBack, measurePasses, measureVariant, zoomInAt, type VariantResult } from "./diagnose";

/**
 * A praia com chuva à noite (B-39): a cena simples do dono (`fillBeachScene`), parada, arrastada devagar e no vaivém
 * rápido (`shakeStage`, o caso do dono), com o mapa inteiro na tela e de perto (em cima das tochas e da beira do mar).
 * `rpgBench.beach()` no `?bench`. A animação roda à força (o vigia de aparelho lento não a para), como no diagnóstico
 * do B-08, para o custo dela entrar na conta. Mede na qualidade pedida (por padrão a Automática, a da régua) e devolve
 * a de antes no fim.
 */

export const BEACH_VARIANTS = ["stillFit", "dragFit", "shakeFit", "stillClose", "dragClose", "shakeClose"] as const;
export type BeachVariant = (typeof BEACH_VARIANTS)[number];

export interface BeachReport {
  when: string;
  version: string;
  gpu: string | null;
  screen: { width: number; height: number; dpr: number };
  connections: number | null;
  /** Qualidade do mapa durante a medida. */
  mapQuality: MapQuality;
  /** Tamanho de uma casa na tela (px CSS) enquadrado e de perto. */
  cellPx: { fit: number; close: number };
  /** Tempo médio de cada passo do desenho do chão (ms por desenho), parado de perto. Esperando a placa: só compara. */
  passes: Record<string, number>;
  variants: Partial<Record<BeachVariant, VariantResult>>;
}

/** Duração do vaivém rápido (ms), largura de cada ida (px CSS) e o intervalo entre movimentos do mouse (ms). */
const SHAKE_MS = 4000;
const SHAKE_SWING_PX = 500;
const SHAKE_STEP_PX = 45;
const SHAKE_EVENT_MS = 8;

/**
 * Arrasta rápido de um lado para o outro sem soltar, como o dono no touchpad: idas de 500 px em ~0,1 s, por 4 s (o
 * `dragStage` anda 600 px em 1 s e quase não derruba o fps). Movimentos a cada 8 ms, como um touchpad de 120 Hz.
 */
async function shakeStage() {
  const content = stageContent();
  const start = centerOf(content);
  const fire = (target: EventTarget, type: string, x: number) => {
    target.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: start.y, bubbles: true, cancelable: true, button: 0, buttons: type.endsWith("up") ? 0 : 1 }));
  };
  fire(content, "mousedown", start.x);
  let offset = 0;
  let direction = -1;
  const began = performance.now();
  while (performance.now() - began < SHAKE_MS) {
    offset += direction * SHAKE_STEP_PX;
    if (Math.abs(offset) >= SHAKE_SWING_PX / 2) direction = -direction;
    fire(window, "mousemove", start.x + offset);
    await wait(SHAKE_EVENT_MS);
  }
  fire(window, "mouseup", start.x + offset);
}

function cellOnScreen(): number {
  const grid = useApp.getState().state?.battle.map;
  return grid ? Math.round(grid.cellPx * mapStage().scaleX()) : 0;
}

export async function beach(quality: MapQuality = "auto"): Promise<BeachReport> {
  const prefs = useApp.getState();
  const previous = { showFps: prefs.showFps, reduceFx: prefs.reduceFx, mapQuality: prefs.mapQuality };
  // o medidor de fps lê o mesmo acumulador do chão que o `measureVariant`
  setDicePrefs({ showFps: false, reduceFx: false, mapQuality: quality });
  groundDiagnostics.ignoreStall = true;
  resumeStalledAnimation();
  const connections = await checkConnections();
  const scene = await buildBenchScene(fillBeachScene);
  try {
    const variants: Partial<Record<BeachVariant, VariantResult>> = {};
    fitMap();
    await settle(8000);
    const fitCell = cellOnScreen();
    variants.stillFit = await measureVariant(() => wait(2000), 0);
    variants.dragFit = await measureVariant(dragThereAndBack);
    variants.shakeFit = await measureVariant(shakeStage);
    fitMap();
    await settle();
    // de perto, entre as tochas e a beira do mar
    await zoomInAt(screenPointOf(14, 10), 6);
    await settle();
    const closeCell = cellOnScreen();
    variants.stillClose = await measureVariant(() => wait(2000), 0);
    const passes = await measurePasses();
    variants.dragClose = await measureVariant(dragThereAndBack);
    variants.shakeClose = await measureVariant(shakeStage);
    return {
      when: new Date().toISOString(),
      version: APP_VERSION,
      gpu: gpuName(),
      screen: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
      connections,
      mapQuality: quality,
      cellPx: { fit: fitCell, close: closeCell },
      passes,
      variants,
    };
  } finally {
    groundDiagnostics.ignoreStall = false;
    useGroundOutputs.setState({ panning: false });
    setDicePrefs(previous);
    // Nítida de antes: o efeito da qualidade não roda de novo se nada mudou, e a resolução da medida ficaria
    if (previous.mapQuality === "sharp") useGroundOutputs.setState({ resolution: 1 });
    await removeBenchScene(scene);
  }
}

// TEMP B-39: A/B por camada no vaivém rápido de perto (fase 2); sai do código depois da medição.
export async function beachAB(configs: string[]): Promise<Record<string, VariantResult & { scriptMs: number; longFrames: number }>> {
  const prefs = useApp.getState();
  const previous = { showFps: prefs.showFps, reduceFx: prefs.reduceFx, mapQuality: prefs.mapQuality };
  setDicePrefs({ showFps: false, reduceFx: false, mapQuality: "auto" });
  groundDiagnostics.ignoreStall = true;
  resumeStalledAnimation();
  const scene = await buildBenchScene(fillBeachScene);
  const results: Record<string, VariantResult & { scriptMs: number; longFrames: number }> = {};
  try {
    fitMap();
    await settle(8000);
    await zoomInAt(screenPointOf(14, 10), 6);
    await settle();
    for (const [index, config] of configs.entries()) {
      const keys = config === "base" ? [] : config.split("+");
      for (const key of keys) {
        if (key === "copies") groundDiagnostics.skipCopies = true;
        else if (key === "anim") setDicePrefs({ reduceFx: true });
        else if (key === "konva") for (const layer of mapStage().getLayers().slice(2)) layer.visible(false);
        else groundDiagnostics.skipPasses.add(key);
      }
      await settle();
      let scriptMs = 0;
      let longFrames = 0;
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          longFrames++;
          const scripts: unknown = Reflect.get(entry, "scripts");
          if (Array.isArray(scripts)) for (const script of scripts) scriptMs += Number(Reflect.get(script, "duration")) || 0;
        }
      });
      observer.observe({ type: "long-animation-frame", buffered: false });
      const passTimes: Record<string, number> = {};
      if (keys.includes("passes")) groundDiagnostics.passTimes = passTimes;
      const result = await measureVariant(keys.includes("css") ? cssShake : shakeStage);
      groundDiagnostics.passTimes = null;
      if (keys.includes("passes")) console.log("[B-39 passes]", JSON.stringify(passTimes));
      observer.disconnect();
      results[`${index}:${config}`] = { ...result, scriptMs: Math.round(scriptMs), longFrames };
      groundDiagnostics.skipCopies = false;
      groundDiagnostics.skipPasses.clear();
      setDicePrefs({ reduceFx: false });
      for (const layer of mapStage().getLayers()) layer.visible(true);
    }
    return results;
  } finally {
    groundDiagnostics.ignoreStall = false;
    groundDiagnostics.skipCopies = false;
    groundDiagnostics.skipPasses.clear();
    useGroundOutputs.setState({ panning: false });
    setDicePrefs(previous);
    await removeBenchScene(scene);
  }
}

// TEMP B-39: o mesmo vaivém só pelo CSS do palco (sem Konva, React nem chão desenhando): o melhor possível.
export async function cssShake() {
  const container = mapStage().container();
  const before = container.style.translate;
  let offset = 0;
  let direction = -1;
  const began = performance.now();
  try {
    while (performance.now() - began < SHAKE_MS) {
      offset += direction * SHAKE_STEP_PX;
      if (Math.abs(offset) >= SHAKE_SWING_PX / 2) direction = -direction;
      container.style.translate = `${offset}px 0px`;
      await wait(SHAKE_EVENT_MS);
    }
  } finally {
    container.style.translate = before;
  }
}
