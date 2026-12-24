import { APP_VERSION, type MapQuality, type ShipKind } from "@rpg/shared";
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
 * Navios (B-37): a cena pesada com o mar embaixo, sem e com o limite de navios (quatro), na mesma cena e uma vez atrás
 * da outra, para separar o custo deles do resto. Parado, arrastando e no zoom, com o mapa inteiro na tela e de perto; e
 * a ferramenta Navio com a prévia seguindo o mouse e um navio arrastado. `rpgBench.ships("auto", "mixed")`.
 */

interface BenchShip {
  kind: ShipKind;
  col: number;
  row: number;
}

/** As frotas medidas, com 6 fileiras entre os meios; `mixed` = dois galeões e duas escunas, o mais comum numa abordagem. */
const FLEETS = {
  schooners: [
    { kind: "schooner", col: 10, row: 30.5 },
    { kind: "schooner", col: 28, row: 30.5 },
    { kind: "schooner", col: 10, row: 36.5 },
    { kind: "schooner", col: 28, row: 36.5 },
  ],
  galleons: [
    { kind: "galleon", col: 13, row: 30.5 },
    { kind: "galleon", col: 41, row: 30.5 },
    { kind: "galleon", col: 13, row: 36.5 },
    { kind: "galleon", col: 41, row: 36.5 },
  ],
  mixed: [
    { kind: "galleon", col: 13, row: 30.5 },
    { kind: "schooner", col: 34, row: 30.5 },
    { kind: "galleon", col: 13, row: 36.5 },
    { kind: "schooner", col: 34, row: 36.5 },
  ],
} as const satisfies Record<string, BenchShip[]>;
type Fleet = keyof typeof FLEETS;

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
async function dragShip({ col, row }: BenchShip) {
  point("pointerdown", col, row);
  for (let step = 1; step <= 120; step++) {
    const turn = (step / 120) * Math.PI * 2;
    point("pointermove", col + 3 - Math.cos(turn) * 3, row + Math.sin(turn) * 3);
    if (step === 60 && !useShipDraft.getState().draft) throw new Error("O navio não foi arrastado.");
    await wait(16);
  }
  point("pointerup", col, row);
}

/** Põe os navios e espera a compilação e as formas deles. */
async function placeShips(places: readonly BenchShip[], firstSeed: number, waitMs: number) {
  for (const [index, place] of places.entries()) {
    const added = await addShip({ size: "large", ...place, rotation: 0, seed: firstSeed + index, rigging: true });
    if (!added.ok) throw new Error(`Pôr o navio: ${added.error}`);
  }
  await wait(waitMs);
}

export async function ships(quality: MapQuality = "auto", fleet: Fleet = "schooners") {
  const places: readonly BenchShip[] = FLEETS[fleet];
  const prefs = useApp.getState();
  const previousBrush = prefs.shipBrush;
  const previous = { showFps: prefs.showFps, reduceFx: prefs.reduceFx, mapQuality: prefs.mapQuality };
  setDicePrefs({ showFps: false, reduceFx: false, mapQuality: quality });
  if (quality === "sharp") useGroundOutputs.setState({ resolution: 1 });
  groundDiagnostics.ignoreStall = true;
  resumeStalledAnimation();
  const connections = await checkConnections();
  const scene = await buildBenchScene();
  try {
    await paintTerrainStroke({
      terrain: "sea",
      radius: 1,
      strength: 1,
      points: [],
      rect: { from: { x: 0, y: 27 }, to: { x: fleet === "schooners" ? 44 : 60, y: 40 } },
    });
    fitMap();
    await settle(8000);
    const rounds: Round[] = [];
    const arrivals: { first: VariantResult; others: VariantResult }[] = [];
    // página recém-aberta: o primeiro relevo e a primeira luz da cena compilam aqui, fora da medida
    await wait(8000);
    await settle(8000);
    for (let repeat = 0; repeat < 2; repeat++) {
      rounds.push(await measureRound());
      // a chegada, com a compilação e as formas: o primeiro sozinho (na página recém-aberta é ele que compila), depois os outros
      const first = await measureVariant(() => placeShips(places.slice(0, 1), 11, 15_000), 0);
      const others = await measureVariant(() => placeShips(places.slice(1), 12, 8000), 0);
      arrivals.push({ first, others });
      rounds.push(await measureRound());
      if (repeat === 0) for (let index = 0; index < places.length; index++) await undo("ship");
    }
    fitMap();
    // a prévia é do navio da frota
    useApp.setState((state) => ({ shipBrush: { ...state.shipBrush, kind: places[0].kind, size: "large" } }));
    setTool("ship");
    await settle();
    point("pointermove", 19, 20);
    await wait(2000);
    const toolHover = await measureVariant(hoverShip, 0);
    const toolDrag = await measureVariant(() => dragShip(places[0]), 0);
    return {
      when: new Date().toISOString(),
      version: APP_VERSION,
      gpu: gpuName(),
      screen: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
      connections,
      quality,
      fleet,
      arrivals,
      rounds,
      tool: { hover: toolHover, drag: toolDrag },
    };
  } finally {
    groundDiagnostics.ignoreStall = false;
    setTool("move");
    useApp.setState({ shipBrush: previousBrush });
    setDicePrefs(previous);
    await removeBenchScene(scene);
  }
}
