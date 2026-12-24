import { APP_VERSION, LIMITS, WORLD_COLS, WORLD_PIN_ICONS, WORLD_ROWS, type WorldStyle } from "@rpg/shared";
import { act } from "../actions";
import { gpuName } from "../map/ground/gpuName";
import { closeWorldMap, showWorldMap } from "../components/worldMapStore";
import { t } from "../i18n";
import { centerOf, checkConnections, dragStage, fastPanScenario, measure, settle, stageContent, wait, zoomScenario, type ScenarioResult } from "./bench";
import { zoomInAt } from "./diagnose";

/**
 * O mapa do mundo (B-36, docs/design/mundo.md): na janela, parado, zoom, arraste e arraste rápido, com o mundo inteiro e de
 * perto, com 60 marcadores. `rpgBench.world()` no `?bench`, uns 30 s por estilo. O mundo é sempre o mesmo (semente fixa).
 */

const WORLD_VARIANTS = ["stillFit", "zoomFit", "dragFit", "stillClose", "dragClose", "fastPanClose"] as const;

export interface WorldReport {
  when: string;
  version: string;
  gpu: string | null;
  screen: { width: number; height: number; dpr: number };
  connections: number | null;
  style: WorldStyle;
  variants: Record<(typeof WORLD_VARIANTS)[number], ScenarioResult>;
}

/** Um mapa do mestre do maior tamanho aceito, cheio de detalhe: o pior caso para reduzir e ampliar. */
function heavyPicture(): string {
  const canvas = document.createElement("canvas");
  canvas.width = LIMITS.mapImageSide;
  canvas.height = (LIMITS.mapImageSide * WORLD_ROWS) / WORLD_COLS;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Sem canvas.");
  for (let index = 0; index < 60_000; index++) {
    context.fillStyle = `hsl(${(index * 47) % 360} 40% ${30 + ((index * 13) % 50)}%)`;
    context.fillRect((index * 0.618034 * canvas.width) % canvas.width, (index * 0.754878 * canvas.height) % canvas.height, 40, 24);
  }
  return canvas.toDataURL("image/jpeg", 0.7);
}

/** Enquadra o mundo pelo botão da janela. */
function fitWorld() {
  const button = document.querySelector<HTMLButtonElement>(`[role=dialog] button[aria-label="${t("map.fit")}"]`);
  if (!button) throw new Error("Botão de enquadrar o mundo não encontrado.");
  button.click();
}

/** `fromPicture`: o mapa do mestre no lugar da terra gerada. */
export async function world(style: WorldStyle = "illustrated", pins: number = LIMITS.worldPins, fromPicture = false): Promise<WorldReport> {
  const connections = await checkConnections();
  const name = "Teste de desempenho";
  const created = fromPicture
    ? await act("world:import", { image: heavyPicture(), cols: WORLD_COLS, rows: WORLD_ROWS, style, name })
    : await act("world:generate", {
        shape: "continents",
        sea: "normal",
        mountains: "high",
        climate: "temperate",
        names: "pt-BR",
        seed: 42,
        style,
        name,
      });
  const worldId = created.ok ? created.ids?.[0] : undefined;
  if (!worldId) throw new Error("O mundo de teste não foi criado.");
  try {
    // espalhados; o padrão é o máximo
    const icons = WORLD_PIN_ICONS.filter((icon) => icon !== "party");
    for (let index = 0; index < pins; index++) {
      const [x, y] = [((index * 0.618) % 1) * WORLD_COLS, ((index + 0.5) / pins) * WORLD_ROWS];
      await act("world:put", { id: worldId, list: "pins", item: { icon: icons[index % icons.length], text: "", x, y } });
    }
    showWorldMap(worldId);
    // a terra chega, é preparada no Worker e as duas folhas são desenhadas
    await wait(2500);
    fitWorld();
    await settle(8000);
    const stillFit = await measure(() => wait(2000), 0);
    const zoomFit = await measure(zoomScenario, 1000);
    const dragFit = await measure(() => dragStage(-1), 1000);
    fitWorld();
    await settle();
    await zoomInAt(centerOf(stageContent()), 8);
    await settle();
    const stillClose = await measure(() => wait(2000), 0);
    const dragClose = await measure(() => dragStage(-1), 1000);
    const fastPanClose = await measure(fastPanScenario, 1000);
    return {
      when: new Date().toISOString(),
      version: APP_VERSION,
      gpu: gpuName(),
      screen: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
      connections,
      style,
      variants: { stillFit, zoomFit, dragFit, stillClose, dragClose, fastPanClose },
    };
  } finally {
    closeWorldMap();
    await act("world:delete", { id: worldId });
  }
}
