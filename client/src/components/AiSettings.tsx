import { ActionIcon, Alert, Button, Code, CopyButton, Group, Select, Stack, Switch, Text, Tooltip } from "@mantine/core";
import { IconDownload, IconEye, IconEyeOff, IconKey } from "@tabler/icons-react";
import type { McpStatus, McpStatusResult } from "@rpg/shared";
import { useEffect, useState } from "react";
import { AI_PROGRAM_NAME, AI_PROGRAMS, aiSetup, EXTENSION_FILE, hideKey, type AiProgram, type AiSetup } from "../aiPrograms";
import { confirmAction } from "../confirm";
import { localizeError, t as translate, useT } from "../i18n";
import { toast } from "../notify";
import { socket } from "../socket";

/** A mesa aberta no próprio computador do servidor: é nele que o programa de IA tem que rodar. */
const onServerMachine = ["localhost", "127.0.0.1"].includes(location.hostname);

const TIMEOUT_MS = 10_000;

/** Conectar uma IA (B-69, ADR-29): liga o MCP e mostra como configurar cada programa. Só o mestre vê. */
export function AiSettings() {
  const t = useT();
  const [status, setStatus] = useState<McpStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [program, setProgram] = useState<AiProgram | null>(null);

  async function ask(request: () => Promise<McpStatusResult>): Promise<boolean> {
    setBusy(true);
    try {
      const answer = await request();
      if (answer.ok) setStatus(answer.mcp);
      else toast({ kind: "error", text: localizeError(answer) });
      return answer.ok;
    } catch {
      toast({ kind: "error", text: translate("common.noServer") });
      return false;
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void ask(() => socket.timeout(TIMEOUT_MS).emitWithAck("mcp:status"));
  }, []);

  async function changeKey() {
    const confirmed = await confirmAction({ title: t("ai.newKeyTitle"), message: t("ai.newKeyText"), confirmLabel: t("ai.newKey"), danger: true });
    if (confirmed && (await ask(() => socket.timeout(TIMEOUT_MS).emitWithAck("mcp:set", { newKey: true })))) {
      toast({ kind: "success", text: t("ai.newKeyDone") });
    }
  }

  // a extensão lê a chave que o app do mestre guarda: sem isso, começa por um programa que funciona
  const shown = program ?? (status?.kept ? "claudeDesktop" : "claudeCode");

  return (
    <Stack gap="md">
      <Text size="sm">{t("ai.hint")}</Text>
      <Text size="xs" c="dimmed">
        {t("ai.limits")}
      </Text>
      {status?.problem && <Alert color="red">{localizeError(status.problem)}</Alert>}
      <Switch
        label={t("ai.on")}
        description={`${t("ai.onHint")} ${status ? t(status.kept ? "ai.kept" : "ai.notKept") : ""}`}
        checked={status?.on ?? false}
        disabled={!status || busy}
        onChange={(event) => {
          const on = event.currentTarget.checked;
          void ask(() => socket.timeout(TIMEOUT_MS).emitWithAck("mcp:set", { on }));
        }}
      />
      {status?.key && (
        <>
          {!onServerMachine && <Alert color="bronze">{t("ai.elsewhere")}</Alert>}
          <Select
            label={t("ai.program")}
            data={AI_PROGRAMS.map((value) => ({ value, label: AI_PROGRAM_NAME[value] ?? t("ai.otherProgram") }))}
            value={shown}
            onChange={(value) => setProgram(AI_PROGRAMS.find((candidate) => candidate === value) ?? shown)}
            allowDeselect={false}
            comboboxProps={{ withinPortal: true }}
          />
          <SetupSteps setup={aiSetup(shown, status, status.key)} secret={status.key} masterApp={status.kept} />
          <Text size="xs" c="dimmed">
            {t("ai.browserNo")}
          </Text>
          <Text size="sm">
            {t("ai.try")} <em>{t("ai.tryExample")}</em>
          </Text>
          {status.fixedKey ? (
            <Text size="xs" c="dimmed">
              {t("ai.fixedKey")}
            </Text>
          ) : (
            <Group>
              <Button variant="default" leftSection={<IconKey size={16} />} disabled={busy} onClick={() => void changeKey()}>
                {t("ai.newKey")}
              </Button>
            </Group>
          )}
        </>
      )}
    </Stack>
  );
}

function SetupSteps({ setup, secret, masterApp }: { setup: AiSetup; secret: string; masterApp: boolean }) {
  const t = useT();
  // escondida ao abrir: a tela do mestre costuma estar numa chamada de vídeo ou live
  const [keyShown, setKeyShown] = useState(false);
  if (setup.how === "extension" && !masterApp) return <Text size="sm">{t("ai.stepDesktopOnly")}</Text>;
  if (setup.how === "extension") {
    return (
      <Stack gap="xs">
        <Text size="sm">{t("ai.stepDesktop")}</Text>
        <Group>
          {/* gerada no build: no `npm run dev` o arquivo não existe */}
          <Button component="a" href={`/${EXTENSION_FILE}`} download={EXTENSION_FILE} disabled={import.meta.env.DEV} leftSection={<IconDownload size={16} />}>
            {t("ai.download")}
          </Button>
        </Group>
      </Stack>
    );
  }
  const hasKey = setup.text.includes(secret);
  const step =
    setup.how === "plugin"
      ? t("ai.stepPlugin", { shortcut: setup.shortcut })
      : setup.how === "terminal"
        ? t("ai.stepTerminal")
        : setup.how === "file"
          ? t("ai.stepFile", { file: setup.file })
          : t("ai.stepOther");
  return (
    <Stack gap="xs">
      <Text size="sm">{step}</Text>
      <Code block style={{ wordBreak: "break-all", whiteSpace: "pre-wrap" }}>
        {keyShown ? setup.text : hideKey(setup.text, secret)}
      </Code>
      <Group justify="space-between" wrap="nowrap">
        <Text size="xs" c="dimmed">
          {t(hasKey ? "ai.secret" : "ai.noSecret")}
        </Text>
        {hasKey && (
          <Tooltip label={t(keyShown ? "ai.hideKey" : "ai.showKey")}>
            <ActionIcon
              style={{ flex: "none" }}
              variant="default"
              size="lg"
              aria-label={t(keyShown ? "ai.hideKey" : "ai.showKey")}
              onClick={() => setKeyShown(!keyShown)}
            >
              {keyShown ? <IconEyeOff size={16} /> : <IconEye size={16} />}
            </ActionIcon>
          </Tooltip>
        )}
        <CopyButton value={setup.text} timeout={1500}>
          {({ copied, copy }) => (
            <Button style={{ flex: "none" }} variant={copied ? "light" : "filled"} color={copied ? "copper" : undefined} onClick={copy}>
              {copied ? t("ai.copied") : t("ai.copy")}
            </Button>
          )}
        </CopyButton>
      </Group>
    </Stack>
  );
}
