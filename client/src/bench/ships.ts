import { APP_VERSION, type MapQuality } from "@rpg/shared";
import { groundDiagnostics } from "../map/ground/groundDiagnostics";
import { gpuName } from "../map/ground/gpuName";
import { useGroundOutputs } from "../map/ground/groundOutputs";
import { addShip, paintTerrainStroke, undo } from "../map/mapHistory";
import { resumeStalledAnimation } from "../map/windStall";
import { useShipDraft } from "../map/ship/shipTool";
import { setDicePrefs, setTool, useApp } from "../store";
import { checkConnections, fitMap, screenPointOf, settle, stageContent, wait } from "./bench";
import { buildBenchScene, removeBenchScene } from "./benchScene";
import { dragThereAndBack, measurePasses, measureVariant, zoomInAt, zoomThereAndBack, type VariantResult } from "./diagnose";

/**
 * Navios (B-37): a cena pesada com o mar embaixo, sem e com o limite de navios (quatro escunas grandes), na mesma cena
 * e uma vez atrás da outra, para separar o custo deles do resto. Parado, arrastando e no zoom, com o mapa inteiro na
 * tela e de perto; e a ferramenta Navio com a prévia seguindo o mouse e um navio arrastado. `rpgBench.ships()`.
 */

const PLACES = [
  { col: 10, row: 30.5 },
  { col: 28, row: 30.5 },
  { col: 10, row: 36.5 },
  { col: 28, row: 36.5 },
];

type Variants = Partial<Record<"stillFit" | "dragFit" | "zoomFit" | "stillClose" | "dragClose" | "zoomClose", VariantResult>>;

/** As medidas de uma situação (sem ou com navios); `passes` = ms de cada passo do desenho, parado de perto. */
interface Round {
  ships: number;
  variants: Variants;
  passes: Record<string, number>;
}

async function measureRound(): Promise<Round> {
  const variants: Variants = {};
  fitMap();
  await settle();
  variants.stillFit = await measureVariant(() => wait(2000), 0);
  variants.dragFit = await measureVariant(dragThereAndBack);
  await settle();
  variants.zoomFit = await measureVariant(zoomThereAndBack);
  fitMap();
  await settle();
  await zoomInAt(screenPointOf(19, 33), 10);
  await settle();
  variants.stillClose = await measureVariant(() => wait(2000), 0);
  const passes = await measurePasses();
  variants.dragClose = await measureVariant(dragThereAndBack);
  await settle();
  variants.zoomClose = await measureVariant(zoomThereAndBack);
  return { ships: useApp.getState().state?.battle.ships.length ?? 0, variants, passes };
}

function point(type: "pointerdown" | "pointermove" | "pointerup", col: number, row: number) {
  const { x, y } = screenPointOf(col, row);
  const buttons = type === "pointerup" ? 0 : 1;
  stageContent().dispatchEvent(
    new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons, pointerId: 1, isPrimary: true }),
  );
}

/** Passeia o mouse ~2 s numa volta de 6 casas em (19, 20), fora dos navios: a prévia segue. */
async function hoverShip() {
  for (let step = 0; step <= 120; step++) {
    const turn = (step / 120) * Math.PI * 2;
    point("pointermove", 19 + Math.cos(turn) * 6, 20 + Math.sin(turn) * 6);
    await wait(16);
  }
  if (!useShipDraft.getState().hover) throw new Error("A prévia do navio não seguiu o mouse.");
}

/** Pega o primeiro navio e dá uma volta de ~2 s com ele até quase o mesmo lugar. */
async function dragShip() {
  const [{ col, row }] = PLACES;
  point("pointerdown", col, row);
  for (let step = 1; step <= 120; step++) {
    const turn = (step / 120) * Math.PI * 2;
    point("pointermove", col + 3 - Math.cos(turn) * 3, row + Math.sin(turn) * 3);
    if (step === 60 && !useShipDraft.getState().draft) throw new Error("O navio não foi arrastado.");
    await wait(16);
  }
  point("pointerup", col, row);
}

export async function ships(quality: MapQuality = "auto") {
  const prefs = useApp.getState();
  const previous = { showFps: prefs.showFps, reduceFx: prefs.reduceFx, mapQuality: prefs.mapQuality };
  setDicePrefs({ showFps: false, reduceFx: false, mapQuality: quality });
  if (quality === "sharp") useGroundOutputs.setState({ resolution: 1 });
  groundDiagnostics.ignoreStall = true;
  resumeStalledAnimation();
  const connections = await checkConnections();
  const scene = await buildBenchScene();
  try {
    await paintTerrainStroke({ terrain: "sea", radius: 1, strength: 1, points: [], rect: { from: { x: 0, y: 27 }, to: { x: 44, y: 40 } } });
    fitMap();
    await settle(8000);
    const rounds: Round[] = [];
    const arrivals: VariantResult[] = [];
    // página recém-aberta: o primeiro relevo e a primeira luz da cena compilam aqui, fora da medida
    await wait(8000);
    await settle(8000);
    for (let repeat = 0; repeat < 2; repeat++) {
      rounds.push(await measureRound());
      // a chegada dos navios, com a compilação e as formas (na página recém-aberta, a primeira é a do primeiro navio)
      arrivals.push(
        await measureVariant(async () => {
          for (const [index, place] of PLACES.entries()) {
            const added = await addShip({ kind: "schooner", size: "large", ...place, rotation: 0, seed: 11 + index, rigging: true });
            if (!added.ok) throw new Error(`Pôr o navio: ${added.error}`);
          }
          await wait(8000);
        }, 0),
      );
      rounds.push(await measureRound());
      if (repeat === 0) for (let index = 0; index < PLACES.length; index++) await undo("ship");
    }
    fitMap();
    setTool("ship");
    await settle();
    point("pointermove", 19, 20);
    await wait(2000);
    const toolHover = await measureVariant(hoverShip, 0);
    const toolDrag = await measureVariant(dragShip, 0);
    return {
      when: new Date().toISOString(),
      version: APP_VERSION,
      gpu: gpuName(),
      screen: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
      connections,
      quality,
      arrivals,
      rounds,
      tool: { hover: toolHover, drag: toolDrag },
    };
  } finally {
    groundDiagnostics.ignoreStall = false;
    setTool("move");
    setDicePrefs(previous);
    await removeBenchScene(scene);
  }
}
