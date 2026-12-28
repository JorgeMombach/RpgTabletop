import { APP_VERSION, LIMITS } from "@rpg/shared";
import { act } from "../actions";
import { gpuName } from "../map/ground/gpuName";
import { cellsBetween, flatOfCells } from "../map/zones/zoneCells";
import { useApp } from "../store";
import { checkConnections, fitMap, placeBenchToken, settle, zoomScenario } from "./bench";
import { buildBenchScene, removeBenchScene } from "./benchScene";
import { dragThereAndBack } from "./diagnose";
import { measureMoments, must } from "./markers";

/** Zonas encostadas umas nas outras, de 10 × 8 casas: o limite delas (30) cobre a cena de teste (60 × 40) inteira. */
const COLUMNS = 6;
const WIDTH = 10;
const HEIGHT = 8;

/** O limite delas, ou `few`: oito armadilhas de 4 × 3 casas, o que uma cena de verdade costuma ter. */
async function placeZones(few: boolean): Promise<string[]> {
  const ids: string[] = [];
  for (let index = 0; index < (few ? 8 : LIMITS.zones); index++) {
    const col = (index % COLUMNS) * WIDTH;
    const row = Math.floor(index / COLUMNS) * HEIGHT;
    const cells = flatOfCells(cellsBetween({ col, row }, { col: col + (few ? 4 : WIDTH) - 1, row: row + (few ? 3 : HEIGHT) - 1 }));
    // com destino em metade, e metade já gasta: as duas cores na tela
    const [id] = await must(act("zone:put", { name: `Zona ${index + 1}`, cells, ...(index % 2 && { sendTo: { col: 1, row: 1 } }) }), "Pôr a zona");
    if (index % 2) await must(act("zone:arm", { id, armed: false }), "Desarmar a zona");
    ids.push(id);
  }
  return ids;
}

/** Zonas com gatilho (B-93): a cena pesada sem nenhuma e com o limite delas, em voltas alternadas. `rpgBench.zones(voltas, poucas)`. */
export async function zones(repeats = 2, few = false) {
  const connections = await checkConnections();
  const scene = await buildBenchScene();
  let tokenId: string | undefined;
  try {
    fitMap();
    await settle();
    const placed = await placeBenchToken();
    tokenId = placed.tokenId;
    await must(act("init:set", { id: tokenId, value: 10 }), "Iniciativa do token");
    // aquecimento: o primeiro zoom e o primeiro arraste da cena compilam aqui, fora da medida
    await zoomScenario();
    await dragThereAndBack();
    const rounds: ({ zones: number; stateKb: number } & Awaited<ReturnType<typeof measureMoments>>)[] = [];
    const measure = async (token: string) => {
      const { state } = useApp.getState();
      const stateKb = Math.round(JSON.stringify(state).length / 1024);
      rounds.push({ zones: state?.battle.zones.length ?? 0, stateKb, ...(await measureMoments(token, placed.cells)) });
    };
    for (let repeat = 0; repeat < repeats; repeat++) {
      await measure(tokenId);
      const ids = await placeZones(few);
      await measure(tokenId);
      for (const id of ids) await must(act("zone:remove", { id }), "Tirar a zona");
    }
    return {
      when: new Date().toISOString(),
      version: APP_VERSION,
      gpu: gpuName(),
      screen: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
      connections,
      rounds,
    };
  } finally {
    if (tokenId) await act("mob:remove", { id: tokenId });
    await removeBenchScene(scene);
  }
}
