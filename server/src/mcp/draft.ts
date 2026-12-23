import { randomUUID } from "node:crypto";
import type { ActionName, ActionPayloads, StoredScene } from "@rpg/shared";
import { applyAction } from "../actions/apply";
import { storeActive } from "../actions/scenes";
import { Store, type ServerPlayer } from "../store";

/**
 * Cena de rascunho (B-69, ADR-29): as ações do app só mexem na cena aberta na mesa. Aqui elas rodam numa `Store`
 * temporária, que tem só a cópia de uma cena: a mesma validação e os mesmos limites, sem encostar na mesa.
 */

/** Uma ação do app com os dados dela. */
export type SceneStep = { [K in ActionName]: { name: K; payload: ActionPayloads[K] } }[ActionName];

/** Quem assina as ações da IA: tem o papel de mestre, mas não está na mesa nem na lista de jogadores. */
export function aiPlayer(): ServerPlayer {
  return { id: randomUUID(), name: "IA", role: "gm", token: randomUUID(), sockets: new Set() };
}

export type DraftResult = { ok: true; content: StoredScene } | { ok: false; error: string };

/** Roda os passos numa cópia de `content`: ou valem todos (devolve o conteúdo novo), ou nenhum. */
export function runOnDraft(content: StoredScene, steps: readonly SceneStep[]): DraftResult {
  const draft = new Store(0);
  const player = aiPlayer();
  const { allyPos, ...scene } = structuredClone(content);
  Object.assign(draft.game.battle, scene);
  for (const { name, payload } of steps) {
    const result = applyAction(draft, player, name, payload);
    if (!result.ok) return { ok: false, error: result.error };
  }
  // onde os aliados estavam é da mesa: volta como veio
  return { ok: true, content: { ...storeActive(draft), allyPos } };
}
