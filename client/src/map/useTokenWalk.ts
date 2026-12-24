import { useEffect, useRef, type RefObject } from "react";
import type { ClientState, CombatantView } from "@rpg/shared";
import { act } from "../actions";
import { typingOrDialogNow } from "../components/Shortcuts";
import { allCombatants } from "../format";
import { HeldSteps } from "./heldSteps";
import { slideDuration } from "./tokenMove";

/** Casas de cada seta (coluna, linha), no quadrado e no hexagonal. */
const ARROW_STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as const;
export type ArrowKey = keyof typeof ARROW_STEPS;

export const isArrowKey = (key: string): key is ArrowKey => Object.hasOwn(ARROW_STEPS, key);

/** O que o passo lê do mapa na hora em que sai (o mapa refaz a cada desenho). */
interface WalkContext {
  selectedId: string | null;
  state: ClientState;
  canMove: (combatant: CombatantView) => boolean;
}

/** Anda o token escolhido com as setas (B-82): o mapa avisa cada `press`; soltar, perder o foco e trocar de token ficam aqui. */
export function useTokenWalk(context: RefObject<WalkContext>, selectedId: string | null): HeldSteps<ArrowKey> {
  const walk = useRef<HeldSteps<ArrowKey> | null>(null);
  walk.current ??= new HeldSteps<ArrowKey>(
    async (key) => {
      const { selectedId, state, canMove } = context.current;
      const combatant = allCombatants(state).find((candidate) => candidate.id === selectedId);
      // Mudou com a tecla segurada: saiu do mapa, passou a vez, abriu uma janela.
      if (!combatant?.pos || !canMove(combatant) || typingOrDialogNow()) return false;
      const [cols, rows] = ARROW_STEPS[key];
      return (await act("token:move", { id: combatant.id, pos: { col: combatant.pos.col + cols, row: combatant.pos.row + rows } })).ok;
    },
    // O deslize de uma casa: o próximo passo sai quando o token chega.
    slideDuration(1) * 1000,
    (run, delay) => {
      const timer = window.setTimeout(run, delay);
      return () => window.clearTimeout(timer);
    },
  );
  const steps = walk.current;
  useEffect(() => {
    const up = (event: KeyboardEvent) => {
      if (isArrowKey(event.key)) steps.release(event.key);
    };
    const stop = () => steps.stop();
    window.addEventListener("keyup", up);
    window.addEventListener("blur", stop);
    return () => {
      stop();
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", stop);
    };
  }, [steps, selectedId]);
  return steps;
}
