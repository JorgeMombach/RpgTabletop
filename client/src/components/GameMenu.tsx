import { ActionIcon, Button, FileButton, Group, Modal, Stack, Text, Tooltip } from "@mantine/core";
import {
  IconArrowLeft,
  IconDeviceDesktop,
  IconDeviceFloppy,
  IconDownload,
  IconFolderOpen,
  IconHistory,
  IconInfoCircle,
  IconKeyboard,
  IconLogout,
  IconPlayerPlay,
  IconSchool,
  IconSettings,
  IconUserPlus,
  IconWorld,
} from "@tabler/icons-react";
import { APP_VERSION, type ClientState } from "@rpg/shared";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";
import { saveAndTell } from "../commands";
import { useQuestionOpen } from "../confirm";
import { backToMenu, closeGameMenu, escapeGameMenu, menuItems, openGameMenu, useGameMenu, type MenuItem, type MenuScreen } from "../gameMenu";
import { useLang, useT, type MessageKey } from "../i18n";
import { setLayoutChoice } from "../layout";
import { loadAndTell } from "../loadSession";
import { leave } from "../session";
import { desktop, isUnsaved } from "../sessionFile";
import { useApp } from "../store";
import { openTableCopies, useTableCopies } from "../tableCopies";
import { TourTrails } from "../tour/TourLayer";
import { trailsFor } from "../tour/runTrail";
import { AboutBody } from "./About";
import { TableCopies } from "./ContinueTable";
import { InviteBody } from "./Invite";
import { openSettings, SettingsBody } from "./Settings";
import { ShortcutsList } from "./Shortcuts";
import { useVersionNotice } from "./VersionOffer";
import { openWorldMap } from "./worldMapStore";

const SCREEN_TITLE: Record<MenuScreen, MessageKey> = {
  copies: "copies.title",
  invite: "invite.title",
  settings: "settings.title",
  tours: "tour.title",
  keys: "keys.title",
  about: "about.title",
};

const LIST_WIDTH = 372;
/** A lista de atalhos tem duas colunas; o resto é texto e campos. */
const screenWidth = (screen: MenuScreen) => (screen === "keys" ? 760 : 600);

/** Menu do jogo (B-110): abre com Esc, pelo nome no topo ou pelo ☰ do celular; cada tela toma o lugar da lista. Estado em gameMenu.ts. */
export function GameMenu({ state, mobile = false }: { state: ClientState; mobile?: boolean }) {
  const t = useT();
  const { open, screen } = useGameMenu(useShallow((menu) => ({ open: menu.open, screen: menu.screen })));
  const contentRef = useRef<HTMLDivElement>(null);
  useEscape(open);
  useScreenFocus(contentRef, open, screen);

  const title = screen ? (
    <Group gap="sm" wrap="nowrap">
      <Tooltip label={t("menu.back")}>
        <ActionIcon variant="subtle" color="gray" size="lg" data-menu-back aria-label={t("menu.back")} onClick={backToMenu}>
          <IconArrowLeft size={18} />
        </ActionIcon>
      </Tooltip>
      {t(SCREEN_TITLE[screen])}
    </Group>
  ) : (
    "Jamal's Tabletop"
  );
  return (
    <Modal
      opened={open}
      onClose={closeGameMenu}
      // O Esc tem passos (da tela para a lista): quem cuida dele é o useEscape.
      closeOnEscape={false}
      title={title}
      size={screen ? screenWidth(screen) : LIST_WIDTH}
      fullScreen={mobile}
      classNames={{ content: "plaque game-menu" }}
    >
      <div ref={contentRef}>{screen ? <MenuScreenBody screen={screen} state={state} /> : <MenuList state={state} mobile={mobile} />}</div>
    </Modal>
  );
}

/** Esc dentro do menu. Não vale com uma pergunta por cima nem numa lista suspensa aberta: ali ele é delas. */
function useEscape(open: boolean) {
  const questionOpen = useQuestionOpen();
  useEffect(() => {
    if (!open || questionOpen) return;
    const down = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.repeat || event.isComposing) return;
      if (event.target instanceof Element && event.target.getAttribute("data-mantine-stop-propagation") === "true") return;
      escapeGameMenu();
    };
    window.addEventListener("keydown", down, true);
    return () => window.removeEventListener("keydown", down, true);
  }, [open, questionOpen]);
}

/** Trocar de tela tira da página o botão que tinha o foco: ele vai para o *Voltar* e, na volta, para o item de onde saiu. */
function useScreenFocus(contentRef: React.RefObject<HTMLDivElement | null>, open: boolean, screen: MenuScreen | null) {
  const shown = useRef<{ open: boolean; screen: MenuScreen | null }>({ open: false, screen: null });
  useEffect(() => {
    const before = shown.current;
    shown.current = { open, screen };
    // Ao abrir, quem põe o foco é a própria janela (`data-autofocus`).
    if (!open || !before.open || before.screen === screen) return;
    const target = screen ? "[data-menu-back]" : `[data-item="${before.screen}"]`;
    contentRef.current?.closest(".game-menu")?.querySelector<HTMLElement>(target)?.focus();
  }, [contentRef, open, screen]);
}

function MenuScreenBody({ screen, state }: { screen: MenuScreen; state: ClientState }) {
  const t = useT();
  const gm = state.self.role === "gm";
  switch (screen) {
    case "copies":
      return <TableCopies hint={t("copies.hint")} />;
    case "invite":
      return (
        <Stack gap="sm" data-tour="menu-invite">
          {state.host && <InviteBody host={state.host} />}
        </Stack>
      );
    case "settings":
      return <SettingsBody state={state} onClose={closeGameMenu} />;
    case "tours":
      return <TourTrails gm={gm} />;
    case "keys":
      return <ShortcutsList gm={gm} />;
    case "about":
      return <AboutBody />;
  }
}

/** Setas para cima e para baixo andam pelos botões, como num jogo. */
function walkWithArrows(event: ReactKeyboardEvent<HTMLElement>) {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  const buttons = [...event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled)")];
  const at = buttons.findIndex((button) => button === document.activeElement);
  const next = event.key === "ArrowDown" ? at + 1 : (at < 0 ? 0 : at) - 1;
  event.preventDefault();
  buttons[(next + buttons.length) % buttons.length]?.focus();
}

function MenuList({ state, mobile }: { state: ClientState; mobile: boolean }) {
  const t = useT();
  const gm = state.self.role === "gm";
  const tours = trailsFor(gm ? "gm" : "player").length > 0;
  const items = menuItems({ gm, app: !!desktop, host: !!state.host, tours, world: state.worlds.length > 0, mobile });
  const savedAt = useApp(({ savedAt: when }) => when);
  const savedTime = savedAt?.toLocaleTimeString(useLang.getState().lang, { hour: "2-digit", minute: "2-digit" });

  const rows: Record<Exclude<MenuItem, "continue" | "save" | "load">, ReactNode> = {
    copies: (
      <MenuRow item="copies" icon={<IconHistory size={18} />} end={savedTime} onClick={() => void openTableCopies()}>
        {t("copies.title")}
      </MenuRow>
    ),
    invite: (
      <MenuRow item="invite" icon={<IconUserPlus size={18} />} onClick={() => openGameMenu("invite")}>
        {t("invite.title")}
      </MenuRow>
    ),
    world: (
      <MenuRow
        item="world"
        icon={<IconWorld size={18} />}
        onClick={() => {
          closeGameMenu();
          openWorldMap();
        }}
      >
        {t("worldMap.title")}
      </MenuRow>
    ),
    desktop: (
      <MenuRow
        item="desktop"
        icon={<IconDeviceDesktop size={18} />}
        onClick={() => {
          closeGameMenu();
          setLayoutChoice("desktop");
        }}
      >
        {t("mobile.desktopLayout")}
      </MenuRow>
    ),
    settings: (
      <MenuRow item="settings" icon={<IconSettings size={18} />} onClick={() => openSettings()}>
        {t("settings.title")}
      </MenuRow>
    ),
    tours: (
      <MenuRow item="tours" icon={<IconSchool size={18} />} onClick={() => openGameMenu("tours")}>
        {t("tour.title")}
      </MenuRow>
    ),
    keys: (
      <MenuRow item="keys" icon={<IconKeyboard size={18} />} end="?" onClick={() => openGameMenu("keys")}>
        {t("keys.title")}
      </MenuRow>
    ),
    about: (
      <MenuRow item="about" icon={<IconInfoCircle size={18} />} end={`v${APP_VERSION}`} onClick={() => openGameMenu("about")}>
        {t("about.title")}
      </MenuRow>
    ),
    leave: (
      <Tooltip label={t("top.leaveTip")} multiline maw={280}>
        <div>
          <MenuRow
            item="leave"
            icon={<IconLogout size={18} />}
            onClick={() => {
              closeGameMenu();
              leave();
            }}
          >
            {t("menu.leave")}
          </MenuRow>
        </div>
      </Tooltip>
    ),
  };
  return (
    <Stack gap="xs" onKeyDown={walkWithArrows}>
      {/* No computador, o nome está no topo. */}
      {mobile && (
        <Text size="sm" c="dimmed" ta="center" truncate>
          {state.self.name} · {t("common.player")}
        </Text>
      )}
      <Button size="md" leftSection={<IconPlayerPlay size={18} />} data-autofocus onClick={closeGameMenu}>
        {t("menu.continue")}
      </Button>
      {gm && <VersionRow />}
      {items.includes("save") && <SaveAndLoad savedTime={savedTime} />}
      {items.map((item) => (item === "continue" || item === "save" || item === "load" ? null : <div key={item}>{rows[item]}</div>))}
      <Text size="sm" c="dimmed" ta="center">
        {t("menu.keepsGoing")}
      </Text>
    </Stack>
  );
}

function MenuRow({ item, icon, end, onClick, children }: { item: MenuItem; icon: ReactNode; end?: string; onClick: () => void; children: ReactNode }) {
  return (
    <Button
      fullWidth
      size="md"
      variant="default"
      justify="flex-start"
      data-item={item}
      leftSection={icon}
      rightSection={
        end && (
          <Text span size="sm" c="dimmed">
            {end}
          </Text>
        )
      }
      // O texto ocupa a linha, para o que vem no fim encostar na borda.
      styles={{ label: { flex: 1 } }}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function VersionRow() {
  const notice = useVersionNotice();
  if (!notice) return null;
  return (
    <Button size="md" variant="light" justify="flex-start" leftSection={<IconDownload size={18} />} onClick={notice.run}>
      {notice.label}
    </Button>
  );
}

function SaveAndLoad({ savedTime }: { savedTime: string | undefined }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const autosaveFailed = useTableCopies((copies) => copies.failed);
  // No app, que salva sozinho, só importa saber se ele não conseguiu; a hora fica nos *Salvamentos automáticos*.
  const unsaved = useApp((app) => isUnsaved(app.state)) && (!desktop || autosaveFailed);
  const status = unsaved ? t("session.unsaved") : !desktop && savedTime ? t("session.savedTime", { time: savedTime }) : null;

  async function save() {
    setBusy(true);
    await saveAndTell();
    setBusy(false);
  }

  async function load(file: File | null) {
    setBusy(true);
    const loaded = await loadAndTell(file);
    setBusy(false);
    if (loaded) closeGameMenu();
  }

  return (
    <>
      <Group gap="xs" grow>
        <Tooltip label={t(desktop ? "session.hintApp" : "session.hintTab")} multiline maw={320}>
          <Button size="md" variant="default" data-tour="session-save" loading={busy} leftSection={<IconDeviceFloppy size={18} />} onClick={() => void save()}>
            {t("common.save")}
          </Button>
        </Tooltip>
        <FileButton onChange={(file) => void load(file)} accept="application/json,.json">
          {(props) => (
            <Button {...props} data-tour="session-load" size="md" variant="default" loading={busy} leftSection={<IconFolderOpen size={18} />}>
              {t("session.load")}
            </Button>
          )}
        </FileButton>
      </Group>
      {status && (
        <Text size="sm" c={unsaved ? "yellow" : "dimmed"} ta="center">
          {status}
        </Text>
      )}
    </>
  );
}
