import type { GridPos } from "@rpg/shared";
import { act } from "../actions";
import { t } from "../i18n";
import { toast } from "../notify";
import { useApp } from "../store";
import { storeyAway } from "./storeys/storeyList";

/**
 * Leva o grupo para esta casa. Quem está em outro andar (B-88) fica lá: o mestre lê quantos são e pode trazê-los também.
 * Devolve se deu certo.
 */
export async function gatherParty(at: GridPos): Promise<boolean> {
  const { state } = useApp.getState();
  const away = state ? state.allies.filter((ally) => storeyAway(state, ally) !== undefined).map(({ id }) => id) : [];
  const { ok } = await act("allies:gather", { at });
  const storeyId = state?.battle.storeyId;
  if (ok && storeyId && away.length > 0) {
    const bring = async () => {
      if ((await act("group:storey", { ids: away, storeyId })).ok) await act("allies:gather", { at });
    };
    toast({
      kind: "info",
      text: away.length === 1 ? t("gather.awayOne") : t("gather.away", { n: away.length }),
      action: { label: t("gather.bring"), onward: true, run: () => void bring() },
    });
  }
  return ok;
}
