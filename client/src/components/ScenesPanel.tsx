import { ActionIcon, Badge, Button, Checkbox, FileButton, Group, Menu, Select, Stack, Text, TextInput, Tooltip } from "@mantine/core";
import { IconCheck, IconCopy, IconDots, IconDownload, IconFileImport, IconMapPin, IconPencil, IconPlus, IconTrash, IconWand, IconX } from "@tabler/icons-react";
import { FRAME_SIZE_IDS, FRAME_SIZES, frameSizeIdOf, LIMITS, NEW_FRAME, type ClientState, type SceneFrame } from "@rpg/shared";
import { useRef, useState } from "react";
import { act } from "../actions";
import { freeName } from "../freeName";
import { switchScene } from "../commands";
import { confirmAction } from "../confirm";
import { useT } from "../i18n";
import { useApp } from "../store";
import { FRAME_SIZE_LABEL } from "../optionLabels";
import { downloadScene, duplicateScene, openSceneFile } from "../sceneFiles";
import { fitWhenOpened } from "./openCreatedScene";
import { openSceneGen } from "./sceneGenStore";
import { Panel } from "./Panel";
import { RemoveSceneMessage } from "./SceneLosses";
import { markOnWorld, openWorldPin } from "./worldMapStore";

/** Escolhas de moldura da cena nova que não são um tamanho pronto. */
const NO_FRAME = "none";
const SAME_FRAME = "same";

/** O que a cena nova traz escolhido: o mesmo que a atual. */
const frameChoiceOf = (frame: SceneFrame | undefined): string => (frame ? (frameSizeIdOf(frame) ?? SAME_FRAME) : NO_FRAME);

/** A moldura de uma escolha: no desenho da atual (ou de madeira); `null` = sem moldura. */
function chosenFrame(choice: string, current: SceneFrame | undefined): SceneFrame | null {
  if (choice === SAME_FRAME && current) return current;
  const size = FRAME_SIZE_IDS.find((id) => id === choice);
  return size ? { ...FRAME_SIZES[size], style: (current ?? NEW_FRAME).style } : null;
}

type SceneRow = NonNullable<ClientState["scenes"]>[number];

/** *Marcar no mundo* (B-36): com um marcador que já leva à cena, mostra ele. Sem mapa do mundo na sessão, nada. */
function markOf(worlds: ClientState["worlds"], scene: SceneRow): { marked: boolean; run: () => void } | undefined {
  if (worlds.length === 0) return undefined;
  for (const { id, pins, places } of worlds) {
    const pin = [...pins, ...places].find((candidate) => candidate.sceneId === scene.id);
    if (pin) return { marked: true, run: () => openWorldPin(id, pin.id) };
  }
  return { marked: false, run: () => markOnWorld({ id: scene.id, name: scene.name }) };
}

/**
 * Cenas (vários mapas na sessão), só o mestre: cada uma guarda imagem e grid, mobs, NPCs, efeitos,
 * desenhos, paredes, clima e onde os aliados estavam. Trocar guarda a atual e carrega a outra.
 */
export function ScenesPanel({ state }: { state: ClientState }) {
  const t = useT();
  const scenes = state.scenes ?? [];
  const inCombat = state.battle.combat.active;
  const [adding, setAdding] = useState(false);
  const resetFile = useRef<() => void>(null);
  const [name, setName] = useState("");
  // direto do estado: o `memo` do painel (GmTabs) não compara o mapa
  const frame = useApp((app) => app.state?.battle.map.frame);
  const [frameChoice, setFrameChoice] = useState(NO_FRAME);
  const bring = useApp((app) => app.bringParty);

  async function add(open: boolean) {
    const res = await act("scene:add", {
      name:
        name.trim() ||
        freeName(
          scenes.map((scene) => scene.name),
          scenes.length + 1,
          (n) => t("scenes.defaultName", { n }),
        ),
      frame: chosenFrame(frameChoice, frame),
    });
    if (res.ok) {
      setAdding(false);
      setName("");
      const id = res.ids?.[0];
      const created = useApp.getState().state?.scenes?.find((scene) => scene.id === id);
      if (open && id && (await switchScene(state, { id, name: created?.name ?? "" }))) fitWhenOpened(id);
    }
  }

  async function open(file: File | null) {
    // Zera o campo: escolher de novo o mesmo arquivo também abre.
    resetFile.current?.();
    await openSceneFile(file);
  }

  async function remove(s: SceneRow) {
    const ok = await confirmAction({
      title: t("scenes.removeTitle", { name: s.name }),
      message: <RemoveSceneMessage />,
      confirmLabel: t("scenes.remove"),
      danger: true,
    });
    if (ok) void act("scene:remove", { id: s.id });
  }

  return (
    <Panel
      title={t("scenes.title")}
      anchor="scenes"
      aside={
        <Group gap={4} wrap="nowrap">
          <Tooltip label={t("scenes.generateTip")}>
            <Button size="compact-sm" variant="default" leftSection={<IconWand size={14} />} onClick={openSceneGen}>
              {t("scenes.generate")}
            </Button>
          </Tooltip>
          <Tooltip label={t("scenes.addTip")}>
            <Button
              size="compact-sm"
              variant="default"
              leftSection={<IconPlus size={14} />}
              onClick={() => {
                setFrameChoice(frameChoiceOf(frame));
                setAdding(true);
              }}
            >
              {t("scenes.add")}
            </Button>
          </Tooltip>
          <FileButton resetRef={resetFile} accept="application/json,.json" onChange={(file) => void open(file)}>
            {(props) => (
              <Tooltip label={t("scenes.import")}>
                <ActionIcon {...props} variant="default" aria-label={t("scenes.import")} disabled={scenes.length >= LIMITS.scenes}>
                  <IconFileImport size={14} />
                </ActionIcon>
              </Tooltip>
            )}
          </FileButton>
        </Group>
      }
    >
      {adding && (
        <Stack
          component="form"
          gap="xs"
          onSubmit={(e) => {
            e.preventDefault();
            void add(false);
          }}
        >
          <TextInput
            autoFocus
            maxLength={LIMITS.sceneName}
            placeholder={t("scenes.namePlaceholder")}
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
            aria-label={t("scenes.name")}
          />
          <Select
            label={t("mapPanel.frame")}
            description={t("scenes.frameHint")}
            allowDeselect={false}
            value={frameChoice}
            onChange={(choice) => setFrameChoice(choice ?? NO_FRAME)}
            data={[
              { value: NO_FRAME, label: t("mapPanel.frameNone") },
              ...FRAME_SIZE_IDS.map((id) => ({ value: id, label: `${t(FRAME_SIZE_LABEL[id])} (${FRAME_SIZES[id].cols} × ${FRAME_SIZES[id].rows})` })),
              ...(frame && !frameSizeIdOf(frame) ? [{ value: SAME_FRAME, label: t("scenes.frameSame", { cols: frame.cols, rows: frame.rows }) }] : []),
            ]}
          />
          <Group gap="xs" grow>
            <Button type="submit" variant="default">
              {t("scenes.create")}
            </Button>
            <Tooltip label={inCombat ? t("scenes.inCombat") : t("scenes.createOpenTip")}>
              <Button disabled={inCombat} onClick={() => void add(true)}>
                {t("scenes.createOpen")}
              </Button>
            </Tooltip>
          </Group>
        </Stack>
      )}
      <Stack gap={4}>
        {scenes.map((s) => (
          <SceneItem
            key={s.id}
            s={s}
            active={s.id === state.sceneId}
            inCombat={inCombat}
            mark={markOf(state.worlds, s)}
            full={scenes.length >= LIMITS.scenes}
            onOpen={() => void switchScene(state, s)}
            onRemove={() => void remove(s)}
          />
        ))}
      </Stack>
      <Checkbox
        label={t("scenes.bring")}
        description={t("scenes.bringHint")}
        checked={bring}
        onChange={(e) => useApp.setState({ bringParty: e.currentTarget.checked })}
      />
      <Text size="xs" c="dimmed">
        {t("scenes.hint")}
      </Text>
    </Panel>
  );
}

interface SceneItemProps {
  s: SceneRow;
  active: boolean;
  inCombat: boolean;
  mark: ReturnType<typeof markOf>;
  /** A sessão já tem todas as cenas que cabem. */
  full: boolean;
  onOpen: () => void;
  onRemove: () => void;
}

function SceneItem({ s, active, inCombat, mark, full, onOpen, onRemove }: SceneItemProps) {
  const t = useT();
  const [editing, setEditing] = useState<string | null>(null);

  if (editing !== null) {
    const save = async () => {
      if ((await act("scene:rename", { id: s.id, name: editing })).ok) setEditing(null);
    };
    return (
      <Group
        component="form"
        gap={4}
        wrap="nowrap"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <TextInput
          autoFocus
          style={{ flex: 1 }}
          maxLength={LIMITS.sceneName}
          value={editing}
          onChange={(e) => setEditing(e.currentTarget.value)}
          onKeyDown={(e) => e.key === "Escape" && setEditing(null)}
          aria-label={t("scenes.name")}
        />
        <ActionIcon type="submit" variant="filled" aria-label={t("scenes.save")}>
          <IconCheck size={14} />
        </ActionIcon>
        <ActionIcon onClick={() => setEditing(null)} aria-label={t("scenes.cancel")}>
          <IconX size={14} />
        </ActionIcon>
      </Group>
    );
  }

  // "Sem mapa" numa cena construída à mão enganava (B-84): só diz quando tem imagem.
  const detail = [...(s.hasImage ? [t("scenes.withMap")] : []), ...(s.mobs > 0 ? [t("scenes.mobs", { n: s.mobs })] : [])].join(" · ");
  return (
    <Stack gap={2} className={`scene-row ${active ? "active" : ""}`}>
      {/* O nome tem a linha inteira; os botões ficam na de baixo. */}
      <Text size="sm" fw={active ? 600 : 400} truncate title={s.name}>
        {s.name}
      </Text>
      <Group gap={6} wrap="nowrap">
        <Text size="xs" c="dimmed" truncate style={{ flex: 1, minWidth: 0 }}>
          {detail}
        </Text>
        {active ? (
          <Badge variant="light" color="bronze" size="sm">
            {t("scenes.current")}
          </Badge>
        ) : (
          <Tooltip label={inCombat ? t("scenes.inCombat") : t("scenes.openTip")}>
            <Button size="compact-sm" variant="default" disabled={inCombat} onClick={onOpen}>
              {t("scenes.open")}
            </Button>
          </Tooltip>
        )}
        <Group gap={2} wrap="nowrap" style={{ flex: "none" }}>
          {mark && (
            <Tooltip label={t(mark.marked ? "scenes.marked" : "scenes.mark")}>
              <ActionIcon size="sm" aria-label={t(mark.marked ? "scenes.marked" : "scenes.mark")} onClick={mark.run}>
                <IconMapPin size={14} />
              </ActionIcon>
            </Tooltip>
          )}
          <Tooltip label={t("scenes.rename")}>
            <ActionIcon size="sm" aria-label={t("scenes.rename")} onClick={() => setEditing(s.name)}>
              <IconPencil size={14} />
            </ActionIcon>
          </Tooltip>
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <Tooltip label={t("scenes.more")}>
                <ActionIcon size="sm" aria-label={t("scenes.more")}>
                  <IconDots size={14} />
                </ActionIcon>
              </Tooltip>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item leftSection={<IconCopy size={14} />} disabled={full} onClick={() => void duplicateScene(s.id)}>
                {t("scenes.duplicate")}
              </Menu.Item>
              <Tooltip label={t("scenes.downloadTip")} position="bottom">
                <Menu.Item leftSection={<IconDownload size={14} />} onClick={() => void downloadScene(s)}>
                  {t("scenes.download")}
                </Menu.Item>
              </Tooltip>
            </Menu.Dropdown>
          </Menu>
          {!active && (
            <Tooltip label={t("scenes.remove")}>
              <ActionIcon size="sm" color="red" aria-label={t("scenes.remove")} onClick={onRemove}>
                <IconTrash size={14} />
              </ActionIcon>
            </Tooltip>
          )}
        </Group>
      </Group>
    </Stack>
  );
}
