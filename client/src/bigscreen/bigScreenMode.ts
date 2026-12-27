import { create } from "zustand";
import type { ActionFailure } from "@rpg/shared";

/**
 * Modo telão (B-94, docs/design/telao.md): o próprio app aberto com `?janela=telao`, numa TV ou num projetor. Só mostra:
 * entra pelo `screen:join`, nunca como mestre nem como jogador, mesmo no navegador em que um deles já está na mesa.
 */
export const BIG_SCREEN_QUERY = "?janela=telao";
/** Depois do `BIG_SCREEN_QUERY`: aberto pela mesa, no mesmo computador (o som e a placa de vídeo já são dela). */
export const SAME_COMPUTER_QUERY = "&junto=1";
const params = new URLSearchParams(location.search);
export const IS_BIG_SCREEN = params.get("janela") === "telao";
export const ON_TABLE_COMPUTER = params.get("junto") === "1";

/** Por que este telão não está mostrando a mesa: não há lugar (a recusa do servidor) ou outra janela tomou o lugar dele. */
export type BigScreenProblem = { kind: "refused"; failure: ActionFailure } | { kind: "moved" };

export const useBigScreen = create<{ problem: BigScreenProblem | null }>(() => ({ problem: null }));

// Por aba, e não no navegador inteiro: dois telões no mesmo computador são dois lugares.
const TOKEN_KEY = "rpg.screenToken";

export function screenToken(): string {
  try {
    return sessionStorage.getItem(TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
}

export function keepScreenToken(token: string) {
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    // sem armazenamento: recarregar a página pede um lugar novo
  }
}
