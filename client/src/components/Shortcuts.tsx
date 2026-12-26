import { ActionIcon, Badge, Group, Kbd, Modal, SimpleGrid, Stack, Text, Tooltip } from "@mantine/core";
import { IconKeyboard } from "@tabler/icons-react";
import type { ClientState } from "@rpg/shared";
import { Fragment, memo, useEffect } from "react";
import { create } from "zustand";
import { act } from "../actions";
import { useT, type MessageKey } from "../i18n";
import { COMMANDS, requireHotkey, type CommandGroup, type KeyPart } from "../palette/commandList";
import { KeyCaps } from "../palette/KeyCaps";

/** Teclas dos atalhos gerais, lidas do registro de comandos (B-32). */
const HELP_KEY = requireHotkey("general.help").key;
const NEXT_KEY = requireHotkey("combat.next");
const PREV_KEY = requireHotkey("combat.prev");

/** A janela de ajuda dos atalhos (`?` ou o botão da barra do topo). */
export const useShortcutsHelp = create<{ open: boolean }>(() => ({ open: false }));

/** Peças que andam com as setas quando têm o foco (abas, controle deslizante, divisor das colunas, listas, menus). */
const ARROW_WIDGET =
  "input[type=radio], input[type=range], [role=tab], [role=slider], [role=separator], [role=radio], [role=option], [role=menuitem], [role=listbox], [role=menu]";

/**
 * Foco num campo de texto (ou janela aberta): os atalhos de uma letra não valem. As setas também ficam com a peça
 * focada que já as usa (B-65): sem isso, mexer na largura da coluna pelo teclado também andava o token escolhido.
 */
export function typingOrDialog(e: KeyboardEvent): boolean {
  const el = e.target instanceof HTMLElement ? e.target : null;
  if (isTextField(el)) return true;
  if (e.key.startsWith("Arrow") && (e.defaultPrevented || el?.closest(ARROW_WIDGET))) return true;
  return dialogOpen();
}

/** O mesmo, sem tecla nova: quem segura a seta (B-82) e no meio foi para um campo ou abriu uma janela. */
export const typingOrDialogNow = () => isTextField(document.activeElement) || dialogOpen();

/** Caixas de marcar e afins: o foco fica nelas depois do clique, mas não se digita ali (B-84). */
const CLICK_INPUTS = new Set(["checkbox", "radio", "range", "button", "color", "file"]);
const isTextField = (el: Element | null) =>
  el instanceof HTMLElement &&
  (el.isContentEditable || /^(TEXTAREA|SELECT)$/.test(el.tagName) || (el instanceof HTMLInputElement && !CLICK_INPUTS.has(el.type)));
/** Esc para o mapa: não vale com uma janela ou lista aberta, que se fecha com ele. */
export const escapesMap = (e: KeyboardEvent) =>
  e.key === "Escape" && !dialogOpen() && !(e.target instanceof Element && e.target.getAttribute("data-mantine-stop-propagation") === "true");
const dialogOpen = () => !!document.querySelector(".mantine-Modal-content, .token-menu");

/**
 * Atalhos gerais (L8): `?` abre a ajuda; N e Shift+N passam o turno (mestre, em combate). Os do mapa e do token
 * ficam no BattleMap, que tem a visão e a ferramenta.
 */
export function Shortcuts({ state }: { state: ClientState }) {
  const gm = state.self.role === "gm";
  const active = state.battle.combat.active;
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === HELP_KEY) {
        const el = e.target as HTMLElement | null;
        if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
        e.preventDefault();
        useShortcutsHelp.setState((s) => ({ open: !s.open }));
        return;
      }
      if (typingOrDialog(e) || e.repeat) return;
      if (!gm || !active) return;
      const pressed = e.key.toLowerCase();
      if (pressed === NEXT_KEY.key && e.shiftKey === NEXT_KEY.shift) {
        e.preventDefault();
        void act("combat:next", {});
      } else if (pressed === PREV_KEY.key && e.shiftKey === PREV_KEY.shift) {
        e.preventDefault();
        void act("combat:prev", {});
      }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [gm, active]);
  return <ShortcutsHelp gm={gm} />;
}

/** Botão da barra do topo que abre a ajuda. */
export function ShortcutsButton() {
  const t = useT();
  return (
    <Tooltip label={t("keys.button")}>
      <ActionIcon variant="subtle" color="gray" size="lg" onClick={() => useShortcutsHelp.setState({ open: true })} aria-label={t("keys.title")}>
        <IconKeyboard size={18} />
      </ActionIcon>
    </Tooltip>
  );
}

/** A ajuda monta todas as linhas: em `memo`, para não refazer tudo (fechada) a cada envio do servidor. */
const ShortcutsHelp = memo(ShortcutsHelpWindow);

/** Grupos da ajuda, na ordem da tela; as linhas vêm do registro de comandos (as que têm tecla). */
const HELP_GROUPS: { group: CommandGroup; title: MessageKey }[] = [
  { group: "token", title: "keys.groupToken" },
  { group: "tools", title: "keys.groupTools" },
  { group: "view", title: "keys.groupView" },
  { group: "combat", title: "keys.groupCombat" },
  { group: "general", title: "keys.groupGeneral" },
];

function ShortcutsHelpWindow({ gm }: { gm: boolean }) {
  const t = useT();
  const open = useShortcutsHelp((s) => s.open);
  const groups = HELP_GROUPS.map(({ group, title }) => ({
    title: t(title),
    rows: COMMANDS.filter((command): command is typeof command & { keys: readonly KeyPart[] } => command.group === group && "keys" in command).map(
      (command) => ({
        id: command.id,
        keys: command.keys,
        label: t(command.label),
        gm: "gm" in command && command.gm,
      }),
    ),
  }));

  return (
    <Modal
      opened={open}
      onClose={() => useShortcutsHelp.setState({ open: false })}
      size={760}
      title={
        <Group gap={8}>
          <IconKeyboard size={20} />
          {t("keys.title")}
        </Group>
      }
      classNames={{ content: "plaque keys-modal" }}
    >
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          {t("keys.lead")}
        </Text>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xl" verticalSpacing="xs">
          {[groups.slice(0, 1), groups.slice(1)].map((col, i) => (
            <Stack key={i} gap="sm">
              {col.map((g) => (
                <div key={g.title}>
                  <div className="keys-group">{g.title}</div>
                  {g.rows.map((r) => (
                    <Fragment key={r.id}>
                      <Group justify="space-between" wrap="nowrap" gap="xs" className="keys-row" data-dimmed={r.gm && !gm ? true : undefined}>
                        <Text size="sm" style={{ minWidth: 0 }}>
                          {r.label}
                          {r.gm && (
                            <Badge ml={6} size="xs" variant="outline" color="bronze">
                              {t("keys.gmOnly")}
                            </Badge>
                          )}
                        </Text>
                        <KeyCaps parts={r.keys} />
                      </Group>
                    </Fragment>
                  ))}
                </div>
              ))}
            </Stack>
          ))}
        </SimpleGrid>
        <Group gap={6} className="keys-foot">
          <Kbd className="game-kbd">{HELP_KEY}</Kbd>
          <Text size="xs" c="dimmed">
            {t("keys.footer")}
          </Text>
        </Group>
      </Stack>
    </Modal>
  );
}
