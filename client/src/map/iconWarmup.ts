import { BRIDGE_KINDS, FLOOR_MATERIALS, MAP_TORCH_STYLES, PROP_KINDS, STAIR_MATERIALS, TERRAINS, type PropKind } from "@rpg/shared";
import { useEffect } from "react";
import { useApp } from "../store";
import type { GroundSample } from "./ground/GroundRenderer";
import { useGroundOutputs } from "./ground/groundOutputs";
import { loadIconCache, useIconCache } from "./iconCache";
import { GPU_PROP_KINDS } from "./props/propPass";
import { propIconImage, PROP_ICON_SIZE } from "./propIcons";
import { swatchStrip } from "./swatchStrip";
import { torchIconImage } from "./torchIcons";

/** Espera depois de uma volta inteira da fila sem nada ficar pronto (programas ainda compilando). */
const RETRY_MS = 500;
/** Prazo do quadro ocioso: sem nenhum (mapa animando sem folga), faz assim mesmo depois disso. */
const IDLE_TIMEOUT_MS = 2000;

/** Uma imagem a preparar: `true` = pronta (ou não dá para fazer); `false` = tentar de novo depois. */
type WarmupJob = () => boolean;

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
  useEffect(loadIconCache, []);
  useEffect(() => {
    if (!active || !cacheLoaded || groundFailed || !swatch || !propIcon) return;
    const props = PROP_KINDS.filter((kind: PropKind) => GPU_PROP_KINDS.has(kind)).map((kind): WarmupJob => () => propIconImage(propIcon, kind, PROP_ICON_SIZE * 2) !== null);
    const samples: GroundSample[] = [
      ...TERRAINS.map((id) => ({ kind: "terrain" as const, id })),
      ...FLOOR_MATERIALS.map((id) => ({ kind: "floor" as const, id })),
      ...BRIDGE_KINDS.map((id) => ({ kind: "bridge" as const, id })),
      ...STAIR_MATERIALS.map((id) => ({ kind: "stair" as const, id })),
    ];
    const swatches = samples.map((sample): WarmupJob => () => swatchStrip(swatch, sample) !== null);
    const torches = MAP_TORCH_STYLES.map((style): WarmupJob => () => torchIconImage(style, torchColor) !== undefined);
    return runWhenIdle([...props, ...swatches, ...torches]);
  }, [active, cacheLoaded, groundFailed, swatch, propIcon, torchColor]);
}

/** Roda a fila, um trabalho por quadro ocioso; devolve como parar. */
function runWhenIdle(jobs: WarmupJob[]): () => void {
  const queue = [...jobs];
  let stopped = false;
  let timer = 0;
  let idle = 0;
  // trabalhos seguidos que voltaram para a fila sem ficar prontos
  let waiting = 0;
  const later = (delay: number) => {
    timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(step, { timeout: IDLE_TIMEOUT_MS });
      else step();
    }, delay);
  };
  const step = () => {
    if (stopped) return;
    const job = queue.shift();
    if (!job) return;
    if (job()) waiting = 0;
    else {
      queue.push(job);
      waiting++;
    }
    // uma volta inteira sem nada pronto: os programas compilam em paralelo; espera um pouco antes de perguntar de novo
    const roundWithoutProgress = queue.length > 0 && waiting >= queue.length;
    if (roundWithoutProgress) waiting = 0;
    later(roundWithoutProgress ? RETRY_MS : 0);
  };
  later(0);
  return () => {
    stopped = true;
    window.clearTimeout(timer);
    if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
  };
}
