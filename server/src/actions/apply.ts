import type { ActionFailure, ActionName, ActionPayloads, ActionResult } from "@rpg/shared";
import type { ServerPlayer, Store } from "../store";
import { viewingFrom } from "../storey";
import { ActionError, isRecord } from "../validate";
import { handlers } from "./index";
import { dropLooseSconces } from "./mapTorches";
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
  "storey:view",
]);

/** As ações que aceitam o andar em que criam (`InStorey`). */
type InStoreyName = {
  [Name in ActionName]: ActionPayloads[Name] extends { storeyId?: string } ? (undefined extends ActionPayloads[Name]["storeyId"] ? Name : never) : never;
}[ActionName];

/** Com o andar no pedido, a ação vale nele, e não no que a pessoa vê (B-88). Ação nova no contrato que faltar aqui não compila. */
const IN_STOREY: Record<InStoreyName, true> = {
  "wall:add": true,
  "draw:add": true,
  "maptorch:add": true,
  "marker:put": true,
  "zone:put": true,
  "chest:add": true,
  "prop:add": true,
  "prop:addMany": true,
  "bridge:add": true,
  "ship:add": true,
  "house:add": true,
  "stair:add": true,
  "current:add": true,
  "effect:paint": true,
  "terrain:restore": true,
  "relief:restore": true,
  "floor:restore": true,
};

/** Quem age, vendo o andar que a ação pediu. */
function actorOf(store: Store, player: ServerPlayer, name: ActionName, payload: unknown): ServerPlayer {
  if (!Object.hasOwn(IN_STOREY, name) || !isRecord(payload) || payload.storeyId === undefined) return player;
  return viewingFrom(store, player, String(payload.storeyId));
}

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
    const wallsBefore = new Map(battleBefore.storeys.map((storey) => [storey, storey.walls]));
    const ids = handler(store, actorOf(store, player, name, payload), payload as never);
    if (!UNSAVED_ACTIONS.has(name)) store.revision++;
    // paredes mudaram: a arandela que ficou solta sai (docs/design/luzes.md)
    for (const storey of store.game.battle.storeys) if (wallsBefore.has(storey) && storey.walls !== wallsBefore.get(storey)) dropLooseSconces(storey);
    return ids ? { ok: true, ids } : { ok: true };
  } catch (err) {
    if (err instanceof ActionError) return failure(err);
    console.error(`[${name}]`, err);
    return { ok: false, error: "Ação inválida." };
  }
}
