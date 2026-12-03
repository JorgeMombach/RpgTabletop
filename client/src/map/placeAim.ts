import { create } from "zustand";
import type { Point } from "./geometry";

/** Variações de um objeto (as mesmas que o servidor sorteia quando a semente não vem). */
const PROP_SEEDS = 2 ** 16;

const randomSeed = () => Math.floor(Math.random() * PROP_SEEDS);

/**
 * Onde a peça vai cair (B-12): o mouse em pixels do mapa, com Shift ou não, nas ferramentas Objetos (pôr), Baús e
 * Tochas. Estado próprio: passar o mouse redesenha só a prévia, não o mapa inteiro no React. `propSeed` é a variação do
 * próximo objeto: a prévia mostra essa e o clique põe a mesma (depois de pôr, sorteia outra).
 */
export const usePlaceAim = create<{ at: Point | null; shift: boolean; propSeed: number }>(() => ({ at: null, shift: false, propSeed: randomSeed() }));

/** Depois de pôr um objeto: o próximo vem com outra variação. */
export function nextPropSeed() {
  usePlaceAim.setState({ propSeed: randomSeed() });
}
