import { ActionIcon, Badge, Group, Modal, ScrollArea, Stack, Text, TextInput, Tooltip, UnstyledButton } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { create } from "zustand";
import { useT } from "../i18n";
import { useApp, useVolume } from "../store";
import { KeyCaps } from "./KeyCaps";
import { rankResults } from "./search";
import { availableCommands, commandContext, gameItems, type PaletteItem } from "./runCommand";

/** Busca de ações aberta (Ctrl+K ou a lupa do topo) e o texto dela, que o tutorial lê (B-34). Abre sempre vazia. */
export const usePalette = create<{ open: boolean; query: string }>(() => ({ open: false, query: "" }));

const setQuery = (query: string) => usePalette.setState({ query });

/** Ctrl+K (Cmd+K no Mac) abre e fecha a busca, mesmo com o foco num campo. */
export function PaletteShortcut() {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k") return;
      e.preventDefault();
      usePalette.setState((s) => ({ open: !s.open, query: "" }));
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
      <ActionIcon
        data-tour="search"
        variant="subtle"
        color="gray"
        size={size}
        aria-label={t("palette.title")}
        onClick={() => usePalette.setState({ open: true, query: "" })}
      >
        <IconSearch size={18} />
      </ActionIcon>
    </Tooltip>
  );
}

function CommandPalette() {
  const t = useT();
  const open = usePalette((s) => s.open);
  const close = () => usePalette.setState({ open: false, query: "" });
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
  const journal = useApp((s) => s.journal);
  const muted = useVolume((s) => s.muted);
  const query = usePalette((palette) => palette.query);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    if (!state) return [];
    const ctx = commandContext(state);
    const commands = availableCommands(ctx);
    if (!query.trim()) return commands;
    // Os nomes do jogo (combatentes, objetos, itens, sons…) só entram com algo digitado: sem isso a lista ficaria enorme.
    return rankResults(query, commands, gameItems(ctx), (item) => t(item.group));
    // `prefs`, `muted` e `journal` entram só para refazer a lista quando um liga/desliga ou o diário muda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, query, t, prefs, muted, journal]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function runCommand(command: PaletteItem) {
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
        data-tour="search-input"
        value={query}
        onChange={(e) => setQuery(e.currentTarget.value)}
        onKeyDown={keyDown}
        placeholder={t("palette.placeholder")}
        leftSection={<IconSearch size={16} />}
        aria-label={t("palette.title")}
        aria-controls="palette-list"
        aria-activedescendant={results[active] ? `palette-${results[active].key}` : undefined}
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
                key={command.key}
                id={`palette-${command.key}`}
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
                      {command.label}
                    </Text>
                    {command.detail && (
                      <Text size="xs" c="dimmed" truncate style={{ flex: "0 1 auto" }}>
                        {command.detail}
                      </Text>
                    )}
                    {command.on !== undefined && (
                      <Badge size="xs" variant={command.on ? "light" : "outline"} color={command.on ? "bronze" : "gray"}>
                        {command.on ? t("palette.on") : t("palette.off")}
                      </Badge>
                    )}
                  </Group>
                  <Group gap="xs" wrap="nowrap" style={{ flex: "none" }}>
                    <Text size="xs" c="dimmed">
                      {t(command.group)}
                    </Text>
                    {command.keys && <KeyCaps parts={command.keys} />}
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
