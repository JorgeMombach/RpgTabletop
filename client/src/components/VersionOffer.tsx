import { Button, Group, Menu, Paper, Progress, Text } from "@mantine/core";
import { IconDownload } from "@tabler/icons-react";
import { useEffect } from "react";
import { create } from "zustand";
import { identityOf } from "@rpg/shared";
import { t as translate, useT } from "../i18n";
import { toast } from "../notify";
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

interface NewVersionState {
  /** Versão mais nova que a do app. */
  found: NewVersion | null;
  /** A última que o mestre dispensou com *Agora não*. */
  dismissed: string;
  /** Só no app instalado, depois do sim do mestre. */
  update: "none" | "downloading" | "ready";
  percent: number;
  /** Escondeu o cartão do andamento; ele volta quando a versão fica pronta. */
  hidden: boolean;
}

export const useNewVersion = create<NewVersionState>(() => ({
  found: null,
  dismissed: readDismissed(),
  update: "none",
  percent: 0,
  hidden: false,
}));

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

/** O número como a pessoa lê: no app DEV, com o commit entre parênteses. */
function readable(found: NewVersion): string {
  return identityOf(found.version).versionLabel;
}

/** App instalado: baixa enquanto a mesa continua; quem instala é o app, ao fechar. */
async function updateOnClose(found: NewVersion) {
  if (!desktop || useNewVersion.getState().update !== "none") return;
  useNewVersion.setState({ update: "downloading", percent: 0, hidden: false });
  const downloaded = await desktop.downloadUpdate((percent) => useNewVersion.setState({ percent }));
  useNewVersion.setState({ update: downloaded ? "ready" : "none", hidden: false });
  // Pronta: quem avisa é o cartão, que fica até ser fechado. Um aviso rápido poderia passar sem ninguém ver.
  if (downloaded) return;
  const version = readable(found);
  const retry = { label: translate("version.retry"), run: () => void updateOnClose(found), onward: true };
  toast({ kind: "error", text: translate("version.failed", { version }), action: retry }, 12_000);
}

/**
 * Aviso de versão nova (B-03), no canto do mapa: só no app do mestre, uma vez por versão, fora de combate e depois do
 * convite para o tutorial, que usa o mesmo lugar. Aceita a atualização, mostra o andamento: fechar antes do fim a perde.
 */
export function VersionOffer() {
  const t = useT();
  const { found, dismissed, update, hidden } = useNewVersion();
  const inCombat = useApp((app) => app.state?.battle.combat.active ?? false);
  const tourBusy = useTour((tour) => !tour.offered.includes("gm") || tour.trailId !== null || tour.listOpen);
  useEffect(() => {
    void desktop?.findNewVersion().then((version) => useNewVersion.setState({ found: version }));
  }, []);
  if (!found || inCombat || tourBusy) return null;
  if (update !== "none") return hidden ? null : <UpdateProgress version={readable(found)} />;
  if (found.version === dismissed) return null;
  return (
    <Paper className="tour-offer plaque" p="sm" shadow="md" role="status">
      <Text ff="heading" fw={700} size="sm" c="bronze.4" mb={4}>
        {t("version.title", { version: readable(found) })}
      </Text>
      <Text size="sm" mb="sm">
        {t(found.installsOnClose ? "version.installText" : "version.text")}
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
              if (found.installsOnClose) return void updateOnClose(found);
              openOutside(found.downloadUrl);
              dismiss(found.version);
            }}
          >
            {t(found.installsOnClose ? "version.install" : "version.download")}
          </Button>
        </Group>
      </Group>
    </Paper>
  );
}

/** O que acontece depois do *Atualizar*: baixando, e então pronta para entrar quando o app fechar. */
function UpdateProgress({ version }: { version: string }) {
  const t = useT();
  const { update, percent } = useNewVersion();
  const ready = update === "ready";
  return (
    <Paper className="tour-offer plaque" p="sm" shadow="md" role="status">
      <Text ff="heading" fw={700} size="sm" c="bronze.4" mb={4}>
        {t(ready ? "version.readyTitle" : "version.downloadingTitle", { version })}
      </Text>
      {!ready && (
        <Group gap="sm" wrap="nowrap" mb={4}>
          <Progress value={percent} flex={1} aria-label={t("version.downloadingTitle", { version })} />
          <Text size="sm">{percent}%</Text>
        </Group>
      )}
      <Text size="sm" mb="xs">
        {t(ready ? "version.ready" : "version.downloadingText")}
      </Text>
      <Group justify="flex-end">
        <Button size="compact-sm" variant="default" onClick={() => useNewVersion.setState({ hidden: true })}>
          {t(ready ? "version.gotIt" : "version.hide")}
        </Button>
      </Group>
    </Paper>
  );
}

/** O mesmo aviso no menu do nome: continua ali depois do *Agora não*, e mostra como vai a atualização. */
export function VersionMenuItem() {
  const t = useT();
  const { found, update, percent } = useNewVersion();
  if (!found) return null;
  const version = readable(found);
  const label = {
    none: t("version.title", { version }),
    downloading: t("version.downloading", { version, percent }),
    ready: t("version.readyShort", { version }),
  }[update];
  const act = () => (found.installsOnClose && update === "none" ? void updateOnClose(found) : openOutside(found.notesUrl));
  return (
    <Menu.Item color="bronze" leftSection={<IconDownload size={14} />} onClick={act}>
      {label}
    </Menu.Item>
  );
}
