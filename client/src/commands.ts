import type { ClientState, Combatant } from "@rpg/shared";
import { act } from "./actions";
import { confirmAction } from "./confirm";
import { t } from "./i18n";
import { toast } from "./notify";
import { select, useApp } from "./store";

/** Remove um mob e oferece "Desfazer" (o servidor guarda por 60 s). */
export async function removeMob(m: Pick<Combatant, "id" | "name">) {
  const res = await act("mob:remove", { id: m.id });
  if (!res.ok) return;
  if (useApp.getState().selectedId === m.id) select(null);
  toast({
    kind: "info",
    text: t("mobs.removed", { name: m.name }),
    action: { label: t("common.undo"), run: () => void act("mob:restore", { id: m.id }) },
  });
}

/** Remove do jogo: mob ou NPC na hora (com "Desfazer"); aliado só depois de confirmar. */
export async function removeCombatant(c: Pick<Combatant, "id" | "name" | "type">) {
  if (c.type !== "ally") return void removeMob(c);
  const ok = await confirmAction({ title: t("selected.removeTitle", { name: c.name }), message: t("selected.removeMessage"), confirmLabel: t("selected.removeConfirm"), danger: true });
  if (ok) void act("ally:remove", { id: c.id }).then((r) => r.ok && select(null));
}

/** Encerra o combate depois de confirmar (painel Iniciativa e busca Ctrl+K). */
export async function confirmEndCombat() {
  const ok = await confirmAction({ title: t("init.endTitle"), message: t("init.endMessage"), confirmLabel: t("init.end") });
  if (ok) void act("combat:end", {});
}

/** Zera e rola a iniciativa de novo depois de confirmar (painel Iniciativa e busca Ctrl+K). */
export async function confirmRerollAll(grouped: boolean) {
  const ok = await confirmAction({ title: t("init.rerollTitle"), message: t("init.rerollMessage"), confirmLabel: t("init.rerollConfirm") });
  if (ok) void act("init:rerollAll", { grouped });
}

/**
 * Abre outra cena (painel Cenas e busca Ctrl+K). A iniciativa é da cena que sai: com uma ordem já rolada, pergunta
 * antes de zerar. Devolve se abriu.
 */
export async function switchScene(state: ClientState, scene: { id: string; name: string }): Promise<boolean> {
  if (state.battle.combat.order.length > 0) {
    const ok = await confirmAction({ title: t("scenes.switchTitle", { name: scene.name }), message: t("scenes.switchMessage"), confirmLabel: t("scenes.open") });
    if (!ok) return false;
  }
  return (await act("scene:switch", { id: scene.id })).ok;
}
