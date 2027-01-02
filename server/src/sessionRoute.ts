import express, { type ErrorRequestHandler, type Express, type Request, type RequestHandler } from "express";
import { LIMITS, SESSION_ROUTE, type ActionResult, type SessionFile } from "@rpg/shared";
import { failure } from "./actions/apply";
import { roleOf, type RoleRules } from "./net";
import { isTableOrigin } from "./origin";
import type { ServerPlayer, Store } from "./store";
import { ActionError, fail } from "./validate";

// Carregar a sessão (E18) vai por HTTP, e não pelo socket: o arquivo leva todas as imagens, e o limite de mensagem do
// socket vale também para os jogadores. Aqui o papel é conferido antes de ler o corpo do pedido.

const LIMIT_MB = LIMITS.sessionFileBytes / 1e6;

/** Recusa salvar o que depois não carregaria. */
export function requireSavable(file: SessionFile) {
  let bytes: number | null = null;
  try {
    bytes = Buffer.byteLength(JSON.stringify(file));
  } catch (err) {
    // passou do maior texto que o Node monta; sem isto o envio derrubaria o servidor
    if (!(err instanceof RangeError)) throw err;
  }
  if (bytes !== null && bytes <= LIMITS.sessionFileBytes) return;
  fail("A sessão passou do limite de {max} MB por arquivo e não foi salva. Baixe em arquivo as cenas que não está usando, apague-as da mesa e salve de novo.", {
    max: LIMIT_MB,
  });
}

export interface SessionRouteOptions {
  store: Store;
  rules: RoleRules;
  publicUrls?: string[];
  load: (gm: ServerPlayer, file: unknown) => ActionResult;
}

export function serveSessionRoute(app: Express, { store, rules, publicUrls, load }: SessionRouteOptions) {
  /** O mesmo mestre do socket: pelo endereço ou pela chave, numa página da mesa, e já dentro dela. */
  function refusal(request: Request): string | null {
    const from = { address: request.socket.remoteAddress, headers: request.headers };
    if (!isTableOrigin(request.headers, publicUrls) || roleOf(from, rules, request.headers["x-gm-key"]) !== "gm") return "Só o mestre carrega uma sessão.";
    return store.findGm()?.sockets.size ? null : "Entre na sessão primeiro.";
  }

  const answerBadBody: ErrorRequestHandler = (err: unknown, _request, response, next) => {
    if (response.headersSent) return next(err);
    const tooBig = err instanceof Error && "type" in err && err.type === "entity.too.large";
    if (!tooBig) return void response.status(400).json({ ok: false, error: "Arquivo inválido." } satisfies ActionResult);
    response.status(413).json(failure(new ActionError("O arquivo passa do limite de {max} MB por sessão.", { max: LIMIT_MB })));
  };

  const onlyGm: RequestHandler = (request, response, next) => {
    const error = refusal(request);
    if (error) return void response.status(403).json({ ok: false, error } satisfies ActionResult);
    next();
  };

  const loadBody: RequestHandler = (request, response) => {
    // o arquivo demora a chegar: o mestre pode ter saído nesse meio-tempo
    const gm = store.findGm();
    const result: ActionResult = gm ? load(gm, request.body) : { ok: false, error: "Entre na sessão primeiro." };
    response.json(result);
  };

  app.post(SESSION_ROUTE, onlyGm, express.json({ limit: LIMITS.sessionFileBytes }), loadBody, answerBadBody);
}
