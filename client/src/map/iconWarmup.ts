import {
  BRIDGE_KINDS,
  FLOOR_MATERIALS,
  FRAME_STYLES,
  HOUSE_COVERS,
  HOUSE_MODELS,
  MAP_TORCH_STYLES,
  PROP_KINDS,
  STAIR_MATERIALS,
  TERRAINS,
  type PropKind,
} from "@rpg/shared";
import { useEffect } from "react";
import { useApp } from "../store";
import type { GroundRenderer, GroundSample } from "./ground/GroundRenderer";
import { useGroundOutputs } from "./ground/groundOutputs";
import type { HouseLook } from "./house/houseLayout";
import { houseThumb, houseThumbKey, THUMB_SEED } from "./house/houseThumb";
import { cachedIcon, loadIconCache, useIconCache } from "./iconCache";
import { runIdleQueue, type IdleJob, type IdleScheduler } from "./idleQueue";
import { GPU_PROP_KINDS } from "./props/propPass";
import { propIconImage, PROP_ICON_SIZE } from "./propIcons";
import { swatchKey, swatchStrip } from "./swatchStrip";
import { torchIconImage } from "./torchIcons";

/** Espera depois de uma volta inteira da fila sem nada ficar pronto (programas ainda compilando). */
const RETRY_MS = 500;
/** Prazo do quadro ocioso: sem nenhum (mapa animando sem folga), faz assim mesmo depois disso. */
const IDLE_TIMEOUT_MS = 2000;

/** As amostras dos painéis; o tipo de cada uma é o nome da ferramenta que a mostra (a moldura não é ferramenta). */
const SAMPLES: readonly GroundSample[] = [
  ...TERRAINS.map((id) => ({ kind: "terrain" as const, id })),
  ...FLOOR_MATERIALS.map((id) => ({ kind: "floor" as const, id })),
  ...BRIDGE_KINDS.map((id) => ({ kind: "bridge" as const, id })),
  ...STAIR_MATERIALS.map((id) => ({ kind: "stair" as const, id })),
  ...FRAME_STYLES.map((id) => ({ kind: "frame" as const, id })),
];
/** As miniaturas da ferramenta Casa: cada formato em cada telhado. */
const HOUSE_LOOKS: readonly HouseLook[] = HOUSE_COVERS.flatMap((cover) => HOUSE_MODELS.map((model) => ({ model, cover, seed: THUMB_SEED })));

/** O painel aberto ainda espera alguma imagem dele: o preparo dos outros dá a vez. */
function panelWaiting(): boolean {
  const { tool, houseBrush } = useApp.getState();
  if (tool === "house") {
    // sem as fotos dos telhados a miniatura não fecha: não segura a fila por elas
    if (!useGroundOutputs.getState().houseArtComplete?.()) return false;
    return HOUSE_LOOKS.some((look) => (look.cover === houseBrush.cover || look.model === "hut") && !cachedIcon(houseThumbKey(look)));
  }
  return SAMPLES.some((sample) => sample.kind === tool && !cachedIcon(swatchKey(sample)));
}

/**
 * Prepara as imagens do painel Construir em segundo plano, logo depois de entrar (B-23; só o mestre constrói): ícones
 * dos objetos, amostras de terreno, piso, ponte e escada, ícones das tochas na cor escolhida e miniaturas das casas. Uma
 * por quadro ocioso (`requestIdleCallback`); a que ainda espera um programa compilar volta para o fim da fila. As já
 * guardadas entre aberturas (`iconCache`) saem na hora, sem placa. Ao abrir o painel, a imagem já está pronta; se não
 * está, só as dele andam até saírem.
 */
export function useIconWarmup(active: boolean, renderer: GroundRenderer | null) {
  const swatch = useGroundOutputs((state) => state.swatch);
  const propIcon = useGroundOutputs((state) => state.propIcon);
  const groundFailed = useApp((state) => state.groundFailed);
  const torchColor = useApp((state) => state.torchColor);
  const cacheLoaded = useIconCache((state) => state.loaded);
  const tool = useApp((state) => state.tool);
  useEffect(() => {
    if (active) loadIconCache();
  }, [active]);
  // Painel aberto sem as amostras: os programas delas compilam juntos (B-81; uma atrás da outra, as doze do terreno
  // levavam uns 25 s). As já guardadas não precisam de programa nenhum.
  useEffect(() => {
    if (!active || !cacheLoaded || groundFailed || !renderer) return;
    const missing = SAMPLES.filter((sample) => sample.kind === tool && !cachedIcon(swatchKey(sample)));
    if (missing.length > 0) renderer.rushSamples(missing);
  }, [active, cacheLoaded, groundFailed, renderer, tool]);
  useEffect(() => {
    if (!active || !cacheLoaded || groundFailed || !swatch || !propIcon || !renderer) return;
    renderer.holdWarmups(panelWaiting);
    /** Um trabalho da fila: só o do painel aberto anda enquanto ele espera imagens. */
    const jobOf =
      (panel: string, make: () => boolean): IdleJob =>
      () =>
        (useApp.getState().tool === panel || !panelWaiting()) && make();
    const props = PROP_KINDS.filter((kind: PropKind) => GPU_PROP_KINDS.has(kind)).map((kind) =>
      jobOf("props", () => propIconImage(propIcon, kind, PROP_ICON_SIZE * 2) !== null),
    );
    const swatches = SAMPLES.map((sample) => jobOf(sample.kind, () => swatchStrip(swatch, sample) !== null));
    const torches = MAP_TORCH_STYLES.map((style) => jobOf("torches", () => torchIconImage(style, torchColor) !== undefined));
    const houses = HOUSE_LOOKS.map((look) => jobOf("house", () => houseThumb(look)?.complete === true));
    const stop = runWhenIdle([...props, ...swatches, ...torches, ...houses]);
    return () => {
      stop();
      renderer.holdWarmups(() => false);
    };
  }, [active, cacheLoaded, groundFailed, swatch, propIcon, torchColor, renderer]);
}

/** A fila no navegador: um trabalho por quadro ocioso (`requestIdleCallback`; sem ele, no tempo do `setTimeout`). */
function runWhenIdle(jobs: IdleJob[]): () => void {
  const schedule: IdleScheduler = (run, delay) => {
    let idle = 0;
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS });
      else run();
    }, delay);
    return () => {
      window.clearTimeout(timer);
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
    };
  };
  return runIdleQueue(jobs, schedule, RETRY_MS);
}
