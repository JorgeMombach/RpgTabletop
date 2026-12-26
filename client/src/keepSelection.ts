import type { ClientState } from "@rpg/shared";
import { allCombatants } from "./format";
import { useApp } from "./store";

const KEY = "rpg.selection";

interface KeptSelection {
  selectedId: string | null;
  aimIds: string[];
  aimEffectId: string | null;
}

const isId = (value: unknown): value is string => typeof value === "string";

function readKept(): KeptSelection | null {
  try {
    const kept: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (typeof kept !== "object" || kept === null) return null;
    const { selectedId, aimIds, aimEffectId } = kept as Partial<Record<keyof KeptSelection, unknown>>;
    return {
      selectedId: isId(selectedId) ? selectedId : null,
      aimIds: Array.isArray(aimIds) ? aimIds.filter(isId) : [],
      aimEffectId: isId(aimEffectId) ? aimEffectId : null,
    };
  } catch {
    return null;
  }
}

/** Ao recarregar a página, volta quem estava selecionado e na mira (B-84), se ainda está na mesa. */
export function restoreSelection(state: ClientState) {
  const kept = readKept();
  if (!kept) return;
  const present = new Set(allCombatants(state).map((combatant) => combatant.id));
  useApp.setState({
    ...(kept.selectedId && present.has(kept.selectedId) && { selectedId: kept.selectedId }),
    aimIds: kept.aimIds.filter((id) => present.has(id)),
    ...(state.battle.effects.some((effect) => effect.id === kept.aimEffectId) && { aimEffectId: kept.aimEffectId }),
  });
}

/** Guarda a seleção e a mira nesta aba do navegador a cada mudança. */
export function keepSelection() {
  useApp.subscribe((app, before) => {
    if (!app.state) return;
    if (app.selectedId === before.selectedId && app.aimIds === before.aimIds && app.aimEffectId === before.aimEffectId) return;
    try {
      const { selectedId, aimIds, aimEffectId } = app;
      sessionStorage.setItem(KEY, JSON.stringify({ selectedId, aimIds, aimEffectId } satisfies KeptSelection));
    } catch {
      // sem armazenamento: só não volta ao recarregar
    }
  });
}
