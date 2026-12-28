import type { ClientState } from "@rpg/shared";
import { useEffect, useRef } from "react";
import { useApp } from "../store";
import { ON_TABLE_COMPUTER } from "./bigScreenMode";
import { between, boxOf, focusOf, stillInView, viewOn, type CameraView } from "./camera";

const GLIDE_MS = 900;
/** No computador da mesa, o deslize anda a 30 quadros por segundo: a placa de vídeo é a mesma da tela do mestre. */
const STEP_MS = ON_TABLE_COMPUTER ? 30 : 0;
/** Depois do *Olhem aqui*, o tempo mínimo no ponto; passado ele, quem andar ou a próxima vez leva a câmera embora. */
const LOOK_MS = 6000;

interface AutoCamera {
  enabled: boolean;
  state: ClientState;
  size: { width: number; height: number };
  /** Muda quando chega outra imagem de mapa. */
  image: HTMLImageElement | null;
  latest: () => CameraView;
  setView: (view: CameraView) => void;
  /** Um passo do deslize; o último entrega a visão final. */
  glideStep: (view: CameraView, last: boolean) => void;
  /** Deslize largado no meio. */
  dropGlide: () => void;
  fit: () => void;
}

/** A câmera do telão (B-94): ninguém mexe nela. Segue a vez em combate, o grupo fora dele, e vai aonde o mestre pinga. */
export function useAutoCamera({ enabled, state, size, image, latest, setView, glideStep, dropGlide, fit }: AutoCamera) {
  const grid = state.battle.map;
  const lookAt = useApp((s) => s.lookAt);
  const focus = enabled ? focusOf(state) : null;
  const places = focus?.members.map(({ id, pos, size: span }) => `${id}:${pos.col},${pos.row}:${span ?? ""}`).join("|") ?? "";
  const shown = useRef({ scene: "", focus: "" });
  const lookUntil = useRef(0);
  const looking = useRef(false);
  const frame = useRef(0);

  function glide(to: CameraView) {
    cancelAnimationFrame(frame.current);
    if (useApp.getState().reduceFx) return setView(to);
    const from = { ...latest() };
    const start = performance.now();
    let stepped = start;
    const step = () => {
      const now = performance.now();
      if (now - stepped < STEP_MS) {
        frame.current = requestAnimationFrame(step);
        return;
      }
      stepped = now;
      const time = Math.min(1, (now - start) / GLIDE_MS);
      glideStep(between(from, to, time * time * (3 - 2 * time), size), time === 1);
      if (time < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  useEffect(() => {
    if (!enabled || !size.width) return;
    const newScene = shown.current.scene !== state.sceneId;
    const aim = () => {
      if (!focus) {
        // Ninguém no mapa: a cena inteira. Sem deslize, porque o tamanho dela pode ainda estar chegando.
        cancelAnimationFrame(frame.current);
        dropGlide();
        fit();
      } else {
        const box = boxOf(focus.members, grid);
        const changed = newScene || looking.current || shown.current.focus !== focus.key;
        if (changed || !stillInView(box, latest(), grid.cellPx, size)) {
          const target = viewOn(box, grid.cellPx, size);
          if (newScene) {
            cancelAnimationFrame(frame.current);
            dropGlide();
            setView(target);
          } else glide(target);
        }
      }
      looking.current = false;
      shown.current = { scene: state.sceneId, focus: focus?.key ?? "" };
    };
    if (newScene) lookUntil.current = 0;
    const timer = window.setTimeout(aim, Math.max(0, lookUntil.current - performance.now()));
    return () => window.clearTimeout(timer);
    // Só quando muda quem se acompanha, onde está ou a cena; o resto do estado chega a toda hora.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, state.sceneId, focus?.key, places, size.width, size.height, image, grid.cellPx, grid.offsetX, grid.offsetY]);

  useEffect(() => {
    if (!enabled || !lookAt || !size.width) return;
    lookUntil.current = performance.now() + LOOK_MS;
    looking.current = true;
    const point = { x: grid.offsetX + lookAt.at.col * grid.cellPx, y: grid.offsetY + lookAt.at.row * grid.cellPx, width: 0, height: 0 };
    glide(viewOn(point, grid.cellPx, size));
    // Só a cada pedido novo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookAt?.seq]);
}
