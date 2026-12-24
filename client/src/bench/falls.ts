import { APP_VERSION, type MapQuality } from "@rpg/shared";
import { groundDiagnostics } from "../map/ground/groundDiagnostics";
import { gpuName } from "../map/ground/gpuName";
import { useGroundOutputs } from "../map/ground/groundOutputs";
import { resumeStalledAnimation } from "../map/windStall";
import { setDicePrefs, useApp } from "../store";
import { checkConnections, fitMap, screenPointOf, settle, wait } from "./bench";
import { buildBenchScene, fillFallsScene, removeBenchScene } from "./benchScene";
import { dragThereAndBack, measurePasses, measureVariant, zoomInAt, zoomThereAndBack, type VariantResult } from "./diagnose";

/**
 * Cachoeiras (B-79): a cena pesada com o rio e um lago largo caindo de penhascos (`fillFallsScene`), parada, arrastada
 * e no zoom, com o mapa inteiro na tela e de perto (a queda larga enchendo a tela, o pior caso). `rpgBench.falls()` no
 * `?bench`, ~1 minuto. A animação roda à força, como nas outras medições deste tipo.
 */

type FallsVariant = "stillFit" | "dragFit" | "zoomFit" | "stillClose" | "dragClose" | "zoomClose";

export interface FallsReport {
  when: string;
  version: string;
  gpu: string | null;
  screen: { width: number; height: number; dpr: number };
  connections: number | null;
  mapQuality: MapQuality;
  /** Tempo médio de cada passo do desenho do chão (ms por desenho), parado. Esperando a placa: só compara. */
  passes: { fit: Record<string, number>; close: Record<string, number> };
  variants: Partial<Record<FallsVariant, VariantResult>>;
}

export async function falls(quality: MapQuality = "auto"): Promise<FallsReport> {
  const prefs = useApp.getState();
  const previous = { showFps: prefs.showFps, reduceFx: prefs.reduceFx, mapQuality: prefs.mapQuality };
  setDicePrefs({ showFps: false, reduceFx: false, mapQuality: quality });
  if (quality === "sharp") useGroundOutputs.setState({ resolution: 1 });
  groundDiagnostics.ignoreStall = true;
  resumeStalledAnimation();
  const connections = await checkConnections();
  const scene = await buildBenchScene(fillFallsScene);
  try {
    const variants: FallsReport["variants"] = {};
    fitMap();
    // página recém-aberta: relevo, luz e programas da cena ficam prontos fora da medida
    await wait(5000);
    await settle(8000);
    variants.stillFit = await measureVariant(() => wait(2000), 0);
    const fitPasses = await measurePasses();
    variants.dragFit = await measureVariant(dragThereAndBack);
    await settle();
    variants.zoomFit = await measureVariant(zoomThereAndBack);
    fitMap();
    await settle();
    await zoomInAt(screenPointOf(36, 34), 10);
    await settle();
    variants.stillClose = await measureVariant(() => wait(2000), 0);
    const closePasses = await measurePasses();
    variants.dragClose = await measureVariant(dragThereAndBack);
    await settle();
    variants.zoomClose = await measureVariant(zoomThereAndBack);
    return {
      when: new Date().toISOString(),
      version: APP_VERSION,
      gpu: gpuName(),
      screen: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
      connections,
      mapQuality: quality,
      passes: { fit: fitPasses, close: closePasses },
      variants,
    };
  } finally {
    groundDiagnostics.ignoreStall = false;
    useGroundOutputs.setState({ panning: false });
    setDicePrefs(previous);
    if (previous.mapQuality === "sharp") useGroundOutputs.setState({ resolution: 1 });
    await removeBenchScene(scene);
  }
}
