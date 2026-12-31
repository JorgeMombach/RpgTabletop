import { ActionIcon, Badge, Group, Indicator, Menu, Text, UnstyledButton } from "@mantine/core";
import { IconDeviceDesktop, IconDice5, IconInfoCircle, IconLogout, IconMap, IconMenu2, IconSchool, IconSwords, IconUser, IconWorld } from "@tabler/icons-react";
import type { ClientState } from "@rpg/shared";
import { useEffect, useState, type ReactNode } from "react";
import { BattleMap } from "../map/BattleMap";
import { useT, type MessageKey } from "../i18n";
import { setLayoutChoice } from "../layout";
import { leave } from "../session";
import { select, useApp } from "../store";
import { Logo } from "./Logo";
import { DiceOverlay } from "./DiceOverlay";
import { HandoutButton, HandoutModal } from "./Handout";
import { JournalButton, JournalWindow } from "./JournalWindow";
import { WorldMapWindow } from "./WorldMapWindow";
import { SpellCatalogWindow } from "./SpellCatalogWindow";
import { ItemCatalogWindow } from "./ItemCatalogWindow";
import { SheetImportModal } from "./SheetImportModal";
import { AboutModal } from "./About";
import { Memo } from "./shellParts";
import { MapTurnBar, PlayerNeedBar } from "./MobileNext";
import { SoundSync } from "./SoundSync";
import { TurnClockChime } from "./TurnClock";
import { PaletteButton, PaletteShortcut } from "../palette/CommandPalette";
import { SettingsButton } from "./Settings";
import { TourList, TourOffer } from "../tour/TourLayer";
import { openTourList, trailsFor } from "../tour/runTrail";
import { openWorldMap } from "./worldMapStore";
import { showMobileTab, useMobileTab, type MobileTab } from "./mobileTab";

type Tab = MobileTab;

const TABS: { id: Tab; label: MessageKey; icon: typeof IconMap }[] = [
  { id: "map", label: "mobile.tab.map", icon: IconMap },
  { id: "sheet", label: "mobile.tab.sheet", icon: IconUser },
  { id: "dice", label: "mobile.tab.dice", icon: IconDice5 },
  { id: "combat", label: "mobile.tab.combat", icon: IconSwords },
];

/**
 * Tela de celular e tablet do jogador (E23): topo compacto, uma aba por vez e a barra de abas embaixo,
 * no alcance do polegar. O mapa fica sempre montado (só escondido, sem animar) para não perder zoom e posição.
 * O mestre continua no layout de computador.
 */
export function MobileShell({ state }: { state: ClientState }) {
  const t = useT();
  const connected = useApp((s) => s.connected);
  const selectedId = useApp((s) => s.selectedId);
  const tab = useMobileTab((mobileTab) => mobileTab.tab);
  const [about, setAbout] = useState(false);
  const me = state.self.id;
  const { combat, rolls } = state.battle;
  const currentId = combat.active ? combat.order[combat.turnIndex] : null;
  const current = state.allies.find((a) => a.id === currentId);
  const myTurn = !!current && current.ownerId === me;
  const requested = !!rolls.request && rolls.request.playerIds.includes(me) && !rolls.request.done.includes(me);
  const mine = state.allies.find((a) => a.ownerId === me && !a.summonerId);

  const open = showMobileTab;

  // Algo esperando um toque no mapa (personagem ou conjurado): vai para a aba Mapa.
  const placing = useApp((s) => s.placing);
  useEffect(() => {
    if (placing) open("map");
  }, [placing]);

  // Ficha sem ninguém escolhido: abre o próprio personagem.
  useEffect(() => {
    if (tab === "sheet" && !selectedId && mine) select(mine.id);
  }, [tab, selectedId, mine?.id]);

  const dots: Partial<Record<Tab, boolean>> = { dice: myTurn || requested, combat: myTurn };

  return (
    <div className="mobile-shell">
      <div className="mobile-head">
        <Group component="header" className="mobile-top" justify="space-between" wrap="nowrap" gap="xs" px="sm">
          <Logo size={22} />
          {myTurn ? (
            <Text size="sm" fw={700} c="bronze.4" className="turn-status">
              {t("top.yourTurn")}
            </Text>
          ) : !combat.active && state.clock.shown ? (
            <Memo.TurnStatus state={state} />
          ) : (
            <Text fw={700} ff="heading" c="bronze.4" fz={15} truncate className="turn-status">
              Jamal's Tabletop
            </Text>
          )}
          {!connected && (
            <Badge color="yellow" variant="light" size="sm">
              {t("top.reconnecting")}
            </Badge>
          )}
          <PaletteButton />
          <HandoutButton compact />
          <JournalButton />
          <SettingsButton state={state} />
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <ActionIcon variant="subtle" color="gray" size="lg" aria-label={t("mobile.menu")}>
                <IconMenu2 size={18} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>
                {state.self.name} · {t("common.player")}
              </Menu.Label>
              {state.worlds.length > 0 && (
                <Menu.Item leftSection={<IconWorld size={14} />} onClick={openWorldMap}>
                  {t("worldMap.title")}
                </Menu.Item>
              )}
              {trailsFor("player").length > 0 && (
                <Menu.Item leftSection={<IconSchool size={14} />} onClick={() => openTourList()}>
                  {t("tour.title")}
                </Menu.Item>
              )}
              <Menu.Item leftSection={<IconDeviceDesktop size={14} />} onClick={() => setLayoutChoice("desktop")}>
                {t("mobile.desktopLayout")}
              </Menu.Item>
              <Menu.Divider />
              <Menu.Item leftSection={<IconInfoCircle size={14} />} onClick={() => setAbout(true)}>
                {t("about.title")}
              </Menu.Item>
              <Menu.Item leftSection={<IconLogout size={14} />} onClick={leave}>
                {t("top.leave")}
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
        {/* De quem é a vez, numa linha própria: no topo, os ícones cortavam o nome (B-84). */}
        {combat.active && !myTurn && (
          <div className="mobile-turn">
            <Memo.TurnStatus state={state} />
          </div>
        )}
        <PlayerNeedBar state={state} />
      </div>

      <main className="mobile-content">
        <div className={`mobile-map ${tab === "map" ? "" : "hidden"}`} data-tour="map">
          <BattleMap state={state} compact offscreen={tab !== "map"} />
          {tab === "map" && <MapTurnBar state={state} />}
          <TourOffer gm={false} />
        </div>
        {tab === "sheet" && (
          <Pane>
            {/* Sem ninguém escolhido (ainda sem personagem), o painel vazio só ocuparia a tela. */}
            {selectedId && <Memo.SelectedPanel state={state} />}
            <Memo.AlliesPanel state={state} />
          </Pane>
        )}
        {tab === "dice" && (
          <Pane>
            <Memo.DicePanel state={state} inline />
          </Pane>
        )}
        {tab === "combat" && (
          <Pane>
            <Memo.InitiativePanel state={state} />
            <Memo.EffectsPanel state={state} />
            <Memo.PlayersPanel state={state} />
          </Pane>
        )}
        {/* Dados 3D por cima de qualquer aba: rolar na aba Dados também mostra a rolagem. */}
        <DiceOverlay />
      </main>

      <nav className="mobile-tabs" aria-label={t("mobile.sections")}>
        {TABS.map(({ id, label, icon: Icon }) => (
          <UnstyledButton
            key={id}
            className={`mobile-tab ${tab === id ? "active" : ""}`}
            onClick={() => open(id)}
            aria-current={tab === id ? "page" : undefined}
          >
            <Indicator disabled={!dots[id] || tab === id} color="bronze" size={8} offset={2} processing>
              <Icon size={22} stroke={1.6} />
            </Indicator>
            <Text size="xs" fw={tab === id ? 700 : 500}>
              {t(label)}
            </Text>
          </UnstyledButton>
        ))}
      </nav>

      <SoundSync sound={state.sound} />
      <TurnClockChime />
      <AboutModal opened={about} onClose={() => setAbout(false)} />
      <SheetImportModal gm={false} />
      <TourList gm={false} />
      <HandoutModal />
      <JournalWindow fullScreen />
      <WorldMapWindow fullScreen />
      <SpellCatalogWindow fullScreen />
      <ItemCatalogWindow fullScreen />
      <PaletteShortcut />
    </div>
  );
}

function Pane({ children }: { children: ReactNode }) {
  return (
    <div className="mobile-pane" data-mobile-pane>
      {children}
    </div>
  );
}
