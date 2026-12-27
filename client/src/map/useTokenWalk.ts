import { useEffect, useRef, type RefObject } from "react";
import { isHex, type ClientState, type CombatantView } from "@rpg/shared";
import { act } from "../actions";
import { typingOrDialogNow } from "../components/Shortcuts";
import { allCombatants } from "../format";
import { arrowsJoin, isArrowKey, stepOf, type ArrowKey } from "./arrowSteps";
import { HeldSteps } from "./heldSteps";
import { slideDuration } from "./tokenMove";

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
    async (keys) => {
      const { selectedId, state, canMove } = context.current;
      const combatant = allCombatants(state).find((candidate) => candidate.id === selectedId);
      // Mudou com a tecla segurada: saiu do mapa, passou a vez, abriu uma janela.
      if (!combatant?.pos || !canMove(combatant) || typingOrDialogNow()) return false;
      const pos = stepOf(combatant.pos, keys);
      // Com o caminho, o passo soma no contador da vez (B-85), como no arraste.
      return (await act("token:move", { id: combatant.id, pos, path: [combatant.pos, pos] })).ok;
    },
    // O deslize de uma casa: o próximo passo sai quando o token chega.
    slideDuration(1) * 1000,
    (run, delay) => {
      const timer = window.setTimeout(run, delay);
      return () => window.clearTimeout(timer);
    },
    // No hexagonal não há diagonal: vale a última seta.
    { active: () => !isHex(context.current.state.battle.map), joins: arrowsJoin },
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
