import { useId, type ReactNode } from "react";
import type { ThemeId } from "./themes";

/**
 * Medalhão de quem não tem retrato, desenhado no estilo do tema (B-104). A forma e a cor são as do token no mapa: aliado é
 * círculo, mob é quadrado e NPC é hexágono. Tema sem medalhão próprio (Grimório) usa o avatar simples.
 */
export interface MedalProps {
  kind: "ally" | "mob" | "npc";
  /** Cor do token. */
  color: string;
  letters: string;
  /** Semente do enfeite: o mesmo nome dá sempre o mesmo desenho. */
  name: string;
  size: number;
}

/** A partir deste tamanho (px) cabem os enfeites; menor, só o anel e a letra. */
const ORNAMENT_PX = 34;

/** A forma do token com folga `m` da borda, num quadro de 100 × 100. */
function Shape({ kind, m, ...rest }: { kind: MedalProps["kind"]; m: number } & React.SVGProps<SVGElement>) {
  const props = rest as Record<string, unknown>;
  if (kind === "ally") return <circle cx={50} cy={50} r={50 - m} {...props} />;
  if (kind === "mob") return <rect x={m} y={m} width={100 - 2 * m} height={100 - 2 * m} rx={Math.max(2, 12 - m / 2)} {...props} />;
  const k = (50 - m) / 50;
  const points = [
    [0, -50],
    [43.3, -25],
    [43.3, 25],
    [0, 50],
    [-43.3, 25],
    [-43.3, -25],
  ];
  return <polygon points={points.map(([x, y]) => `${50 + x * k},${50 + y * k}`).join(" ")} {...props} />;
}

/** Sorteio com semente no nome (FNV + mistura). */
function seeded(text: string): () => number {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return () => {
    h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) | 0;
    return (h >>> 0) / 4294967296;
  };
}

function Letters({ text, size, ...rest }: { text: string; size: number } & React.SVGProps<SVGTextElement>) {
  const fitted = text.length > 1 ? size * 0.74 : size;
  return (
    <text x={50} y={50 + fitted * 0.35} fontSize={fitted} textAnchor="middle" fontFamily="Cinzel, serif" fontWeight={700} paintOrder="stroke" {...rest}>
      {text}
    </text>
  );
}

function Frame({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ flex: "none", display: "block" }} aria-hidden>
      {children}
    </svg>
  );
}

/** Forja: anel de metal batido e esmalte na cor do token. */
function ForgeMedal({ kind, color, letters, size }: MedalProps) {
  const id = useId();
  return (
    <Frame size={size}>
      <defs>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe9b8" />
          <stop offset=".35" stopColor="#c08a45" />
          <stop offset=".6" stopColor="#6d441b" />
          <stop offset="1" stopColor="#d9a45c" />
        </linearGradient>
        <radialGradient id={`${id}e`} cx=".38" cy=".3" r=".8">
          <stop offset="0" stopColor="#fff" stopOpacity=".28" />
          <stop offset=".45" stopColor="#000" stopOpacity=".12" />
          <stop offset="1" stopColor="#000" stopOpacity=".62" />
        </radialGradient>
      </defs>
      <Shape kind={kind} m={1} fill={`url(#${id}m)`} />
      <Shape kind={kind} m={9} fill="#140c07" />
      <Shape kind={kind} m={12} fill={color} />
      <Shape kind={kind} m={12} fill={`url(#${id}e)`} />
      {size >= ORNAMENT_PX && <Shape kind={kind} m={17} fill="none" stroke="#e0b169" strokeOpacity={0.6} strokeWidth={1.4} />}
      <Letters text={letters} size={52} fill="#ffe4ad" stroke="#140c07" strokeWidth={7} />
    </Frame>
  );
}

/** Astrolábio: anel graduado e uma constelação sorteada pelo nome. */
function StarMedal({ kind, color, letters, name, size }: MedalProps) {
  const next = seeded(name);
  const ornate = size >= ORNAMENT_PX;
  const stars = Array.from({ length: 6 }, (_, i) => {
    const angle = i * 1.05 + next() * 0.7;
    const radius = 25 + next() * 9;
    return [50 + Math.cos(angle) * radius, 50 + Math.sin(angle) * radius];
  });
  return (
    <Frame size={size}>
      <Shape kind={kind} m={2} fill="#081528" stroke="#e8c98d" strokeWidth={ornate ? 2.5 : 5} />
      {ornate && <Shape kind={kind} m={8} fill="none" stroke="#e8c98d" strokeWidth={5} strokeDasharray="1.2 4" />}
      <Shape kind={kind} m={ornate ? 13 : 7} fill={color} />
      <Shape kind={kind} m={ornate ? 13 : 7} fill="#081528" fillOpacity={0.45} />
      {ornate && (
        <g fill="#fff">
          <path d={`M${stars.map((star) => star.map((v) => v.toFixed(1)).join(" ")).join("L")}`} fill="none" stroke="#cfe2fa" strokeOpacity={0.6} />
          {stars.map(([x, y], i) => (
            <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={i % 3 ? 1.8 : 3} />
          ))}
        </g>
      )}
      <Letters text={letters} size={48} fill="#fff" stroke="#081528" strokeWidth={6} />
    </Frame>
  );
}

/** Um ramo que se enrola, com folhas e um botão dourado no meio. */
function Vine({ x, y, r, from, turn, laps }: { x: number; y: number; r: number; from: number; turn: 1 | -1; laps: number }) {
  let path = "";
  const leaves: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const angle = from + turn * t * laps * 2 * Math.PI;
    const reach = r * (1 - t * 0.86);
    const px = (x + Math.cos(angle) * reach).toFixed(1);
    const py = (y + Math.sin(angle) * reach).toFixed(1);
    path += `${i ? "L" : "M"}${px} ${py}`;
    if (i % 7 === 3 && i < 30) leaves.push(`translate(${px} ${py}) rotate(${((angle * 180) / Math.PI + turn * 50).toFixed(0)}) scale(${(r / 26).toFixed(2)})`);
  }
  const end = from + turn * laps * 2 * Math.PI;
  return (
    <>
      <path d={path} fill="none" stroke="#f3e6cc" strokeWidth={2.6} strokeLinecap="round" />
      {leaves.map((transform) => (
        <path key={transform} transform={transform} d="M0 0C3-6 9-7 13-3 10 2 4 3 0 0z" fill="#f3e6cc" />
      ))}
      <circle cx={(x + Math.cos(end) * r * 0.14).toFixed(1)} cy={(y + Math.sin(end) * r * 0.14).toFixed(1)} r={4} fill="#e6bd62" />
    </>
  );
}

/** Biombo: capitular iluminada, letra de ouro com ramos sorteados pelo nome. */
function InitialMedal({ kind, color, letters, name, size }: MedalProps) {
  const id = useId();
  const next = seeded(name);
  const ornate = size >= ORNAMENT_PX;
  const corners = [
    [27, 27],
    [74, 25],
    [25, 74],
    [75, 75],
  ];
  return (
    <Frame size={size}>
      <defs>
        <clipPath id={id}>
          <Shape kind={kind} m={ornate ? 7 : 6} />
        </clipPath>
      </defs>
      <Shape kind={kind} m={1} fill="#d3a64f" stroke="#5a3a12" strokeWidth={2} />
      <g clipPath={`url(#${id})`}>
        <rect width={100} height={100} fill={color} />
        <rect width={100} height={100} fill="#1a0d10" fillOpacity={0.3} />
        {ornate &&
          corners.map(([x, y]) => (
            <Vine
              key={`${x}-${y}`}
              x={x + next() * 4 - 2}
              y={y + next() * 4 - 2}
              r={19 + next() * 5}
              from={next() * 2 * Math.PI}
              turn={next() > 0.5 ? 1 : -1}
              laps={1.5 + next() * 0.5}
            />
          ))}
      </g>
      <Letters text={letters} size={64} fill="#f7d98f" stroke="#1a0d10" strokeWidth={8} strokeLinejoin="round" />
    </Frame>
  );
}

export const MEDALS: Partial<Record<ThemeId, (props: MedalProps) => ReactNode>> = {
  forja: ForgeMedal,
  astrolabio: StarMedal,
  biombo: InitialMedal,
};
