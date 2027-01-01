import { Button, Group, Menu, Paper, Text } from "@mantine/core";
import { IconDownload } from "@tabler/icons-react";
import { useEffect } from "react";
import { create } from "zustand";
import { useT } from "../i18n";
import { desktop, type NewVersion } from "../sessionFile";
import { useApp } from "../store";
import { useTour } from "../tour/runTrail";

const DISMISSED_KEY = "rpg.versionDismissed";

function readDismissed(): string {
  try {
    return localStorage.getItem(DISMISSED_KEY) ?? "";
  } catch {
    return "";
  }
}

/** Versão mais nova que a do app, e a última que o mestre dispensou com *Agora não*. */
const useNewVersion = create<{ found: NewVersion | null; dismissed: string }>(() => ({ found: null, dismissed: readDismissed() }));

function dismiss(version: string) {
  useNewVersion.setState({ dismissed: version });
  try {
    localStorage.setItem(DISMISSED_KEY, version);
  } catch {
    // sem armazenamento: o aviso volta ao abrir de novo
  }
}

/** Endereço de fora: no app, o Electron o abre no navegador da pessoa. */
function openOutside(url: string) {
  window.open(url, "_blank", "noopener");
}

/**
 * Aviso de versão nova (B-03), no canto do mapa: só no app do mestre, uma vez por versão, fora de combate e depois do
 * convite para o tutorial, que usa o mesmo lugar.
 */
export function VersionOffer() {
  const t = useT();
  const { found, dismissed } = useNewVersion();
  const inCombat = useApp((app) => app.state?.battle.combat.active ?? false);
  const tourBusy = useTour((tour) => !tour.offered.includes("gm") || tour.trailId !== null || tour.listOpen);
  useEffect(() => {
    void desktop?.findNewVersion().then((version) => useNewVersion.setState({ found: version }));
  }, []);
  if (!found || found.version === dismissed || inCombat || tourBusy) return null;
  return (
    <Paper className="tour-offer plaque" p="sm" shadow="md" role="status">
      <Text ff="heading" fw={700} size="sm" c="bronze.4" mb={4}>
        {t("version.title", { version: found.version })}
      </Text>
      <Text size="sm" mb="sm">
        {t("version.text")}
      </Text>
      <Group justify="space-between" gap="xs">
        <Button size="compact-sm" variant="subtle" color="gray" onClick={() => dismiss(found.version)}>
          {t("version.later")}
        </Button>
        <Group gap="xs">
          <Button size="compact-sm" variant="default" onClick={() => openOutside(found.notesUrl)}>
            {t("version.notes")}
          </Button>
          <Button
            size="compact-sm"
            onClick={() => {
              openOutside(found.downloadUrl);
              dismiss(found.version);
            }}
          >
            {t("version.download")}
          </Button>
        </Group>
      </Group>
    </Paper>
  );
}

/** O mesmo aviso no menu do nome: continua ali depois do *Agora não*. */
export function VersionMenuItem() {
  const t = useT();
  const found = useNewVersion((state) => state.found);
  if (!found) return null;
  return (
    <Menu.Item color="bronze" leftSection={<IconDownload size={14} />} onClick={() => openOutside(found.notesUrl)}>
      {t("version.title", { version: found.version })}
    </Menu.Item>
  );
}
