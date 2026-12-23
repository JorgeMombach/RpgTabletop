import { Button, Group as Row, Paper, Text, Tooltip } from "@mantine/core";
import { IconArrowBackUp, IconBuildingCastle, IconMapPin, IconSwords, IconTypography, IconUsersGroup, type Icon } from "@tabler/icons-react";
import { type WorldEntry, type WorldPin, type WorldPinIcon, type SceneKind, type WorldSize } from "@rpg/shared";
import type Konva from "konva";
import { useEffect, useMemo, useRef, useState } from "react";
import { Group, Image as KImage, Layer, Rect } from "react-konva";
import { useT, type MessageKey } from "../i18n";
import type { MapView } from "../map/viewTracker";
import { itemPicture } from "../map/world/itemPicture";
import { useWorldEdit, type WorldEdit } from "../map/world/useWorldEdit";
import { labelKindAt, moved, sceneKindAt, type Placed } from "../map/world/worldItems";
import type { PreparedWorld } from "../map/world/worldJobs";
import { placeUnit } from "../map/world/worldSheet";
import type { PaintedNames, WorldBox } from "../map/world/WorldImages";
import { showPointer, WorldPins } from "../map/world/WorldPins";
import { useJournalWindow } from "./JournalWindow";
import { openSceneGenFrom, useSceneGenOpen } from "./sceneGenStore";
import { bornHidden, WorldItemCard } from "./WorldItemCard";
import { pickWorldItem, pickWorldTool, useWorldMapOpen, type WorldTool } from "./worldMapStore";
import { WorldViewer } from "./WorldViewer";

const TOOLS: readonly { tool: WorldTool; icon: Icon; text: MessageKey; hint: MessageKey }[] = [
  { tool: "label", icon: IconTypography, text: "worldMap.tool.label", hint: "worldMap.hint.label" },
  { tool: "place", icon: IconBuildingCastle, text: "worldMap.tool.place", hint: "worldMap.hint.place" },
  { tool: "pin", icon: IconMapPin, text: "worldMap.tool.pin", hint: "worldMap.hint.pin" },
  { tool: "party", icon: IconUsersGroup, text: "worldMap.tool.party", hint: "worldMap.hint.party" },
  { tool: "scene", icon: IconSwords, text: "worldMap.tool.scene", hint: "worldMap.hint.scene" },
];
/** Largura do cartão, em pixels. */
const CARD_WIDTH = 264;
const CORNER = { x: 0, y: 0 };
const SCENE_ICON: Partial<Record<SceneKind, WorldPinIcon>> = { dungeon: "dungeon", cave: "cave", tavern: "tavern", sea: "ship" };

interface WorldEditorProps {
  world: PreparedWorld;
  entry: WorldEntry;
  width: number;
  height: number;
  /** Tela de celular: o cartão ocupa a largura. */
  compact: boolean;
  gm: boolean;
}

/**
 * O mapa da janela *Mapa do mundo* (B-36). O mestre clica para mudar, arrasta para mover e tem as ferramentas de criar e
 * o *Desfazer*; o jogador só clica em marcador e lugar para ler.
 */
export function WorldEditor({ world, entry, width, height, compact, gm }: WorldEditorProps) {
  const t = useT();
  const edit = useWorldEdit(entry);
  const tool = useWorldMapOpen((s) => s.tool);
  const marking = useWorldMapOpen((s) => s.marking);
  const pickedId = useWorldMapOpen((s) => s.pickedId);
  const [boxes, setBoxes] = useState<ReadonlyMap<string, WorldBox>>(new Map());
  const latest = useRef(edit);
  latest.current = edit;

  const saved = pickedId ? edit.savedItem(pickedId) : null;
  const picked = edit.live && edit.live.item.id === pickedId ? edit.live : saved;

  function painted(names: PaintedNames) {
    edit.painted(names);
    // o que está na mão não foi escrito nesta folha: continua valendo a caixa de antes
    setBoxes((before) => {
      const held = edit.lifted && !names.boxes.has(edit.lifted.item.id) ? before.get(edit.lifted.item.id) : undefined;
      const next = relativeBoxes(names);
      if (held && edit.lifted) next.set(edit.lifted.item.id, held);
      return next;
    });
  }

  const party = edit.pins.find((pin) => pin.icon === "party");

  async function create(spot: { x: number; y: number }) {
    if (!tool) return;
    const at = { x: Math.round(spot.x * 10) / 10, y: Math.round(spot.y * 10) / 10 };
    if (tool === "scene") return makeScene(null, at);
    if (tool === "party" && party) {
      edit.commit(moved({ list: "pins", item: party }, at, world.size));
      return pickWorldItem(party.id);
    }
    const hidden = bornHidden() ? { hidden: true as const } : {};
    pickWorldTool(null);
    const id = await edit.add(
      tool === "label"
        ? { list: "labels", item: { ...at, kind: labelKindAt(world, at), size: "normal", text: t("worldMap.new.label"), fixed: true } }
        : tool === "place"
          ? { list: "places", item: { ...at, symbol: "village", text: t("worldMap.new.place"), seed: Math.floor(Math.random() * 1e9), fixed: true } }
          : tool === "party"
            ? { list: "pins", item: { ...at, ...hidden, icon: "party", text: t("worldMap.new.party") } }
            : marking
              ? // o nome da cena preparada é segredo: nasce só do mestre
                { list: "pins", item: { ...at, hidden: true, icon: "flag", text: marking.name, sceneId: marking.id } }
              : { list: "pins", item: { ...at, ...hidden, icon: "flag", text: t("worldMap.new.pin") } },
    );
    if (id) pickWorldItem(id, true);
  }

  /** *Gerar cena* com o tipo que combina com o ponto; criada, um marcador (novo ou este) leva a ela. */
  function makeScene(pin: WorldPin | null, spot: { x: number; y: number }) {
    openSceneGenFrom({
      kind: sceneKindAt(world, edit.places, spot),
      created: async (scene) => {
        const now = latest.current;
        if (pin) now.commit({ list: "pins", item: { ...pin, sceneId: scene.id } });
        else await now.add({ list: "pins", item: { ...spot, hidden: true, icon: SCENE_ICON[scene.kind] ?? "battle", text: scene.name, sceneId: scene.id } });
        pickWorldTool(null);
      },
    });
  }

  function remove(placed: Placed) {
    pickWorldItem(null);
    edit.remove(placed);
  }
  function undo() {
    pickWorldItem(null);
    edit.undo();
  }

  // Em captura: os atalhos do mapa de batalha, que está atrás da janela, não podem reagir às mesmas teclas.
  const keys = useRef<(event: KeyboardEvent) => void>(() => undefined);
  keys.current = (event) => {
    // outra janela por cima: as teclas são dela
    if (useSceneGenOpen.getState().open || useJournalWindow.getState().open) return;
    if (event.key === "Escape" && (tool || pickedId)) return pickWorldItem(null);
    if (!gm || typing(event)) return;
    const key = event.key.toLowerCase();
    const undoing = (event.ctrlKey || event.metaKey) && !event.shiftKey && key === "z";
    const deleting = (key === "delete" || key === "backspace") && saved !== null;
    if (!undoing && !deleting) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (undoing) undo();
    else if (saved) remove(saved);
  };
  useEffect(() => {
    const down = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener("keydown", down, { capture: true });
    return () => window.removeEventListener("keydown", down, { capture: true });
  }, []);

  const hint = marking ? t("worldMap.hint.mark", { name: marking.name }) : tool && t(TOOLS.find((item) => item.tool === tool)?.hint ?? "worldMap.hint.pin");
  return (
    <>
      <WorldViewer
        world={world}
        style={entry.style}
        labels={edit.labels}
        places={edit.places}
        uncovered={entry.uncovered}
        width={width}
        height={height}
        label={t("worldMap.title")}
        aiming={tool !== null}
        onPainted={painted}
        onSpot={(spot) => {
          if (!tool) return pickWorldItem(null);
          if (spot.x >= 0 && spot.y >= 0 && spot.x <= world.size.cols && spot.y <= world.size.rows) void create(spot);
        }}
        overlay={(view) => <EditLayer view={view} size={world.size} entry={entry} edit={edit} boxes={boxes} pickedId={pickedId} gm={gm} idle={tool === null} />}
      />
      {gm && (
        <Paper p={4} shadow="md" radius="md" style={{ position: "absolute", left: 8, top: 8, maxWidth: `calc(100% - ${CARD_WIDTH + 24}px)` }}>
          <Row gap={4} role="toolbar" aria-label={t("worldMap.tools")}>
            {TOOLS.map(({ tool: item, icon: ToolIcon, text }) => (
              <Button
                key={item}
                size="compact-sm"
                variant={tool === item ? "filled" : "subtle"}
                color={tool === item ? undefined : "gray"}
                aria-pressed={tool === item}
                leftSection={<ToolIcon size={16} />}
                onClick={() => pickWorldTool(tool === item ? null : item)}
              >
                {t(text)}
              </Button>
            ))}
            <Tooltip label={t("worldMap.undoTip")}>
              <Button size="compact-sm" variant="subtle" color="gray" leftSection={<IconArrowBackUp size={16} />} disabled={!edit.canUndo} onClick={undo}>
                {t("common.undo")}
              </Button>
            </Tooltip>
          </Row>
          {hint && (
            <Text size="sm" px={6} py={4} role="status">
              {hint}
            </Text>
          )}
        </Paper>
      )}
      {picked && (
        <WorldItemCard
          key={picked.item.id}
          placed={picked}
          style={entry.style}
          worldSceneId={entry.sceneId}
          gm={gm}
          width={compact ? undefined : CARD_WIDTH}
          maxHeight={height - 16}
          onLive={edit.setLive}
          onCommit={edit.commit}
          onRemove={() => remove(picked)}
          onMakeScene={(pin) => makeScene(pin, pin)}
        />
      )}
    </>
  );
}

/** Escrevendo num campo: Delete e Ctrl+Z são do texto. */
function typing({ target }: KeyboardEvent) {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

/** As caixas a partir do ponto de cada item: arrastado, a caixa vai junto. */
function relativeBoxes({ labels, places, boxes }: PaintedNames): Map<string, WorldBox> {
  const relative = new Map<string, WorldBox>();
  for (const { id, x, y } of [...labels, ...places]) {
    const box = id ? boxes.get(id) : undefined;
    if (id && box) relative.set(id, { left: box.left - x, top: box.top - y, right: box.right - x, bottom: box.bottom - y });
  }
  return relative;
}

const around = (first: WorldBox, second: WorldBox | undefined): WorldBox =>
  second
    ? {
        left: Math.min(first.left, second.left),
        top: Math.min(first.top, second.top),
        right: Math.max(first.right, second.right),
        bottom: Math.max(first.bottom, second.bottom),
      }
    : first;

interface EditLayerProps {
  view: MapView;
  size: WorldSize;
  entry: WorldEntry;
  edit: WorldEdit;
  boxes: ReadonlyMap<string, WorldBox>;
  pickedId: string | null;
  gm: boolean;
  /** Sem ferramenta na mão: os cliques escolhem. */
  idle: boolean;
}

/** Por cima da folha: o que está sendo mexido, o contorno do escolhido, onde se clica e os marcadores. */
function EditLayer({ view, size, entry, edit, boxes, pickedId, gm, idle }: EditLayerProps) {
  const { lifted, live } = edit;
  const picture = useLiftedPicture(edit, entry, view.scale);
  const unit = placeUnit({ scale: view.scale, pixelRatio: 1 });
  const symbolBox: WorldBox = { left: -unit * 2.2, top: -unit * 3, right: unit * 2.2, bottom: unit * 0.7 };
  const withLifted = (list: "labels" | "places") => (lifted?.list === list ? [lifted] : []);

  // por baixo os nomes grandes, por cima os lugares: o menor sempre dá para pegar
  const targets: { placed: Placed; box: WorldBox }[] = [
    ...[...edit.labels.filter(({ id }) => id !== lifted?.item.id).map((item) => ({ list: "labels" as const, item })), ...withLifted("labels")].flatMap(
      (placed) => {
        const box = boxes.get(placed.item.id);
        return box ? [{ placed, box }] : [];
      },
    ),
    ...[...edit.places.filter(({ id }) => id !== lifted?.item.id).map((item) => ({ list: "places" as const, item })), ...withLifted("places")].map(
      (placed) => ({
        placed,
        box: around(symbolBox, boxes.get(placed.item.id)),
      }),
    ),
  ].sort((first, second) => area(second.box) - area(first.box));

  const drop = (placed: Placed, spot: { x: number; y: number }) => edit.commit(moved(placed, spot, size));
  return (
    <Layer listening={idle}>
      {picture && lifted && (
        <KImage
          listening={false}
          image={picture.canvas}
          x={lifted.item.x + picture.left}
          y={lifted.item.y + picture.top}
          width={picture.width}
          height={picture.height}
        />
      )}
      {targets
        .filter(({ placed }) => gm || placed.list === "places")
        .map(({ placed, box }) => {
          const { id, x, y } = placed.item;
          const isPicked = id === pickedId;
          const pick = (event: Konva.KonvaEventObject<Event>) => {
            event.cancelBubble = true;
            pickWorldItem(id);
          };
          return (
            <Group
              key={id}
              x={x}
              y={y}
              draggable={gm}
              dragDistance={4}
              onClick={pick}
              onTap={pick}
              onMouseEnter={(event) => showPointer(event, "pointer")}
              onMouseLeave={(event) => showPointer(event, "")}
              onDragStart={() => pickWorldItem(id)}
              onDragMove={(event) => edit.setLive(moved(placed, event.target.position(), size))}
              onDragEnd={(event) => drop(placed, event.target.position())}
            >
              <Rect
                x={box.left}
                y={box.top}
                width={box.right - box.left}
                height={box.bottom - box.top}
                fill="rgba(0,0,0,0)"
                stroke={isPicked ? "#d8b47a" : undefined}
                strokeWidth={1.5}
                strokeScaleEnabled={false}
                dash={[5, 4]}
                cornerRadius={3 / view.scale}
              />
            </Group>
          );
        })}
      <WorldPins
        pins={edit.pins}
        pickedId={pickedId}
        scale={view.scale}
        origin={CORNER}
        pointPx={1}
        onPick={(pin) => pickWorldItem(pin.id)}
        {...(gm && {
          onDragStart: (pin: WorldPin) => pickWorldItem(pin.id),
          onDragMove: (pin: WorldPin, spot: { x: number; y: number }) => edit.setLive(moved({ list: "pins", item: pin }, spot, size)),
          onDragEnd: (pin: WorldPin, spot: { x: number; y: number }) => drop(live?.item.id === pin.id ? live : { list: "pins", item: pin }, spot),
        })}
      />
    </Layer>
  );
}

const area = ({ left, top, right, bottom }: WorldBox) => (right - left) * (bottom - top);

/** A imagem do que está na mão: refeita quando ele ou o zoom muda, e não quando só anda. */
function useLiftedPicture({ lifted }: WorldEdit, { style }: WorldEntry, scale: number) {
  const look = lifted && JSON.stringify({ ...lifted.item, x: 0, y: 0 });
  // `look` é o conteúdo de `lifted` sem a posição
  return useMemo(() => (lifted ? itemPicture(lifted, style, scale) : null), [look, style, scale]);
}
