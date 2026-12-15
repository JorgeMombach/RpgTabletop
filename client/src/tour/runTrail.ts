import type { ClientState } from "@rpg/shared";
import { create } from "zustand";
import { act } from "../actions";
import { openGmPanel, setGmMode } from "../components/gmMode";
import type { GmMode } from "../components/gmLayout";
import { t } from "../i18n";
import type { MapTool } from "../map/mapTool";
import { toast } from "../notify";
import { usePalette } from "../palette/CommandPalette";
import { setTool, useApp } from "../store";
import { TRAILS, trailById, type TourGo, type TourSignal, type TourStep, type TourWait, type TrailDef } from "./trailList";

/*
 * Motor do tutorial guiado (B-34, docs/design/tutoriais.md): qual trilha está aberta, em que passo, e a cena de
 * exemplo. A camada da tela (destaque e caixa) fica em `TourLayer.tsx`; as trilhas, em `trailList.ts`.
 */

type Role = TrailDef["role"];

/** Cena "Tutorial" aberta por uma trilha: para voltar à de antes e apagar o que a trilha criou. */
interface TourScene {
  id: string;
  previousId: string;
  /** Templates que já existiam: os novos foram criados no tutorial e saem com a cena. */
  templateIds: string[];
}

interface TourState {
  trailId: string | null;
  step: number;
  listOpen: boolean;
  /** Criando ou apagando a cena de exemplo: não deixa começar outra trilha no meio. */
  busy: boolean;
  scene: TourScene | null;
  /** Trilhas feitas neste navegador. */
  done: string[];
  /** Papéis que já viram o aviso da primeira vez neste navegador. */
  offered: Role[];
  /** Sinais vindos da tela desde o começo do passo aberto. */
  signals: TourSignal[];
}

const DONE_KEY = "rpg.tourDone";
const OFFERED_KEY = "rpg.tourOffered";

function readList(key: string): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(stored) ? stored.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function writeList(key: string, list: readonly string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // sem armazenamento: vale até recarregar
  }
}

const isRole = (value: string): value is Role => value === "gm" || value === "player";

export const useTour = create<TourState>(() => ({
  trailId: null,
  step: 0,
  listOpen: false,
  busy: false,
  scene: null,
  done: readList(DONE_KEY),
  offered: readList(OFFERED_KEY).filter(isRole),
  signals: [],
}));

export const trailsFor = (role: Role): TrailDef[] => TRAILS.filter((trail) => trail.role === role);

export function openTourList(open = true) {
  useTour.setState({ listOpen: open });
}

/** Não mostra mais o aviso da primeira vez para este papel. */
export function dismissOffer(role: Role) {
  const { offered } = useTour.getState();
  if (offered.includes(role)) return;
  const next = [...offered, role];
  useTour.setState({ offered: next });
  writeList(OFFERED_KEY, next);
}

/** Avisa que algo aconteceu na tela (copiou o link, salvou o arquivo). Sem trilha aberta, não faz nada. */
export function tourSignal(signal: TourSignal) {
  const { trailId, signals } = useTour.getState();
  if (trailId && !signals.includes(signal)) useTour.setState({ signals: [...signals, signal] });
}

/** O que a condição de um passo lê: o estado da mesa, a ferramenta, o modo do mestre, a busca e os sinais da tela. */
export interface TourContext {
  state: ClientState;
  tool: MapTool;
  mode: GmMode;
  search: { open: boolean; query: string };
  signals: readonly TourSignal[];
}

const WAITS: Record<TourWait, (ctx: TourContext) => boolean> = {
  modePrepare: ({ mode }) => mode === "prepare",
  modePlay: ({ mode }) => mode === "play",
  toolWalls: ({ tool }) => tool === "walls",
  hasWall: ({ state }) => state.battle.walls.length > 0,
  mobOnMap: ({ state }) => state.battle.mobs.some((mob) => mob.pos !== null),
  searchOpen: ({ search }) => search.open,
  // A palavra muda com a língua ("chuv", "rain", "lluv"): o começo dela basta.
  searchTyped: ({ search }) => search.open && search.query.toLocaleLowerCase().includes(t("tour.m4.term").toLocaleLowerCase()),
  linkCopied: ({ signals }) => signals.includes("linkCopied"),
  sessionSaved: ({ signals }) => signals.includes("sessionSaved"),
};

const GOES: Record<TourGo, () => void> = {
  panelScenes: () => openGmPanel("scenes"),
  panelMap: () => openGmPanel("map"),
  // Volta a Mover: com Paredes, o arraste no chão faria parede em vez de mostrar o menu.
  panelBestiary: () => {
    setTool("move");
    openGmPanel("bestiary");
  },
  panelInvite: () => openGmPanel("invite"),
  panelPlayers: () => openGmPanel("players"),
  panelSession: () => openGmPanel("session"),
  // Quem pulou o passo da lupa, ou fechou a busca, cai no passo de digitar com ela aberta.
  openSearch: () => {
    if (!usePalette.getState().open) usePalette.setState({ open: true, query: "" });
  },
};

export function currentStep(): { trail: TrailDef; step: TourStep; index: number } | null {
  const { trailId, step } = useTour.getState();
  const trail = trailId ? trailById(trailId) : undefined;
  const current = trail?.steps[step];
  return trail && current ? { trail, step: current, index: step } : null;
}

export function stepDone(step: TourStep, ctx: TourContext): boolean {
  return !!step.wait && WAITS[step.wait](ctx);
}

function enterStep(step: TourStep) {
  if (step.go) GOES[step.go]();
}

export async function startTrail(id: string) {
  const trail = trailById(id);
  const state = useApp.getState().state;
  const tour = useTour.getState();
  if (!trail || !state || tour.busy) return;
  if (tour.trailId) await finishTrail(false);

  let scene: TourScene | null = null;
  if (trail.scene) {
    if (state.battle.combat.active) {
      toast({ kind: "info", text: t("tour.inCombat") });
      return;
    }
    useTour.setState({ busy: true, listOpen: false });
    const previousId = state.sceneId;
    const templateIds = state.templates.map((template) => template.id);
    const added = await act("scene:add", { name: t("tour.sceneName") });
    const sceneId = added.ok ? added.ids?.[0] : undefined;
    if (!sceneId) {
      useTour.setState({ busy: false });
      return;
    }
    const switched = await act("scene:switch", { id: sceneId });
    if (!switched.ok) {
      await act("scene:remove", { id: sceneId });
      useTour.setState({ busy: false });
      return;
    }
    scene = { id: sceneId, previousId, templateIds };
    toast({ kind: "info", text: t("tour.sceneOpened") });
  }

  // Trilha que começa ensinando o *Preparar* parte do *Jogar*, para o primeiro passo fazer sentido.
  if (trail.steps[0]?.wait === "modePrepare") setGmMode("play");
  setTool("move");
  dismissOffer(trail.role);
  useTour.setState({ trailId: trail.id, step: 0, listOpen: false, busy: false, scene, signals: [] });
  const first = trail.steps[0];
  if (first) enterStep(first);
}

export function nextStep() {
  const current = currentStep();
  if (!current) return;
  const next = current.trail.steps[current.index + 1];
  if (!next) {
    void finishTrail(true);
    return;
  }
  useTour.setState({ step: current.index + 1, signals: [] });
  enterStep(next);
}

/** Fecha a trilha (feita ou não) e apaga a cena de exemplo, voltando à de antes. */
export async function finishTrail(completed: boolean) {
  const { trailId, scene, done } = useTour.getState();
  const trail = trailId ? trailById(trailId) : undefined;
  if (!trail) return;
  const nextDone = completed && !done.includes(trail.id) ? [...done, trail.id] : done;
  if (nextDone !== done) writeList(DONE_KEY, nextDone);
  useTour.setState({ trailId: null, step: 0, scene: null, done: nextDone, busy: !!scene, signals: [] });

  const kept = scene ? !(await removeScene(scene)) : false;
  useTour.setState({ busy: false });
  if (kept) toast({ kind: "info", text: t("tour.sceneKept") });
  else toast({ kind: completed ? "success" : "info", text: t(completed ? trail.done : scene ? "tour.exitedScene" : "tour.exited") });
}

/** Volta à cena de antes e apaga a de exemplo e os templates criados nela. `false`: não deu (combate aberto nela). */
async function removeScene(scene: TourScene): Promise<boolean> {
  const state = useApp.getState().state;
  if (!state) return false;
  if (state.sceneId === scene.id) {
    if (state.battle.combat.active) return false;
    const others = (state.scenes ?? []).filter((item) => item.id !== scene.id);
    const back = others.find((item) => item.id === scene.previousId) ?? others[0];
    if (!back || !(await act("scene:switch", { id: back.id })).ok) return false;
  }
  await act("scene:remove", { id: scene.id });
  const created = (useApp.getState().state?.templates ?? []).filter((template) => !scene.templateIds.includes(template.id));
  for (const template of created) await act("template:remove", { id: template.id });
  return true;
}
