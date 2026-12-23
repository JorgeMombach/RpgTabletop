import { BRIDGE_KINDS, FLOOR_MATERIALS, MAP_TORCH_STYLES, PROP_KINDS, STAIR_MATERIALS, TERRAINS, type PropKind } from "@rpg/shared";
import { useEffect } from "react";
import { useApp } from "../store";
import type { GroundSample } from "./ground/GroundRenderer";
import { useGroundOutputs } from "./ground/groundOutputs";
import { loadIconCache, useIconCache } from "./iconCache";
import { runIdleQueue, type IdleJob, type IdleScheduler } from "./idleQueue";
import { GPU_PROP_KINDS } from "./props/propPass";
import { propIconImage, PROP_ICON_SIZE } from "./propIcons";
import { swatchStrip } from "./swatchStrip";
import { torchIconImage } from "./torchIcons";

/** Espera depois de uma volta inteira da fila sem nada ficar pronto (programas ainda compilando). */
const RETRY_MS = 500;
/** Prazo do quadro ocioso: sem nenhum (mapa animando sem folga), faz assim mesmo depois disso. */
const IDLE_TIMEOUT_MS = 2000;

/**
 * Prepara as imagens do painel Construir em segundo plano, logo depois de entrar (B-23; só o mestre constrói): ícones
 * dos objetos, amostras de terreno, piso, ponte e escada e ícones das tochas na cor escolhida. Uma por quadro ocioso
 * (`requestIdleCallback`); a que ainda espera um programa compilar volta para o fim da fila. As já guardadas entre
 * aberturas (`iconCache`) saem na hora, sem placa. Ao abrir o painel, a imagem já está pronta.
 */
export function useIconWarmup(active: boolean) {
  const swatch = useGroundOutputs((state) => state.swatch);
  const propIcon = useGroundOutputs((state) => state.propIcon);
  const groundFailed = useApp((state) => state.groundFailed);
  const torchColor = useApp((state) => state.torchColor);
  const cacheLoaded = useIconCache((state) => state.loaded);
  useEffect(() => {
    if (active) loadIconCache();
  }, [active]);
  useEffect(() => {
    if (!active || !cacheLoaded || groundFailed || !swatch || !propIcon) return;
    const props = PROP_KINDS.filter((kind: PropKind) => GPU_PROP_KINDS.has(kind)).map(
      (kind): IdleJob =>
        () =>
          propIconImage(propIcon, kind, PROP_ICON_SIZE * 2) !== null,
    );
    const samples: GroundSample[] = [
      ...TERRAINS.map((id) => ({ kind: "terrain" as const, id })),
      ...FLOOR_MATERIALS.map((id) => ({ kind: "floor" as const, id })),
      ...BRIDGE_KINDS.map((id) => ({ kind: "bridge" as const, id })),
      ...STAIR_MATERIALS.map((id) => ({ kind: "stair" as const, id })),
    ];
    const swatches = samples.map(
      (sample): IdleJob =>
        () =>
          swatchStrip(swatch, sample) !== null,
    );
    const torches = MAP_TORCH_STYLES.map(
      (style): IdleJob =>
        () =>
          torchIconImage(style, torchColor) !== undefined,
    );
    return runWhenIdle([...props, ...swatches, ...torches]);
  }, [active, cacheLoaded, groundFailed, swatch, propIcon, torchColor]);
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
