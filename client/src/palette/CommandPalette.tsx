import { ActionIcon, Badge, Group, Modal, ScrollArea, Stack, Text, TextInput, Tooltip, UnstyledButton } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { create } from "zustand";
import { useT, type MessageKey } from "../i18n";
import { useApp, useVolume } from "../store";
import type { CommandGroup } from "./commandList";
import { KeyCaps } from "./KeyCaps";
import { matchScore } from "./search";
import { availableCommands, commandContext, type AvailableCommand } from "./runCommand";

/** Busca de ações aberta (Ctrl+K ou a lupa do topo). */
export const usePalette = create<{ open: boolean }>(() => ({ open: false }));

const GROUP_LABEL: Record<CommandGroup, MessageKey> = {
  token: "keys.groupToken",
  tools: "keys.groupTools",
  view: "keys.groupView",
  combat: "keys.groupCombat",
  general: "keys.groupGeneral",
  time: "palette.groupTime",
  prefs: "palette.groupPrefs",
  panels: "palette.groupPanels",
};

/** Ctrl+K (Cmd+K no Mac) abre e fecha a busca, mesmo com o foco num campo. */
export function PaletteShortcut() {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k") return;
      e.preventDefault();
      usePalette.setState((s) => ({ open: !s.open }));
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);
  return <CommandPalette />;
}

/** Lupa da barra do topo. */
export function PaletteButton({ size = "lg" }: { size?: "md" | "lg" }) {
  const t = useT();
  return (
    <Tooltip label={t("palette.button")}>
      <ActionIcon variant="subtle" color="gray" size={size} aria-label={t("palette.title")} onClick={() => usePalette.setState({ open: true })}>
        <IconSearch size={18} />
      </ActionIcon>
    </Tooltip>
  );
}

function CommandPalette() {
  const t = useT();
  const open = usePalette((s) => s.open);
  const close = () => usePalette.setState({ open: false });
  return (
    <Modal
      opened={open}
      onClose={close}
      withCloseButton={false}
      size={560}
      yOffset="12vh"
      padding="sm"
      classNames={{ content: "plaque palette-modal" }}
      aria-label={t("palette.title")}
    >
      {open && <PaletteBody onClose={close} />}
    </Modal>
  );
}

function PaletteBody({ onClose }: { onClose: () => void }) {
  const t = useT();
  const state = useApp((s) => s.state);
  // Liga/desliga das preferências: a lista se refaz quando elas mudam.
  const prefs = useApp((s) => [s.diceAnim, s.reduceFx, s.followTurn, s.showFps, s.selectedId].join());
  const muted = useVolume((s) => s.muted);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    if (!state) return [];
    const commands = availableCommands(commandContext(state));
    if (!query.trim()) return commands;
    return commands
      .map((command, index) => ({ command, index, score: matchScore(query, t(command.def.label), t(GROUP_LABEL[command.def.group])) }))
      .filter((result) => result.score >= 0)
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .map((result) => result.command);
    // `prefs` e `muted` entram só para refazer a lista quando um liga/desliga muda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, query, t, prefs, muted]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function runCommand(command: AvailableCommand) {
    // Fecha antes: o comando pode abrir outra janela (confirmação, Configurações) ou pedir o foco.
    onClose();
    window.setTimeout(command.run, 0);
  }

  function keyDown(e: ReactKeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((index) => Math.min(results.length - 1, index + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((index) => Math.max(0, index - 1));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      runCommand(results[active]);
    }
  }

  return (
    <Stack gap="xs">
      <TextInput
        data-autofocus
        value={query}
        onChange={(e) => setQuery(e.currentTarget.value)}
        onKeyDown={keyDown}
        placeholder={t("palette.placeholder")}
        leftSection={<IconSearch size={16} />}
        aria-label={t("palette.title")}
        aria-controls="palette-list"
        aria-activedescendant={results[active] ? `palette-${results[active].def.id}` : undefined}
        size="md"
      />
      <ScrollArea.Autosize mah="50vh" type="auto" scrollbars="y" viewportRef={listRef}>
        {results.length === 0 ? (
          <Text size="sm" c="dimmed" ta="center" py="md">
            {t("palette.empty", { query: query.trim() })}
          </Text>
        ) : (
          <Stack gap={2} id="palette-list" role="listbox" aria-label={t("palette.title")}>
            {results.map((command, index) => (
              <UnstyledButton
                key={command.def.id}
                id={`palette-${command.def.id}`}
                data-index={index}
                role="option"
                aria-selected={index === active}
                className={`palette-row ${index === active ? "active" : ""}`}
                onMouseMove={() => index !== active && setActive(index)}
                onClick={() => runCommand(command)}
              >
                <Group gap="xs" wrap="nowrap" justify="space-between">
                  <Group gap={6} wrap="nowrap" style={{ minWidth: 0 }}>
                    <Text size="sm" truncate>
                      {t(command.def.label)}
                    </Text>
                    {command.on !== undefined && (
                      <Badge size="xs" variant={command.on ? "light" : "outline"} color={command.on ? "bronze" : "gray"}>
                        {command.on ? t("palette.on") : t("palette.off")}
                      </Badge>
                    )}
                  </Group>
                  <Group gap="xs" wrap="nowrap" style={{ flex: "none" }}>
                    <Text size="xs" c="dimmed">
                      {t(GROUP_LABEL[command.def.group])}
                    </Text>
                    {command.def.keys && <KeyCaps parts={command.def.keys} />}
                  </Group>
                </Group>
              </UnstyledButton>
            ))}
          </Stack>
        )}
      </ScrollArea.Autosize>
      <Text size="xs" c="dimmed" ta="right">
        {t("palette.hint")}
      </Text>
    </Stack>
  );
}
