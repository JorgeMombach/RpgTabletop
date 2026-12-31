import { Button, Text } from "@mantine/core";
import { IconCrosshair, IconMapPin, IconPlayerTrackNext } from "@tabler/icons-react";
import type { ClientState } from "@rpg/shared";
import { act } from "../actions";
import { turnLocked } from "../combatants";
import { useT } from "../i18n";
import { toast } from "../notify";
import { isMyTurn, playerNeed } from "../playerNeed";
import { setPlacing, useApp } from "../store";
import { startAiming } from "./AimButton";
import { DieIcon } from "./DieIcon";
import { useMobileTab } from "./mobileTab";

/** Faixa no topo do celular com o que falta fazer agora e o botão que faz (B-71). */
export function PlayerNeedBar({ state }: { state: ClientState }) {
  const t = useT();
  const onMap = useMobileTab(({ tab }) => tab === "map");
  // Já escolhendo a casa: quem explica é o aviso do mapa.
  const placing = useApp((app) => app.placing !== null);
  const need = playerNeed(state, onMap);
  if (!need || placing || state.pause) return null;
  const { kind, combatant } = need;
  const place = () => (turnLocked(state, "moveOnTurn") ? toast({ kind: "info", text: t("rules.moveLocked") }) : setPlacing({ ids: [combatant.id] }));
  return (
    <div className="mobile-need" role="status">
      <Text size="sm" style={{ flex: 1, minWidth: 0 }}>
        {t(kind === "initiative" ? "joinFight.init" : "joinFight.map", { name: combatant.name })}
      </Text>
      {kind === "initiative" ? (
        <Button size="compact-sm" leftSection={<DieIcon faces={20} size={16} />} onClick={() => void act("init:roll", { id: combatant.id })}>
          {t("joinFight.rollInit")}
        </Button>
      ) : (
        <Button size="compact-sm" leftSection={<IconMapPin size={14} />} onClick={place}>
          {t("selected.onMap")}
        </Button>
      )}
    </div>
  );
}

/** Na vez do jogador, atacar e passar a vez sem sair do mapa (B-71). Com a mira ligada, os botões dela tomam o lugar. */
export function MapTurnBar({ state }: { state: ClientState }) {
  const t = useT();
  const busy = useApp((app) => app.aiming || app.placing !== null);
  if (busy || state.pause || !isMyTurn(state)) return null;
  return (
    <div className="map-turn">
      <Button leftSection={<IconCrosshair size={18} />} onClick={startAiming}>
        {t("mobile.attack")}
      </Button>
      <Button variant="default" rightSection={<IconPlayerTrackNext size={16} />} onClick={() => void act("combat:pass", {})}>
        {t("turn.pass")}
      </Button>
    </div>
  );
}
