import type { MapPoint } from "@rpg/shared";
import { act } from "../actions";
import { useApp } from "../store";

/** Quanto esperar pelo estado do andar pedido: uma conexão perdida no meio não prende quem espera. */
const ARRIVAL_MS = 5000;

/** Troca o andar à vista (B-88) e espera ele chegar à tela. `false` se o servidor recusou ou se não chegou. */
export async function viewStorey(id: string): Promise<boolean> {
  const arrived = () => useApp.getState().state?.battle.storeyId === id;
  if (arrived()) return true;
  if (!(await act("storey:view", { id })).ok) return false;
  if (arrived()) return true;
  return new Promise((resolve) => {
    const finish = (seen: boolean) => {
      clearTimeout(timer);
      stop();
      resolve(seen);
    };
    const stop = useApp.subscribe(() => arrived() && finish(true));
    const timer = setTimeout(() => finish(false), ARRIVAL_MS);
  });
}

/** Desliza o mapa desta tela até um ponto (em casas), como o *Olhem aqui*. O pedido daqui conta para baixo: não se confunde com o do servidor. */
export function slideMapTo(at: MapPoint) {
  useApp.setState((before) => ({ lookAt: { at, seq: Math.min(before.lookAt?.seq ?? 0, 0) - 1 } }));
}
