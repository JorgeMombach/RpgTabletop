import { FIRST_STOREY_NAME, geometryOf, LIMITS, type ClientState, type CombatantView } from "@rpg/shared";
import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { act } from "../../actions";
import { toggleAimTarget } from "../../aim";
import { allCombatants } from "../../combatants";
import { t } from "../../i18n";
import { toast } from "../../notify";
import { showMobileTab } from "../../components/mobileTab";
import { select, setDicePrefs, useApp } from "../../store";
import { slideMapTo, viewStorey } from "../viewStorey";
import { bornUnderground, storeyAway, storeyBeside, storeyToVisit } from "./storeyList";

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

/** O nome com que o andar nasce, sem repetir: *Porão*, *Porão 2*… abaixo da entrada; *Andar 2*, *Andar 3*… no resto, sem contar os porões. */
export function newStoreyName(state: ClientState, below: boolean): string {
  const underground = bornUnderground(state, below);
  const list = state.storeys?.list ?? [];
  const taken = new Set(list.map(({ name }) => name));
  const basements = Math.max(
    0,
    list.findIndex(({ entry }) => entry),
  );
  const numbered = (number: number) =>
    underground ? (number === 1 ? t("storeys.basement") : t("storeys.basementN", { n: number })) : t("storeys.newName", { n: number });
  let number = underground ? 1 : Math.max(2, list.length - basements + 1);
  while (taken.has(numbered(number))) number++;
  return numbered(number);
}

/** Andar vazio, logo acima ou logo abaixo do que está à vista. */
export async function addStorey(below: boolean) {
  const { state } = useApp.getState();
  if (!state) return;
  const result = await act("storey:add", { name: newStoreyName(state, below), below });
  if (result.ok) await openCreated(result.ids?.[0]);
}

export async function duplicateStorey(id: string) {
  const result = await act("storey:duplicate", { id });
  if (result.ok) await openCreated(result.ids?.[0]);
}

function announceClimb(combatantId: string, storeyId: string) {
  const { state } = useApp.getState();
  const storey = state?.storeys?.list.find(({ id }) => id === storeyId)?.name;
  const climber = state && allCombatants(state).find(({ id }) => id === combatantId);
  if (!storey || !climber) return;
  const away = state.storeys?.seen !== storeyId;
  toast({
    kind: "success",
    text: t("storeys.taken", { name: climber.name, storey }),
    ...(away && { action: { label: t("storeys.goSee"), onward: true, run: () => void viewStorey(storeyId) } }),
  });
}

/** Sobe ou desce pela escada. A tela do jogador segue o personagem; a do mestre fica, e o aviso oferece ir junto. */
export async function climbStair(stairId: string, combatantId: string) {
  const { state } = useApp.getState();
  const link = state?.battle.stairs.find(({ id }) => id === stairId)?.link;
  const result = await act("stair:use", { id: stairId, combatantId });
  if (result.ok && link) announceClimb(combatantId, link.storeyId);
}

/** O andar aonde clicar nesta pessoa leva. No *Ver como jogador*, nenhum: a tela é a dele, e o andar trocado seria o do mestre. */
export function useStoreyToVisit(combatant: CombatantView) {
  return useApp(useShallow(({ state, viewAsId }) => (state && !viewAsId ? storeyToVisit(state, combatant) : undefined)));
}

/** Escolhe alguém de outro andar, vai até lá e desliza a câmera até a pessoa (B-103). No celular, mostra o mapa. */
export async function visitCombatant(combatantId: string, storeyId: string) {
  select(combatantId);
  if (!(await viewStorey(storeyId))) return;
  showMobileTab("map");
  const { state } = useApp.getState();
  if (!state) return;
  const arrived = allCombatants(state).find(({ id }) => id === combatantId);
  if (!arrived?.pos) return;
  const center = geometryOf(state.battle.map.grid).shapeCenter(arrived.pos, arrived.size);
  slideMapTo({ col: center.x, row: center.y });
}

/**
 * Com a mira ligada, o clique numa lista ou na trilha mira, como no token do mapa (B-105): põe na mira, ou tira se todos
 * já estão. Quem está fora do andar à vista não entra, e o aviso diz por quê (B-104). Devolve se o clique era da mira.
 */
export function aimFromList(members: CombatantView[]): boolean {
  const { state, aiming, aimIds } = useApp.getState();
  if (!aiming || !state) return false;
  const here = members.filter((member) => !storeyAway(state, member));
  if (here.length === 0) {
    const [first] = members;
    toast({ kind: "info", text: t("aim.otherStorey", { name: first.name, storey: storeyAway(state, first) ?? "" }) });
    return true;
  }
  const missing = here.filter(({ id }) => !aimIds.includes(id));
  for (const { id } of missing.length > 0 ? missing : here) toggleAimTarget(id, LIMITS.attackTargets);
  return true;
}

/** Sobe ou desce um andar a partir do que está à vista. */
export function stepStorey(step: 1 | -1) {
  const { state } = useApp.getState();
  const id = state && storeyBeside(state, step);
  if (id) void viewStorey(id);
}
