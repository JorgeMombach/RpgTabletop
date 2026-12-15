import { Indicator, SegmentedControl, Stack, Tabs, Text, Tooltip } from "@mantine/core";
import { IconCloud, IconMap2, IconSkull, IconSwords, IconUsers } from "@tabler/icons-react";
import type { ClientState, Combatant } from "@rpg/shared";
import { memo, useEffect, useRef } from "react";
import { create } from "zustand";
import { SetupCard } from "./SetupCard";
import { flashPanel } from "./Panel";
import { useT, type MessageKey } from "../i18n";
import { setTool, useApp } from "../store";
import { AlliesPanel } from "./AlliesPanel";
import { BuildPanel, isBuildTool } from "./BuildPanel";
import { BestiaryPanel } from "./BestiaryPanel";
import { EffectsPanel } from "./EffectsPanel";
import { HandoutPanel } from "./Handout";
import { InitiativePanel } from "./InitiativePanel";
import { InvitePanel } from "./InvitePanel";
import { MapPanel } from "./MapPanel";
import { MobsPanel, NpcsPanel } from "./MobsPanel";
import { PlayersPanel } from "./PlayersPanel";
import { ScenesPanel } from "./ScenesPanel";
import { SessionPanel } from "./SessionPanel";
import { SoundPanel } from "./SoundPanel";
import { TablesPanel } from "./TablesPanel";
import { JournalPanel } from "./JournalPanel";
import { ClockPanel } from "./ClockPanel";
import { WeatherPanel } from "./WeatherPanel";
import { GM_MODES, GM_TABS, MODE_TABS, panelHome, type GmMode, type GmTab } from "./gmLayout";

const TAB_INFO: Record<GmTab, { label: MessageKey; icon: typeof IconSwords }> = {
  combat: { label: "gmTabs.combat", icon: IconSwords },
  scene: { label: "gmTabs.scene", icon: IconCloud },
  maps: { label: "gmTabs.maps", icon: IconMap2 },
  bestiary: { label: "bestiary.title", icon: IconSkull },
  table: { label: "gmTabs.table", icon: IconUsers },
};

const MODE_KEY = "rpg.gmMode";
const TABS_KEY = "rpg.gmTabs";

interface GmView {
  mode: GmMode;
  /** Aba aberta em cada modo: voltar a um modo volta à aba de antes. */
  tabs: Record<GmMode, GmTab>;
  /** A vez mudou com o mestre fora da aba Combate: um ponto avisa (na aba, ou no *Jogar* do seletor). */
  turnDot: boolean;
}

function readView(): GmView {
  const tabs: Record<GmMode, GmTab> = { play: MODE_TABS.play[0] ?? "combat", prepare: MODE_TABS.prepare[0] ?? "maps" };
  let mode: GmMode = "play";
  try {
    const storedMode = localStorage.getItem(MODE_KEY);
    mode = GM_MODES.find((m) => m === storedMode) ?? "play";
    const storedTabs: unknown = JSON.parse(localStorage.getItem(TABS_KEY) ?? "{}");
    if (storedTabs && typeof storedTabs === "object") {
      for (const m of GM_MODES) {
        const value: unknown = Reflect.get(storedTabs, m);
        const tab = GM_TABS.find((candidate) => candidate === value);
        if (tab && MODE_TABS[m].includes(tab)) tabs[m] = tab;
      }
    }
  } catch {
    // sem armazenamento ou valor quebrado: o padrão
  }
  return { mode, tabs, turnDot: false };
}

/**
 * Modo e aba do mestre (B-32): *Jogar* (Combate, Cena) e *Preparar* (Cenas e mapa, Bestiário, Mesa). Fora do componente:
 * o seletor do topo, a busca Ctrl+K e o cartão *Preparar a mesa* mudam daqui. Guardado neste navegador; para os
 * jogadores nada muda.
 */
const useGmView = create<GmView>(() => readView());

function saveView({ mode, tabs }: GmView) {
  try {
    localStorage.setItem(MODE_KEY, mode);
    localStorage.setItem(TABS_KEY, JSON.stringify(tabs));
  } catch {
    // sem armazenamento: vale só nesta aba
  }
}

/** Troca o modo e/ou a aba. Construir mora no *Preparar*: saindo de *Cenas e mapa*, a ferramenta volta a Mover. */
function showGm(mode: GmMode, tab: GmTab = useGmView.getState().tabs[mode]) {
  const view = useGmView.getState();
  const next: GmView = { mode, tabs: { ...view.tabs, [mode]: tab }, turnDot: view.turnDot && !(mode === "play" && tab === "combat") };
  useGmView.setState(next);
  saveView(next);
  if (!(mode === "prepare" && tab === "maps") && isBuildTool(useApp.getState().tool)) setTool("move");
}

export function setGmMode(mode: GmMode) {
  showGm(mode);
}

export const useGmMode = () => useGmView((view) => view.mode);
export const currentGmMode = () => useGmView.getState().mode;

/** Leva ao painel (`anchor` do Panel): troca o modo e a aba onde ele mora, e faz ele piscar. */
export function openGmPanel(anchor: string) {
  const home = panelHome(anchor, useGmView.getState().mode);
  if (home) showGm(home.mode, home.tab);
  // Espera a aba nova aparecer.
  window.setTimeout(() => flashPanel(anchor), home ? 60 : 0);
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
        aria-label={t("gmMode.label")}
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
  BuildPanel: memo(BuildPanel),
  ClockPanel: memo(ClockPanel),
  WeatherPanel: memo(WeatherPanel, readsOnly((s) => [s.battle.weather, s.sound.ambient, s.rules, s.allies])),
  SoundPanel: memo(SoundPanel, readsOnly((s) => [s.sound, s.soundLibrary])),
  ScenesPanel: memo(ScenesPanel, readsOnly((s) => [s.scenes, s.sceneId, s.allies.length, s.battle.combat.active, s.battle.combat.order.length])),
  HandoutPanel: memo(HandoutPanel),
  BestiaryPanel: memo(BestiaryPanel),
  TablesPanel: memo(TablesPanel),
  JournalPanel: memo(JournalPanel),
  PlayersPanel: memo(PlayersPanel, readsOnly((s) => [s.players, s.maxPlayers, s.self])),
  SessionPanel: memo(SessionPanel),
  InvitePanel: memo(InvitePanel),
};

export function GmTabs({ state }: { state: ClientState }) {
  const t = useT();
  const mode = useGmMode();
  const tab = useGmView((view) => view.tabs[view.mode]);
  const turnDot = useGmView((view) => view.turnDot);
  const { combat } = state.battle;

  // Ferramenta de construção escolhida (atalho, busca) fora de *Cenas e mapa*: vai para lá, onde estão as opções dela.
  const tool = useApp((s) => s.tool);
  useEffect(() => {
    const view = useGmView.getState();
    if (isBuildTool(tool) && !(view.mode === "prepare" && view.tabs.prepare === "maps")) openGmPanel("build");
  }, [tool]);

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
            <MobsPanel mobs={state.battle.mobs as Combatant[]} templates={state.templates} />
            <NpcsPanel npcs={state.battle.npcs as Combatant[]} />
            <AlliesPanel state={state} />
            <EffectsPanel state={state} />
          </Tabs.Panel>
          <Tabs.Panel value="scene" className="gm-tabs-panel">
            <Panels.ClockPanel clock={state.clock} />
            <Panels.WeatherPanel state={state} />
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
            <Panels.BuildPanel />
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
