import { ActionIcon, Badge, Button, Checkbox, Group, Stack, Text, TextInput, Tooltip } from "@mantine/core";
import { IconCheck, IconMapPin, IconPencil, IconPlus, IconTrash, IconWand, IconX } from "@tabler/icons-react";
import { LIMITS, type ClientState } from "@rpg/shared";
import { useState } from "react";
import { act } from "../actions";
import { freeName } from "../freeName";
import { switchScene } from "../commands";
import { confirmAction } from "../confirm";
import { useT } from "../i18n";
import { useApp } from "../store";
import { openSceneGen } from "./sceneGenStore";
import { Panel } from "./Panel";
import { RemoveSceneMessage } from "./SceneLosses";
import { markOnWorld, openWorldPin } from "./worldMapStore";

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
  const [name, setName] = useState("");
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
    });
    if (res.ok) {
      setAdding(false);
      setName("");
      const id = res.ids?.[0];
      const created = useApp.getState().state?.scenes?.find((scene) => scene.id === id);
      if (open && id) void switchScene(state, { id, name: created?.name ?? "" });
    }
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
            <Button size="compact-sm" variant="default" leftSection={<IconPlus size={14} />} onClick={() => setAdding(true)}>
              {t("scenes.add")}
            </Button>
          </Tooltip>
        </Group>
      }
    >
      {adding && (
        <Group
          component="form"
          gap="xs"
          wrap="nowrap"
          onSubmit={(e) => {
            e.preventDefault();
            void add(false);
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
          <Button type="submit" variant="default">
            {t("scenes.create")}
          </Button>
          <Tooltip label={inCombat ? t("scenes.inCombat") : t("scenes.createOpenTip")}>
            <Button disabled={inCombat} onClick={() => void add(true)}>
              {t("scenes.createOpen")}
            </Button>
          </Tooltip>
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
