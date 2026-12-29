import { ActionIcon, Button, Divider, Group, Menu, Paper, Text, TextInput, Tooltip, UnstyledButton } from "@mantine/core";
import {
  IconArrowDown,
  IconArrowUp,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconCopy,
  IconDots,
  IconHome,
  IconLayersSubtract,
  IconMoon,
  IconPencil,
  IconPlus,
  IconStack2,
  IconSwords,
  IconTrash,
} from "@tabler/icons-react";
import { LIMITS, type ClientState } from "@rpg/shared";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { act } from "../../actions";
import { typingOrDialog } from "../../components/Shortcuts";
import { confirmAction } from "../../confirm";
import { useT } from "../../i18n";
import { requireHotkey } from "../../palette/commandList";
import { setDicePrefs, useApp } from "../../store";
import { viewStorey } from "../viewStorey";
import { addStorey, duplicateStorey, stepStorey, useStoreyPicker } from "./storeyActions";
import { storeyRows, type StoreyRow } from "./storeyList";

/** Quantas iniciais cabem na linha; com mais gente, duas e o "+N". */
const FACES = 3;
/** Dos três pontos até o outro lado da lista: o menu abre ao lado dela, sem cobrir os nomes. */
const MENU_OFFSET = 198;
const UP_KEY = requireHotkey("view.storeyUp");
const DOWN_KEY = requireHotkey("view.storeyDown");

/**
 * Seletor de andares do mestre (B-88, docs/design/andares.md): a lista no canto do mapa, do mais alto ao mais baixo, com
 * quem está em cada um. Com um andar só, fica um botão, que abre onde se cria o segundo.
 */
export function StoreyPicker({ state, compact }: { state: ClientState; compact: boolean }) {
  const t = useT();
  const rootRef = useRef<HTMLDivElement>(null);
  const folded = useApp((app) => app.storeysFolded);
  const { open, renaming } = useStoreyPicker();
  const rows = storeyRows(state);
  const seen = rows.find((row) => row.seen);
  const listed = rows.length > 0 ? !folded : open;

  // O cartão da direita encolhe para o seletor continuar à mão (`--storeys-h`, styles.css).
  useLayoutEffect(() => {
    const [root, area] = [rootRef.current, rootRef.current?.parentElement];
    if (!root || !area) return;
    const measure = () => area.style.setProperty("--storeys-h", `${root.offsetHeight + 8}px`);
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => {
      observer.disconnect();
      area.style.removeProperty("--storeys-h");
    };
  }, []);

  useEffect(() => {
    // No meio de um traço, trocar de andar deixaria o resto dele no andar novo.
    let pressed = false;
    const onPress = ({ buttons }: PointerEvent) => void (pressed = buttons !== 0);
    const onKey = (event: KeyboardEvent) => {
      const step = event.key === UP_KEY.key ? 1 : event.key === DOWN_KEY.key ? -1 : null;
      if (!step || !event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || pressed || typingOrDialog(event)) return;
      event.preventDefault();
      stepStorey(step);
    };
    window.addEventListener("pointerdown", onPress, true);
    window.addEventListener("pointerup", onPress, true);
    window.addEventListener("pointercancel", onPress, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPress, true);
      window.removeEventListener("pointerup", onPress, true);
      window.removeEventListener("pointercancel", onPress, true);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const setListed = (shown: boolean) => (rows.length > 0 ? setDicePrefs({ storeysFolded: !shown }) : useStoreyPicker.setState({ open: shown }));

  return (
    <div className="storey-picker" ref={rootRef}>
      {listed ? (
        <Paper component="section" className="storeys" p={4} shadow="md" radius="md" aria-label={t("storeys.title")}>
          <div className="storey-rows">
            {rows.map((row) => (renaming === row.id ? <NameField key={row.id} row={row} /> : <Row key={row.id} row={row} rows={rows} />))}
            {rows.length === 0 && (
              <Text size="sm" c="dimmed" px="xs" py={6}>
                {t("storeys.single")}
              </Text>
            )}
          </div>
          <Divider my={4} />
          <Group gap={4} wrap="nowrap">
            <Tooltip label={rows.length >= LIMITS.storeys ? t("storeys.full", { n: LIMITS.storeys }) : t("storeys.addTip")}>
              <Button
                variant="subtle"
                color="gray"
                flex={1}
                justify="start"
                size="compact-sm"
                leftSection={<IconPlus size={14} />}
                data-disabled={rows.length >= LIMITS.storeys || undefined}
                aria-disabled={rows.length >= LIMITS.storeys}
                onClick={() => rows.length < LIMITS.storeys && void addStorey()}
              >
                {t("storeys.add")}
              </Button>
            </Tooltip>
            {rows.length > 0 && <GuideButton rows={rows} />}
            <Tooltip label={t("storeys.fold")}>
              <ActionIcon variant="subtle" color="gray" size={compact ? 40 : 28} aria-label={t("storeys.fold")} onClick={() => setListed(false)}>
                <IconChevronDown size={16} />
              </ActionIcon>
            </Tooltip>
          </Group>
        </Paper>
      ) : (
        <Tooltip label={t("storeys.unfold")}>
          <Button
            className="storeys-folded"
            variant="default"
            size={compact ? "md" : "sm"}
            leftSection={<IconStack2 size={16} />}
            rightSection={seen && <IconChevronUp size={14} />}
            onClick={() => setListed(true)}
          >
            <Text span inherit truncate maw={140}>
              {seen?.name ?? t("storeys.title")}
            </Text>
          </Button>
        </Tooltip>
      )}
    </div>
  );
}

/** Liga e desliga o contorno do andar de baixo; no mais baixo, não há o que mostrar. */
function GuideButton({ rows }: { rows: StoreyRow[] }) {
  const t = useT();
  const guide = useApp((app) => app.storeyGuide);
  const below = rows[rows.findIndex((row) => row.seen) + 1];
  const label = below ? t("storeys.guide", { storey: below.name }) : t("storeys.noGuide");
  return (
    <Tooltip label={label}>
      <ActionIcon
        variant={guide && below ? "light" : "subtle"}
        color={guide && below ? undefined : "gray"}
        size={28}
        data-disabled={!below || undefined}
        aria-disabled={!below}
        aria-pressed={guide && !!below}
        aria-label={label}
        onClick={() => below && setDicePrefs({ storeyGuide: !guide })}
      >
        <IconLayersSubtract size={16} />
      </ActionIcon>
    </Tooltip>
  );
}

function Mark({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <Tooltip label={label}>
      <span className={`storey-mark ${className ?? ""}`} role="img" aria-label={label}>
        {children}
      </span>
    </Tooltip>
  );
}

function Row({ row, rows }: { row: StoreyRow; rows: StoreyRow[] }) {
  const t = useT();
  return (
    <div className="storey-row" data-seen={row.seen || undefined}>
      <UnstyledButton className="storey-go" aria-current={row.seen} onClick={() => void viewStorey(row.id)}>
        <Text span size="sm" fw={row.seen ? 700 : 500} truncate title={row.name}>
          {row.name}
        </Text>
        {row.acting && (
          <Mark label={t("storeys.acting")} className="acting">
            <IconSwords size={14} />
          </Mark>
        )}
        {row.entry && (
          <Mark label={t("storeys.entryTip")}>
            <IconHome size={13} />
          </Mark>
        )}
        {row.indoor && (
          <Mark label={t("storeys.indoorTip")}>
            <IconMoon size={13} />
          </Mark>
        )}
        <Faces row={row} />
      </UnstyledButton>
      <RowMenu row={row} rows={rows} />
    </div>
  );
}

function Faces({ row: { characters } }: { row: StoreyRow }) {
  if (characters.length === 0) return null;
  const shown = characters.length > FACES ? characters.slice(0, FACES - 1) : characters;
  const names = characters.map(({ name }) => name).join(", ");
  return (
    <Tooltip label={names}>
      <span className="storey-faces" role="img" aria-label={names}>
        {shown.map(({ id, name, color }) => (
          <span key={id} style={{ background: color }}>
            {[...name][0]?.toUpperCase()}
          </span>
        ))}
        {characters.length > shown.length && <span className="more">+{characters.length - shown.length}</span>}
      </span>
    </Tooltip>
  );
}

function RowMenu({ row, rows }: { row: StoreyRow; rows: StoreyRow[] }) {
  const t = useT();
  const { id, name } = row;
  // Na tela, do mais alto ao mais baixo; no servidor, o contrário.
  const place = rows.length - 1 - rows.indexOf(row);
  const full = rows.length >= LIMITS.storeys;
  const move = (to: number) => void act("storey:move", { id, to });
  const remove = async () => {
    const ok = await confirmAction({
      title: t("storeys.removeTitle", { storey: name }),
      message: t("storeys.removeText"),
      confirmLabel: t("storeys.remove"),
      danger: true,
    });
    if (ok) void act("storey:remove", { id });
  };
  const check = (on: boolean) => on && <IconCheck size={14} />;
  return (
    <Menu position="left-end" offset={MENU_OFFSET} withinPortal width={220}>
      <Menu.Target>
        <Tooltip label={t("storeys.options")}>
          <ActionIcon variant="subtle" color="gray" size={28} aria-label={t("storeys.optionsOf", { storey: name })}>
            <IconDots size={16} />
          </ActionIcon>
        </Tooltip>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item leftSection={<IconPencil size={14} />} onClick={() => useStoreyPicker.setState({ renaming: id })}>
          {t("storeys.rename")}
        </Menu.Item>
        <Menu.Item leftSection={<IconCopy size={14} />} disabled={full} onClick={() => void duplicateStorey(id)}>
          {t("storeys.duplicate")}
          {full && <Reason>{t("storeys.full", { n: LIMITS.storeys })}</Reason>}
        </Menu.Item>
        <Menu.Item leftSection={<IconArrowUp size={14} />} disabled={place === rows.length - 1} onClick={() => move(place + 1)}>
          {t("storeys.up")}
        </Menu.Item>
        <Menu.Item leftSection={<IconArrowDown size={14} />} disabled={place === 0} onClick={() => move(place - 1)}>
          {t("storeys.down")}
        </Menu.Item>
        <Menu.Divider />
        <Menu.Item leftSection={<IconMoon size={14} />} rightSection={check(row.indoor)} onClick={() => void act("storey:indoor", { id, indoor: !row.indoor })}>
          {t("storeys.indoor")}
        </Menu.Item>
        <Menu.Item leftSection={<IconHome size={14} />} rightSection={check(row.entry)} disabled={row.entry} onClick={() => void act("storey:entry", { id })}>
          {t("storeys.entry")}
        </Menu.Item>
        <Menu.Divider />
        <Menu.Item color="red" leftSection={<IconTrash size={14} />} disabled={row.inside > 0} onClick={() => void remove()}>
          {t("storeys.remove")}
          {row.inside > 0 && <Reason>{row.inside === 1 ? t("storeys.oneInside") : t("storeys.inside", { n: row.inside })}</Reason>}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

const Reason = ({ children }: { children: ReactNode }) => (
  <Text span display="block" size="xs">
    {children}
  </Text>
);

/** Nome do andar sendo escrito: Enter ou clicar fora guarda, Esc desiste. */
function NameField({ row }: { row: StoreyRow }) {
  const t = useT();
  const canceled = useRef(false);
  const finish = (typed: string) => {
    useStoreyPicker.setState({ renaming: null });
    const name = typed.trim();
    if (!canceled.current && name && name !== row.name) void act("storey:rename", { id: row.id, name });
  };
  return (
    <TextInput
      size="sm"
      my={1}
      autoFocus
      defaultValue={row.name}
      maxLength={LIMITS.storeyName}
      aria-label={t("storeys.name")}
      onFocus={(event) => event.currentTarget.select()}
      onBlur={(event) => finish(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        canceled.current = event.key === "Escape";
        event.currentTarget.blur();
      }}
    />
  );
}
