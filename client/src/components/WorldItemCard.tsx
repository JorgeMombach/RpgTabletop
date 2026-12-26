import {
  Box,
  Button,
  CloseButton,
  FileButton,
  Group,
  Paper,
  SegmentedControl,
  Select,
  SimpleGrid,
  Slider,
  Stack,
  Text,
  TextInput,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import { IconBook, IconMap, IconPhoto, IconSwords, IconTrash } from "@tabler/icons-react";
import {
  LIMITS,
  WORLD_LABEL_KINDS,
  WORLD_LABEL_SIZES,
  WORLD_MAX_TURN,
  WORLD_PIN_ICONS,
  WORLD_SYMBOLS,
  type WorldLabel,
  type WorldLabelKind,
  type WorldLabelSize,
  type WorldPin,
  type WorldPinIcon,
  type WorldPlace,
  type WorldStyle,
  type WorldSymbol,
} from "@rpg/shared";
import { useEffect, useRef, useState } from "react";
import { switchScene } from "../commands";
import { useT, type MessageKey } from "../i18n";
import { pinImageFromFile } from "../images";
import { WORLD_PALETTES } from "../map/world/palettes";
import { PIN_ICON_PATHS } from "../map/world/pinIcons";
import { drawPlace } from "../map/world/placeSymbols";
import { tidyText, type Placed } from "../map/world/worldItems";
import { toast } from "../notify";
import { useApp } from "../store";
import { openJournal } from "./JournalWindow";
import { fitWhenOpened } from "./openCreatedScene";
import { closeWorldMap, pickWorldItem, useWorldMapOpen } from "./worldMapStore";

const LABEL_KIND: Record<WorldLabelKind, MessageKey> = {
  land: "worldMap.labelKind.land",
  sea: "worldMap.labelKind.sea",
  range: "worldMap.labelKind.range",
  region: "worldMap.labelKind.region",
  isle: "worldMap.labelKind.isle",
};
const LABEL_SIZE: Record<WorldLabelSize, MessageKey> = { small: "worldMap.size.small", normal: "worldMap.size.normal", large: "worldMap.size.large" };
const symbolName = (symbol: WorldSymbol): MessageKey => `worldMap.symbol.${symbol}`;
const iconName = (icon: WorldPinIcon): MessageKey => `worldMap.icon.${icon}`;
const CHOICE_ICONS = WORLD_PIN_ICONS.filter((icon) => icon !== "party");

/** Marcador, cidade e nome novos repetem a última escolha de *Quem vê* da própria lista; o primeiro de todos nasce só do mestre. */
const SEEN_BY_KEYS: Record<Placed["list"], string> = { pins: "world.pinSeenBy", places: "world.placeSeenBy", labels: "world.labelSeenBy" };
export function bornHidden(list: Placed["list"]): boolean {
  try {
    return localStorage.getItem(SEEN_BY_KEYS[list]) !== "all";
  } catch {
    return true;
  }
}
function rememberSeenBy(list: Placed["list"], hidden: boolean) {
  try {
    localStorage.setItem(SEEN_BY_KEYS[list], hidden ? "me" : "all");
  } catch {
    // Sem armazenamento (janela anônima): o próximo nasce só do mestre.
  }
}

/** O que pode levar a uma cena: marcador ou cidade. */
export type ScenePlaced = Extract<Placed, { list: "pins" | "places" }>;

export const withScene = (from: ScenePlaced, sceneId: string | undefined): ScenePlaced =>
  from.list === "pins" ? { list: "pins", item: { ...from.item, sceneId } } : { list: "places", item: { ...from.item, sceneId } };

interface WorldItemCardProps {
  placed: Placed;
  style: WorldStyle;
  gm: boolean;
  /** Sem largura, ocupa a da tela (celular). */
  width: number | undefined;
  maxHeight: number;
  /** Mudando agora (escrevendo, puxando o controle): só nesta tela. */
  onLive: (placed: Placed) => void;
  onCommit: (placed: Placed, merge?: string) => void;
  onRemove: () => void;
  onMakeScene: (from: ScenePlaced) => void;
}

/** Cartão do nome, lugar ou marcador escolhido: o mestre muda; o jogador lê. */
export function WorldItemCard({ width, maxHeight, ...card }: WorldItemCardProps) {
  const t = useT();
  const { placed, gm } = card;
  const { text } = placed.item;
  const kind: MessageKey =
    placed.list === "labels"
      ? "worldMap.card.label"
      : placed.list === "places"
        ? "worldMap.card.place"
        : placed.item.icon === "party"
          ? "worldMap.card.party"
          : "worldMap.card.pin";
  return (
    <Paper
      p="sm"
      shadow="lg"
      radius="md"
      withBorder
      component="section"
      aria-label={t(kind)}
      style={{ position: "absolute", top: 8, right: 8, maxHeight, overflowY: "auto", ...(width ? { width } : { left: 8 }) }}
    >
      <Stack gap="sm">
        <Group justify="space-between" wrap="nowrap" align="flex-start" gap="xs">
          <Text fw={600} style={{ overflowWrap: "anywhere" }}>
            {gm ? t(kind) : text || t(placed.list === "places" ? symbolName(placed.item.symbol) : "worldMap.card.noName")}
          </Text>
          <CloseButton aria-label={t("worldMap.card.close")} onClick={() => pickWorldItem(null)} />
        </Group>
        {gm ? <EditFields {...card} /> : placed.list === "pins" && <ReadJournal entryId={placed.item.journalId} />}
      </Stack>
    </Paper>
  );
}

type FieldsProps = Omit<WorldItemCardProps, "width" | "maxHeight">;

function EditFields(props: FieldsProps) {
  const t = useT();
  const { placed, style, onCommit, onRemove } = props;
  const hidden = placed.item.hidden === true;
  return (
    <>
      {placed.list !== "labels" && <GoToScene sceneId={placed.item.sceneId} />}
      <NameField {...props} />
      {placed.list === "labels" && <LabelFields {...props} label={placed.item} />}
      {placed.list === "places" && (
        <SymbolGrid place={placed.item} style={style} onPick={(symbol) => onCommit({ list: "places", item: { ...placed.item, symbol } })} />
      )}
      {placed.list === "places" && <SceneFields from={placed} onCommit={onCommit} onMakeScene={props.onMakeScene} />}
      {placed.list === "pins" && <PinFields {...props} pin={placed.item} />}
      <div>
        <Text size="sm" fw={500} mb={4}>
          {t("worldMap.who")}
        </Text>
        <SegmentedControl
          fullWidth
          aria-label={t("worldMap.who")}
          value={hidden ? "me" : "all"}
          onChange={(value) => {
            const change = { hidden: value === "me" ? (true as const) : undefined };
            rememberSeenBy(placed.list, value === "me");
            onCommit(withChange(placed, change));
          }}
          data={[
            { value: "me", label: t("worldMap.who.me") },
            { value: "all", label: t("worldMap.who.all") },
          ]}
        />
      </div>
      <Button variant="default" color="red" leftSection={<IconTrash size={14} />} onClick={onRemove}>
        {t("worldMap.delete")}
      </Button>
    </>
  );
}

/** O que os três têm em comum. */
function withChange(placed: Placed, change: { text?: string; hidden?: true; fixed?: true }): Placed {
  if (placed.list === "labels") return { list: "labels", item: { ...placed.item, ...change } };
  if (placed.list === "places") return { list: "places", item: { ...placed.item, ...change } };
  const { fixed: _fixed, ...pinChange } = change;
  return { list: "pins", item: { ...placed.item, ...pinChange } };
}

/** Quanto esperar sem tecla antes de mandar o nome ao servidor. */
const TYPING_PAUSE_MS = 800;

/** O nome muda no mapa a cada letra e vai ao servidor na pausa, ao sair do campo ou ao fechar o cartão. */
function NameField({ placed, onLive, onCommit }: FieldsProps) {
  const t = useT();
  const fresh = useWorldMapOpen((s) => s.fresh);
  const [text, setText] = useState(placed.item.text);
  const [session] = useState(() => `text-${Date.now()}`);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef(0);
  const unsent = useRef<string | null>(null);
  const send = useRef(() => undefined as void);
  send.current = () => {
    window.clearTimeout(timer.current);
    if (unsent.current === null) return;
    const written = unsent.current;
    unsent.current = null;
    onCommit(withChange(placed, { text: written, fixed: true }), session);
  };
  useEffect(() => {
    if (fresh) input.current?.select();
  }, [fresh]);
  useEffect(() => () => send.current(), []);
  // mudou por fora (Desfazer, outro mestre), sem ninguém escrevendo aqui
  useEffect(() => {
    if (unsent.current === null && tidyText(text) !== placed.item.text && document.activeElement !== input.current) setText(placed.item.text);
  }, [placed.item.text, text]);

  return (
    <TextInput
      ref={input}
      label={t("worldMap.name")}
      placeholder={t("worldMap.namePlaceholder")}
      value={text}
      maxLength={LIMITS.worldText}
      onChange={(event) => {
        const written = event.currentTarget.value;
        setText(written);
        unsent.current = written;
        onLive(withChange(placed, { text: written, fixed: true }));
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => send.current(), TYPING_PAUSE_MS);
      }}
      onBlur={() => {
        send.current();
        // nome não fica em branco: volta o último
        if (placed.list === "labels" && !tidyText(text)) setText(placed.item.text);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return;
        send.current();
        pickWorldItem(null);
      }}
    />
  );
}

function LabelFields({ label, onLive, onCommit }: FieldsProps & { label: WorldLabel }) {
  const t = useT();
  const change = (changes: Partial<WorldLabel>): Placed => ({ list: "labels", item: { ...label, ...changes, fixed: true } });
  return (
    <>
      <Select
        label={t("worldMap.labelKind")}
        data={WORLD_LABEL_KINDS.map((kind) => ({ value: kind, label: t(LABEL_KIND[kind]) }))}
        value={label.kind}
        allowDeselect={false}
        onChange={(value) => {
          const kind = WORLD_LABEL_KINDS.find((candidate) => candidate === value);
          if (kind) onCommit(change({ kind, path: undefined }));
        }}
      />
      <div>
        <Text size="sm" fw={500} mb={4}>
          {t("worldMap.size")}
        </Text>
        <SegmentedControl
          fullWidth
          aria-label={t("worldMap.size")}
          value={label.size}
          onChange={(value) => {
            const size = WORLD_LABEL_SIZES.find((candidate) => candidate === value);
            if (size) onCommit(change({ size }));
          }}
          data={WORLD_LABEL_SIZES.map((size) => ({ value: size, label: t(LABEL_SIZE[size]) }))}
        />
      </div>
      <div>
        <Text size="sm" fw={500} mb={4}>
          {t("worldMap.turn")}
        </Text>
        <Slider
          thumbLabel={t("worldMap.turn")}
          min={-WORLD_MAX_TURN}
          max={WORLD_MAX_TURN}
          step={5}
          label={(degrees) => `${degrees}°`}
          value={label.turn ?? 0}
          onChange={(turn) => onLive(change({ turn: turn || undefined, path: undefined }))}
          onChangeEnd={(turn) => onCommit(change({ turn: turn || undefined, path: undefined }))}
        />
      </div>
    </>
  );
}

function SymbolGrid({ place, style, onPick }: { place: WorldPlace; style: WorldStyle; onPick: (symbol: WorldSymbol) => void }) {
  const t = useT();
  return (
    <div>
      <Text size="sm" fw={500} mb={4}>
        {t("worldMap.drawing")}
      </Text>
      <SimpleGrid cols={3} spacing={4} verticalSpacing={4}>
        {WORLD_SYMBOLS.map((symbol) => (
          <Choice key={symbol} name={t(symbolName(symbol))} chosen={symbol === place.symbol} onPick={() => onPick(symbol)}>
            <SymbolPicture symbol={symbol} seed={place.seed} style={style} />
            <Text size="xs" ta="center" lh={1.1}>
              {t(symbolName(symbol))}
            </Text>
          </Choice>
        ))}
      </SimpleGrid>
    </div>
  );
}

const SYMBOL_SIZE = { width: 66, height: 46, unit: 9.6 };

/** O lugar como sai no mapa, sobre o papel do estilo. */
function SymbolPicture({ symbol, seed, style }: { symbol: WorldSymbol; seed: number; style: WorldStyle }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height, unit } = SYMBOL_SIZE;
  const ratio = Math.max(2, window.devicePixelRatio || 1);
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const palette = WORLD_PALETTES[style];
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = palette.places.paper;
    context.fillRect(0, 0, width, height);
    drawPlace(context, { symbol, seed, x: width / 2, y: height * 0.8 }, palette, unit);
  }, [symbol, seed, style, ratio, width, height, unit]);
  return <canvas ref={canvas} width={width * ratio} height={height * ratio} style={{ display: "block", width: "100%", borderRadius: 3 }} />;
}

function Choice({ name, chosen, onPick, children }: { name: string; chosen: boolean; onPick: () => void; children: React.ReactNode }) {
  return (
    <UnstyledButton
      aria-label={name}
      aria-pressed={chosen}
      onClick={onPick}
      p={3}
      style={{
        display: "block",
        width: "100%",
        borderRadius: 4,
        border: `1px solid var(--mantine-color-${chosen ? "bronze-4" : "dark-4"})`,
        background: chosen ? "var(--mantine-color-dark-5)" : undefined,
      }}
    >
      {children}
    </UnstyledButton>
  );
}

/** A cena do marcador vai para a mesa e a janela fecha. Na cena que já está na mesa, só fecha. */
function GoToScene({ sceneId }: { sceneId: string | undefined }) {
  const t = useT();
  const scene = useApp((s) => s.state?.scenes?.find(({ id }) => id === sceneId));
  const inCombat = useApp((s) => s.state?.battle.combat.active ?? false);
  const onMap = useApp((s) => s.state?.sceneId === sceneId);
  // cena apagada depois: o marcador fica, sem o botão
  if (!scene) return null;
  const blocked = inCombat && !onMap;

  async function go() {
    const { state } = useApp.getState();
    if (!state || !scene || (!onMap && !(await switchScene(state, scene)))) return;
    closeWorldMap();
    fitWhenOpened(scene.id);
  }

  return (
    <Tooltip label={t("scenes.inCombat")} disabled={!blocked}>
      <Button leftSection={<IconMap size={14} />} data-disabled={blocked || undefined} onClick={() => !blocked && void go()}>
        {t("worldMap.goScene")}
      </Button>
    </Tooltip>
  );
}

/** *Leva à cena*, no marcador e na cidade (B-84): escolher a cena ou gerar uma. Cena apagada depois: fica sem a ligação. */
function SceneFields({ from, onCommit, onMakeScene }: { from: ScenePlaced } & Pick<FieldsProps, "onCommit" | "onMakeScene">) {
  const t = useT();
  const scenes = useApp((s) => s.state?.scenes);
  const scene = scenes?.find(({ id }) => id === from.item.sceneId);
  return (
    <>
      <Select
        label={t("worldMap.scene")}
        placeholder={t("worldMap.none")}
        clearable
        searchable
        data={(scenes ?? []).map(({ id, name }) => ({ value: id, label: name }))}
        value={scene?.id ?? null}
        onChange={(sceneId) => onCommit(withScene(from, sceneId ?? undefined))}
      />
      {!scene && (
        <Button variant="default" leftSection={<IconSwords size={14} />} onClick={() => onMakeScene(from)}>
          {t("worldMap.makeScene")}
        </Button>
      )}
    </>
  );
}

function PinFields({ pin, onCommit, onMakeScene }: FieldsProps & { pin: WorldPin }) {
  const t = useT();
  const journal = useApp((s) => s.journal);
  // entrada apagada depois: o marcador fica, sem a ligação
  const entry = journal.find(({ id }) => id === pin.journalId);
  const change = (changes: Partial<WorldPin>) => onCommit({ list: "pins", item: { ...pin, ...changes } });

  async function pickImage(file: File | null) {
    if (!file) return;
    try {
      change({ image: await pinImageFromFile(file) });
    } catch (error) {
      toast({ kind: "error", text: error instanceof Error ? error.message : String(error) });
    }
  }

  return (
    <>
      {pin.icon !== "party" && (
        <div>
          <Text size="sm" fw={500} mb={4}>
            {t("worldMap.icon")}
          </Text>
          <SimpleGrid cols={7} spacing={3} verticalSpacing={3}>
            {CHOICE_ICONS.map((icon) => (
              <Tooltip key={icon} label={t(iconName(icon))}>
                <Box>
                  <Choice name={t(iconName(icon))} chosen={icon === pin.icon && !pin.image} onPick={() => change({ icon, image: undefined })}>
                    <PinIcon icon={icon} />
                  </Choice>
                </Box>
              </Tooltip>
            ))}
          </SimpleGrid>
        </div>
      )}
      <FileButton onChange={(file) => void pickImage(file)} accept="image/png,image/jpeg,image/webp">
        {(button) => (
          <Button {...button} variant="default" leftSection={<IconPhoto size={14} />}>
            {t(pin.image ? "worldMap.changeImage" : "worldMap.useImage")}
          </Button>
        )}
      </FileButton>
      <SceneFields from={{ list: "pins", item: pin }} onCommit={onCommit} onMakeScene={onMakeScene} />
      <Select
        label={t("worldMap.journal")}
        description={t("worldMap.journalHint")}
        placeholder={t("worldMap.none")}
        clearable
        searchable
        data={journal.map(({ id, title }) => ({ value: id, label: title }))}
        value={entry?.id ?? null}
        onChange={(journalId) => change({ journalId: journalId ?? undefined })}
      />
      {entry && <ReadJournal entryId={entry.id} />}
    </>
  );
}

function PinIcon({ icon }: { icon: WorldPinIcon }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: "block", width: "100%" }}
    >
      <path d={PIN_ICON_PATHS[icon]} />
    </svg>
  );
}

/** Abre a entrada ligada ao marcador; para o jogador ela só existe se estiver liberada. */
function ReadJournal({ entryId }: { entryId: string | undefined }) {
  const t = useT();
  const entry = useApp((s) => s.journal.find(({ id }) => id === entryId));
  if (!entry) return null;
  return (
    <Button variant="default" leftSection={<IconBook size={14} />} onClick={() => void openJournal(entry.id)} title={entry.title}>
      {t("worldMap.readJournal")}
    </Button>
  );
}
