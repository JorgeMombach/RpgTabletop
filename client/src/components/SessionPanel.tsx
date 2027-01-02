import { Badge, Button, Divider, FileButton, Group, Text } from "@mantine/core";
import { IconBrush, IconDeviceFloppy, IconFolderOpen, IconHistory } from "@tabler/icons-react";
import { LIMITS, type SessionFile } from "@rpg/shared";
import { useEffect, useRef, useState } from "react";
import { confirmAction } from "../confirm";
import { t as tr, useLang, useT } from "../i18n";
import { toast } from "../notify";
import { gmKey } from "../session";
import { desktop, fitsSession, isUnsaved, loadSessionFile } from "../sessionFile";
import { openSceneInfo } from "../sessionFileInfo";
import { useApp } from "../store";
import { openTableCopies, useTableCopies } from "../tableCopies";
import { saveAndTell } from "../commands";
import { ClearBattleDialog } from "./ClearBattleDialog";
import { Panel } from "./Panel";
import { useShallow } from "zustand/react/shallow";

/** Resumo do arquivo para a confirmação (o servidor valida tudo de novo ao carregar). */
function summary(f: Partial<SessionFile>): string {
  const g = f.game;
  const n = (list: unknown) => (Array.isArray(list) ? list.length : 0);
  const openScene = openSceneInfo(g?.battle);
  const saved = f.savedAt ? new Date(f.savedAt).toLocaleString(useLang.getState().lang) : tr("session.unknownDate");
  const parts = [
    tr("session.characters", { n: n(g?.allies) }),
    tr("session.mobs", { n: n(g?.battle?.mobs) }),
    tr("session.npcs", { n: n(g?.battle?.npcs) }),
    tr("session.templates", { n: n(g?.templates) }),
    tr("session.effects", { n: openScene.effects }),
    openScene.hasImage ? tr("session.withImage") : tr("session.noImage"),
  ];
  return tr("session.savedAt", { when: saved, parts: parts.join(", ") });
}

/** Mestre: salvar a sessão num arquivo e carregar depois (ADR-17, E18). */
export function SessionPanel() {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [clearing, setClearing] = useState(false);
  const autosaveFailed = useTableCopies((copies) => copies.failed);
  const { unsaved, savedAt } = useApp(useShallow((s) => ({ unsaved: isUnsaved(s.state), savedAt: s.savedAt })));

  // Navegador: fechar a aba com alterações não salvas mostra o aviso padrão dele (o texto não é personalizável).
  // No app do mestre quem cuida disso é o CloseGuard, com o modal "Salvar e sair".
  const unsavedRef = useRef(unsaved);
  unsavedRef.current = unsaved;
  useEffect(() => {
    if (desktop) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (!unsavedRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  async function save() {
    setBusy(true);
    await saveAndTell();
    setBusy(false);
  }

  async function load(file: File | null) {
    if (!file) return;
    if (!fitsSession(file)) {
      const size = Math.ceil(file.size / 1e6);
      return toast({ kind: "error", text: t("session.fileTooBig", { size, max: LIMITS.sessionFileBytes / 1e6 }) });
    }
    let parsed: Partial<SessionFile>;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      return toast({ kind: "error", text: t("session.badJson") });
    }
    const ok = await confirmAction({
      title: t("session.loadTitle"),
      message: `${summary(parsed)} ${t("session.loadMessage")}`,
      confirmLabel: t("session.load"),
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await loadSessionFile(file, parsed.savedAt ? new Date(parsed.savedAt) : new Date(), gmKey());
      toast({ kind: "success", text: t("session.loaded") });
    } catch (error) {
      toast({ kind: "error", text: error instanceof Error ? error.message : t("common.noServer") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Panel
        title={t("session.title")}
        anchor="session"
        aside={
          unsaved && (!desktop || autosaveFailed) ? (
            <Badge color="yellow" variant="light" size="sm">
              {t("session.unsaved")}
            </Badge>
          ) : savedAt ? (
            <Badge color="copper" variant="light" size="sm">
              {t("session.savedTime", { time: savedAt.toLocaleTimeString(useLang.getState().lang, { hour: "2-digit", minute: "2-digit" }) })}
            </Badge>
          ) : undefined
        }
      >
        <Text size="xs" c="dimmed">
          {t(desktop ? "session.hintApp" : "session.hintTab")}
        </Text>
        <Group gap="xs" grow>
          <Button variant="default" loading={busy} leftSection={<IconDeviceFloppy size={14} />} onClick={() => void save()}>
            {t("common.save")}
          </Button>
          <FileButton onChange={(f) => void load(f)} accept="application/json,.json">
            {(props) => (
              <Button {...props} data-tour="session-load" variant="default" loading={busy} leftSection={<IconFolderOpen size={14} />}>
                {t("session.load")}
              </Button>
            )}
          </FileButton>
        </Group>
        {desktop && (
          <Button variant="subtle" leftSection={<IconHistory size={14} />} onClick={() => void openTableCopies()}>
            {t("copies.title")}
          </Button>
        )}
        {/* Limpar campo (L8): saiu da barra do topo, onde ficava ao lado dos controles do dia a dia. */}
        <Divider />
        <Group justify="space-between" gap="xs" wrap="nowrap">
          <Text size="xs" c="dimmed">
            {t("top.clearFieldTip")}
          </Text>
          <Button variant="default" leftSection={<IconBrush size={14} />} onClick={() => setClearing(true)} style={{ flex: "none" }}>
            {t("top.clearField")}
          </Button>
        </Group>
      </Panel>
      <ClearBattleDialog open={clearing} onClose={() => setClearing(false)} />
    </>
  );
}
