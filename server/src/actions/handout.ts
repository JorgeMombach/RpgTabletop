import { randomUUID } from "node:crypto";
import { LIMITS, type Handout } from "@rpg/shared";
import type { ServerPlayer, Store } from "../store";
import { fail, requireImage, requireString } from "../validate";
import { requireGm } from "./combatants";
import { logOnlyFor, logSystem } from "./dice";
import type { HandlerMap } from "./types";

function optLine(raw: unknown, max: number): string | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== "string") fail("Texto inválido.");
  return raw.trim().slice(0, max) || undefined;
}

/** Os jogadores escolhidos, sem repetir; vazio = a mesa toda. */
function chosenPlayers(store: Store, rawIds: unknown): ServerPlayer[] {
  if (rawIds === undefined || rawIds === null) return [];
  if (!Array.isArray(rawIds)) fail("Jogador não encontrado.");
  const ids = new Set(rawIds.map((rawId: unknown) => requireString(rawId, "Jogador")));
  return [...ids].map((id) => {
    const chosen = store.players.get(id);
    if (chosen?.role !== "player") fail("Jogador não encontrado.");
    return chosen;
  });
}

/** O cartão como esta pessoa recebe: `null` para quem não foi escolhido, e a lista de escolhidos só para o mestre. */
export function handoutFor(handout: Handout | null, player: ServerPlayer): Handout | null {
  if (!handout || player.role === "gm") return handout;
  const { playerIds, ...card } = handout;
  return !playerIds || playerIds.includes(player.id) ? card : null;
}

/** Põe o cartão na tela da mesa toda, ou só dos escolhidos, e devolve o id dele. */
export function showHandout(store: Store, { title, text, image }: Pick<Handout, "title" | "text" | "image">, chosen: ServerPlayer[] = []): string {
  const handout: Handout = {
    id: randomUUID(),
    ...(title && { title }),
    ...(text && { text }),
    ...(image && { image }),
    ...(chosen.length > 0 && { playerIds: chosen.map((picked) => picked.id) }),
  };
  store.handout = handout;
  store.handoutVersion++;
  // Os outros não ficam sabendo (decisão do dono).
  if (chosen.length > 0 && title) logOnlyFor(store, chosen, "O mestre mostrou só para {who}: {title}.", "O mestre mostrou só para você: {title}.", { title });
  else if (chosen.length > 0) logOnlyFor(store, chosen, "O mestre mostrou algo só para {who}.", "O mestre mostrou algo só para você.");
  else if (title) logSystem(store, "O mestre mostrou: {title}.", { title });
  else logSystem(store, "O mestre mostrou algo para a mesa.");
  return handout.id;
}

/** Mostrar para a mesa: o mestre abre um cartão (título, texto e/ou imagem) na tela de todos ou só dos escolhidos (B-92). */
export const handoutHandlers: HandlerMap = {
  "handout:show": (store, player, payload) => {
    requireGm(player);
    const title = optLine(payload?.title, LIMITS.handoutTitle);
    // Texto pode ter várias linhas (carta): só apara as pontas.
    const text = optLine(payload?.text, LIMITS.handoutText);
    const image = payload?.image === undefined || payload.image === null ? undefined : requireImage(payload.image, "Imagem", LIMITS.mapImageChars);
    if (!title && !text && !image) fail("Escreva um texto ou escolha uma imagem para mostrar.");
    return [showHandout(store, { title, text, image }, chosenPlayers(store, payload?.playerIds))];
  },

  "handout:close": (store, player) => {
    requireGm(player);
    if (!store.handout) return;
    store.handout = null;
    store.handoutVersion++;
  },
};
