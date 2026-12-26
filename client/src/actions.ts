import type { ActionName, ActionPayloads, ActionResult } from "@rpg/shared";
import { socket } from "./socket";
import { localizeError, t } from "./i18n";
import { toast } from "./notify";

type AckEmitter = { emitWithAck(ev: string, payload: unknown): Promise<ActionResult> };

/** Ações que o servidor só aceita uma vez: o segundo clique de um clique duplo mostrava erro mesmo tendo dado certo. */
const ONCE = new Set<ActionName>(["init:roll", "reaction:use"]);
const ONCE_MS = 700;
const sent = new Map<string, { at: number; result: Promise<ActionResult> }>();

/** Envia uma ação ao servidor; o segundo clique seguido nas de `ONCE` recebe a resposta do primeiro. */
export function act<K extends ActionName>(name: K, payload: ActionPayloads[K]): Promise<ActionResult> {
  if (!ONCE.has(name)) return send(name, payload);
  const key = `${name}:${JSON.stringify(payload)}`;
  const last = sent.get(key);
  if (last && Date.now() - last.at < ONCE_MS) return last.result;
  const result = send(name, payload);
  sent.set(key, { at: Date.now(), result });
  return result;
}

/** Envia uma ação ao servidor. Erros viram toast; o estado novo chega por `state:full`. */
async function send<K extends ActionName>(name: K, payload: ActionPayloads[K]): Promise<ActionResult> {
  let res: ActionResult;
  try {
    res = await (socket.timeout(5000) as unknown as AckEmitter).emitWithAck(name, payload);
  } catch {
    res = { ok: false, error: t("common.noServer") };
  }
  if (!res.ok) {
    res = { ...res, error: localizeError(res) };
    toast({ kind: "error", text: res.error });
  }
  return res;
}
