import { Box, Skeleton } from "@mantine/core";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useApp } from "../store";
import { GroundRenderer, type GroundSample } from "./ground/GroundRenderer";
import { useGroundOutputs } from "./ground/groundOutputs";
import { loadIconCache, useIconCache } from "./iconCache";
import { SWATCH_DENSITY, swatchHeightOf, swatchStrip } from "./swatchStrip";

/** Espera entre as tentativas enquanto as aquarelas ou o programa não estão prontos. */
const RETRY_MS = 120;

/**
 * Amostra de terreno, piso, ponte ou escada no painel Construir (B-13): um pedaço do desenho de verdade, feito pela
 * placa de vídeo com os mesmos programas do mapa. Mostra o meio da faixa do material (`swatchStrip`, a mesma em
 * qualquer largura de coluna). Até ficar pronta, um espaço neutro (B-23: nunca o desenho antigo trocando pelo novo),
 * tentando até conseguir (o programa da escada leva mais de 8 s na placa integrada). `fallback`, a amostra de antes,
 * só sem placa de vídeo ou se ela falhou.
 */
export function GroundSwatch({ sample, fallback }: { sample: GroundSample; fallback: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const swatch = useGroundOutputs((state) => state.swatch);
  const groundFailed = useApp((state) => state.groundFailed);
  const gpuExpected = GroundRenderer.supported() && !groundFailed;
  const cacheLoaded = useIconCache((state) => state.loaded);
  useEffect(loadIconCache, []);
  const height = swatchHeightOf(sample);
  const [width, setWidth] = useState(0);
  const [ready, setReady] = useState(false);
  // o pedido pode vir como objeto novo a cada desenho do painel: o efeito depende só da chave dele
  const latest = useRef(sample);
  latest.current = sample;
  const sampleKey = `${sample.kind}|${sample.id}`;

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.ceil(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    // sem a guardada e com o motor ainda não nascido (`swatch` nulo logo ao entrar): fica o espaço neutro até ele chegar
    if (!cacheLoaded || !gpuExpected || width === 0 || !context) {
      setReady(false);
      return;
    }
    let timer = 0;
    const paint = () => {
      const strip = swatchStrip(swatch, latest.current);
      if (strip) {
        const shown = Math.min(width * SWATCH_DENSITY, strip.width);
        context.clearRect(0, 0, width * SWATCH_DENSITY, strip.height);
        // o meio da faixa; coluna mais larga que a faixa (não acontece nos painéis de hoje): estica
        context.drawImage(strip, (strip.width - shown) / 2, 0, shown, strip.height, 0, 0, width * SWATCH_DENSITY, strip.height);
        setReady(true);
        return;
      }
      if (swatch) timer = window.setTimeout(paint, RETRY_MS);
    };
    paint();
    return () => window.clearTimeout(timer);
  }, [swatch, cacheLoaded, gpuExpected, width, sampleKey]);

  return (
    <Box ref={box} w="100%" h={height} pos="relative" style={{ borderRadius: "var(--mantine-radius-sm)", overflow: "hidden" }}>
      {!ready && (gpuExpected ? <Skeleton h={height} radius="sm" /> : fallback)}
      <canvas
        ref={canvas}
        width={width * SWATCH_DENSITY}
        height={height * SWATCH_DENSITY}
        style={{ display: ready ? "block" : "none", width: "100%", height }}
        aria-hidden
      />
    </Box>
  );
}
