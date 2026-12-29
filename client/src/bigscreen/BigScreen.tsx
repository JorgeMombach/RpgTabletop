import { ActionIcon, Badge, Button, Center, Group, Paper, Stack, Text, Title, Tooltip } from "@mantine/core";
import { IconMaximize, IconMinimize, IconVolume, IconVolumeOff } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { unlockAudio } from "../audio/engine";
import { DiceOverlay } from "../components/DiceOverlay";
import { LanguageMenu } from "../components/LanguageMenu";
import { LogoSeal } from "../components/Logo";
import { SoundSync } from "../components/SoundSync";
import { localizeError, useT } from "../i18n";
import { BattleMap } from "../map/BattleMap";
import { joinBigScreen } from "../session";
import { useApp, useVolume } from "../store";
import { BigScreenCard } from "./BigScreenCard";
import { ON_TABLE_COMPUTER, useBigScreen } from "./bigScreenMode";
import { ScreenStorey } from "./ScreenStorey";

/** Sem mexer o mouse por este tempo, o ponteiro e os botões somem. */
const IDLE_MS = 3000;

function goFullScreen() {
  // o navegador da TV pode não ter ou não deixar: segue na janela
  document.documentElement.requestFullscreen?.().catch(() => undefined);
}

/** O telão (B-94): a mesa em tela cheia, só para olhar. */
export function BigScreen() {
  const t = useT();
  const state = useApp((s) => s.state);
  const connected = useApp((s) => s.connected);
  const problem = useBigScreen((s) => s.problem);
  const [started, setStarted] = useState(false);
  const idle = useIdle();
  useStayAwake(started);

  useEffect(() => {
    document.title = t("bigScreen.title");
  }, [t]);

  // Tecla no telão não é atalho da mesa (Ctrl+Z, setas…). Os botões daqui continuam valendo.
  useEffect(() => {
    const hush = (event: KeyboardEvent) => event.stopImmediatePropagation();
    window.addEventListener("keydown", hush, true);
    return () => window.removeEventListener("keydown", hush, true);
  }, []);

  if (problem)
    return (
      <Center h="100dvh" p="xl">
        <Stack align="center" gap="lg">
          <Text size="xl" ta="center">
            {problem.kind === "moved" ? t("bigScreen.moved") : localizeError(problem.failure)}
          </Text>
          <Button size="lg" onClick={() => void joinBigScreen()} disabled={!connected}>
            {problem.kind === "moved" ? t("bigScreen.useHere") : t("bigScreen.retry")}
          </Button>
        </Stack>
      </Center>
    );
  if (!state)
    return (
      <Center h="100dvh" p="xl">
        <Text size="xl" c="dimmed">
          {t("bigScreen.connecting")}
        </Text>
      </Center>
    );

  return (
    <main className={`map-area big-screen${started && idle ? " idle" : ""}`}>
      <BattleMap state={state} readOnly bigScreen />
      <ScreenStorey storeys={state.storeys} />
      <DiceOverlay />
      <BigScreenCard />
      {started && <SoundSync sound={state.sound} />}
      {!connected && (
        <Badge size="xl" color="yellow" className="big-screen-offline">
          {t("top.reconnecting")}
        </Badge>
      )}
      {started ? (
        <Controls />
      ) : (
        <StartPlate
          onStart={() => {
            unlockAudio();
            goFullScreen();
            setStarted(true);
          }}
        />
      )}
    </main>
  );
}

/** O navegador só libera som e tela cheia depois de um clique. */
function StartPlate({ onStart }: { onStart: () => void }) {
  const t = useT();
  return (
    <div className="big-screen-veil">
      <Paper className="plaque big-screen-start" p={40}>
        <Stack align="center" gap="lg">
          <LogoSeal size={132} />
          <Title order={1} c="bronze.4">
            {t("bigScreen.heading")}
          </Title>
          <Text size="lg" ta="center" maw={440}>
            {t("bigScreen.about")}
          </Text>
          {ON_TABLE_COMPUTER && (
            <Text c="dimmed" ta="center" maw={440}>
              {t("bigScreen.startsMuted")}
            </Text>
          )}
          <Group gap="sm">
            <Button size="lg" ff="heading" onClick={onStart} autoFocus>
              {t("bigScreen.start")}
            </Button>
            <LanguageMenu />
          </Group>
        </Stack>
      </Paper>
    </div>
  );
}

function Controls() {
  const t = useT();
  const muted = useVolume((s) => s.muted);
  const [full, setFull] = useState(() => document.fullscreenElement !== null);
  useEffect(() => {
    const changed = () => setFull(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  const soundLabel = t(muted ? "bigScreen.unmute" : "bigScreen.mute");
  const fullLabel = t(full ? "bigScreen.leaveFull" : "bigScreen.goFull");
  return (
    <Group gap="xs" className="big-screen-controls">
      <Tooltip label={soundLabel}>
        {/* Só nesta janela: no computador do mestre, o volume guardado é o da mesa dele. */}
        <ActionIcon variant="default" size={44} aria-label={soundLabel} onClick={() => useVolume.setState({ muted: !muted })}>
          {muted ? <IconVolumeOff size={22} /> : <IconVolume size={22} />}
        </ActionIcon>
      </Tooltip>
      <Tooltip label={fullLabel}>
        <ActionIcon variant="default" size={44} aria-label={fullLabel} onClick={() => (full ? void document.exitFullscreen() : goFullScreen())}>
          {full ? <IconMinimize size={22} /> : <IconMaximize size={22} />}
        </ActionIcon>
      </Tooltip>
    </Group>
  );
}

function useIdle(): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let timer = window.setTimeout(() => setIdle(true), IDLE_MS);
    const moved = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), IDLE_MS);
    };
    window.addEventListener("pointermove", moved);
    window.addEventListener("pointerdown", moved);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", moved);
      window.removeEventListener("pointerdown", moved);
    };
  }, []);
  return idle;
}

/** Ninguém toca no telão, e o aparelho apagaria a tela no meio do jogo. O navegador só deixa em `localhost` ou https. */
function useStayAwake(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    // O bloqueio se perde quando a janela é escondida.
    const hold = () => {
      if (!document.hidden) navigator.wakeLock.request("screen").catch(() => undefined);
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => document.removeEventListener("visibilitychange", hold);
  }, [on]);
}
