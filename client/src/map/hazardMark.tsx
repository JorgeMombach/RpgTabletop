import { useEffect, useRef } from "react";
import Konva from "konva";
import { Shape as KShape } from "react-konva";
import type { EffectPreset } from "@rpg/shared";
import { useApp } from "../store";
import { tokenOutline, type FrameKind } from "./tokenArt";

/**
 * Marca de token dentro de efeito com dano (B-59, opção escolhida pelo dono): anel grosso na cor do efeito em volta do
 * token e selo com o ícone do tipo; pulsa por 3 s quando o token passa a estar dentro (ou a vez dele começa lá) e depois
 * fica parada, sem pedir quadros. Só mostra: o dano é a mesa que decide (ADR-06).
 */

/** Ícones do Tabler (contorno, MIT), caixa de 24 × 24: chama, gota, névoa e planta servem a mais de um tipo. */
const FLAME =
  "M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.294 -2.333 5.588c0 3.704 3.134 6.706 7 6.706c3.866 0 7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235";
const DROPLET =
  "M7.502 19.423c2.602 2.105 6.395 2.105 8.996 0c2.602 -2.105 3.262 -5.708 1.566 -8.546l-4.89 -7.26c-.42 -.625 -1.287 -.803 -1.936 -.397a1.376 1.376 0 0 0 -.41 .397l-4.893 7.26c-1.695 2.838 -1.035 6.441 1.567 8.546";
const MIST = "M5 5h3m4 0h9 M3 10h11m4 0h1 M5 15h5m4 0h7 M3 20h9m4 0h3";
const PLANT =
  "M7 15h10v4a2 2 0 0 1 -2 2h-6a2 2 0 0 1 -2 -2v-4 M12 9a6 6 0 0 0 -6 -6h-3v2a6 6 0 0 0 6 6h3 M12 11a6 6 0 0 1 6 -6h3v1a6 6 0 0 1 -6 6h-3 M12 15l0 -6";

const ICON_PATHS: Record<EffectPreset, string> = {
  fire: FLAME,
  burnt: FLAME,
  custom: FLAME,
  water: DROPLET,
  wet: DROPLET,
  mud: DROPLET,
  grease: DROPLET,
  electric: "M13 3l0 7l6 0l-8 11l0 -7l-6 0l8 -11",
  steam: MIST,
  fog: MIST,
  toxic:
    "M12 4c4.418 0 8 3.358 8 7.5c0 1.901 -.755 3.637 -2 4.96l0 2.54a1 1 0 0 1 -1 1h-10a1 1 0 0 1 -1 -1v-2.54c-1.245 -1.322 -2 -3.058 -2 -4.96c0 -4.142 3.582 -7.5 8 -7.5 M10 17v3 M14 17v3 M8 11a1 1 0 1 0 2 0a1 1 0 1 0 -2 0 M14 11a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
  acid: "M9 3l6 0 M10 9l4 0 M10 3v6l-4 11a.7 .7 0 0 0 .5 1h11a.7 .7 0 0 0 .5 -1l-4 -11v-6",
  web: "M5 4v2l5 5 M2.5 9.5l1.5 1.5h6 M4 19v-2l6 -6 M19 4v2l-5 5 M21.5 9.5l-1.5 1.5h-6 M20 19v-2l-6 -6 M8 15a4 4 0 1 0 8 0a4 4 0 1 0 -8 0 M10 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  plants: PLANT,
  roots: PLANT,
  ice: "M10 4l2 1l2 -1 M12 2v6.5l3 1.72 M17.928 6.268l.134 2.232l1.866 1.232 M20.66 7l-5.629 3.25l.01 3.458 M19.928 14.268l-1.866 1.232l-.134 2.232 M20.66 17l-5.629 -3.25l-2.99 1.738 M14 20l-2 -1l-2 1 M12 22v-6.5l-3 -1.72 M6.072 17.732l-.134 -2.232l-1.866 -1.232 M3.34 17l5.629 -3.25l-.01 -3.458 M4.072 9.732l1.866 -1.232l.134 -2.232 M3.34 7l5.629 3.25l2.99 -1.738",
  darkness: "M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454l0 .008",
  holy: "M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0 M3 12h1m8 -9v1m8 8h1m-9 8v1m-6.4 -15.4l.7 .7m12.1 -.7l-.7 .7m0 11.4l.7 .7m-12.1 -.7l-.7 .7",
};

/** O ícone de cada tipo vira `Path2D` uma vez só (o desenho do token roda a cada quadro do mapa). */
const iconCache = new Map<EffectPreset, Path2D>();
function iconOf(preset: EffectPreset): Path2D {
  let icon = iconCache.get(preset);
  if (!icon) {
    icon = new Path2D(ICON_PATHS[preset]);
    iconCache.set(preset, icon);
  }
  return icon;
}

/** Pergaminho do guia visual: o tom claro que as cores escuras recebem para aparecer. */
const PARCHMENT = [0xec, 0xe4, 0xd4] as const;

/**
 * A cor da marca: a do efeito, mas as escuras (escuridão, lama, chão chamuscado, graxa) clareiam na direção do
 * pergaminho, para o anel aparecer sobre o chão e à noite. Cor fora do formato `#rrggbb` vira o pergaminho.
 */
export function markTint(hex: string): string {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return `rgb(${PARCHMENT.join(",")})`;
  const value = parseInt(match[1], 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  const luminance = (0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]) / 255;
  if (luminance >= 0.35) return hex;
  const mix = 0.6;
  const [red, green, blue] = channels.map((channel, index) => Math.round(channel + (PARCHMENT[index] - channel) * mix));
  return `rgb(${red},${green},${blue})`;
}

/** Quanto dura o pulso, e quantas ondas cabem nele. */
const PULSE_MS = 3000;
const PULSE_WAVES = 3;

interface HazardMarkProps {
  kind: FrameKind;
  boss: boolean;
  /** Raio do token e o raio do selo (o mesmo dos outros selos). */
  r: number;
  badgeR: number;
  preset: EffectPreset;
  color: string;
  /** Muda quando a vez do token começa (só com ele na vez): pulsa de novo. Montar a marca também pulsa. */
  turnKey?: number;
}

export function HazardMark({ kind, boss, r, badgeR, preset, color, turnKey }: HazardMarkProps) {
  const ref = useRef<Konva.Shape>(null);
  /** 0 a 1 durante o pulso; 1 = parado. */
  const pulse = useRef(useApp.getState().reduceFx ? 1 : 0);
  /** Quando o último pulso começou (sobrevive ao efeito rodar duas vezes no modo estrito do React). */
  const pulseFrom = useRef(Number.NEGATIVE_INFINITY);
  const mounted = useRef(false);
  const seenTurn = useRef<number | undefined>(undefined);
  useEffect(() => {
    // Pulsa ao aparecer e quando a vez dele começa; a vez saindo dele (turnKey some) não pulsa.
    const fresh = !mounted.current || (turnKey !== undefined && turnKey !== seenTurn.current);
    mounted.current = true;
    if (turnKey !== undefined) seenTurn.current = turnKey;
    if (fresh) pulseFrom.current = performance.now();
    const node = ref.current;
    if (!node || useApp.getState().reduceFx || performance.now() - pulseFrom.current >= PULSE_MS) {
      pulse.current = 1;
      return;
    }
    const anim = new Konva.Animation(() => {
      pulse.current = Math.min(1, (performance.now() - pulseFrom.current) / PULSE_MS);
      if (pulse.current >= 1) anim.stop();
      return true;
    }, node.getLayer());
    anim.start();
    return () => {
      anim.stop();
    };
  }, [turnKey]);

  const tint = markTint(color);
  const ringR = (boss ? r * 1.1 : r) * 1.12;
  return (
    <KShape
      ref={ref}
      listening={false}
      sceneFunc={(kctx) => {
        const ctx = kctx._context;
        const time = pulse.current;
        ctx.save();
        // Anel: traço escuro por baixo (contraste em chão claro) e o da cor por cima.
        const ring = tokenOutline(kind, boss, ringR);
        ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(12,8,6,.85)";
        ctx.lineWidth = r * 0.2;
        ctx.stroke(ring);
        ctx.strokeStyle = tint;
        ctx.lineWidth = r * 0.11;
        ctx.stroke(ring);
        if (time < 1) {
          // Ondas saindo do anel, uma por segundo, apagando no fim de cada uma.
          const wave = (time * PULSE_WAVES) % 1;
          ctx.globalAlpha = (1 - wave) * 0.9;
          ctx.lineWidth = r * 0.12 * (1 - wave) + r * 0.03;
          ctx.stroke(tokenOutline(kind, boss, ringR * (1 + wave * 0.55)));
          ctx.globalAlpha = 1;
        }
        // Selo com o ícone do tipo, na borda esquerda (os cantos e o lado direito são dos outros selos).
        const bump = time < 1 ? 1 + 0.25 * Math.sin(Math.PI * ((time * PULSE_WAVES) % 1)) : 1;
        const radius = badgeR * 1.15 * bump;
        ctx.translate(-ringR, 0);
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fillStyle = "#141218";
        ctx.fill();
        ctx.lineWidth = radius * 0.16;
        ctx.strokeStyle = tint;
        ctx.stroke();
        const scale = (radius * 1.3) / 24;
        ctx.translate(-12 * scale, -12 * scale);
        ctx.scale(scale, scale);
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.strokeStyle = tint;
        ctx.stroke(iconOf(preset));
        ctx.restore();
      }}
    />
  );
}
