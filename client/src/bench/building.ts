import { APP_VERSION } from "@rpg/shared";
import { gpuName } from "../map/ground/gpuName";
import { useApp } from "../store";
import { checkConnections, fitMap, measure, settle, zoomScenario } from "./bench";
import { buildBenchScene, removeBenchScene } from "./benchScene";
import { dragThereAndBack } from "./diagnose";
import { withTool } from "./draftDrag";
import { dragAndZoom, timeSwitch } from "./storeys";

/**
 * Claridade ao construir (B-103): a cena pesada, à noite, com o mapa na mão e com a ferramenta *Paredes*, alternados; e o
 * tempo de clarear e de voltar. `rpgBench.building(voltas)`.
 */
export async function building(rounds = 2) {
  const connections = await checkConnections();
  const scene = await buildBenchScene();
  try {
    fitMap();
    await settle();
    // aquecimento: o primeiro zoom e o primeiro arraste da cena compilam aqui, fora da medida
    await zoomScenario();
    await dragThereAndBack();
    const hand: Awaited<ReturnType<typeof dragAndZoom>>[] = [];
    const walls: Awaited<ReturnType<typeof measure>>[] = [];
    for (let round = 0; round < rounds; round++) {
      hand.push(await dragAndZoom());
      // com a ferramenta, arrastar traça parede: só o zoom
      fitMap();
      walls.push(
        await withTool("walls", async () => {
          await settle(5000);
          return measure(zoomScenario);
        }),
      );
    }
    fitMap();
    await settle(5000);
    const pick = (tool: "walls" | "move") => timeSwitch(async () => useApp.setState({ tool }));
    const switches = { brighten: await pick("walls"), darken: await pick("move") };
    return {
      when: new Date().toISOString(),
      version: APP_VERSION,
      gpu: gpuName(),
      screen: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
      connections,
      hand,
      walls,
      switches,
    };
  } finally {
    useApp.setState({ tool: "move" });
    await removeBenchScene(scene);
  }
}
