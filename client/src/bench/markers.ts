import { APP_VERSION } from "@rpg/shared";
import { act } from "../actions";
import { gpuName } from "../map/ground/gpuName";
import { useApp } from "../store";
import { checkConnections, dragTokenThereAndBack, fitMap, mapStage, placeBenchToken, settle, wait, zoomScenario } from "./bench";
import { buildBenchScene, removeBenchScene } from "./benchScene";
import { dragThereAndBack, measureVariant, type VariantResult } from "./diagnose";

/**
 * Marcadores (B-91): a cena pesada sem nenhum e com o limite deles (60) na tela, na mesma cena e em voltas alternadas,
 * para separar o custo deles do ruído. `rpgBench.markers()`.
 */

const COLUMNS = 10;
const ROWS = 6;

type Moment = "still" | "turn" | "pan" | "zoom" | "tokenDrag";
type Moments = Record<Moment, VariantResult>;
type Round = { markers: number } & Moments;

export async function must(action: ReturnType<typeof act>, what: string) {
  const answer = await action;
  if (!answer.ok) throw new Error(`${what}: ${answer.error}`);
  return answer.ids ?? [];
}

/** Espalha os 60 por igual na parte do mapa que está na tela (e dentro da moldura), metade só do mestre. Devolve os ids. */
async function placeMarkers(): Promise<string[]> {
  const grid = useApp.getState().state?.battle.map;
  if (!grid) throw new Error("Sem estado do jogo.");
  const stage = mapStage();
  const cellAt = (x: number, y: number) => ({
    col: ((x - stage.x()) / stage.scaleX() - grid.offsetX) / grid.cellPx,
    row: ((y - stage.y()) / stage.scaleY() - grid.offsetY) / grid.cellPx,
  });
  const from = cellAt(0, 0);
  const to = cellAt(stage.width(), stage.height());
  const left = Math.max(0, from.col);
  const top = Math.max(0, from.row);
  const right = Math.min(grid.frame?.cols ?? to.col, to.col);
  const bottom = Math.min(grid.frame?.rows ?? to.row, to.row);
  const ids: string[] = [];
  for (let index = 0; index < COLUMNS * ROWS; index++) {
    const across = ((index % COLUMNS) + 0.5) / COLUMNS;
    const down = (Math.floor(index / COLUMNS) + 0.5) / ROWS;
    const place = { col: left + (right - left) * across, row: top + (bottom - top) * down };
    const marker = { ...place, icon: "danger" as const, name: `Marcador ${index + 1}`, text: "" };
    ids.push(...(await must(act("marker:put", index % 2 ? { ...marker, shared: true } : marker), "Pôr o marcador")));
  }
  return ids;
}

/** Parado, com a vez pulsando, arraste, zoom e arraste de token; também das zonas (B-93). */
export async function measureMoments(tokenId: string, cells: Awaited<ReturnType<typeof placeBenchToken>>["cells"]): Promise<Moments> {
  const reframe = async () => {
    fitMap();
    await settle(5000);
  };
  await reframe();
  const still = await measureVariant(() => wait(2000), 0);
  // a vez do token pulsa na camada dos tokens, perto dos marcadores
  await must(act("combat:start", {}), "Começar o combate");
  await settle(5000);
  const turn = await measureVariant(() => wait(3000), 0);
  await must(act("combat:end", {}), "Encerrar o combate");
  await must(act("init:set", { id: tokenId, value: 10 }), "Iniciativa do token");
  await settle(5000);
  const pan = await measureVariant(dragThereAndBack);
  await reframe();
  const zoom = await measureVariant(zoomScenario);
  await reframe();
  const tokenDrag = await measureVariant(() => dragTokenThereAndBack(tokenId, cells), 0);
  return { still, turn, pan, zoom, tokenDrag };
}

export async function markers(repeats = 2) {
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
    const rounds: Round[] = [];
    const measure = async (tokenId: string): Promise<Round> => ({
      markers: useApp.getState().state?.battle.markers.length ?? 0,
      ...(await measureMoments(tokenId, placed.cells)),
    });
    for (let repeat = 0; repeat < repeats; repeat++) {
      rounds.push(await measure(tokenId));
      const ids = await placeMarkers();
      rounds.push(await measure(tokenId));
      for (const id of ids) await must(act("marker:remove", { id }), "Tirar o marcador");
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
