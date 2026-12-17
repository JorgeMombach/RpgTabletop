import { LINE_WIDTH_FT, type MapConfig, type MapEffect } from "@rpg/shared";

/** Forma de uma área para o clarão, em pixels do mapa (o cone e a linha saem de `x`, `y`; o cone guarda a meia abertura). */
export type FxArea =
  | { kind: "circle"; x: number; y: number; radius: number }
  | { kind: "cone"; x: number; y: number; angle: number; length: number; half: number }
  /** `solid`: cubo (um retângulo cheio, sem o raio correndo por ele). */
  | { kind: "line"; x: number; y: number; angle: number; length: number; width: number; solid?: true };

type Grid = Pick<MapConfig, "cellPx" | "offsetX" | "offsetY" | "feetPerCell">;

/** Meia abertura do cone do 5e: a largura no fim é igual ao comprimento. */
const CONE_HALF = Math.atan(0.5);

/**
 * Forma do clarão do ataque em área (B-30) para um efeito do mapa, em pixels do mapa: esfera e cilindro viram círculo;
 * cone e linha, os do 5e; o cubo, um retângulo saindo da origem (como a linha, sem o raio correndo por ele). Pintura do
 * mestre (casas soltas) não tem forma para o clarão: `null`.
 */
export function effectFxArea(effect: Pick<MapEffect, "area" | "cells">, grid: Grid): FxArea | null {
  if (effect.cells) return null;
  const { area } = effect;
  const x = grid.offsetX + area.origin.col * grid.cellPx;
  const y = grid.offsetY + area.origin.row * grid.cellPx;
  const length = (area.feet / grid.feetPerCell) * grid.cellPx;
  switch (area.kind) {
    case "sphere":
    case "cylinder":
      return { kind: "circle", x, y, radius: length };
    case "cone":
      return { kind: "cone", x, y, angle: area.angle, length, half: CONE_HALF };
    case "line":
      return { kind: "line", x, y, angle: area.angle, length, width: (LINE_WIDTH_FT / grid.feetPerCell) * grid.cellPx };
    case "cube":
      return { kind: "line", x, y, angle: area.angle, length, width: length, solid: true };
  }
}
