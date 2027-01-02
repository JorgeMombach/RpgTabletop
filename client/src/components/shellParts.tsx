import { Badge, Button, Group, Text, Tooltip, UnstyledButton } from "@mantine/core";
import { IconDeviceMobile, IconMenu2 } from "@tabler/icons-react";
import { groupName, panelPropsIgnoring, type ClientState } from "@rpg/shared";
import { memo, type ReactNode } from "react";
import { currentGroup } from "../format";
import { setLayoutChoice, useSmallScreen } from "../layout";
import { openGameMenu, useGameMenu } from "../gameMenu";
import { useT } from "../i18n";
import { desktop } from "../sessionFile";
import { useApp } from "../store";
import { AlliesPanel } from "./AlliesPanel";
import { ClearBattleDialog } from "./ClearBattleDialog";
import { CloseGuard } from "./CloseGuard";
import { ContinueTable } from "./ContinueTable";
import { Logo } from "./Logo";
import { ColumnResizer } from "./ColumnResizer";
import { DiceOverlay } from "./DiceOverlay";
import { SaveButton } from "./SaveButton";
import { DicePanel } from "./DicePanel";
import { FloatingLog } from "./FloatingLog";
import { GameMenu } from "./GameMenu";
import { EffectsPanel } from "./EffectsPanel";
import { GmModeSwitch, GmTabs } from "./GmTabs";
import { HandoutButton, HandoutModal } from "./Handout";
import { JournalButton, JournalWindow } from "./JournalWindow";
import { WorldMapButton, WorldMapWindow } from "./WorldMapWindow";
import { SheetImportModal } from "./SheetImportModal";
import { InitiativePanel } from "./InitiativePanel";
import { Shortcuts } from "./Shortcuts";
import { PaletteButton, PaletteShortcut } from "../palette/CommandPalette";
import { PlayersPanel } from "./PlayersPanel";
import { SoundSync } from "./SoundSync";
import { TurnClockChime } from "./TurnClock";
import { TourOffer } from "../tour/TourLayer";
import { VersionOffer } from "./VersionOffer";
import { JoinFightBanner } from "./JoinFightBanner";
import { SelectedPanel } from "./SelectedPanel";
import { SheetModal } from "./SheetModal";
import { SpellCatalogWindow } from "./SpellCatalogWindow";
import { ItemCatalogWindow } from "./ItemCatalogWindow";
import { clockTime } from "./ClockPanel";

/*
 * O que as duas disposições do computador têm em comum (ADR-32): os painéis em `memo`, a barra do topo e as janelas.
 * `Shell.tsx` monta as colunas; `open/OpenShell.tsx`, o mapa aberto.
 */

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

/**
 * Painéis poupados quando só o mapa muda (porta, parede, desenho, névoa): redesenhar a coluna inteira a cada
 * envio engasgava a tela nos aparelhos mais fracos. Seleção e idioma continuam atualizando (hooks próprios).
 * Também não redesenham quando só muda o que não mostram (B-38): o log (cada chat e cada rolagem; o do painel Dados
 * assina o próprio) e, na coluna da direita e na ficha, a hora e o clima (girar o relógio, o vento).
 */
export const IGNORING_LOG = panelPropsIgnoring({ state: ["log"], battle: ["turnClock"] });
export const IGNORING_LOG_AND_SKY = panelPropsIgnoring({ state: ["log", "clock"], battle: ["weather", "turnClock"] });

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

/** Menu do jogo: só redesenha quando muda o que ele mostra (papel, convite, regras da mesa, rolagens, tempos). */
function sameMenu(before: { state: ClientState }, after: { state: ClientState }): boolean {
  const a = before.state;
  const b = after.state;
  return (
    a.self.role === b.self.role &&
    a.host === b.host &&
    a.rules === b.rules &&
    a.battle.rolls.outside === b.battle.rolls.outside &&
    a.lootSeconds === b.lootSeconds &&
    a.turnSeconds === b.turnSeconds
  );
}

/**
 * Cabeçalho e janelas fechadas: não dependem do envio do servidor (ou só de um pedaço dele). Em `memo`, para não
 * redesenhar a cada mensagem (medido no dev: ~25 ms por envio só com eles).
 */
export const Chrome = {
  Logo: memo(Logo),
  SaveButton: memo(SaveButton),
  HandoutButton: memo(HandoutButton),
  JournalButton: memo(JournalButton),
  WorldMapButton: memo(WorldMapButton),
  PaletteButton: memo(PaletteButton),
  ClearBattleDialog: memo(ClearBattleDialog),
  HandoutModal: memo(HandoutModal),
  JournalWindow: memo(JournalWindow),
  SpellCatalogWindow: memo(SpellCatalogWindow),
  ItemCatalogWindow: memo(ItemCatalogWindow),
  WorldMapWindow: memo(WorldMapWindow),
  // B-70: estes também redesenhavam a cada envio sem precisar (~5–8 ms por mensagem no build, numa cena pesada).
  GmModeSwitch: memo(GmModeSwitch),
  GameMenu: memo(GameMenu, sameMenu),
  TourOffer: memo(TourOffer),
  VersionOffer: memo(VersionOffer),
  ColumnResizer: memo(ColumnResizer),
  DiceOverlay: memo(DiceOverlay),
  CloseGuard: memo(CloseGuard),
  ContinueTable: memo(ContinueTable),
  PaletteShortcut: memo(PaletteShortcut),
  SheetImportModal: memo(SheetImportModal),
};

/** Barra do topo. `children`: o que a disposição põe depois do nome do app (as abas do mapa aberto). */
export function TopBar({ state, children }: { state: ClientState; children?: ReactNode }) {
  const t = useT();
  const small = useSmallScreen();
  const connected = useApp((s) => s.connected);
  const menuOpen = useGameMenu((menu) => menu.open);
  const gm = state.self.role === "gm";
  return (
    <>
      <Group component="header" className="topbar" justify="space-between" wrap="nowrap" gap="md" px="md">
        <Group gap={6} wrap="nowrap">
          <Chrome.Logo size={24} />
          <Text fw={700} ff="heading" c="bronze.4" fz={18} className="top-title">
            Jamal's Tabletop
          </Text>
          {/* Os modos mudam a coluna da esquerda: o seletor fica em cima dela. */}
          {gm && <Chrome.GmModeSwitch />}
          {children}
        </Group>
        {/* Em combate, a vez já está na faixa do mapa e na Iniciativa: aqui fica só a hora do jogo. */}
        {!state.battle.combat.active && <Memo.TurnStatus state={state} />}
        <Group gap={4} ml="auto" wrap="nowrap">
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
          {gm && <Chrome.SaveButton />}
          <Chrome.HandoutButton />
          <Chrome.JournalButton />
          <Chrome.WorldMapButton />
          {/* Nome e papel abrem o menu do jogo, o mesmo do Esc (B-110). */}
          <UnstyledButton className="top-name" aria-label={t("menu.title")} aria-haspopup="dialog" aria-expanded={menuOpen} onClick={() => openGameMenu()}>
            <Group gap={6} wrap="nowrap">
              <Text size="sm" truncate maw={180}>
                {state.self.name}
              </Text>
              <Badge color={gm ? "bronze" : "player"} variant="light" size="sm">
                {gm ? t("common.gm") : t("common.player")}
              </Badge>
              <IconMenu2 size={16} />
            </Group>
          </UnstyledButton>
        </Group>
      </Group>
    </>
  );
}

/** Janelas, sons e atalhos: não ocupam lugar na tela. */
export function ShellWindows({ state }: { state: ClientState }) {
  const gm = state.self.role === "gm";
  // O log fica em um lugar só: no painel, flutuando na mesa ou numa janela fora dela.
  const logDetached = useApp((s) => s.logDetached && !s.logOut);
  return (
    <>
      {gm && <Chrome.CloseGuard />}
      {gm && desktop && <Chrome.ContinueTable />}
      {gm && <Chrome.ClearBattleDialog />}
      <Shortcuts state={state} />
      <Chrome.PaletteShortcut />
      {logDetached && <FloatingLog />}
      <SoundSync sound={state.sound} />
      <TurnClockChime />
      <Chrome.GameMenu state={state} />
      <Chrome.HandoutModal />
      <Chrome.JournalWindow />
      <Chrome.WorldMapWindow />
      <Memo.SheetModal state={state} />
      <Chrome.SpellCatalogWindow />
      <Chrome.ItemCatalogWindow />
      <Chrome.SheetImportModal gm={gm} />
    </>
  );
}
