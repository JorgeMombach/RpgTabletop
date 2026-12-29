// O que a linha da magia faz além de rolar (B-90): abrir a ferramenta Área no tamanho dela e lembrar a concentração.
import { CONCENTRATION, isConcentration, type Combatant, type SpellArea } from "@rpg/shared";
import { act } from "./actions";
import { showMobileTab } from "./components/mobileTab";
import { t } from "./i18n";
import { isMobileLayoutNow } from "./layout";
import { toast } from "./notify";
import { select, setTool, useApp } from "./store";
import { sheetForms } from "./unsavedForms";
import { leaveForms } from "./useUnsaved";

/**
 * Ferramenta Área com a forma e o tamanho da magia, saindo de quem conjura. O mapa precisa ficar à vista: fecha a ficha
 * (com algo não salvo, pergunta antes) e, no celular, vai para ele.
 */
export async function aimSpellArea(caster: Combatant, area: SpellArea, spellName: string) {
  if (useApp.getState().sheetId !== null && !(await leaveForms(sheetForms))) return;
  select(caster.id);
  // a mira de alvos, ligada, tomaria o clique que põe a área
  useApp.setState({ sheetId: null, aiming: false, areaKind: area.kind, areaFeet: area.feet });
  setTool("area");
  useApp.setState({ areaSpell: spellName });
  if (isMobileLayoutNow(useApp.getState().state?.self.role === "gm")) showMobileTab("map");
}

export const isConcentrating = (combatant: Combatant) => combatant.conditions.some((condition) => isConcentration(condition.name));

/**
 * Põe a condição em quem conjura. Já concentrado, só avisa: tirar a condição encerra os efeitos presos a ela no mapa, e
 * isso é decisão de quem joga (ADR-06), no × da condição.
 */
export async function concentrate(caster: Combatant, spellName: string) {
  if (isConcentrating(caster)) {
    toast({ kind: "info", text: t("spells.alreadyConcentrating", { name: caster.name }) });
    return;
  }
  const res = await act("condition:add", { id: caster.id, name: CONCENTRATION, rounds: null });
  if (res.ok) toast({ kind: "success", text: t("spells.concentrating", { name: caster.name, spell: spellName }) });
}
