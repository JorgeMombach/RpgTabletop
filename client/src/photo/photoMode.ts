import type { PhotoRequest } from "@rpg/shared";

/**
 * Foto de uma cena para a conversa com a IA (B-69, fase 5, docs/design/mcp.md): a página do mestre abre o próprio app
 * num quadro invisível, com `?janela=foto`, que desenha a cena pedida com o mesmo mapa da mesa. Num quadro à parte, o
 * estado, a placa de vídeo e as ferramentas da mesa aberta não são tocados.
 */
export const PHOTO_WINDOW_QUERY = "?janela=foto";
export const IS_PHOTO_WINDOW = new URLSearchParams(location.search).get("janela") === "foto";

export type PhotoArea = PhotoRequest["area"];

/** O que o quadro manda à página. */
export type PhotoWindowMessage = { kind: "photo:ready" } | { kind: "photo:done"; id: number; jpeg: string | null };
/** O que a página manda ao quadro. */
export type PhotoWindowOrder = { kind: "photo:draw"; id: number; request: PhotoRequest };
