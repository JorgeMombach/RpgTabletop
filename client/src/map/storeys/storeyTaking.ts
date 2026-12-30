import { geometryOf, occupiedCells, sharesCell, type GridPos } from "@rpg/shared";
import { create } from "zustand";
import { act } from "../../actions";
import { allCombatants } from "../../combatants";
import { showMobileTab } from "../../components/mobileTab";
import { t } from "../../i18n";
import { toast } from "../../notify";
import { select, setPlacing, setTool, useApp } from "../../store";
import { viewStorey } from "../viewStorey";

/** O mestre escolhe no mapa onde chega quem ele leva a outro andar (B-104). */
export interface StoreyTaking {
  ids: string[];
  /** O primeiro da lista, que fica na casa clicada; os outros mantêm a formação em volta dele. */
  leader: string;
  storeyId: string;
  /** O andar que estava à vista, para onde desistir volta. */
  homeId: string;
}
export const useStoreyTaking = create<{ taking: StoreyTaking | null }>(() => ({ taking: null }));

/** *Levar ao andar…*: mostra o andar escolhido e espera o clique na casa de chegada. */
export async function takeToStorey(ids: string[], storeyId: string) {
  const { state } = useApp.getState();
  const homeId = state?.battle.storeyId;
  // Quem já está lá fica onde está: o clique é de quem vai.
  const leaving = state ? allCombatants(state).filter(({ id, pos, storeyId: home }) => ids.includes(id) && (pos ? homeId : home) !== storeyId) : [];
  const leader = leaving.find(({ id }) => id === ids[0]) ?? leaving[0];
  if (!homeId || !leader || !(await viewStorey(storeyId))) return;
  setPlacing(null);
  useApp.setState({ gathering: false });
  setTool("move");
  showMobileTab("map");
  const rest = leaving.filter((combatant) => combatant !== leader).map(({ id }) => id);
  useStoreyTaking.setState({ taking: { ids: [leader.id, ...rest], leader: leader.name, storeyId, homeId } });
}

/** Desiste: ninguém sai do lugar, e a tela volta ao andar de antes. */
export async function cancelTaking() {
  const { taking } = useStoreyTaking.getState();
  useStoreyTaking.setState({ taking: null });
  if (taking) await viewStorey(taking.homeId);
}

/** Já há alguém nessa casa do andar à vista? O servidor põe quem chega na livre mais perto (B-105). */
function isTaken(id: string, at: GridPos): boolean {
  const { state } = useApp.getState();
  const arriving = state && allCombatants(state).find((combatant) => combatant.id === id);
  if (!arriving || sharesCell(arriving.size)) return false;
  const { grid } = state.battle.map;
  const occupied = new Set(occupiedCells(allCombatants(state), grid).map(({ col, row }) => `${col},${row}`));
  return geometryOf(grid)
    .footprint(at, arriving.size)
    .some(({ col, row }) => occupied.has(`${col},${row}`));
}

/** Leva todos: o primeiro à casa clicada ou, com `null`, cada um à mesma casa do mapa em que estava. */
export async function finishTaking(at: GridPos | null) {
  const { taking } = useStoreyTaking.getState();
  if (!taking) return;
  const { ids, leader, storeyId, homeId } = taking;
  const crowded = at !== null && isTaken(ids[0], at);
  if (!(await act("group:storey", { ids, storeyId, ...(at && { at }) })).ok) return;
  useStoreyTaking.setState({ taking: null });
  // Trocar de andar tira a escolha: volta para quem acabou de chegar.
  if (ids.length === 1) select(ids[0]);
  const storey = useApp.getState().state?.storeys?.list.find(({ id }) => id === storeyId)?.name;
  if (!storey) return;
  toast({
    kind: "success",
    text: [
      ids.length === 1 ? t("storeys.taken", { name: leader, storey }) : t("storeys.takenMany", { n: ids.length, storey }),
      ...(crowded ? [t("storeys.takenBeside")] : []),
    ].join(" "),
    ...(homeId !== storeyId && { action: { label: t("storeys.goBack"), onward: true, run: () => void viewStorey(homeId) } }),
  });
}
