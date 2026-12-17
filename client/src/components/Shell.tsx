import { Badge, Button, Group, Menu, Text, Tooltip, UnstyledButton } from "@mantine/core";
import { IconChevronDown, IconDeviceMobile, IconInfoCircle, IconLogout } from "@tabler/icons-react";
import { groupName, panelPropsIgnoring, type ClientState } from "@rpg/shared";
import { memo, useCallback, useState } from "react";
import { BattleMap } from "../map/BattleMap";
import { currentGroup } from "../format";
import { setLayoutChoice, useMobileLayout, useSmallScreen } from "../layout";
import { leave } from "../session";
import { useT } from "../i18n";
import { useApp } from "../store";
import { AlliesPanel } from "./AlliesPanel";
import { CloseGuard } from "./CloseGuard";
import { Logo } from "./Logo";
import { ColumnResizer, LAYOUT, useColumnWidths } from "./ColumnResizer";
import { DiceOverlay } from "./DiceOverlay";
import { DicePanel } from "./DicePanel";
import { FloatingLog } from "./FloatingLog";
import { EffectsPanel } from "./EffectsPanel";
import { GmModeSwitch, GmTabs } from "./GmTabs";
import { HandoutButton, HandoutModal } from "./Handout";
import { JournalButton, JournalWindow } from "./JournalWindow";
import { SheetImportModal } from "./SheetImportModal";
import { InitiativePanel } from "./InitiativePanel";
import { Shortcuts, ShortcutsButton } from "./Shortcuts";
import { PaletteButton, PaletteShortcut } from "../palette/CommandPalette";
import { AboutLink, AboutModal } from "./About";
import { MobileShell } from "./MobileShell";
import { PlayersPanel } from "./PlayersPanel";
import { SoundSync } from "./SoundSync";
import { SettingsButton } from "./Settings";
import { TourButton, TourLayer, TourOffer } from "../tour/TourLayer";
import { JoinFightBanner } from "./JoinFightBanner";
import { SelectedPanel } from "./SelectedPanel";
import { SheetModal } from "./SheetModal";
import { clockTime } from "./ClockPanel";

/** "Round 2 · vez de Thorin", visível para todos na barra do topo. */
export function TurnStatus({ state }: { state: ClientState }) {
  const t = useT();
  const { combat } = state.battle;
  // Fora de combate, a hora do jogo (Passo 15), se o mestre deixou à mostra.
  if (!combat.active)
    return state.clock.shown ? (
      <Text size="sm" c="dimmed" className="turn-status" truncate>
        {t("clock.now", { day: state.clock.day, time: clockTime(state.clock.minutes) })}
      </Text>
    ) : null;
  const group = currentGroup(state);
  const who = group.length > 0 ? { name: groupName(group.map((c) => c.name)) } : undefined;
  return (
    <Text size="sm" c="dimmed" className="turn-status" truncate>
      {t("top.round", { round: combat.round })}
      {who && (
        <>
          {t("top.turnOf")}
          <Text component="strong" size="sm" c="bronze.4" fw={600}>
            {who.name}
          </Text>
        </>
      )}
    </Text>
  );
}

/** Jogador em tela pequena vai para o layout de celular (E23); o mestre fica sempre neste. */
/**
 * Painéis poupados quando só o mapa muda (porta, parede, desenho, névoa): redesenhar a coluna inteira a cada
 * envio engasgava a tela nos aparelhos mais fracos. Seleção e idioma continuam atualizando (hooks próprios).
 * Também não redesenham quando só muda o que não mostram (B-38): o log (cada chat e cada rolagem; o do painel Dados
 * assina o próprio) e, na coluna da direita e na ficha, a hora e o clima (girar o relógio, o vento).
 */
const IGNORING_LOG = panelPropsIgnoring({ state: ["log"] });
const IGNORING_LOG_AND_SKY = panelPropsIgnoring({ state: ["log", "clock"], battle: ["weather"] });

export const Memo = {
  GmTabs: memo(GmTabs, IGNORING_LOG),
  InitiativePanel: memo(InitiativePanel, IGNORING_LOG),
  AlliesPanel: memo(AlliesPanel, IGNORING_LOG),
  EffectsPanel: memo(EffectsPanel, IGNORING_LOG),
  PlayersPanel: memo(PlayersPanel, IGNORING_LOG),
  SelectedPanel: memo(SelectedPanel, IGNORING_LOG_AND_SKY),
  SheetModal: memo(SheetModal, IGNORING_LOG_AND_SKY),
  DicePanel: memo(DicePanel, IGNORING_LOG_AND_SKY),
  JoinFightBanner: memo(JoinFightBanner, IGNORING_LOG_AND_SKY),
  TurnStatus: memo(TurnStatus, IGNORING_LOG),
};

/** Configurações: só redesenham quando muda o que a janela mostra (papel, regras da mesa, rolagens, tempo do loot). */
function sameSettings(before: { state: ClientState; size?: "md" | "lg" }, after: { state: ClientState; size?: "md" | "lg" }): boolean {
  const a = before.state;
  const b = after.state;
  return before.size === after.size && a.self.role === b.self.role && a.rules === b.rules && a.battle.rolls.outside === b.battle.rolls.outside && a.lootSeconds === b.lootSeconds;
}

/**
 * Cabeçalho e janelas fechadas: não dependem do envio do servidor (ou só de um pedaço dele). Em `memo`, para não
 * redesenhar a cada mensagem (medido no dev: ~25 ms por envio só com eles).
 */
const Chrome = {
  Logo: memo(Logo),
  HandoutButton: memo(HandoutButton),
  JournalButton: memo(JournalButton),
  ShortcutsButton: memo(ShortcutsButton),
  PaletteButton: memo(PaletteButton),
  SettingsButton: memo(SettingsButton, sameSettings),
  HandoutModal: memo(HandoutModal),
  JournalWindow: memo(JournalWindow),
};

export function Shell({ state }: { state: ClientState }) {
  const mobile = useMobileLayout(state.self.role === "gm");
  return (
    <>
      {mobile ? <MobileShell state={state} /> : <DesktopShell state={state} />}
      <TourLayer />
    </>
  );
}

function DesktopShell({ state }: { state: ClientState }) {
  const t = useT();
  const small = useSmallScreen();
  const connected = useApp((s) => s.connected);
  // Ver como jogador (Passo 11): o mapa mostra o estado dele; os painéis continuam os do mestre.
  const preview = useApp((s) => (s.state?.self.role === "gm" ? s.preview : null));
  // O log fica em um lugar só: no painel, flutuando na mesa ou numa janela fora dela.
  const logDetached = useApp((s) => s.logDetached && !s.logOut);
  const [about, setAbout] = useState(false);
  const openAbout = useCallback(() => setAbout(true), []);
  const closeAbout = useCallback(() => setAbout(false), []);
  const { widths, max, collapsed, resize, collapse, toggle, reset } = useColumnWidths();
  const gm = state.self.role === "gm";

  return (
    <div
      className="shell"
      style={{
        gridTemplateColumns: `${widths.left}px 6px minmax(${LAYOUT.mapMinWidth}px, 1fr) 6px ${widths.right}px`,
        // Onde o mapa começa: a tela dele fica ancorada aqui e não anda com a coluna (BattleMap).
        ["--map-left" as string]: `${widths.left + 6}px`,
        minWidth: LAYOUT.appMinWidth,
        minHeight: LAYOUT.appMinHeight,
      }}
    >
      <Group component="header" className="topbar" justify="space-between" wrap="nowrap" gap="md" px="md">
        <Group gap={6} wrap="nowrap">
          <Chrome.Logo size={24} />
          <Text fw={700} ff="heading" c="bronze.4" fz={18}>
            Jamal's Tabletop
          </Text>
          <AboutLink onOpen={openAbout} />
          {/* Os modos mudam a coluna da esquerda: o seletor fica em cima dela. */}
          {gm && <GmModeSwitch />}
        </Group>
        <Memo.TurnStatus state={state} />
        <Group gap="sm" wrap="nowrap">
          {!connected && (
            <Badge color="yellow" variant="light">
              {t("top.reconnecting")}
            </Badge>
          )}
          {!gm && small && (
            <Tooltip label={t("top.mobileLayoutTip")}>
              <Button variant="default" leftSection={<IconDeviceMobile size={14} />} onClick={() => setLayoutChoice("auto")}>
                {t("top.mobileLayout")}
              </Button>
            </Tooltip>
          )}
          <Chrome.PaletteButton />
          <Chrome.HandoutButton />
          <Chrome.JournalButton />
          <Chrome.ShortcutsButton />
          <TourButton gm={gm} />
          <Chrome.SettingsButton state={state} />
          {/* Nome e papel abrem o menu com Sobre e Sair (B-32: sair é raro e não precisa de botão próprio). */}
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <UnstyledButton aria-label={t("mobile.menu")} className="top-name">
                <Group gap={6} wrap="nowrap">
                  <Text size="sm" truncate maw={180}>
                    {state.self.name}
                  </Text>
                  <Badge color={gm ? "bronze" : "player"} variant="light" size="sm">
                    {gm ? t("common.gm") : t("common.player")}
                  </Badge>
                  <IconChevronDown size={14} />
                </Group>
              </UnstyledButton>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item leftSection={<IconInfoCircle size={14} />} onClick={openAbout}>
                {t("about.title")}
              </Menu.Item>
              <Menu.Divider />
              <Tooltip label={t("top.leaveTip")} position="left">
                <Menu.Item leftSection={<IconLogout size={14} />} onClick={leave}>
                  {t("top.leave")}
                </Menu.Item>
              </Tooltip>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </Group>

      <aside className={`col left ${gm ? "with-tabs" : ""} ${collapsed.left ? "collapsed" : ""}`}>
        {gm ? (
          <Memo.GmTabs state={state} />
        ) : (
          <>
            <Memo.InitiativePanel state={state} />
            <Memo.AlliesPanel state={state} />
            <Memo.EffectsPanel state={state} />
            <Memo.PlayersPanel state={state} />
          </>
        )}
      </aside>
      <ColumnResizer
        side="left"
        width={widths.left}
        max={max.left}
        collapsed={collapsed.left}
        onResize={(w) => resize("left", w)}
        onCollapse={() => collapse("left")}
        onReset={() => reset("left")}
        onToggle={() => toggle("left")}
      />

      <main className="map-area" data-tour="map">
        <BattleMap state={preview ?? state} readOnly={!!preview} />
        <DiceOverlay />
        <TourOffer gm={gm} />
      </main>

      <ColumnResizer
        side="right"
        width={widths.right}
        max={max.right}
        collapsed={collapsed.right}
        onResize={(w) => resize("right", w)}
        onCollapse={() => collapse("right")}
        onReset={() => reset("right")}
        onToggle={() => toggle("right")}
      />
      <aside className={`col right ${collapsed.right ? "collapsed" : ""}`}>
        <Memo.JoinFightBanner state={state} />
        <Memo.SelectedPanel state={state} />
        <Memo.DicePanel state={state} />
      </aside>

      {gm && <CloseGuard />}
      <Shortcuts state={state} />
      <PaletteShortcut />
      {logDetached && <FloatingLog />}
      <SoundSync sound={state.sound} />
      <AboutModal opened={about} onClose={closeAbout} />
      <Chrome.HandoutModal />
      <Chrome.JournalWindow />
      <Memo.SheetModal state={state} />
      <SheetImportModal gm={state.self.role === "gm"} />
    </div>
  );
}
