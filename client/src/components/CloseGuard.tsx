import { Button, Group, Modal, Progress, Stack, Text } from "@mantine/core";
import { IconDeviceFloppy } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { nextCloseStep, type CloseStep } from "../closeStep";
import { toast } from "../notify";
import { desktop, isUnsaved, saveSessionFile } from "../sessionFile";
import { useApp } from "../store";
import { useT } from "../i18n";
import { useNewVersion } from "./VersionOffer";

/**
 * App do mestre (E12): ao fechar a janela, salva sozinho (B-73). Se não conseguir, pergunta antes —
 * Salvar e sair / Sair sem salvar / Cancelar. Com jogador na mesa, confirma. Com a atualização baixando (ADR-36), pergunta se espera: fechar no meio
 * joga o download fora. Sem nada pendente, fecha direto. No navegador, só o aviso padrão dele ao fechar a aba.
 */
export function CloseGuard() {
  const t = useT();
  const [asking, setAsking] = useState<Exclude<CloseStep, "close"> | null>(null);
  const [saving, setSaving] = useState(false);
  /** O mestre pediu para fechar assim que a atualização terminar de baixar. */
  const [waiting, setWaiting] = useState(false);
  /** Escolheu *Sair sem salvar*: não perguntar da sessão de novo ao fim do download. */
  const discarded = useRef(false);
  const { update, percent } = useNewVersion();

  async function proceed(confirmed = false) {
    const autosaved = await desktop?.saveCopy();
    const { state } = useApp.getState();
    const step = nextCloseStep({
      unsaved: !autosaved && !discarded.current && isUnsaved(state),
      downloading: useNewVersion.getState().update === "downloading",
      playersAtTable: confirmed ? 0 : (state?.players.filter((player) => player.role === "player" && player.connected).length ?? 0),
    });
    if (step === "close") desktop?.confirmClose();
    else setAsking(step);
  }

  function cancel() {
    discarded.current = false;
    setWaiting(false);
    setAsking(null);
  }

  // Navegador: nada salva sozinho, e a pergunta é a dele (o texto não é personalizável).
  useEffect(() => {
    if (desktop) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (!isUnsaved(useApp.getState().state)) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  useEffect(() => {
    desktop?.guardClose(() => {
      discarded.current = false;
      setWaiting(false);
      void proceed();
    });
  }, []);

  // O download acabou com a pergunta na tela: se era para esperar, fecha; falhou, o aviso de erro oferece tentar de novo.
  useEffect(() => {
    if (asking !== "download" || update === "downloading") return;
    const closeNow = waiting && update === "ready";
    setWaiting(false);
    setAsking(null);
    if (closeNow) void proceed(true);
  }, [asking, update, waiting]);

  async function saveAndClose() {
    setSaving(true);
    try {
      // Cancelou o "Salvar como": continua no modal.
      if ((await saveSessionFile()) !== false) await proceed(true);
    } catch (err) {
      toast({ kind: "error", text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  }

  if (!desktop) return null;
  return (
    <>
      <Modal opened={asking === "save"} onClose={cancel} title={t("close.title")} closeOnClickOutside={!saving}>
        <Stack gap="md">
          <Text>{t("close.message")}</Text>
          <Group justify="flex-end" gap="xs">
            <Button variant="default" disabled={saving} onClick={cancel}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="subtle"
              color="red"
              disabled={saving}
              onClick={() => {
                discarded.current = true;
                void proceed(true);
              }}
            >
              {t("close.discard")}
            </Button>
            <Button loading={saving} leftSection={<IconDeviceFloppy size={14} />} onClick={() => void saveAndClose()}>
              {t("close.save")}
            </Button>
          </Group>
        </Stack>
      </Modal>
      <Modal opened={asking === "players"} onClose={cancel} title={t("close.title")}>
        <Stack gap="md">
          <Text>{t("close.playersMessage")}</Text>
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={cancel}>
              {t("common.cancel")}
            </Button>
            <Button color="red" onClick={() => void proceed(true)}>
              {t("close.end")}
            </Button>
          </Group>
        </Stack>
      </Modal>
      <Modal opened={asking === "download"} onClose={cancel} title={t("close.updateTitle")}>
        <Stack gap="md">
          <Text>{t(waiting ? "close.updateWaiting" : "close.updateMessage")}</Text>
          <Group gap="sm" wrap="nowrap">
            <Progress value={percent} flex={1} aria-label={t("close.updateTitle")} />
            <Text size="sm">{percent}%</Text>
          </Group>
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={cancel}>
              {t("common.cancel")}
            </Button>
            <Button variant="subtle" color="red" onClick={() => desktop?.confirmClose()}>
              {t("close.updateSkip")}
            </Button>
            <Button loading={waiting} onClick={() => setWaiting(true)}>
              {t("close.updateWait")}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
