import { APP_VERSION } from "@rpg/shared";
import { act } from "../actions";
import { BIG_SCREEN_QUERY, SAME_COMPUTER_QUERY } from "../bigscreen/bigScreenMode";
import { gpuName } from "../map/ground/gpuName";
import { useApp } from "../store";
import { dragStage, fitMap, settle, wait, zoomScenario } from "./bench";
import { buildBenchScene, removeBenchScene } from "./benchScene";
import { measureVariant, type VariantResult } from "./diagnose";

interface ScreenFrames {
  fps: number;
  medianMs: number;
  p95Ms: number;
  worstMs: number;
  /** Resolução do chão no telão (1 = os pixels da tela; o regulador baixa). */
  resolution: number;
}

/** Os quadros da janela do telão, contados daqui: a página é do mesmo endereço. */
async function watchScreen(screen: Window, action: () => Promise<VariantResult>): Promise<{ table: VariantResult; screen: ScreenFrames }> {
  const intervals: number[] = [];
  let previous = 0;
  let running = true;
  const tick = (now: number) => {
    if (previous > 0) intervals.push(now - previous);
    previous = now;
    if (running) screen.requestAnimationFrame(tick);
  };
  screen.requestAnimationFrame(tick);
  const table = await action();
  running = false;
  const sorted = [...intervals].sort((a, b) => a - b);
  const round = (value: number) => Math.round(value * 10) / 10;
  const at = (fraction: number) => round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))] ?? 0);
  const total = intervals.reduce((sum, ms) => sum + ms, 0);
  return {
    table,
    screen: {
      fps: total > 0 ? round((intervals.length * 1000) / total) : 0,
      medianMs: at(0.5),
      p95Ms: at(0.95),
      worstMs: at(1),
      resolution: screen.rpgBench?.groundResolution() ?? 1,
    },
  };
}

/** Abre o telão do tamanho pedido e passa pela tela de início. */
async function openScreen(width: number, height: number): Promise<Window> {
  const screen = window.open(`${location.origin}/${BIG_SCREEN_QUERY}${SAME_COMPUTER_QUERY}&bench`, "bench-telao", `popup,width=${width},height=${height}`);
  if (!screen) throw new Error("O navegador bloqueou a janela do telão.");
  for (let tries = 0; tries < 60; tries++) {
    await wait(250);
    const start = screen.document.querySelector<HTMLButtonElement>(".big-screen-start button");
    if (!start) continue;
    start.click();
    return screen;
  }
  screen.close();
  throw new Error("O telão não abriu.");
}

/** A vez passa 4 vezes entre dois aliados longe um do outro: a câmera do telão atravessa o mapa em cada uma. */
async function turns() {
  for (let turn = 0; turn < 4; turn++) {
    await act("combat:next", {});
    await wait(1400);
  }
}

/**
 * Mesa e telão no mesmo computador (B-94): a cena pesada em combate, com o telão fechado e aberto, em voltas
 * alternadas. As duas janelas precisam estar à vista. `rpgBench.bigScreen()`, ~50 s por volta.
 */
export async function bigScreen(repeats = 1, size = { width: 1920, height: 1080 }) {
  const scene = await buildBenchScene();
  const allies: string[] = [];
  let screen: Window | null = null;
  // o navegador encolhe a janela que não cabe no monitor
  let real = { width: 0, height: 0, dpr: 0 };
  try {
    for (const [index, pos] of [
      { col: 8, row: 14 },
      { col: 44, row: 20 },
    ].entries()) {
      const added = await act("ally:create", { name: `Telão ${index + 1}`, hpMax: 10, dexMod: 0 });
      const id = added.ok ? added.ids?.[0] : undefined;
      if (!id) throw new Error("O aliado de teste não foi criado.");
      allies.push(id);
      await act("token:move", { id, pos });
      // sem tocha, os jogadores (e o telão) só veriam o escuro
      await act("torch:set", { id, lit: true });
      await act("init:set", { id, value: 20 - index });
    }
    const started = await act("combat:start", {});
    if (!started.ok) throw new Error(started.error);
    fitMap();
    await settle();
    // aquecimento: o primeiro zoom da cena compila aqui, fora da medida
    await zoomScenario();
    const actions = { still: () => wait(3000), pan: () => dragStage(-1), zoom: zoomScenario, turns };
    const rounds: { open: boolean; results: Record<string, { table: VariantResult; screen?: ScreenFrames }> }[] = [];
    for (let round = 0; round < repeats * 2; round++) {
      const open = round % 2 === 1;
      if (open) {
        screen = await openScreen(size.width, size.height);
        window.focus();
        real = { width: screen.innerWidth, height: screen.innerHeight, dpr: screen.devicePixelRatio };
        // o regulador do telão leva alguns segundos para achar a resolução dele
        await wait(8000);
      }
      fitMap();
      await settle(4000);
      const results: Record<string, { table: VariantResult; screen?: ScreenFrames }> = {};
      for (const [name, action] of Object.entries(actions)) {
        const measured = () => measureVariant(action, 0);
        results[name] = screen ? await watchScreen(screen, measured) : { table: await measured() };
        await wait(500);
      }
      rounds.push({ open, results });
      screen?.close();
      screen = null;
      await wait(1000);
    }
    return {
      when: new Date().toISOString(),
      version: APP_VERSION,
      gpu: gpuName(),
      table: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
      screen: real,
      quality: useApp.getState().mapQuality,
      rounds,
    };
  } finally {
    screen?.close();
    await act("combat:end", {});
    for (const id of allies) await act("ally:remove", { id });
    await removeBenchScene(scene);
  }
}
