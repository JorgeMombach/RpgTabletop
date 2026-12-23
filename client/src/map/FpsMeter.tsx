import { Group, Paper, Text, Tooltip } from "@mantine/core";
import { useEffect, useState } from "react";
import { useT } from "../i18n";
import { useApp } from "../store";
import { takeGroundPaint } from "./frameStats";
import { shortGpuName } from "./ground/gpuLabel";
import { gpuName } from "./ground/gpuName";
import { useGroundOutputs } from "./ground/groundOutputs";

/** De quanto em quanto tempo o selo é atualizado (ms): o bastante para ler os números sem pular. */
const READ_MS = 500;

interface FpsReading {
  fps: number;
  /** O quadro mais demorado da leitura (ms entre dois quadros). */
  worst: number;
  /** Média do desenho do chão na leitura (ms); `null` com o chão parado (nada animando). */
  ground: number | null;
}

/** Cor do fps: liso, aceitável ou engasgando. */
const fpsColor = (fps: number) => (fps >= 50 ? "copper" : fps >= 30 ? "bronze" : "red");

/**
 * Medidor de fps (Configurações → Mostrar fps; docs/design/desempenho.md): conta os quadros que o navegador entrega,
 * o pior intervalo entre eles e quanto leva o desenho do chão. Desligado, não roda nada.
 */
export function FpsMeter() {
  const show = useApp((state) => state.showFps);
  return show ? <FpsBadge /> : null;
}

function FpsBadge() {
  const t = useT();
  const [reading, setReading] = useState<FpsReading | null>(null);
  // resolução dinâmica: só aparece quando o chão está desenhando com menos pixels
  const resolution = useGroundOutputs((state) => state.resolution);

  useEffect(() => {
    let frame = 0;
    let frames = 0;
    let worst = 0;
    let previous = performance.now();
    let readStart = previous;
    takeGroundPaint();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      frames++;
      worst = Math.max(worst, now - previous);
      previous = now;
      const elapsed = now - readStart;
      if (elapsed < READ_MS) return;
      setReading({ fps: (frames * 1000) / elapsed, worst, ground: takeGroundPaint()?.average ?? null });
      frames = 0;
      worst = 0;
      readStart = now;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  if (!reading) return null;
  // a placa que desenha o mapa (B-06): o chão já abriu quando há leitura, mas sem WebGL 2 fica sem nome
  const gpu = gpuName();
  const tip = (
    <>
      {t("fps.tip")}
      {gpu && (
        <Text size="xs" mt={4}>
          {t("fps.gpu", { name: gpu })}
        </Text>
      )}
    </>
  );
  return (
    <Tooltip label={tip} multiline w={280} position="top-start">
      <Paper className="map-fps" px="xs" py={4} shadow="md">
        <Group gap="xs" wrap="nowrap">
          <Text size="xs" fw={700} c={fpsColor(reading.fps)}>
            {Math.round(reading.fps)} fps
          </Text>
          <Text size="xs" c="dimmed">
            {t("fps.worst", { ms: Math.round(reading.worst) })}
          </Text>
          {resolution < 1 && (
            <Text size="xs" c="bronze">
              {t("fps.resolution", { percent: Math.round(resolution * 100) })}
            </Text>
          )}
          {reading.ground !== null && (
            <Text size="xs" c="dimmed">
              {t("fps.ground", { ms: reading.ground.toFixed(1) })}
            </Text>
          )}
          {gpu && (
            <Text size="xs" c="dimmed" truncate maw={180}>
              {shortGpuName(gpu)}
            </Text>
          )}
        </Group>
      </Paper>
    </Tooltip>
  );
}
