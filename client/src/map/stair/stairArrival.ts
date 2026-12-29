import { geometryOf, type GridPos, type StairView } from "@rpg/shared";
import { create } from "zustand";
import { act } from "../../actions";
import { setTool, useApp } from "../../store";
import { updateStair } from "../mapHistory";
import { exitToward } from "../storeys/storeyList";
import { viewStorey } from "../viewStorey";

/** O mestre escolhe no mapa onde a escada chega (B-88): de que escada, no andar de destino, e o andar para onde voltar. */
export interface StairArrival {
  stairId: string;
  storeyId: string;
  homeId: string;
  /** Onde ela chega hoje. */
  now: GridPos;
}
export const useStairArrival = create<{ arrival: StairArrival | null }>(() => ({ arrival: null }));

/** Liga a escada a outro andar (`null` desliga). Chega embaixo da outra ponta dela, na mesma casa do mapa. */
export async function linkStair(stair: StairView, target: { id: string; up: boolean } | null) {
  if (!target) return void act("stair:link", { id: stair.id, to: null });
  const map = useApp.getState().state?.battle.map;
  const end = stair.points.at(-1);
  if (!map || !end) return;
  const result = await act("stair:link", { id: stair.id, to: { storeyId: target.id, pos: geometryOf(map.grid).cellAt(end) } });
  const exit = exitToward(stair.exit, target.up);
  if (result.ok && exit !== stair.exit) await updateStair(stair, { exit });
}

/** Vai ao andar de destino e espera o clique na casa de chegada. */
export async function pickArrival({ id, link }: StairView) {
  const homeId = useApp.getState().state?.battle.storeyId;
  if (!link || !homeId || !(await viewStorey(link.storeyId))) return;
  setTool("move");
  useStairArrival.setState({ arrival: { stairId: id, storeyId: link.storeyId, homeId, now: link.pos } });
}

/** Encerra a escolha e volta à escada, com ela escolhida de novo. */
export async function endArrival() {
  const { arrival } = useStairArrival.getState();
  useStairArrival.setState({ arrival: null });
  if (!arrival || !(await viewStorey(arrival.homeId))) return;
  setTool("stair");
  useApp.setState({ selectedStairId: arrival.stairId });
}

export async function placeArrival(pos: GridPos) {
  const { arrival } = useStairArrival.getState();
  if (!arrival) return;
  const result = await act("stair:link", { id: arrival.stairId, to: { storeyId: arrival.storeyId, pos } });
  if (result.ok) await endArrival();
}
