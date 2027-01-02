/** O que falta resolver antes de o app do mestre fechar: a sessão por salvar, a atualização que está baixando, quem está na mesa. */
export type CloseStep = "save" | "download" | "players" | "close";

export function nextCloseStep(pending: { unsaved: boolean; downloading: boolean; playersAtTable: number }): CloseStep {
  if (pending.unsaved) return "save";
  if (pending.downloading) return "download";
  return pending.playersAtTable > 0 ? "players" : "close";
}
