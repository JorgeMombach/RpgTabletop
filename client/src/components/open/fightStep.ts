// O que falta para a luta começar, dito na barra do mapa aberto (ADR-32). Sem tela, para o teste.
import type { ClientState } from "@rpg/shared";

/** Botão do mestre fora da luta: com a ordem à vista e alguém nela, começa; senão, leva até a iniciativa. */
export const fightStep = (order: string[], orderShown: boolean): "start" | "show" => (orderShown && order.length > 0 ? "start" : "show");

/** Do jogador, quem ainda não tem iniciativa. Na luta em curso, quem avisa é a faixa de quem chega (`JoinFightBanner`). */
export function owedInitiative({ self, allies, battle }: Pick<ClientState, "self" | "allies" | "battle">) {
  if (self.role === "gm" || battle.combat.active) return [];
  return allies.filter((ally) => ally.ownerId === self.id && ally.initiative === null && !ally.hidden);
}

/** A luta está sendo montada: alguém já tem iniciativa, ou o mestre pediu todas de novo no meio dela. */
export const fightComing = ({ combat }: ClientState["battle"]) => combat.order.length > 0 || combat.round > 0;
