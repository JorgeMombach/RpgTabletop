import type { ClientState } from "@rpg/shared";
import { switchScene } from "../commands";
import { t } from "../i18n";
import { toast } from "../notify";
import { useMapBridge } from "../palette/mapBridge";
import { useApp } from "../store";

/** Quanto esperar a cena nova chegar antes de desistir de enquadrar. */
const FIT_WAIT_MS = 5000;

/**
 * Enquadra a cena nova quando ela chega do servidor (a troca responde antes do estado novo). Dois quadros depois,
 * para o mapa já estar com a moldura nova.
 */
export function fitWhenOpened(sceneId: string) {
  const fitSoon = () => requestAnimationFrame(() => requestAnimationFrame(() => useMapBridge.getState().bridge?.fit()));
  if (useApp.getState().state?.sceneId === sceneId) return fitSoon();
  const stop = useApp.subscribe((app) => {
    if (app.state?.sceneId !== sceneId) return;
    stop();
    clearTimeout(timer);
    fitSoon();
  });
  const timer = setTimeout(stop, FIT_WAIT_MS);
}

/** Vai para a cena que um gerador acabou de criar (*Gerar cena*, *Gerar mundo*); em combate, só avisa que ela existe. */
export async function openCreatedScene(state: ClientState, scene: { id: string; name: string }) {
  if (state.battle.combat.active) toast({ kind: "info", text: t("sceneGen.createdInCombat", { name: scene.name }) });
  else if (await switchScene(state, scene)) fitWhenOpened(scene.id);
}
