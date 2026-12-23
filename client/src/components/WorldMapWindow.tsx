import { ActionIcon, Button, Center, Group, Loader, Modal, SegmentedControl, Select, Switch, Text, Tooltip } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { IconWorld } from "@tabler/icons-react";
import { WORLD_STYLES, type WorldEntry } from "@rpg/shared";
import { act } from "../actions";
import { switchScene } from "../commands";
import { useT } from "../i18n";
import { usePreparedWorld } from "../map/world/worldClient";
import { useApp } from "../store";
import { useWorldLand } from "../worldLands";
import { useJournalWindow } from "./JournalWindow";
import { fitWhenOpened } from "./openCreatedScene";
import { useSceneGenOpen } from "./sceneGenStore";
import { STYLE_LABEL } from "./WorldGenDialog";
import { closeWorldMap, openWorldMap, pickWorldMap, useWorldMapOpen } from "./worldMapStore";
import { WorldEditor } from "./WorldEditor";

const NO_WORLDS: WorldEntry[] = [];
/** Logo abaixo das outras janelas (200 no Mantine). */
const UNDER_DIALOGS = 199;

/** Botão do topo: some enquanto a pessoa não tem mundo para abrir (para o jogador, até o mestre liberar um). */
export function WorldMapButton() {
  const t = useT();
  const any = useApp((s) => (s.state?.worlds.length ?? 0) > 0);
  if (!any) return null;
  return (
    <Tooltip label={t("worldMap.title")}>
      <ActionIcon variant="default" size="lg" aria-label={t("worldMap.title")} onClick={openWorldMap}>
        <IconWorld size={18} />
      </ActionIcon>
    </Tooltip>
  );
}

/**
 * Mapa do mundo (B-36, docs/design/mundo.md): o mundo por cima da mesa, com qualquer cena no mapa. O mestre escolhe qual
 * os jogadores podem abrir; o jogador só vê esse, com o que a névoa e os segredos deixam. Montada uma vez no Shell.
 */
export function WorldMapWindow({ fullScreen = false }: { fullScreen?: boolean }) {
  const t = useT();
  const open = useWorldMapOpen((s) => s.open);
  const sceneId = useWorldMapOpen((s) => s.sceneId);
  // Esc larga primeiro o que está na mão; e com outra janela por cima, fecha só ela
  const busy = useWorldMapOpen((s) => s.tool !== null || s.pickedId !== null);
  const covered = useSceneGenOpen((s) => s.open);
  const reading = useJournalWindow((s) => s.open);
  const worlds = useApp((s) => s.state?.worlds ?? NO_WORLDS);
  const gm = useApp((s) => s.state?.self.role === "gm");
  const currentSceneId = useApp((s) => s.state?.sceneId);
  // o escolhido; senão, o da cena no mapa; senão, o dos jogadores; senão, o primeiro
  const entry =
    worlds.find((world) => world.sceneId === sceneId) ??
    worlds.find((world) => world.sceneId === currentSceneId) ??
    worlds.find((world) => world.shared) ??
    worlds[0];
  // Aberta, e o mestre recolheu o mundo (ou apagou a cena): fecha.
  const opened = open && entry !== undefined;
  return (
    <Modal
      opened={opened}
      onClose={closeWorldMap}
      // Gerar cena e o diário abrem por cima dela
      zIndex={UNDER_DIALOGS}
      closeOnEscape={!busy && !covered && !reading}
      title={t("worldMap.title")}
      fullScreen={fullScreen}
      size="min(1500px, 94vw)"
      centered
      styles={{ content: { display: "flex", flexDirection: "column" }, body: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" } }}
    >
      {entry && (
        <>
          {gm && <WorldControls entry={entry} worlds={worlds} />}
          <WorldPicture entry={entry} fullScreen={fullScreen} gm={gm} />
        </>
      )}
    </Modal>
  );
}

/** Só o mestre: qual mundo, o estilo e se os jogadores podem abrir. */
function WorldControls({ entry, worlds }: { entry: WorldEntry; worlds: WorldEntry[] }) {
  const t = useT();
  const scenes = useApp((s) => s.state?.scenes);
  const onMap = useApp((s) => s.state?.sceneId === entry.sceneId);
  const inCombat = useApp((s) => s.state?.battle.combat.active ?? false);
  const nameOf = (id: string) => scenes?.find((scene) => scene.id === id)?.name ?? "";

  async function openScene() {
    const { state } = useApp.getState();
    if (!state || !(await switchScene(state, { id: entry.sceneId, name: nameOf(entry.sceneId) }))) return;
    closeWorldMap();
    fitWhenOpened(entry.sceneId);
  }

  return (
    <Group gap="md" mb="sm">
      {worlds.length > 1 ? (
        <Select
          aria-label={t("worldMap.pick")}
          data={worlds.map((world) => ({ value: world.sceneId, label: nameOf(world.sceneId) }))}
          value={entry.sceneId}
          allowDeselect={false}
          onChange={(id) => id && pickWorldMap(id)}
        />
      ) : (
        <Text fw={600}>{nameOf(entry.sceneId)}</Text>
      )}
      <Tooltip label={t("worldMap.shareTip")} multiline maw={300}>
        <Switch
          label={t("worldMap.share")}
          checked={entry.shared}
          onChange={(event) => void act("world:share", { id: event.currentTarget.checked ? entry.sceneId : null })}
        />
      </Tooltip>
      <SegmentedControl
        aria-label={t("worldGen.style")}
        value={entry.style}
        onChange={(value) => {
          const style = WORLD_STYLES.find((candidate) => candidate === value);
          if (style) void act("world:style", { id: entry.sceneId, style });
        }}
        data={WORLD_STYLES.map((style) => ({ value: style, label: t(STYLE_LABEL[style]) }))}
      />
      {!onMap && (
        <Tooltip label={t("scenes.inCombat")} disabled={!inCombat}>
          <Button variant="default" ml="auto" data-disabled={inCombat || undefined} onClick={() => !inCombat && void openScene()}>
            {t("worldMap.openScene")}
          </Button>
        </Tooltip>
      )}
    </Group>
  );
}

function WorldPicture({ entry, fullScreen, gm }: { entry: WorldEntry; fullScreen: boolean; gm: boolean }) {
  const t = useT();
  const { ref, width, height } = useElementSize<HTMLDivElement>();
  const land = useWorldLand(entry.sceneId);
  const world = usePreparedWorld(land ?? null);
  return (
    <div ref={ref} style={{ position: "relative", ...(fullScreen ? { flex: 1, minHeight: 0 } : { height: "min(74vh, 900px)" }) }}>
      {world && width > 0 && height > 0 ? (
        <div style={{ position: "absolute", inset: 0 }}>
          <WorldEditor key={entry.sceneId} world={world} entry={entry} width={Math.floor(width)} height={Math.floor(height)} compact={fullScreen} gm={gm} />
        </div>
      ) : (
        <Center h="100%">{land === null ? <Text c="dimmed">{t("worldMap.failed")}</Text> : <Loader aria-label={t("worldMap.loading")} />}</Center>
      )}
    </div>
  );
}
