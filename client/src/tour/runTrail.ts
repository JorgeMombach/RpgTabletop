import type { ClientState } from "@rpg/shared";
import { confirmAction } from "../confirm";
import { create } from "zustand";
import { act } from "../actions";
import { openGmPanel, setGmMode } from "../components/gmMode";
import { showMobileTab } from "../components/mobileTab";
import type { GmMode } from "../components/gmLayout";
import { closeGameMenu, openGameMenu } from "../gameMenu";
import { t } from "../i18n";
import { isMobileLayoutNow } from "../layout";
import { cellAt } from "../map/geometry";
import type { MapTool } from "../map/mapTool";
import { toast } from "../notify";
import { usePalette } from "../palette/CommandPalette";
import { select, setTool, useApp } from "../store";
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
  /**
   * Aliados que a trilha criou (o "Herói" da M2): aliado é da sessão e não sai com a cena. Só os daqui saem; um
   * personagem que um jogador criou no meio fica.
   */
  allyIds: string[];
}

interface TourState {
  trailId: string | null;
  step: number;
  /** Criando ou apagando a cena de exemplo: não deixa começar outra trilha no meio. */
  busy: boolean;
  scene: TourScene | null;
  /** Trilhas feitas neste navegador. */
  done: string[];
  /** Papéis que já viram o aviso da primeira vez neste navegador. */
  offered: Role[];
  /** Sinais vindos da tela desde o começo do passo aberto. */
  signals: TourSignal[];
  /**
   * O estado da mesa quando o passo começou: "a vez mudou", "o personagem andou" e "rolou um dado" comparam com ele.
   * O store troca o estado inteiro a cada mudança, então guardar a referência basta.
   */
  mark: ClientState | null;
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
  busy: false,
  scene: null,
  done: readList(DONE_KEY),
  offered: readList(OFFERED_KEY).filter(isRole),
  signals: [],
  mark: null,
}));

/**
 * Trilha com cena de exemplo, guardada no navegador: recarregar a página no meio perdia o caminho de volta, e a mesa
 * ficava presa na cena "Tutorial" (B-84).
 */
const OPEN_KEY = "rpg.tourOpen";

useTour.subscribe(({ trailId, step, scene }, before) => {
  if (trailId === before.trailId && step === before.step && scene === before.scene) return;
  try {
    if (trailId && scene) localStorage.setItem(OPEN_KEY, JSON.stringify({ trailId, step, scene }));
    else localStorage.removeItem(OPEN_KEY);
  } catch {
    // sem armazenamento: recarregar perde a trilha
  }
});

const isTextList = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === "string");

function readOpenTrail(): { trailId: string; step: number; scene: TourScene } | null {
  try {
    const { trailId, step, scene } = JSON.parse(localStorage.getItem(OPEN_KEY) ?? "{}");
    if (typeof trailId !== "string" || !Number.isInteger(step) || typeof scene?.id !== "string" || typeof scene.previousId !== "string") return null;
    if (!isTextList(scene.templateIds) || !isTextList(scene.allyIds)) return null;
    return { trailId, step, scene };
  } catch {
    return null;
  }
}

/** Ao entrar na mesa: continua a trilha que a página recarregada deixou aberta, se a cena dela ainda existe. */
export function resumeTrail() {
  const state = useApp.getState().state;
  const open = readOpenTrail();
  if (!state || !open || useTour.getState().trailId) return;
  const step = trailById(open.trailId)?.steps[open.step];
  if (state.self.role !== "gm" || !step || !state.scenes?.some((item) => item.id === open.scene.id)) return;
  useTour.setState(open);
  enterStep(step);
}

export const trailsFor = (role: Role): TrailDef[] => TRAILS.filter((trail) => trail.role === role);

export const openTourList = () => openGameMenu("tours");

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

/**
 * O que a condição de um passo lê: o estado da mesa, a ferramenta, o modo do mestre, a busca, os pedaços de terreno
 * pintados (ficam fora do estado), os sinais da tela e o que a trilha marcou (cena de exemplo, estado no começo do
 * passo).
 */
export interface TourContext {
  state: ClientState;
  tool: MapTool;
  mode: GmMode;
  search: { open: boolean; query: string };
  terrainChunks: number;
  signals: readonly TourSignal[];
  scene: TourScene | null;
  mark: ClientState | null;
}

/** Mobs no mapa e à vista: os que rolam iniciativa com *Rolar mobs em campo*. */
const mobsInField = (state: ClientState) => state.battle.mobs.filter((mob) => mob.pos !== null && !mob.hidden);

/** O personagem do jogador (conjurados não contam, como no painel *Aliados*). */
const ownCharacter = (state: ClientState) => state.allies.find((ally) => ally.ownerId === state.self.id && !ally.summonerId);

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
  mobsHaveInit: ({ state }) => {
    const mobs = mobsInField(state);
    return mobs.length > 0 && mobs.every((mob) => mob.initiative !== null);
  },
  heroHasInit: ({ state, scene }) => state.allies.some((ally) => scene?.allyIds.includes(ally.id) && ally.initiative !== null),
  combatActive: ({ state }) => state.battle.combat.active,
  tokenMenu: ({ signals }) => signals.includes("tokenMenu"),
  // Os mobs da cena de exemplo começam com a vida cheia. A vida de mob só chega ao mestre (view.ts), e a trilha é dele.
  mobHurt: ({ state }) => state.battle.mobs.some((mob) => mob.hp !== undefined && mob.hpMax !== undefined && mob.hp < mob.hpMax),
  turnChanged: ({ state, mark }) => state.battle.combat.active && state.battle.combat.turn !== mark?.battle.combat.turn,
  combatEnded: ({ state }) => !state.battle.combat.active,
  hasTerrain: ({ terrainChunks }) => terrainChunks > 0,
  hasDoor: ({ state }) => state.battle.walls.some((wall) => !!wall.door),
  hasProp: ({ state }) => state.battle.props.length > 0,
  hasTorch: ({ state }) => state.battle.torches.length > 0,
  groundMenu: ({ signals }) => signals.includes("groundMenu"),
  hasCharacter: ({ state }) => !!ownCharacter(state),
  characterOnMap: ({ state }) => !!ownCharacter(state)?.pos,
  characterMoved: ({ state, mark }) => {
    const pos = ownCharacter(state)?.pos;
    const before = mark ? ownCharacter(mark)?.pos : null;
    return !!pos && !!before && (pos.col !== before.col || pos.row !== before.row);
  },
  rulerUsed: ({ signals }) => signals.includes("ruler"),
  pingSent: ({ signals }) => signals.includes("ping"),
  // Rolagem nova no log, feita por este jogador (dado avulso, ataque, perícia: tudo que tem `roll`).
  playerRolled: ({ state, mark }) =>
    state.log.some((entry) => entry.authorId === state.self.id && !!entry.roll && !mark?.log.some((old) => old.id === entry.id)),
};

const GOES: Record<TourGo, () => void> = {
  panelScenes: () => openGmPanel("scenes"),
  panelMap: () => openGmPanel("map"),
  // Volta a Mover: com Paredes, o arraste no chão faria parede em vez de mostrar o menu.
  panelBestiary: () => {
    setTool("move");
    openGmPanel("bestiary");
  },
  menuInvite: () => openGameMenu("invite"),
  // O passo anterior estava no menu do jogo, que cobre os painéis.
  panelPlayers: () => {
    closeGameMenu();
    openGmPanel("players");
  },
  menuList: () => openGameMenu(),
  // Quem pulou o passo da lupa, ou fechou a busca, cai no passo de digitar com ela aberta.
  openSearch: () => {
    if (!usePalette.getState().open) usePalette.setState({ open: true, query: "" });
  },
  panelInitiative: () => openGmPanel("initiative"),
  // No *Preparar* a barra de construir fica sempre à vista.
  modePrepare: () => setGmMode("prepare"),
  modePlay: () => {
    setTool("move");
    setGmMode("play");
  },
  // Com uma ferramenta de construir, o botão direito no chão faria parte dela (borracha, fim do traço).
  toolMove: () => setTool("move"),
  // A ficha mostra quem está escolhido: sem ninguém, ela fica vazia.
  selectOwnCharacter: () => {
    const state = useApp.getState().state;
    const own = state ? ownCharacter(state) : undefined;
    if (own) select(own.id);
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
  const state = useApp.getState().state;
  useTour.setState({ signals: [], mark: state });
  // Só no layout de celular: no computador, a aba gravada apareceria depois ao trocar de layout.
  if (step.tab && state && isMobileLayoutNow(state.self.role === "gm")) showMobileTab(step.tab);
  if (step.go) GOES[step.go]();
}

/**
 * Cena de exemplo da M2: 2 mobs e o aliado "Herói" no meio da visão, os mobs de um lado e ele do outro. Devolve os
 * aliados criados, para saírem no fim. Mob sai com a cena; aliado é da sessão.
 */
async function seedCombat(state: ClientState): Promise<string[]> {
  const { col, row } = cellAt(useApp.getState().viewCenter, state.battle.map);
  const mobName = t("tour.m2.mob");
  for (const [index, offset] of [-1, 1].entries()) {
    const added = await act("mob:add", { name: `${mobName} ${index + 1}`, hpMax: 7, dexMod: 2 });
    const mobId = added.ok ? added.ids?.[0] : undefined;
    if (mobId) await act("token:move", { id: mobId, pos: { col: col + 2, row: row + offset } });
  }
  const hero = await act("ally:create", { name: t("tour.m2.hero"), hpMax: 12, dexMod: 1 });
  const heroId = hero.ok ? hero.ids?.[0] : undefined;
  if (!heroId) return [];
  await act("token:move", { id: heroId, pos: { col: col - 2, row } });
  return [heroId];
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
    // Os jogadores vão junto para a cena de exemplo (B-84): pergunta antes, e eles ficam sabendo.
    const watching = state.players.some((player) => player.role === "player" && player.connected);
    if (watching) {
      const go = await confirmAction({ title: t("tour.playersTitle"), message: t("tour.playersMessage"), confirmLabel: t("tour.playersGo") });
      if (!go) return;
    }
    closeGameMenu();
    useTour.setState({ busy: true });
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
    scene = { id: sceneId, previousId, templateIds, allyIds: [] };
    const opened = useApp.getState().state;
    if (trail.setup === "combat" && opened) scene.allyIds = await seedCombat(opened);
    toast({ kind: "info", text: t("tour.sceneOpened") });
    if (watching) void act("chat:send", { text: t("tour.playersNotice") });
  }

  // Trilha que começa ensinando o *Preparar* parte do *Jogar*, para o primeiro passo fazer sentido.
  if (trail.steps[0]?.wait === "modePrepare") setGmMode("play");
  setTool("move");
  dismissOffer(trail.role);
  closeGameMenu();
  useTour.setState({ trailId: trail.id, step: 0, busy: false, scene });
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
  useTour.setState({ step: current.index + 1 });
  enterStep(next);
}

/** Fecha a trilha (feita ou não) e apaga a cena de exemplo, voltando à de antes. */
export async function finishTrail(completed: boolean) {
  const { trailId, scene, done } = useTour.getState();
  const trail = trailId ? trailById(trailId) : undefined;
  if (!trail) return;
  closeGameMenu();
  const nextDone = completed && !done.includes(trail.id) ? [...done, trail.id] : done;
  if (nextDone !== done) writeList(DONE_KEY, nextDone);
  useTour.setState({ trailId: null, step: 0, scene: null, done: nextDone, busy: !!scene, signals: [] });

  const kept = scene ? !(await removeScene(scene)) : false;
  useTour.setState({ busy: false });
  if (kept) toast({ kind: "info", text: t("tour.sceneKept") });
  else {
    // Terminou: oferece a primeira que ainda não fez (B-84).
    const next = completed ? trailsFor(trail.role).find((other) => !nextDone.includes(other.id)) : undefined;
    toast(
      {
        kind: completed ? "success" : "info",
        text: t(completed ? trail.done : scene ? "tour.exitedScene" : "tour.exited"),
        ...(next && { action: { label: t("tour.next", { name: t(next.name) }), onward: true, run: () => void startTrail(next.id) } }),
      },
      next ? 12_000 : undefined,
    );
  }
}

/**
 * Volta à cena de antes e apaga a de exemplo, os templates e os aliados criados nela. Combate aberto na cena de
 * exemplo é dela (a trilha não começa em combate): encerra antes de sair, com o ok do dono. `false`: não deu.
 */
async function removeScene(scene: TourScene): Promise<boolean> {
  const state = useApp.getState().state;
  if (!state) return false;
  if (state.sceneId === scene.id) {
    if (state.battle.combat.active && !(await act("combat:end", {})).ok) return false;
    const others = (state.scenes ?? []).filter((item) => item.id !== scene.id);
    const back = others.find((item) => item.id === scene.previousId) ?? others[0];
    if (!back || !(await act("scene:switch", { id: back.id })).ok) return false;
  }
  await act("scene:remove", { id: scene.id });
  const created = (useApp.getState().state?.templates ?? []).filter((template) => !scene.templateIds.includes(template.id));
  for (const template of created) await act("template:remove", { id: template.id });
  const allies = useApp.getState().state?.allies ?? [];
  for (const allyId of scene.allyIds) if (allies.some((ally) => ally.id === allyId)) await act("ally:remove", { id: allyId });
  return true;
}
