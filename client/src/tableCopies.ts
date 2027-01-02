// Salvamento automático do app do mestre (B-73, `desktop/src/tableCopies.ts`): o que a tela sabe dele.
import { create } from "zustand";
import { closeGameMenu, openGameMenu } from "./gameMenu";
import { localizeError, t } from "./i18n";
import { toast } from "./notify";
import { desktop, markSaved, type TableCopy } from "./sessionFile";

interface TableCopiesState {
  /** A última tentativa falhou (disco cheio, pasta sem permissão): a mesa só está segura num arquivo do mestre. */
  failed: boolean;
  /** A pergunta *Continuar de onde parou?*, ao abrir o app. */
  asking: boolean;
  copies: TableCopy[];
}

export const useTableCopies = create<TableCopiesState>(() => ({ failed: false, asking: false, copies: [] }));

/** Ao entrar: se ninguém mexeu na mesa e há de onde continuar, oferece. */
export async function offerToContinue() {
  const saved = await desktop?.listCopies();
  if (saved?.untouched && saved.copies.length > 0) useTableCopies.setState({ asking: true, copies: saved.copies });
}

/** Abre o menu do jogo nos *Salvamentos automáticos*. */
export async function openTableCopies() {
  const saved = await desktop?.listCopies();
  if (!saved) return;
  useTableCopies.setState({ copies: saved.copies });
  openGameMenu("copies");
}

export function followAutosave() {
  desktop?.onAutosave((savedAt) => {
    useTableCopies.setState({ failed: savedAt === null });
    if (savedAt) markSaved(new Date(savedAt));
    else toast({ kind: "error", text: t("copies.failed") }, 12_000);
  });
}

export async function continueFrom(copy: TableCopy): Promise<void> {
  const result = await desktop?.restoreCopy(copy.name);
  if (!result?.ok) {
    toast({ kind: "error", text: result ? localizeError(result) : t("common.noServer") });
    return;
  }
  // as cenas vêm na resposta, que pode chegar antes do estado
  markSaved(new Date(copy.savedAt), result.ids);
  useTableCopies.setState({ asking: false });
  closeGameMenu();
  toast({ kind: "success", text: t("copies.continued") });
}
