import { create } from "zustand";
import { act } from "../../actions";
import { t } from "../../i18n";
import { setDicePrefs, useApp } from "../../store";
import { viewStorey } from "../viewStorey";
import { storeyBeside } from "./storeyList";

/** O que o seletor de andares mostra agora, só nesta tela. */
export const useStoreyPicker = create<{ open: boolean; renaming: string | null }>(() => ({ open: false, renaming: null }));

/** Vai ao andar criado, já com o nome aberto para escrever. */
async function openCreated(id: string | undefined) {
  if (!id || !(await viewStorey(id))) return;
  setDicePrefs({ storeysFolded: false });
  useStoreyPicker.setState({ open: true, renaming: id });
}

/** Andar vazio, logo acima do que está à vista. */
export async function addStorey() {
  const list = useApp.getState().state?.storeys?.list ?? [];
  const taken = new Set(list.map(({ name }) => name));
  let number = Math.max(2, list.length + 1);
  while (taken.has(t("storeys.newName", { n: number }))) number++;
  const result = await act("storey:add", { name: t("storeys.newName", { n: number }) });
  if (result.ok) await openCreated(result.ids?.[0]);
}

export async function duplicateStorey(id: string) {
  const result = await act("storey:duplicate", { id });
  if (result.ok) await openCreated(result.ids?.[0]);
}

/** Sobe ou desce um andar a partir do que está à vista. */
export function stepStorey(step: 1 | -1) {
  const { state } = useApp.getState();
  const id = state && storeyBeside(state, step);
  if (id) void viewStorey(id);
}
