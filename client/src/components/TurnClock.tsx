import { IconClock, IconPlayerPause } from "@tabler/icons-react";
import type { TurnClockView } from "@rpg/shared";
import { useEffect, useReducer, useRef } from "react";
import { playTurnChime } from "../audio/engine";
import { currentGroup } from "../format";
import { useT } from "../i18n";
import { useApp } from "../store";

/** Nos últimos segundos o relógio avisa pela cor. */
const HURRY_SECONDS = 10;

/** Quando cada relógio recebido acaba, neste aparelho. Guardado na chegada: trocar de aba monta o relógio de novo, e ele não pode recomeçar. */
const deadlines = new WeakMap<TurnClockView, number>();

function deadlineOf(clock: TurnClockView): number {
  const known = deadlines.get(clock);
  if (known !== undefined) return known;
  const deadline = performance.now() + clock.remainingMs;
  deadlines.set(clock, deadline);
  return deadline;
}

/** Milissegundos que faltam agora. Parado na pausa, não corre. */
const leftOf = (clock: TurnClockView): number => (clock.paused ? clock.remainingMs : Math.max(0, deadlineOf(clock) - performance.now()));

/** Segundos que faltam, contando na tela entre um envio do servidor e outro. */
function useSecondsLeft(clock: TurnClockView | null): number {
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    if (!clock || clock.paused || clock.remainingMs === 0) return;
    const timer = window.setInterval(redraw, 200);
    return () => window.clearInterval(timer);
  }, [clock]);
  return clock ? Math.ceil(leftOf(clock) / 1000) : 0;
}

/**
 * Relógio da vez (B-96), na trilha e no painel Iniciativa: só nos turnos dos jogadores. Acabou, fica vermelho; a vez
 * não passa sozinha. Assina o próprio pedaço do estado: o que falta muda a cada envio, e o mapa não redesenha por ele.
 */
export function TurnClock() {
  const t = useT();
  const clock = useApp((s) => s.state?.battle.turnClock ?? null);
  const seconds = useSecondsLeft(clock);
  if (!clock) return null;
  const over = seconds === 0;
  const Icon = clock.paused ? IconPlayerPause : IconClock;
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <span
      className={`turn-clock${over ? " over" : seconds <= HURRY_SECONDS ? " hurry" : ""}`}
      role="timer"
      aria-label={over ? t("turn.clockOver") : t("turn.clock", { time })}
      title={over ? t("turn.clockOver") : clock.paused ? t("turn.clockPaused") : undefined}
    >
      <Icon size={12} />
      {time}
    </span>
  );
}

/** Toque curto quando o tempo acaba, só para quem está na vez e para o mestre. Uma vez por relógio. Fica sempre montado. */
export function TurnClockChime() {
  const clock = useApp((s) => s.state?.battle.turnClock ?? null);
  const listens = useApp((s) => !!s.state && (s.state.self.role === "gm" || currentGroup(s.state).some((c) => c.ownerId === s.state?.self.id)));
  const rung = useRef("");
  useEffect(() => {
    if (!clock || clock.paused || clock.remainingMs === 0) return;
    deadlineOf(clock);
    if (!listens || rung.current === clock.key) return;
    const timer = window.setTimeout(() => {
      rung.current = clock.key;
      playTurnChime();
    }, leftOf(clock));
    return () => window.clearTimeout(timer);
  }, [clock, listens]);
  return null;
}
