import { create } from "zustand";

/** Para todos, ou o id de quem recebe o sussurro (`gm` = o mestre). */
export const CHAT_ALL = "all";

/**
 * A mensagem ainda não enviada e para quem vai. Fora do `ChatBar`: trocar a disposição da tela monta o campo de novo, e o
 * que a pessoa digitou se perdia.
 */
export const useChatDraft = create<{ to: string; text: string }>(() => ({ to: CHAT_ALL, text: "" }));

export const setChatDraft = (draft: Partial<{ to: string; text: string }>) => useChatDraft.setState(draft);

/** Mensagem recusada: volta para o campo, antes do que já se digitou depois dela. */
export const restoreChatText = (text: string) => useChatDraft.setState((now) => ({ text: now.text ? `${text} ${now.text}` : text }));
