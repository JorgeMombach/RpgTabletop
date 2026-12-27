import { APP_VERSION } from "@rpg/shared";
import { act } from "../actions";
import { gpuName } from "../map/ground/gpuName";
import { kitPicture } from "../map/kits/kitPicture";
import { closeKit, fetchKit, startKitPlace } from "../map/kits/kitTool";
import { useApp } from "../store";
import { checkConnections, fitMap, settle, wait, zoomScenario } from "./bench";
import { buildBenchScene, removeBenchScene } from "./benchScene";
import { measureVariant, type VariantResult } from "./diagnose";
import { hoverPropGhost } from "./draftDrag";

/**
 * Silhueta do conjunto (B-89): a cena pesada com o mouse passeando sem nada na mão e com a silhueta de um conjunto da
 * cena inteira, em voltas alternadas. `rpgBench.kits()`.
 */
export async function kits(repeats = 3) {
  const connections = await checkConnections();
  const scene = await buildBenchScene();
  let kitId: string | undefined;
  try {
    fitMap();
    await settle();
    const saved = await act("kit:save", { name: "Teste de desempenho", area: { from: { col: 0, row: 0 }, to: { col: 60, row: 40 } } });
    if (!saved.ok || !saved.ids?.[0]) throw new Error("O conjunto de teste não foi guardado.");
    const id = (kitId = saved.ids[0]);
    const kit = await fetchKit(id);
    if (!kit) throw new Error("O conjunto de teste não veio.");
    // o tempo de montar o desenho, uma vez por conjunto escolhido
    const pictureMs: number[] = [];
    for (let time = 0; time < 5; time++) {
      const start = performance.now();
      kitPicture(kit, 5)?.canvas.getContext("2d")?.getImageData(0, 0, 1, 1);
      pictureMs.push(Math.round(performance.now() - start));
    }
    // aquecimento: o primeiro zoom da cena compila aqui, fora da medida
    await zoomScenario();
    const rounds: ({ ghost: boolean } & Record<"hover" | "zoom", VariantResult>)[] = [];
    for (let repeat = 0; repeat < repeats * 2; repeat++) {
      const ghost = repeat % 2 === 1;
      if (ghost) await startKitPlace({ id });
      fitMap();
      await wait(500);
      await settle(5000);
      const hover = await measureVariant(hoverPropGhost, 0);
      const zoom = await measureVariant(zoomScenario);
      rounds.push({ ghost, hover, zoom });
      closeKit();
    }
    return {
      when: new Date().toISOString(),
      version: APP_VERSION,
      gpu: gpuName(),
      screen: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
      connections,
      things: useApp.getState().state?.kits.find((summary) => summary.id === id)?.things,
      pictureMs,
      rounds,
    };
  } finally {
    closeKit();
    if (kitId) await act("kit:remove", { id: kitId });
    await removeBenchScene(scene);
  }
}
