import Konva from "konva";
import { useEffect, useRef } from "react";
import { Circle, Group, Text } from "react-konva";
import type { MapConfig, MapPoint } from "@rpg/shared";
import { PING_MS } from "../store";
import { markTint } from "./hazardMark";

/** Ondas que saem do ponto, uma atrás da outra. */
const WAVES = 3;

/** Tinta do guia visual: contorno do ponto, do nome e das ondas. */
const INK = "#17141c";

/**
 * Ping no mapa: ondas que se abrem a partir do ponto e somem, com o nome de quem pingou.
 * Tamanho fixo na tela (não depende do zoom), para chamar atenção mesmo de longe.
 * A cor vem de quem pingou (a do personagem, B-61): as escuras clareiam e as ondas têm contorno de tinta,
 * para aparecer em qualquer chão (neve, areia, noite).
 */
export function PingShape({ at, name, color, grid, scale }: { at: MapPoint; name: string; color: string; grid: MapConfig; scale: number }) {
  const waves = useRef<(Konva.Circle | null)[]>([]);
  const outlines = useRef<(Konva.Circle | null)[]>([]);
  const dot = useRef<Konva.Circle>(null);
  const x = grid.offsetX + at.col * grid.cellPx;
  const y = grid.offsetY + at.row * grid.cellPx;
  const unit = 1 / scale;
  const maxR = 46 * unit;
  const tint = markTint(color);

  useEffect(() => {
    const layer = dot.current?.getLayer();
    if (!layer) return;
    const anim = new Konva.Animation((frame) => {
      const t = (frame?.time ?? 0) / PING_MS;
      for (let i = 0; i < WAVES; i++) {
        // Cada onda começa um pouco depois da anterior e se abre em ~0,9 s.
        const k = ((t * PING_MS) / 900 - i * 0.35) % 1;
        const live = k >= 0 && t < 0.85;
        const radius = Math.max(0, k) * maxR;
        const opacity = live ? (1 - k) * 0.9 : 0;
        for (const circle of [waves.current[i], outlines.current[i]]) {
          circle?.radius(radius);
          circle?.opacity(opacity);
        }
      }
      dot.current?.opacity(t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3));
    }, layer);
    anim.start();
    return () => {
      anim.stop();
    };
  }, [maxR]);

  return (
    <Group x={x} y={y} listening={false}>
      {Array.from({ length: WAVES }, (_, i) => (
        <Group key={i}>
          <Circle
            ref={(el) => {
              outlines.current[i] = el;
            }}
            radius={0}
            stroke={INK}
            strokeWidth={5 * unit}
            opacity={0}
          />
          <Circle
            ref={(el) => {
              waves.current[i] = el;
            }}
            radius={0}
            stroke={tint}
            strokeWidth={3 * unit}
            opacity={0}
          />
        </Group>
      ))}
      <Circle ref={dot} radius={6 * unit} fill={tint} stroke={INK} strokeWidth={1.5 * unit} />
      <Text
        text={name}
        fontSize={13 * unit}
        fontStyle="bold"
        fill={tint}
        stroke={INK}
        strokeWidth={3 * unit}
        fillAfterStrokeEnabled
        width={200 * unit}
        x={-100 * unit}
        y={-30 * unit}
        align="center"
      />
    </Group>
  );
}
