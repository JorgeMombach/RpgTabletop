import { FIRST_STOREY_NAME } from "@rpg/shared";
import { create } from "zustand";
import { act } from "../../actions";
import { allCombatants } from "../../combatants";
import { t } from "../../i18n";
import { toast } from "../../notify";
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
  await translateFirst();
}

/** O primeiro andar nasce no servidor, em português: com o app em outro idioma, ganha o nome nele quando a lista aparece. */
async function translateFirst() {
  const first = useApp.getState().state?.storeys?.list.find(({ name }) => name === FIRST_STOREY_NAME);
  const name = t("storeys.first");
  if (first && name !== FIRST_STOREY_NAME) await act("storey:rename", { id: first.id, name });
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

/** Leva um ou vários a outro andar; a tela do mestre fica onde está, e o aviso oferece ir junto. */
export async function takeToStorey(ids: string[], storeyId: string) {
  if ((await act("group:storey", { ids, storeyId })).ok) announceTaken(ids, storeyId);
}

function announceTaken(ids: string[], storeyId: string) {
  const { state } = useApp.getState();
  const storey = state?.storeys?.list.find(({ id }) => id === storeyId)?.name;
  const first = state && allCombatants(state).find(({ id }) => id === ids[0]);
  if (!storey || !first) return;
  const text = ids.length === 1 ? t("storeys.taken", { name: first.name, storey }) : t("storeys.takenMany", { n: ids.length, storey });
  const away = useApp.getState().state?.storeys?.seen !== storeyId;
  toast({ kind: "success", text, ...(away && { action: { label: t("storeys.goSee"), onward: true, run: () => void viewStorey(storeyId) } }) });
}

/** Sobe ou desce pela escada. A tela do jogador segue o personagem; a do mestre fica, e o aviso oferece ir junto. */
export async function climbStair(stairId: string, combatantId: string) {
  const { state } = useApp.getState();
  const link = state?.battle.stairs.find(({ id }) => id === stairId)?.link;
  const result = await act("stair:use", { id: stairId, combatantId });
  if (result.ok && link) announceTaken([combatantId], link.storeyId);
}

/** Sobe ou desce um andar a partir do que está à vista. */
export function stepStorey(step: 1 | -1) {
  const { state } = useApp.getState();
  const id = state && storeyBeside(state, step);
  if (id) void viewStorey(id);
}
