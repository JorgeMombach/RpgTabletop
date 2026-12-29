import { APP_VERSION, LIMITS } from "@rpg/shared";
import { act } from "../actions";
import { gpuName } from "../map/ground/gpuName";
import { viewStorey } from "../map/viewStorey";
import { useApp } from "../store";
import { checkConnections, fitMap, measure, placeBenchToken, settle, wait, zoomScenario } from "./bench";
import { buildBenchScene, removeBenchScene } from "./benchScene";
import { dragThereAndBack } from "./diagnose";
import { must } from "./markers";

/** Quadro mais longo que ainda não se nota (ms), o mesmo do `settle`. */
const SMOOTH_FRAME_MS = 25;
/** Tempo observado depois de cada troca. */
const WATCH_MS = 3000;

/** Uma troca de lugar: quando o estado chega, quando o último quadro lento acaba e o pior quadro, em ms desde o clique. */
interface Switch {
  arrivedMs: number;
  calmMs: number;
  worstMs: number;
}

export async function timeSwitch(go: () => Promise<unknown>): Promise<Switch> {
  const started = performance.now();
  let previous = started;
  let [calmMs, worstMs] = [0, 0];
  let running = true;
  const tick = (now: number) => {
    if (now - previous > SMOOTH_FRAME_MS) calmMs = now - started;
    worstMs = Math.max(worstMs, now - previous);
    previous = now;
    if (running) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  await go();
  const arrivedMs = performance.now() - started;
  await wait(WATCH_MS);
  running = false;
  return { arrivedMs: Math.round(arrivedMs), calmMs: Math.round(calmMs), worstMs: Math.round(worstMs) };
}

const stateKb = () => Math.round(JSON.stringify(useApp.getState().state).length / 1024);
const seenStorey = () => useApp.getState().state?.battle.storeyId ?? "";

async function switchScene(id: string) {
  await must(act("scene:switch", { id }), "Trocar de cena");
  while (useApp.getState().state?.sceneId !== id) await wait(10);
}

export async function dragAndZoom() {
  fitMap();
  await settle(5000);
  const pan = await measure(dragThereAndBack);
  fitMap();
  await settle(5000);
  return { pan, zoom: await measure(zoomScenario) };
}

/**
 * Andares (B-88): a cena pesada com um andar e com o limite deles, todos iguais a ela, com um personagem em três; e o tempo de
 * trocar de andar ao lado do de trocar de cena. `rpgBench.storeys(voltas)`.
 */
export async function storeys(rounds = 2) {
  const connections = await checkConnections();
  const scene = await buildBenchScene();
  const allies: string[] = [];
  let tokenId: string | undefined;
  try {
    fitMap();
    await settle();
    tokenId = (await placeBenchToken()).tokenId;
    // aquecimento: o primeiro zoom e o primeiro arraste da cena compilam aqui, fora da medida
    await zoomScenario();
    await dragThereAndBack();
    const single = { stateKb: stateKb(), rounds: [] as Awaited<ReturnType<typeof dragAndZoom>>[] };
    for (let round = 0; round < rounds; round++) single.rounds.push(await dragAndZoom());

    const ground = seenStorey();
    const ids = [ground];
    while (ids.length < LIMITS.storeys) ids.push(...(await must(act("storey:duplicate", { id: ground }), "Duplicar o andar")));
    for (const [index, storeyId] of ids.slice(0, 3).entries()) {
      const [ally] = await must(act("ally:create", { name: `Medição ${index + 1}`, hpMax: 10, dexMod: 0 }), "Criar o personagem");
      allies.push(ally);
      await must(act("token:move", { id: ally, pos: { col: 28 + index, row: 28 } }), "Pôr o personagem");
      if (storeyId !== ground) await must(act("group:storey", { ids: [ally], storeyId }), "Levar o personagem");
    }
    await settle();
    const many = { stateKb: stateKb(), rounds: [] as Awaited<ReturnType<typeof dragAndZoom>>[] };
    for (let round = 0; round < rounds; round++) many.rounds.push(await dragAndZoom());

    // o personagem anda, e o servidor refaz a visão: o tempo até o estado voltar
    const steps: number[] = [];
    for (let step = 0; step < 10; step++) {
      const started = performance.now();
      await must(act("token:move", { id: allies[0], pos: { col: 28 + (step % 2), row: 29 } }), "Andar");
      steps.push(Math.round(performance.now() - started));
    }

    const switches: { storey: Switch[]; scene: Switch[] } = { storey: [], scene: [] };
    for (const storeyId of [ids[1], ids[2], ids[1], ground]) switches.storey.push(await timeSwitch(() => viewStorey(storeyId)));
    for (let round = 0; round < 2; round++) {
      await switchScene(scene.previousSceneId);
      await settle(5000);
      switches.scene.push(await timeSwitch(() => switchScene(scene.sceneId)));
    }
    return {
      when: new Date().toISOString(),
      version: APP_VERSION,
      gpu: gpuName(),
      screen: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
      connections,
      single,
      many,
      walkMs: steps,
      switches,
    };
  } finally {
    for (const id of allies) await act("ally:remove", { id });
    if (tokenId) await act("mob:remove", { id: tokenId });
    await removeBenchScene(scene);
  }
}
