import type { ClientState } from "@rpg/shared";
import { switchScene } from "../commands";
import { t } from "../i18n";
import { toast } from "../notify";
import { useMapBridge } from "../palette/mapBridge";
import { useApp } from "../store";

/** Quanto esperar a cena nova chegar antes de desistir de enquadrar. */
const FIT_WAIT_MS = 5000;
/** Tempo do aviso de cena criada: dá para ler e clicar em *Abrir*. */
const CREATED_TOAST_MS = 10_000;

/**
 * Enquadra a cena nova quando ela chega do servidor (a troca responde antes do estado novo). Dois quadros depois,
 * para o mapa já estar com a moldura nova.
 */
export const fitWhenOpened = (sceneId: string) => fitWhen((app) => app.state?.sceneId === sceneId);

/** Enquadra o mapa assim que o estado que chegou passar em `arrived` (na hora, se já passa). */
export function fitWhen(arrived: (app: ReturnType<typeof useApp.getState>) => boolean) {
  const fitSoon = () => requestAnimationFrame(() => requestAnimationFrame(() => useMapBridge.getState().bridge?.fit()));
  if (arrived(useApp.getState())) return fitSoon();
  const stop = useApp.subscribe((app) => {
    if (!arrived(app)) return;
    stop();
    clearTimeout(timer);
    fitSoon();
  });
  const timer = setTimeout(stop, FIT_WAIT_MS);
}

/** Cena criada sem abrir: avisa que ela está pronta, com o atalho para abrir (em combate, só avisa). */
export function tellCreatedScene(scene: { id: string; name: string }) {
  if (useApp.getState().state?.battle.combat.active) {
    toast({ kind: "info", text: t("sceneGen.createdInCombat", { name: scene.name }) });
    return;
  }
  const open = () => {
    const { state } = useApp.getState();
    if (state) void openCreatedScene(state, scene);
  };
  toast({ kind: "success", text: t("sceneGen.created", { name: scene.name }), action: { label: t("scenes.open"), run: open, onward: true } }, CREATED_TOAST_MS);
}

/** Vai para a cena que um gerador acabou de criar (*Gerar cena*); em combate, só avisa que ela existe. */
export async function openCreatedScene(state: ClientState, scene: { id: string; name: string }) {
  if (state.battle.combat.active) toast({ kind: "info", text: t("sceneGen.createdInCombat", { name: scene.name }) });
  else if (await switchScene(state, scene)) fitWhenOpened(scene.id);
}
