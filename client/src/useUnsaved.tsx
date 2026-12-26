import { createContext, useContext, useEffect, useState } from "react";
import { confirmAction } from "./confirm";
import { t } from "./i18n";
import { formSnapshot, type UnsavedForms } from "./unsavedForms";

/** A janela em que os formulários estão. Fora de uma (cartão da coluna, celular), o `useUnsaved` não faz nada. */
export const UnsavedFormsContext = createContext<UnsavedForms | null>(null);

/** Avisa a janela enquanto os campos estiverem diferentes de quando o formulário abriu. */
export function useUnsaved(fields: unknown) {
  const forms = useContext(UnsavedFormsContext);
  const snapshot = formSnapshot(fields);
  const [opened] = useState(snapshot);
  const changed = snapshot !== opened;
  useEffect(() => (forms && changed ? forms.add() : undefined), [forms, changed]);
}

/** Antes de fechar a janela: com algo não salvo, pergunta se descarta. `false` = a pessoa quis ficar. */
export async function leaveForms(forms: UnsavedForms): Promise<boolean> {
  if (!forms.any()) return true;
  return confirmAction({ title: t("unsaved.title"), message: t("unsaved.message"), confirmLabel: t("unsaved.discard"), danger: true });
}
