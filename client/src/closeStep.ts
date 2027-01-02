/** O que falta resolver antes de o app do mestre fechar: salvar a sessão, depois esperar a atualização que está baixando. */
export type CloseStep = "save" | "download" | "close";

export function nextCloseStep(pending: { unsaved: boolean; downloading: boolean }): CloseStep {
  if (pending.unsaved) return "save";
  return pending.downloading ? "download" : "close";
}
