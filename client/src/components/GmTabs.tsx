import { Button, Indicator, SegmentedControl, Stack, Tabs, Text, Tooltip } from "@mantine/core";
import { IconCloud, IconMap2, IconSkull, IconSwords, IconUsers } from "@tabler/icons-react";
import type { ClientState, Combatant } from "@rpg/shared";
import { memo, useEffect, useRef, type MouseEvent } from "react";
import { SetupCard } from "./SetupCard";
import { useT, type MessageKey } from "../i18n";
import { AlliesPanel } from "./AlliesPanel";
import { BestiaryPanel } from "./BestiaryPanel";
import { EffectsPanel } from "./EffectsPanel";
import { HandoutPanel } from "./Handout";
import { InitiativePanel } from "./InitiativePanel";
import { InvitePanel } from "./InvitePanel";
import { MapPanel } from "./MapPanel";
import { MobsPanel, NpcsPanel } from "./MobsPanel";
import { PlayersPanel } from "./PlayersPanel";
import { KitsPanel } from "./KitsPanel";
import { ScenesPanel } from "./ScenesPanel";
import { SessionPanel } from "./SessionPanel";
import { SoundPanel } from "./SoundPanel";
import { TablesPanel } from "./TablesPanel";
import { JournalPanel } from "./JournalPanel";
import { ClockPanel } from "./ClockPanel";
import { GM_TABS, MODE_TABS, type GmTab } from "./gmLayout";
import { openGmPanel, setGmMode, showGm, useGmMode, useGmView } from "./gmMode";

const TAB_INFO: Record<GmTab, { label: MessageKey; icon: typeof IconSwords }> = {
  combat: { label: "gmTabs.combat", icon: IconSwords },
  scene: { label: "gmTabs.scene", icon: IconCloud },
  maps: { label: "gmTabs.maps", icon: IconMap2 },
  bestiary: { label: "bestiary.title", icon: IconSkull },
  table: { label: "gmTabs.table", icon: IconUsers },
};

/**
 * Clique do mouse no seletor: solta o foco do rádio, que senão segura as teclas do mapa (G, Esc, WASD).
 * As setas do teclado também disparam `click`, mas com `detail` 0: nelas o foco fica, para seguir trocando.
 */
function releaseMouseFocus(event: MouseEvent<HTMLDivElement>) {
  if (event.detail > 0 && event.target instanceof HTMLInputElement) event.target.blur();
}

/** Seletor *Preparar* | *Jogar* da barra do topo (só o mestre). */
export function GmModeSwitch() {
  const t = useT();
  const mode = useGmMode();
  const turnDot = useGmView((view) => view.turnDot);
  return (
    <Tooltip label={t("gmMode.tip")}>
      <SegmentedControl
        size="xs"
        value={mode}
        onChange={(value) => setGmMode(value === "prepare" ? "prepare" : "play")}
        onClick={releaseMouseFocus}
        aria-label={t("gmMode.label")}
        data-tour="gm-mode"
        data={[
          { value: "prepare", label: t("gmMode.prepare") },
          {
            value: "play",
            label: (
              <Indicator disabled={!turnDot || mode === "play"} size={7} offset={-4} color="bronze" processing>
                {t("gmMode.play")}
              </Indicator>
            ),
          },
        ]}
      />
    </Tooltip>
  );
}

/**
 * Painel que recebe o estado inteiro mas lê só alguns campos: redesenha só quando eles mudam. O `shareEqual`
 * mantém o que não mudou como o mesmo objeto, então comparar por identidade basta.
 */
function readsOnly(pick: (s: ClientState) => unknown[]) {
  return (a: { state: ClientState }, b: { state: ClientState }) => {
    const before = pick(a.state);
    const after = pick(b.state);
    return before.length === after.length && before.every((v, i) => v === after[i]);
  };
}

/**
 * As abas ficam montadas mesmo escondidas (Mantine): sem isto, mover um token redesenhava as quatro, inclusive o
 * catálogo SRD inteiro e o diário (medido em 2026-11-11: ~100 ms no mestre a cada movimento, no build de produção).
 */
const Panels = {
  MapPanel: memo(MapPanel),
  ClockPanel: memo(ClockPanel),
  SoundPanel: memo(
    SoundPanel,
    readsOnly((s) => [s.sound, s.soundLibrary]),
  ),
  ScenesPanel: memo(
    ScenesPanel,
    readsOnly((s) => [s.scenes, s.sceneId, s.allies.length, s.battle.combat.active, s.battle.combat.order.length]),
  ),
  KitsPanel: memo(KitsPanel),
  HandoutPanel: memo(HandoutPanel),
  BestiaryPanel: memo(BestiaryPanel),
  TablesPanel: memo(TablesPanel),
  JournalPanel: memo(JournalPanel),
  PlayersPanel: memo(
    PlayersPanel,
    readsOnly((s) => [s.players, s.maxPlayers, s.self, s.host, s.allies, s.screens]),
  ),
  SessionPanel: memo(SessionPanel),
  InvitePanel: memo(InvitePanel),
  // B-70: na aba Combate, curar um aliado não redesenha as listas de inimigos e NPCs (e vice-versa).
  MobsPanel: memo(MobsPanel),
  NpcsPanel: memo(NpcsPanel),
};

export function GmTabs({ state }: { state: ClientState }) {
  const t = useT();
  const mode = useGmMode();
  const tab = useGmView((view) => view.tabs[view.mode]);
  const turnDot = useGmView((view) => view.turnDot);
  const { combat } = state.battle;

  // Vez nova com o mestre fora da aba Combate: avisa com o ponto (some ao abrir Combate).
  const lastTurn = useRef(combat.turn);
  useEffect(() => {
    if (combat.turn === lastTurn.current) return;
    lastTurn.current = combat.turn;
    const view = useGmView.getState();
    if (combat.active && !(view.mode === "play" && view.tabs.play === "combat")) useGmView.setState({ turnDot: true });
  }, [combat.turn, combat.active]);

  return (
    <Tabs
      key={mode}
      value={tab}
      onChange={(value) => {
        const next = GM_TABS.find((candidate) => candidate === value);
        if (next) showGm(mode, next);
      }}
      className="gm-tabs"
    >
      <Tabs.List grow className="gm-tabs-list" style={{ flexWrap: "nowrap" }}>
        {MODE_TABS[mode].map((id) => {
          const { label, icon: Icon } = TAB_INFO[id];
          return (
            // Ícone em cima do nome: as abas cabem numa linha mesmo com a coluna na largura mínima.
            <Tabs.Tab key={id} value={id} px={2} py={6}>
              <Indicator disabled={!(id === "combat" && turnDot)} size={7} offset={2} color="bronze" processing>
                <Stack gap={2} align="center">
                  <Icon size={16} />
                  <Text size="xs" lh={1}>
                    {t(label)}
                  </Text>
                </Stack>
              </Indicator>
            </Tabs.Tab>
          );
        })}
      </Tabs.List>

      {mode === "play" ? (
        <>
          <Tabs.Panel value="combat" className="gm-tabs-panel">
            <SetupCard state={state} />
            <InitiativePanel state={state} />
            <Panels.MobsPanel mobs={state.battle.mobs as Combatant[]} templates={state.templates} />
            <Panels.NpcsPanel npcs={state.battle.npcs as Combatant[]} />
            <AlliesPanel state={state} />
            <EffectsPanel state={state} />
          </Tabs.Panel>
          <Tabs.Panel value="scene" className="gm-tabs-panel">
            {/* Procuravam aqui como trocar de mapa no meio do jogo (B-84): leva ao painel, que fica em Preparar. */}
            <Button variant="default" leftSection={<IconMap2 size={14} />} style={{ flex: "none" }} onClick={() => openGmPanel("scenes")}>
              {t("scenes.goTo")}
            </Button>
            <Panels.ClockPanel clock={state.clock} />
            <Panels.SoundPanel state={state} />
            <Panels.HandoutPanel />
            <Panels.TablesPanel tables={state.tables} />
            <Panels.PlayersPanel state={state} />
          </Tabs.Panel>
        </>
      ) : (
        <>
          <Tabs.Panel value="maps" className="gm-tabs-panel">
            <Panels.ScenesPanel state={state} />
            <Panels.KitsPanel kits={state.kits} grid={state.battle.map.grid ?? "square"} />
            <Panels.MapPanel map={state.battle.map} />
          </Tabs.Panel>
          <Tabs.Panel value="bestiary" className="gm-tabs-panel">
            <Panels.BestiaryPanel templates={state.templates} />
          </Tabs.Panel>
          <Tabs.Panel value="table" className="gm-tabs-panel">
            <Panels.TablesPanel tables={state.tables} />
            <Panels.JournalPanel />
            <Panels.SessionPanel />
            {state.host && <Panels.InvitePanel host={state.host} />}
          </Tabs.Panel>
        </>
      )}
    </Tabs>
  );
}
