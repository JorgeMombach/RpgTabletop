// O que some da cena em *Limpar campo* e ao apagar uma cena (B-84): os dois avisos leem daqui.
import type { StoredScene, StoreyContent } from "@rpg/shared";

/** As linhas do aviso, na ordem em que aparecem. */
export const SCENE_LOSSES = [
  "loss.image",
  "loss.creatures",
  "loss.ground",
  "loss.buildings",
  "loss.objects",
  "loss.marks",
  "loss.sky",
  "loss.positions",
] as const;

/** Em que linha entra cada campo da cena. Campo novo na cena sem linha aqui não compila: o aviso não fica para trás. */
export const LOSS_OF: Record<keyof StoreyContent | Exclude<keyof StoredScene, "storeys">, (typeof SCENE_LOSSES)[number]> = {
  map: "loss.image",
  mobs: "loss.creatures",
  npcs: "loss.creatures",
  terrain: "loss.ground",
  relief: "loss.ground",
  floors: "loss.ground",
  currents: "loss.ground",
  walls: "loss.buildings",
  houses: "loss.buildings",
  bridges: "loss.buildings",
  stairs: "loss.buildings",
  ships: "loss.buildings",
  props: "loss.objects",
  torches: "loss.objects",
  chests: "loss.objects",
  effects: "loss.marks",
  drawings: "loss.marks",
  markers: "loss.marks",
  zones: "loss.marks",
  weather: "loss.sky",
  fog: "loss.sky",
  indoor: "loss.sky",
  allyPos: "loss.positions",
};
