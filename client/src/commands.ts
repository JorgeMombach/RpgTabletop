import type { ClientState, Combatant, CombatantView, GridPos } from "@rpg/shared";
import { act } from "./actions";
import { confirmAction } from "./confirm";
import { allCombatants, fmtCondition, isDown, turnLocked } from "./format";
import { saveSessionFile } from "./sessionFile";
import { tourSignal } from "./tour/runTrail";
import { placeFor } from "./map/geometry";
import { gmActionBlock, groupConditionState, groupMembers, idsWithoutCondition, shouldHideGroup, type GroupBlock } from "./map/groupActions";
import { t } from "./i18n";
import { effectLabel } from "./labels";
import { toast } from "./notify";
import { unselect, useApp } from "./store";

/** Remove um mob e oferece "Desfazer" (o servidor guarda por 60 s). */
export async function removeMob(m: Pick<Combatant, "id" | "name">) {
  const res = await act("mob:remove", { id: m.id });
  if (!res.ok) return;
  unselect([m.id]);
  toast({
    kind: "info",
    text: t("mobs.removed", { name: m.name }),
    action: { label: t("common.undo"), run: () => void act("mob:restore", { id: m.id }) },
  });
}

/** Quem está no grupo agora, na ordem em que entraram; vazio sem grupo (B-86). */
export function currentMembers(): CombatantView[] {
  const { state, groupIds } = useApp.getState();
  return state && groupIds.length ? groupMembers(allCombatants(state), groupIds) : [];
}

const idsOf = (members: CombatantView[]) => members.map((member) => member.id);

/** O motivo de o grupo não poder ser ocultado nem removido, para o item apagado e para o aviso da tecla. */
export const GROUP_BLOCK_MESSAGE = {
  hide: { ally: "group.hideAlly", player: "group.hidePlayer" },
  remove: { ally: "group.removeAlly", player: "group.removePlayer" },
} as const satisfies Record<string, Record<GroupBlock, string>>;

/** Dano (negativo) ou cura do mesmo valor em todos do grupo. */
export function changeGroupHp(delta: number) {
  const members = currentMembers();
  if (members.length) void act("group:hp", { ids: idsOf(members), delta });
}

/** Desfaz o último dano ou cura em grupo (o servidor recusa inteiro se a vida de alguém mudou depois). */
export function undoGroupHp() {
  const members = currentMembers();
  if (members.length) void act("group:hpUndo", { ids: idsOf(members) });
}

/** Com todos, tira de todos; senão põe só em quem não tem, para não mexer na duração de quem já tem. */
export function toggleGroupCondition(name: string) {
  const members = currentMembers();
  if (!members.length) return;
  const on = groupConditionState(members, name) !== "all";
  const ids = on ? idsWithoutCondition(members, name) : idsOf(members);
  void act("group:condition", { ids, name, on, ...(on && { rounds: null }) });
}

/** Outra condição, escrita: com rodadas, vai para todos; sem rodadas, só para quem não tem. */
export async function addGroupCondition(name: string, rounds: number | null): Promise<boolean> {
  const members = currentMembers();
  const ids = rounds === null ? idsWithoutCondition(members, name) : idsOf(members);
  if (!ids.length) return members.length > 0;
  return (await act("group:condition", { ids, name, on: true, rounds })).ok;
}

/** Alguém visível: oculta todos; todos ocultos: revela. Bloqueado (aliado no grupo): avisa e não faz nada. */
export function toggleGroupHidden() {
  const role = useApp.getState().state?.self.role;
  const members = currentMembers();
  if (!role || !members.length) return;
  const block = gmActionBlock(role, members);
  if (block) return toast({ kind: "info", text: t(GROUP_BLOCK_MESSAGE.hide[block]) });
  void act("group:hidden", { ids: idsOf(members), hidden: shouldHideGroup(members) });
}

/** Tira o grupo inteiro do mapa, com a mesma regra da mesa de um token só. */
export function takeGroupOffMap() {
  const { state, selectedId } = useApp.getState();
  const members = currentMembers();
  if (!state || !selectedId || !members.length) return;
  if (turnLocked(state, "moveOnTurn")) return toast({ kind: "info", text: t("rules.moveLocked") });
  void act("group:move", { leaderId: selectedId, ids: idsOf(members), pos: null });
}

/** Remove o grupo (mobs e NPCs) sem perguntar, com um "Desfazer" só. */
export async function removeGroup() {
  const role = useApp.getState().state?.self.role;
  const members = currentMembers();
  if (!role || !members.length) return;
  const block = gmActionBlock(role, members);
  if (block) return toast({ kind: "info", text: t(GROUP_BLOCK_MESSAGE.remove[block]) });
  const ids = idsOf(members);
  if (!(await act("group:remove", { ids })).ok) return;
  unselect(ids);
  toast({
    kind: "info",
    text: t("group.removed", { n: ids.length }),
    action: { label: t("common.undo"), run: () => void act("group:restore", { ids }) },
  });
}

/** Salva a sessão num arquivo e diz o nome dele (painel *Sessão*, botão do topo e busca Ctrl+K). */
export async function saveAndTell(): Promise<boolean> {
  try {
    const file = await saveSessionFile();
    if (file === false) return false;
    toast({ kind: "success", text: file ? t("session.savedAs", { file }) : t("session.saved") });
    tourSignal("sessionSaved");
    return true;
  } catch (error) {
    toast({ kind: "error", text: error instanceof Error ? error.message : t("common.noServer") });
    return false;
  }
}

/** Tira de uma vez todos os mobs a 0 de vida, com um "Desfazer" só (B-84). */
export async function removeFallen() {
  const fallen = useApp.getState().state?.battle.mobs.filter(isDown) ?? [];
  const gone: string[] = [];
  for (const mob of fallen) if ((await act("mob:remove", { id: mob.id })).ok) gone.push(mob.id);
  if (gone.length === 0) return;
  unselect(gone);
  toast({
    kind: "info",
    text: t("mobs.fallenRemoved", { n: gone.length }),
    action: {
      label: t("common.undo"),
      // de trás para a frente: cada um volta ao lugar que tinha na ordem
      run: () =>
        void (async () => {
          for (const id of gone.reverse()) await act("mob:restore", { id });
        })(),
    },
  });
}

/** O que segue valendo depois da luta (B-84): condições, efeitos no mapa e invocações, para o mestre não esquecer. */
function stillActive(state: ClientState): string[] {
  const all = allCombatants(state);
  const list = (names: string[]) => (names.length > ACTIVE_SHOWN ? `${names.slice(0, ACTIVE_SHOWN).join(", ")}…` : names.join(", "));
  const conditions = all.filter((c) => c.conditions.length > 0).map((c) => `${c.name} (${c.conditions.map(fmtCondition).join(", ")})`);
  const effects = state.battle.effects.map(effectLabel);
  const summons = all.filter((c) => c.summonerId).map((c) => c.name);
  return [
    ...(conditions.length ? [t("init.endConditions", { list: list(conditions) })] : []),
    ...(effects.length ? [t("init.endEffects", { list: list(effects) })] : []),
    ...(summons.length ? [t("init.endSummons", { list: list(summons) })] : []),
  ];
}
const ACTIVE_SHOWN = 5;

/** Remove do jogo: mob ou NPC na hora (com "Desfazer"); aliado só depois de confirmar. */
export async function removeCombatant(c: Pick<Combatant, "id" | "name" | "type">) {
  if (c.type !== "ally") return void removeMob(c);
  const { state } = useApp.getState();
  const summons = state ? allCombatants(state).filter((other) => other.summonerId === c.id) : [];
  const alsoGone = summons.length > 0 ? ` ${t("selected.removeSummons", { list: summons.map((summon) => summon.name).join(", ") })}` : "";
  const ok = await confirmAction({
    title: t("selected.removeTitle", { name: c.name }),
    message: t("selected.removeMessage") + alsoGone,
    confirmLabel: t("selected.removeConfirm"),
    danger: true,
  });
  if (ok) void act("ally:remove", { id: c.id }).then((r) => r.ok && unselect([c.id]));
}

/** Encerra o combate depois de confirmar (painel Iniciativa e busca Ctrl+K). */
export async function confirmEndCombat() {
  const { state } = useApp.getState();
  const active = state ? stillActive(state) : [];
  const message = [t("init.endMessage"), ...(active.length ? [t("init.endActive"), ...active] : [])].join(" ");
  const ok = await confirmAction({ title: t("init.endTitle"), message, confirmLabel: t("init.end") });
  if (ok) void act("combat:end", {});
}

/** Zera e rola a iniciativa de novo depois de confirmar (painel Iniciativa e busca Ctrl+K). */
export async function confirmRerollAll() {
  const ok = await confirmAction({ title: t("init.rerollTitle"), message: t("init.rerollMessage"), confirmLabel: t("init.rerollConfirm") });
  if (ok) void act("init:rerollAll", { grouped: useApp.getState().initGrouped });
}

/**
 * Abre outra cena (painel Cenas e busca Ctrl+K). A iniciativa é da cena que sai: com uma ordem já rolada, pergunta
 * antes de zerar. Devolve se abriu.
 */
export async function switchScene(state: ClientState, scene: { id: string; name: string }): Promise<boolean> {
  if (state.battle.combat.order.length > 0) {
    const ok = await confirmAction({
      title: t("scenes.switchTitle", { name: scene.name }),
      message: t("scenes.switchMessage"),
      confirmLabel: t("scenes.open"),
    });
    if (!ok) return false;
  }
  const opened = (await act("scene:switch", { id: scene.id })).ok;
  // Levar o grupo: depois de abrir, o mestre clica no mapa onde os aliados chegam.
  if (opened && useApp.getState().bringParty && state.allies.length > 0) useApp.setState({ gathering: true, placing: null, tool: "move" });
  return opened;
}

/** Quanto esperar o estado com os recém-chegados antes de desistir de pô-los no mapa. */
const PLACE_WAIT_MS = 3000;

/**
 * Põe no mapa, na casa `cell` e em volta dela, quem acabou de entrar (o *Pôr mob aqui* do menu do chão). A resposta da
 * ação chega antes do estado novo: espera os ids aparecerem no estado e então move um por um, sem empilhar.
 */
export function placeNewAt(ids: string[], cell: GridPos) {
  const arrived = (state: ClientState) => {
    const present = new Set(allCombatants(state).map((c) => c.id));
    return ids.every((id) => present.has(id));
  };
  const place = (state: ClientState) => {
    let all = allCombatants(state);
    for (const id of ids) {
      const combatant = all.find((c) => c.id === id);
      if (!combatant) continue;
      const pos = placeFor(combatant, cell, all, state.battle.map.grid);
      all = all.map((c) => (c.id === id ? { ...c, pos } : c));
      void act("token:move", { id, pos });
    }
  };
  const current = useApp.getState().state;
  if (current && arrived(current)) return place(current);
  const stop = useApp.subscribe((store) => {
    if (!store.state || !arrived(store.state)) return;
    stop();
    window.clearTimeout(timer);
    place(store.state);
  });
  const timer = window.setTimeout(stop, PLACE_WAIT_MS);
}
