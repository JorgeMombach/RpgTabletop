import { ActionIcon, Button, FileButton, Group, Menu, Stack, Text, TextInput, Tooltip } from "@mantine/core";
import { IconCheck, IconDots, IconDownload, IconFileImport, IconPackages, IconPencil, IconPlus, IconTrash, IconX } from "@tabler/icons-react";
import { LIMITS, type GridKind, type KitSummary } from "@rpg/shared";
import { useRef, useState } from "react";
import { act } from "../actions";
import { confirmAction } from "../confirm";
import { useT } from "../i18n";
import { downloadKit, openKitFile } from "../kitFiles";
import { startKitArea, startKitPlace } from "../map/kits/kitTool";
import { EmptyState } from "./EmptyState";
import { Panel } from "./Panel";

/** Conjuntos prontos (B-89), só o mestre: um pedaço de cena guardado na sessão, para pôr em qualquer lugar. */
export function KitsPanel({ kits, grid }: { kits: KitSummary[]; grid: GridKind }) {
  const t = useT();
  const resetFile = useRef<() => void>(null);
  const full = kits.length >= LIMITS.kits;

  async function open(file: File | null) {
    // Zera o campo: escolher de novo o mesmo arquivo também abre.
    resetFile.current?.();
    await openKitFile(file);
  }

  return (
    <Panel
      title={t("kits.title")}
      anchor="kits"
      aside={
        <Group gap={4} wrap="nowrap">
          <Tooltip label={t("kits.addTip")}>
            <Button size="compact-sm" variant="default" leftSection={<IconPlus size={14} />} disabled={full} onClick={startKitArea}>
              {t("kits.add")}
            </Button>
          </Tooltip>
          <FileButton resetRef={resetFile} accept="application/json,.json" onChange={(file) => void open(file)}>
            {(props) => (
              <Tooltip label={t("kits.import")}>
                <ActionIcon {...props} variant="default" aria-label={t("kits.import")} disabled={full}>
                  <IconFileImport size={14} />
                </ActionIcon>
              </Tooltip>
            )}
          </FileButton>
        </Group>
      }
    >
      {kits.length === 0 ? (
        <EmptyState icon={IconPackages} title={t("kits.emptyTitle")} text={t("kits.empty")} compact />
      ) : (
        <Stack gap={4}>
          {kits.map((kit) => (
            <KitItem key={kit.id} kit={kit} fits={kit.grid === grid} />
          ))}
        </Stack>
      )}
    </Panel>
  );
}

function KitItem({ kit, fits }: { kit: KitSummary; fits: boolean }) {
  const t = useT();
  const [editing, setEditing] = useState<string | null>(null);

  if (editing !== null) {
    const save = async () => {
      if ((await act("kit:rename", { id: kit.id, name: editing })).ok) setEditing(null);
    };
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
          style={{ flex: 1 }}
          maxLength={LIMITS.kitName}
          value={editing}
          onChange={(event) => setEditing(event.currentTarget.value)}
          onKeyDown={(event) => event.key === "Escape" && setEditing(null)}
          aria-label={t("kits.name")}
        />
        <ActionIcon type="submit" variant="filled" aria-label={t("common.save")}>
          <IconCheck size={14} />
        </ActionIcon>
        <ActionIcon onClick={() => setEditing(null)} aria-label={t("common.cancel")}>
          <IconX size={14} />
        </ActionIcon>
      </Group>
    );
  }

  async function remove() {
    const confirmed = await confirmAction({
      title: t("kits.removeTitle", { name: kit.name }),
      message: t("kits.removeMessage"),
      confirmLabel: t("kits.remove"),
      danger: true,
    });
    if (confirmed) void act("kit:remove", { id: kit.id });
  }

  const detail = [
    ...(kit.creatures > 0 ? [t("kits.creatures", { n: kit.creatures })] : []),
    ...(kit.things > 0 ? [t("kits.things", { n: kit.things })] : []),
  ].join(" · ");
  return (
    <Stack gap={2} className="scene-row">
      <Text size="sm" truncate title={kit.name}>
        {kit.name}
      </Text>
      <Group gap={6} wrap="nowrap">
        <Text size="xs" c="dimmed" truncate title={detail} style={{ flex: 1, minWidth: 0 }}>
          {detail}
        </Text>
        <Tooltip label={t(fits ? "kits.placeTip" : "kits.otherGrid")}>
          <Button size="compact-sm" variant="default" disabled={!fits} onClick={() => void startKitPlace(kit)}>
            {t("kits.place")}
          </Button>
        </Tooltip>
        <Menu position="bottom-end" withinPortal>
          <Menu.Target>
            <Tooltip label={t("kits.more")}>
              <ActionIcon size="sm" aria-label={t("kits.more")}>
                <IconDots size={14} />
              </ActionIcon>
            </Tooltip>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item leftSection={<IconPencil size={14} />} onClick={() => setEditing(kit.name)}>
              {t("scenes.rename")}
            </Menu.Item>
            <Tooltip label={t("scenes.downloadTip")} position="bottom">
              <Menu.Item leftSection={<IconDownload size={14} />} onClick={() => void downloadKit(kit)}>
                {t("scenes.download")}
              </Menu.Item>
            </Tooltip>
            <Menu.Item color="red" leftSection={<IconTrash size={14} />} onClick={() => void remove()}>
              {t("kits.remove")}
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </Group>
    </Stack>
  );
}
