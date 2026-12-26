import { ActionIcon, Badge, Button, Checkbox, Group, Stack, Text, TextInput, Tooltip } from "@mantine/core";
import { IconCheck, IconMapPin, IconPencil, IconPlus, IconTrash, IconX } from "@tabler/icons-react";
import { LIMITS, type ClientState } from "@rpg/shared";
import { useState } from "react";
import { act } from "../actions";
import { switchScene } from "../commands";
import { confirmAction } from "../confirm";
import { useT } from "../i18n";
import { useApp } from "../store";
import { Panel } from "./Panel";
import { RemoveSceneMessage } from "./SceneLosses";
import { markOnWorld, openWorldPin } from "./worldMapStore";

type SceneRow = NonNullable<ClientState["scenes"]>[number];

/** *Marcar no mundo* (B-36): com um marcador que já leva à cena, mostra ele. Sem mapa do mundo na sessão, nada. */
function markOf(worlds: ClientState["worlds"], scene: SceneRow): { marked: boolean; run: () => void } | undefined {
  if (worlds.length === 0) return undefined;
  for (const { id, pins } of worlds) {
    const pin = pins.find((candidate) => candidate.sceneId === scene.id);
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
  const [name, setName] = useState("");
  // Levar o grupo: depois de abrir, o mestre clica no mapa onde os aliados chegam.
  const [bring, setBring] = useState(false);

  async function add() {
    const res = await act("scene:add", { name: name.trim() || t("scenes.defaultName", { n: scenes.length + 1 }) });
    if (res.ok) {
      setAdding(false);
      setName("");
    }
  }

  async function open(s: SceneRow) {
    const opened = await switchScene(state, s);
    if (opened && bring && state.allies.length > 0) useApp.setState({ gathering: true, placing: null, tool: "move" });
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
        <Tooltip label={t("scenes.addTip")}>
          <Button size="compact-sm" variant="default" leftSection={<IconPlus size={14} />} onClick={() => setAdding(true)}>
            {t("scenes.add")}
          </Button>
        </Tooltip>
      }
    >
      {adding && (
        <Group
          component="form"
          gap="xs"
          wrap="nowrap"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <TextInput
            autoFocus
            style={{ flex: 1 }}
            maxLength={LIMITS.sceneName}
            placeholder={t("scenes.namePlaceholder")}
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
            aria-label={t("scenes.name")}
          />
          <Button type="submit">{t("scenes.create")}</Button>
        </Group>
      )}
      <Stack gap={4}>
        {scenes.map((s) => (
          <SceneItem
            key={s.id}
            s={s}
            active={s.id === state.sceneId}
            inCombat={inCombat}
            mark={markOf(state.worlds, s)}
            onOpen={() => void open(s)}
            onRemove={() => void remove(s)}
          />
        ))}
      </Stack>
      {scenes.length > 1 && (
        <Checkbox label={t("scenes.bring")} description={t("scenes.bringHint")} checked={bring} onChange={(e) => setBring(e.currentTarget.checked)} />
      )}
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
  onOpen: () => void;
  onRemove: () => void;
}

function SceneItem({ s, active, inCombat, mark, onOpen, onRemove }: SceneItemProps) {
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

  const detail = [s.hasImage ? t("scenes.withMap") : t("scenes.noMap"), t("scenes.mobs", { n: s.mobs })].join(" · ");
  return (
    <Group gap={6} wrap="nowrap" className={`scene-row hover-row ${active ? "active" : ""}`}>
      <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
        <Text size="sm" fw={active ? 600 : 400} truncate title={s.name}>
          {s.name}
        </Text>
        <Text size="xs" c="dimmed" truncate>
          {detail}
        </Text>
      </Stack>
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
      {/* Renomear e apagar: só com o mouse em cima (B-32). */}
      <span className="row-actions">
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
        {!active && (
          <Tooltip label={t("scenes.remove")}>
            <ActionIcon size="sm" color="red" aria-label={t("scenes.remove")} onClick={onRemove}>
              <IconTrash size={14} />
            </ActionIcon>
          </Tooltip>
        )}
      </span>
    </Group>
  );
}
