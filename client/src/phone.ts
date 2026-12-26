import { stageDensity } from "@rpg/shared";
import Konva from "konva";

/** Menor lado da tela, em pontos, a partir do qual é tablet (o iPad mini tem 744). */
const TABLET_SIDE = 600;

/** Telefone: toque, sem mouse, e tela estreita em qualquer posição. Tablet e computador ficam de fora. */
export const IS_PHONE =
  typeof matchMedia === "function" &&
  matchMedia("(hover: none) and (pointer: coarse)").matches &&
  Math.min(window.screen.width, window.screen.height) < TABLET_SIDE;

// Antes de qualquer palco: o Konva lê a densidade uma vez só, ao criar as camadas.
if (IS_PHONE) Konva.pixelRatio = stageDensity(IS_PHONE, window.devicePixelRatio || 1);
