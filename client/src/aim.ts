import type { ActionPayloads, ClientState, CombatantView } from "@rpg/shared";
import { elementFor, type AimSource } from "./attackElement";
import { allCombatants } from "./format";
import { autoForm } from "./map/attackFx";
import { adjacent, tokenBody } from "./map/fxBody";
import { useApp } from "./store";

// Mira do ataque (B-30, docs/design/ataques.md): os alvos ficam só neste navegador e vão junto na rolagem de ataque
// ou dano. Sem alvo, a rolagem fica como sempre.

export type { AimSource };

/** Liga ou desliga a mira (o próximo clique num token mira em vez de selecionar). */
export function toggleAiming() {
  useApp.setState((s) => ({ aiming: !s.aiming }));
}

/** Clique num token com a mira ligada: entra ou sai da lista de alvos (até `limit`). */
export function toggleAimTarget(id: string, limit: number) {
  useApp.setState((s) => {
    if (s.aimIds.includes(id)) return { aimIds: s.aimIds.filter((target) => target !== id) };
    return s.aimIds.length >= limit ? {} : { aimIds: [...s.aimIds, id] };
  });
}

export function clearAim() {
  useApp.setState({ aimIds: [], aiming: false });
}

/**
 * Alvos e efeito para mandar junto num ataque ou dano: os alvos da mira que ainda estão na mesa; a forma pelo atacante
 * (encostado no primeiro alvo: golpe ou toque). Sem alvo, nada (a rolagem fica como sempre).
 */
export function aimFields(
  state: ClientState,
  attacker: CombatantView | undefined,
  source: AimSource,
): Pick<ActionPayloads["dice:roll"], "targetIds" | "fx"> {
  const { aimIds } = useApp.getState();
  if (aimIds.length === 0) return {};
  const present = allCombatants(state);
  const targets = aimIds.map((id) => present.find((c) => c.id === id)).filter((c): c is CombatantView => c !== undefined);
  if (targets.length === 0) return {};
  const element = elementFor(source);
  const grid = state.battle.map;
  const from = attacker ? tokenBody(attacker, grid) : null;
  const to = tokenBody(targets[0], grid);
  const close = from !== null && to !== null && adjacent(from, to, grid);
  useApp.setState({ aiming: false });
  return { targetIds: targets.map((c) => c.id), fx: { element, form: autoForm(element, source.spell, close) } };
}
