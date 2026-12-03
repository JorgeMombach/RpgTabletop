import { Box } from "@mantine/core";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useApp } from "../store";
import type { GroundSample } from "./ground/GroundRenderer";
import { useGroundOutputs } from "./ground/groundOutputs";

/** Casas que cabem na altura da amostra (o mesmo para todas: a escala do desenho fica comparável entre elas). */
const CELLS_TALL = 1.25;
/** Pontos da imagem por ponto da tela (nítida em tela de alta densidade). */
const DENSITY = 2;
/** Largura arredondada para este passo: mudar a coluna aos poucos não refaz (nem guarda) uma amostra por pixel. */
const WIDTH_STEP = 8;
/** Tentativas enquanto as aquarelas ou o programa não estão prontos (uma a cada 400 ms). */
const MAX_TRIES = 20;

/**
 * Amostra de terreno, piso, ponte ou escada no painel Construir (B-13): um pedaço do desenho de verdade, feito pela
 * placa de vídeo com os mesmos programas do mapa. Sem placa de vídeo (ou até a primeira amostra ficar pronta),
 * mostra `fallback`, a amostra de antes.
 */
export function GroundSwatch({ sample, height, fallback }: { sample: GroundSample; height: number; fallback: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const swatch = useGroundOutputs((state) => state.swatch);
  const groundFailed = useApp((state) => state.groundFailed);
  const [width, setWidth] = useState(0);
  const [ready, setReady] = useState(false);
  // o pedido pode vir como objeto novo a cada desenho do painel: o efeito depende só da chave dele
  const latest = useRef(sample);
  latest.current = sample;
  const sampleKey = `${sample.kind}|${sample.id}`;

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.ceil(entry.contentRect.width / WIDTH_STEP) * WIDTH_STEP));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!swatch || groundFailed || width === 0 || !context) {
      setReady(false);
      return;
    }
    let timer = 0;
    let tries = 0;
    const paint = () => {
      const pixelHeight = height * DENSITY;
      const image = swatch(latest.current, width * DENSITY, pixelHeight, pixelHeight / CELLS_TALL);
      if (image) {
        context.clearRect(0, 0, image.width, image.height);
        context.drawImage(image, 0, 0);
        setReady(true);
        return;
      }
      if (tries++ < MAX_TRIES) timer = window.setTimeout(paint, 400);
    };
    paint();
    return () => window.clearTimeout(timer);
  }, [swatch, groundFailed, width, height, sampleKey]);

  return (
    <Box ref={box} w="100%" h={height} pos="relative" style={{ borderRadius: "var(--mantine-radius-sm)", overflow: "hidden" }}>
      {!ready && fallback}
      <canvas ref={canvas} width={width * DENSITY} height={height * DENSITY} style={{ display: ready ? "block" : "none", width: "100%", height }} aria-hidden />
    </Box>
  );
}
