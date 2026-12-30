import { Badge, Group, Modal, ScrollArea, Stack, Text, TextInput, UnstyledButton } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { create } from "zustand";
import { loadCatalogs, useCatalogs } from "../catalogs";
import { useT } from "../i18n";
import { useApp, useVolume } from "../store";
import { TopButton } from "../components/TopButton";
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
export function PaletteButton() {
  const t = useT();
  return (
    <TopButton
      data-tour="search"
      className="top-search"
      tip={t("palette.button")}
      text={
        <>
          {t("top.searchShort")} <KeyCaps parts={["Ctrl", "K"]} />
        </>
      }
      icon={<IconSearch size={18} />}
      onClick={() => usePalette.setState({ open: true, query: "" })}
    />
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
      classNames={{ content: "plaque" }}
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
  const { monsters, items, spells, failed } = useCatalogs();
  const gm = state?.self.role === "gm";
  useEffect(() => void loadCatalogs(gm), [gm]);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  // Montar a lista (com os catálogos, mais de mil nomes) não depende do que se digita: cada tecla só procura nela.
  const found = useMemo(() => {
    if (!state) return null;
    const ctx = commandContext(state);
    return { commands: availableCommands(ctx), names: gameItems(ctx) };
    // `prefs`, `muted`, `journal` e os catálogos entram só para refazer a lista quando um deles muda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, t, prefs, muted, journal, monsters, items, spells]);
  const results = useMemo(() => {
    if (!found) return [];
    // Os nomes do jogo (combatentes, objetos, itens, sons…) só entram com algo digitado: sem isso a lista ficaria enorme.
    return query.trim() ? rankResults(query, found.commands, found.names, (item) => t(item.group)) : found.commands;
  }, [found, query, t]);
  // Só com os catálogos na lista dá para dizer que a coisa não existe.
  const complete = !!spells && !!items && (!gm || !!monsters);
  const emptyWhy = complete ? (gm ? "palette.emptyWhy" : "palette.emptyWhyPlayer") : failed ? "palette.catalogsFailed" : "palette.catalogsLoading";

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
          <Stack gap={4} py="md" ta="center">
            <Text size="sm">{t("palette.empty", { query: query.trim() })}</Text>
            <Text size="xs" c="dimmed">
              {t(emptyWhy)}
            </Text>
          </Stack>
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
                      <Badge size="xs" style={{ flex: "none" }} variant={command.on ? "light" : "outline"} color={command.on ? "bronze" : "gray"}>
                        {command.on ? t("palette.on") : t("palette.off")}
                      </Badge>
                    )}
                  </Group>
                  <Group gap="xs" wrap="nowrap" style={{ flex: "none" }} className="palette-keys">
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
      <Text size="xs" c="dimmed" ta="right" className="palette-keys">
        {t("palette.hint")}
      </Text>
    </Stack>
  );
}
