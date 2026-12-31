import { Fragment } from "react";
import { DIE_SHAPES, dieShapeOf } from "../dieShapes";

/** Abaixo deste tamanho (px) as facetas viram borrão: ficam só a silhueta e a face da frente. */
const FACETS_PX = 20;

/**
 * Um dado com a forma dele, na cor do tema (`--die-*` em `themes.css`). Com `value`, o número que saiu aparece na face da
 * frente (log, iniciativa). `tone` = o d20 natural: 20 em ouro, 1 em sangue.
 */
export function DieIcon({
  faces,
  size = 16,
  value,
  tone,
  dropped = false,
}: {
  faces: number;
  size?: number;
  value?: string | number;
  tone?: "crit" | "fumble" | null;
  /** Dado que não valeu (vantagem, "kh"): apagado e riscado. */
  dropped?: boolean;
}) {
  const shown = value !== undefined;
  const kind = dieShapeOf(faces);
  // O d100 é um par de d10: com número, um d10 só, para ele caber.
  const shape = DIE_SHAPES[shown && kind === 100 ? 10 : kind];
  const { x, y, size: height } = shape.label;
  const digits = String(value ?? "").length;
  return (
    <svg
      className={`die${shown ? " with-value" : ""}${tone ? ` ${tone}` : ""}${dropped ? " dropped" : ""}`}
      width={size}
      height={size}
      viewBox="-2 -2 104 104"
      strokeWidth={Math.min(9, 110 / size)}
      strokeLinejoin="round"
      aria-hidden
    >
      {shape.outlines.map((outline, i) => {
        // As facetas de cada contorno vêm juntas: no d100, o dado da frente cobre o de trás.
        const each = shape.facets.length / shape.outlines.length;
        const facets = shape.facets.slice(i * each, (i + 1) * each).filter((facet) => size >= FACETS_PX || facet.tone === 1);
        return (
          <Fragment key={outline}>
            <polygon className="die-body" points={outline} />
            {facets.map((facet) => (
              <polygon key={facet.points} className={`die-facet t${facet.tone}`} points={facet.points} />
            ))}
          </Fragment>
        );
      })}
      {shown && (
        <text className="die-value" x={x} y={y + height * 0.34} fontSize={digits > 2 ? height * 0.72 : height} textAnchor="middle">
          {value}
        </text>
      )}
      {dropped && <path className="die-strike" d="M8 92 92 8" />}
    </svg>
  );
}
