import type { ActionFailure, ActionName, ActionResult } from "@rpg/shared";
import type { ServerPlayer, Store } from "../store";
import { ActionError } from "../validate";
import { handlers } from "./index";
import { dropLooseSconces } from "./mapTorches";
import { storeyOf } from "../storey";
import type { Handler } from "./types";

/** Ações que não mudam o que vai no arquivo de sessão (som, o que o mestre mostra, pausa): não acendem o "Não salvo". */
const UNSAVED_ACTIONS: ReadonlySet<ActionName> = new Set<ActionName>([
  "sound:play",
  "sound:stop",
  "sound:volume",
  "sound:refresh",
  "handout:show",
  "handout:close",
  "pause:set",
  "zone:show",
  "zone:dismiss",
]);

/** Recusa para o cliente: a mensagem e, se tiver parâmetros, o modelo para ele traduzir. */
export function failure(err: ActionError): ActionFailure {
  return { ok: false, error: err.message, ...(err.params && { errorKey: err.template, errorParams: err.params }) };
}

/** Executa uma ação no estado: o mesmo caminho para quem está na mesa (socket) e para a IA do mestre (MCP, ADR-29). */
export function applyAction(store: Store, player: ServerPlayer, name: ActionName, payload: unknown): ActionResult {
  const handler = handlers[name] as Handler<ActionName> | undefined;
  if (!handler) return { ok: false, error: "Ação desconhecida." };

  try {
    const battleBefore = store.game.battle;
    const wallsBefore = storeyOf(store).walls;
    const ids = handler(store, player, payload as never);
    if (!UNSAVED_ACTIONS.has(name)) store.revision++;
    // paredes mudaram: a arandela que ficou solta sai (docs/design/luzes.md)
    if (store.game.battle === battleBefore && storeyOf(store).walls !== wallsBefore) dropLooseSconces(storeyOf(store));
    return ids ? { ok: true, ids } : { ok: true };
  } catch (err) {
    if (err instanceof ActionError) return failure(err);
    console.error(`[${name}]`, err);
    return { ok: false, error: "Ação inválida." };
  }
}
