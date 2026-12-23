import { elementFor, type ActionPayloads, type AimSource, type ClientState, type CombatantView } from "@rpg/shared";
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

/** Clique numa área do mapa com a mira ligada (ataque em área): ela vira a área da mira; de novo, sai. Uma por vez. */
export function toggleAimEffect(id: string) {
  useApp.setState((s) => ({ aimEffectId: s.aimEffectId === id ? null : id }));
}

export function clearAim() {
  useApp.setState({ aimIds: [], aimEffectId: null, aiming: false });
}

/**
 * Alvos e efeito para mandar junto num ataque ou dano: os alvos da mira que ainda estão na mesa e a área da mira, se
 * ainda está no mapa; a forma pelo atacante (encostado no primeiro alvo: golpe ou toque). Sem alvo, nada (a rolagem
 * fica como sempre).
 */
export function aimFields(
  state: ClientState,
  attacker: CombatantView | undefined,
  source: AimSource,
): Pick<ActionPayloads["dice:roll"], "targetIds" | "targetEffectId" | "fx"> {
  const { aimIds, aimEffectId } = useApp.getState();
  if (aimIds.length === 0 && !aimEffectId) return {};
  const present = allCombatants(state);
  const targets = aimIds.map((id) => present.find((c) => c.id === id)).filter((c): c is CombatantView => c !== undefined);
  const area = aimEffectId ? state.battle.effects.find((effect) => effect.id === aimEffectId && effect.active && !effect.cells) : undefined;
  if (targets.length === 0 && !area) return {};
  const element = elementFor(source);
  const grid = state.battle.map;
  const from = attacker ? tokenBody(attacker, grid) : null;
  const to = targets.length > 0 ? tokenBody(targets[0], grid) : null;
  const close = from !== null && to !== null && adjacent(from, to, grid);
  useApp.setState({ aiming: false });
  return {
    ...(targets.length > 0 && { targetIds: targets.map((c) => c.id) }),
    ...(area && { targetEffectId: area.id }),
    fx: { element, form: autoForm(element, source.spell, close) },
  };
}

/**
 * Alvos de uma cura (B-67): os da mira, como no ataque; sem nenhum combatente na mira, quem cura cura a si mesmo
 * (poção bebida, magia em si). A linha do log precisa de alvo para ter o *Aplicar*.
 */
export function healAimFields(
  state: ClientState,
  healer: CombatantView,
  source: AimSource,
): Pick<ActionPayloads["dice:roll"], "targetIds" | "targetEffectId" | "fx"> {
  const aim = aimFields(state, healer, { ...source, element: "cura" });
  if (aim.targetIds?.length) return aim;
  return { ...aim, targetIds: [healer.id], fx: { element: "cura", form: "toque" } };
}
