import { ActionIcon, Button, Center, FileButton, Group, Loader, Modal, SegmentedControl, Select, Stack, Switch, Text, TextInput, Tooltip } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { IconCheck, IconPencil, IconPhoto, IconPlus, IconTrash, IconWorld, IconX } from "@tabler/icons-react";
import { isWorldPicture, LIMITS, WORLD_STYLES, type WorldEntry, type WorldGround, type WorldPicture } from "@rpg/shared";
import { useEffect, useState } from "react";
import { act } from "../actions";
import { confirmAction, useOpenUntilKeyEnds, useQuestionOpen } from "../confirm";
import { useT } from "../i18n";
import { worldPictureFromFile } from "../images";
import { usePreparedWorld } from "../map/world/worldClient";
import { toast } from "../notify";
import { useApp } from "../store";
import { forgetLandsExcept, useWorldLand } from "../worldLands";
import { EmptyState } from "./EmptyState";
import { useJournalWindow } from "./JournalWindow";
import { useSceneGenOpen } from "./sceneGenStore";
import { WORLD_STYLE_LABEL } from "../optionLabels";
import { WorldGenDialog } from "./WorldGenDialog";
import { openWorldGen, useWorldGenOpen } from "./worldGenStore";
import { closeWorldMap, openWorldMap, pickWorldMap, useWorldMapOpen } from "./worldMapStore";
import { WorldEditor } from "./WorldEditor";
import { WorldImageDialog } from "./WorldImageDialog";

const NO_WORLDS: WorldEntry[] = [];
/** Logo abaixo das outras janelas (200 no Mantine). */
const UNDER_DIALOGS = 199;

/** Botão do topo: o mestre sempre tem (é por ele que cria o primeiro mapa); o jogador, quando o mestre libera um. */
export function WorldMapButton() {
  const t = useT();
  const shown = useApp((s) => s.state?.self.role === "gm" || (s.state?.worlds.length ?? 0) > 0);
  if (!shown) return null;
  return (
    <Tooltip label={t("worldMap.title")}>
      <ActionIcon variant="default" size="lg" aria-label={t("worldMap.title")} onClick={openWorldMap}>
        <IconWorld size={18} />
      </ActionIcon>
    </Tooltip>
  );
}

/**
 * Mapa do mundo (B-36, docs/design/mundo.md): uma janela por cima da mesa, com qualquer cena nela. O mundo não é cena: os
 * marcadores é que levam às cenas. O mestre cria, edita e escolhe qual os jogadores podem abrir; o jogador só vê esse, sem
 * os segredos. Montada uma vez no Shell.
 */
export function WorldMapWindow({ fullScreen = false }: { fullScreen?: boolean }) {
  const t = useT();
  const open = useWorldMapOpen((s) => s.open);
  const worldId = useWorldMapOpen((s) => s.worldId);
  // Esc larga primeiro o que está na mão; e com outra janela por cima, fecha só ela
  const busy = useWorldMapOpen((s) => s.tool !== null || s.pickedId !== null);
  const makingScene = useSceneGenOpen((s) => s.open);
  const makingWorld = useOpenUntilKeyEnds(useWorldGenOpen((s) => s.open));
  const reading = useJournalWindow((s) => s.open);
  const confirming = useQuestionOpen();
  /** *Trocar imagem*: a nova, à espera do sim do mestre. */
  const [replacing, setReplacing] = useState<{ worldId: string; next: WorldPicture } | null>(null);
  const dialogOver = useOpenUntilKeyEnds(makingScene || reading || replacing !== null);
  const covered = dialogOver || makingWorld || confirming;
  const worlds = useApp((s) => s.state?.worlds ?? NO_WORLDS);
  const gm = useApp((s) => s.state?.self.role === "gm");
  useEffect(() => forgetLandsExcept(worlds), [worlds]);
  // o escolhido; senão, o dos jogadores; senão, o primeiro
  const entry = worlds.find((world) => world.id === worldId) ?? worlds.find((world) => world.shared) ?? worlds[0];
  return (
    <>
      {gm && <WorldGenDialog />}
      <Modal
        // Aberta, e o mestre recolheu ou apagou o mundo: fecha para o jogador. Sem mapa, sai de trás de *Novo mapa do mundo*.
        opened={open && (entry !== undefined || (gm && !makingWorld))}
        onClose={closeWorldMap}
        // Gerar cena, mapa novo e o diário abrem por cima dela
        zIndex={UNDER_DIALOGS}
        closeOnEscape={!busy && !covered}
        title={t("worldMap.title")}
        fullScreen={fullScreen}
        size={entry ? "min(1500px, 94vw)" : "md"}
        centered
        styles={{ content: { display: "flex", flexDirection: "column" }, body: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" } }}
      >
        {entry ? (
          <OpenWorld
            key={entry.id}
            entry={entry}
            worlds={worlds}
            fullScreen={fullScreen}
            gm={gm}
            covered={covered}
            replacing={replacing}
            onReplace={setReplacing}
          />
        ) : (
          <EmptyState
            icon={IconWorld}
            title={t("worldMap.emptyTitle")}
            text={t("worldMap.empty")}
            action={
              <Button mt="xs" leftSection={<IconPlus size={14} />} onClick={openWorldGen}>
                {t("worldMap.add")}
              </Button>
            }
          />
        )}
      </Modal>
    </>
  );
}

interface OpenWorldProps {
  entry: WorldEntry;
  worlds: WorldEntry[];
  fullScreen: boolean;
  gm: boolean;
  covered: boolean;
  replacing: { worldId: string; next: WorldPicture } | null;
  onReplace: (replacing: OpenWorldProps["replacing"]) => void;
}

function OpenWorld({ entry, worlds, fullScreen, gm, covered, replacing, onReplace }: OpenWorldProps) {
  const land = useWorldLand(entry);
  const picture = land && isWorldPicture(land) ? land : null;
  return (
    <>
      {gm && <WorldControls entry={entry} worlds={worlds} picture={picture} onReplace={(next) => onReplace({ worldId: entry.id, next })} />}
      <WorldMapView entry={entry} land={land} fullScreen={fullScreen} gm={gm} covered={covered} />
      {gm && picture && replacing?.worldId === entry.id && (
        <WorldImageDialog entry={entry} current={picture} next={replacing.next} onClose={() => onReplace(null)} />
      )}
    </>
  );
}

interface WorldControlsProps {
  entry: WorldEntry;
  worlds: WorldEntry[];
  /** A imagem de agora; `null` no mundo gerado e enquanto ela não chega. */
  picture: WorldPicture | null;
  onReplace: (next: WorldPicture) => void;
}

/** Só o mestre: qual mapa, o nome dele, o estilo, a imagem e se os jogadores podem abrir. */
function WorldControls({ entry, worlds, picture, onReplace }: WorldControlsProps) {
  const t = useT();
  const [renaming, setRenaming] = useState(false);
  const [reading, setReading] = useState(false);
  const name = entry.name ?? "";

  async function pickImage(file: File | null) {
    if (!file) return;
    setReading(true);
    try {
      onReplace(await worldPictureFromFile(file));
    } catch (error) {
      toast({ kind: "error", text: error instanceof Error ? error.message : t("image.openFailed") });
    } finally {
      setReading(false);
    }
  }

  async function remove() {
    const ok = await confirmAction({
      title: t("worldMap.removeTitle", { name }),
      message: t("worldMap.removeMessage"),
      confirmLabel: t("worldMap.remove"),
      danger: true,
    });
    if (ok) void act("world:delete", { id: entry.id });
  }

  return (
    <Stack gap="xs" mb="sm">
      <Group gap="xs">
        {renaming ? (
          <RenameWorld entry={entry} onDone={() => setRenaming(false)} />
        ) : (
          <>
            {worlds.length > 1 ? (
              <Select
                aria-label={t("worldMap.pick")}
                data={worlds.map((world) => ({ value: world.id, label: world.name ?? "" }))}
                value={entry.id}
                allowDeselect={false}
                onChange={(id) => id && pickWorldMap(id)}
              />
            ) : (
              <Text fw={600} truncate title={name} maw={320}>
                {name}
              </Text>
            )}
            <Tooltip label={t("worldMap.rename")}>
              <ActionIcon aria-label={t("worldMap.rename")} onClick={() => setRenaming(true)}>
                <IconPencil size={16} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label={t("worldMap.remove")}>
              <ActionIcon color="red" aria-label={t("worldMap.remove")} onClick={() => void remove()}>
                <IconTrash size={16} />
              </ActionIcon>
            </Tooltip>
          </>
        )}
        <Button variant="default" ml="auto" leftSection={<IconPlus size={14} />} onClick={openWorldGen}>
          {t("worldMap.add")}
        </Button>
      </Group>
      <Group gap="md">
        <SegmentedControl
          aria-label={t("worldGen.style")}
          value={entry.style}
          onChange={(value) => {
            const style = WORLD_STYLES.find((candidate) => candidate === value);
            if (style) void act("world:style", { id: entry.id, style });
          }}
          data={WORLD_STYLES.map((style) => ({ value: style, label: t(WORLD_STYLE_LABEL[style]) }))}
        />
        {entry.size && (
          <FileButton onChange={(file) => void pickImage(file)} accept="image/png,image/jpeg,image/webp">
            {(button) => (
              <Button {...button} variant="default" loading={reading} disabled={!picture} leftSection={<IconPhoto size={16} />}>
                {t("worldGen.changePicture")}
              </Button>
            )}
          </FileButton>
        )}
        <Tooltip label={t("worldMap.shareTip")} multiline maw={300}>
          <Switch
            label={t("worldMap.share")}
            checked={entry.shared}
            onChange={(event) => void act("world:share", { id: event.currentTarget.checked ? entry.id : null })}
          />
        </Tooltip>
      </Group>
    </Stack>
  );
}

function RenameWorld({ entry, onDone }: { entry: WorldEntry; onDone: () => void }) {
  const t = useT();
  const [name, setName] = useState(entry.name ?? "");
  async function save() {
    if ((await act("world:rename", { id: entry.id, name })).ok) onDone();
  }
  return (
    <Group
      component="form"
      gap={4}
      wrap="nowrap"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <TextInput
        autoFocus
        w={280}
        maxLength={LIMITS.sceneName}
        value={name}
        aria-label={t("worldGen.name")}
        onChange={(event) => setName(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          // o Esc é do campo, não da janela
          event.nativeEvent.stopImmediatePropagation();
          onDone();
        }}
      />
      <ActionIcon type="submit" variant="filled" aria-label={t("scenes.save")}>
        <IconCheck size={14} />
      </ActionIcon>
      <ActionIcon onClick={onDone} aria-label={t("scenes.cancel")}>
        <IconX size={14} />
      </ActionIcon>
    </Group>
  );
}

interface WorldMapViewProps extends Pick<OpenWorldProps, "entry" | "fullScreen" | "gm" | "covered"> {
  land: WorldGround | WorldPicture | null | undefined;
}

function WorldMapView({ entry, land, fullScreen, gm, covered }: WorldMapViewProps) {
  const t = useT();
  const { ref, width, height } = useElementSize<HTMLDivElement>();
  const world = usePreparedWorld(land ?? null);
  return (
    <div ref={ref} style={{ position: "relative", ...(fullScreen ? { flex: 1, minHeight: 0 } : { height: "min(74vh, 900px)" }) }}>
      {world && width > 0 && height > 0 ? (
        <div style={{ position: "absolute", inset: 0 }}>
          <WorldEditor
            key={entry.land}
            covered={covered}
            world={world}
            entry={entry}
            width={Math.floor(width)}
            height={Math.floor(height)}
            compact={fullScreen}
            gm={gm}
          />
        </div>
      ) : (
        <Center h="100%">{land === null ? <Text c="dimmed">{t("worldMap.failed")}</Text> : <Loader aria-label={t("worldMap.loading")} />}</Center>
      )}
    </div>
  );
}
