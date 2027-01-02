import type { MobileTab } from "../components/mobileTab";
import type { MessageKey } from "../i18n/pt-BR";

/**
 * Trilhas do tutorial guiado (B-34, docs/design/tutoriais.md). Só dado (sem React nem DOM): o teste do servidor
 * importa este arquivo para conferir que todo lugar destacado existe no client e que todo texto tem as três línguas.
 * O que cada condição confere e o que cada `go` faz ficam em `runTrail.ts`, com o tipo exigindo uma função para cada id.
 */

/**
 * Lugar destacado: `panel:<âncora>` é o `Panel` com essa âncora (`data-panel`); o resto é um `data-tour` posto no
 * elemento. `null`: só a caixa, no meio da tela.
 */
export type TourTarget = string | null;

/** Condição que faz o passo avançar sozinho. Sem ela, o passo tem o botão *Entendi*. */
export type TourWait =
  | "modePrepare"
  | "modePlay"
  | "toolWalls"
  | "hasWall"
  | "mobOnMap"
  | "searchOpen"
  | "searchTyped"
  | "linkCopied"
  | "sessionSaved"
  | "mobsHaveInit"
  | "heroHasInit"
  | "combatActive"
  | "tokenMenu"
  | "mobHurt"
  | "turnChanged"
  | "combatEnded"
  | "hasTerrain"
  | "hasDoor"
  | "hasProp"
  | "hasTorch"
  | "groundMenu"
  | "hasCharacter"
  | "characterOnMap"
  | "characterMoved"
  | "rulerUsed"
  | "pingSent"
  | "playerRolled";

/**
 * Coisa que aconteceu na tela e não fica no estado (copiar um link, salvar um arquivo, abrir um menu): o lugar avisa
 * com `tourSignal()`, e a condição confere se veio desde o começo do passo.
 */
export type TourSignal = "linkCopied" | "sessionSaved" | "tokenMenu" | "groundMenu" | "ruler" | "ping";

/** O que o passo faz ao começar: leva até o lugar (troca de modo, de aba, de ferramenta). */
export type TourGo =
  | "panelScenes"
  | "panelMap"
  | "panelBestiary"
  | "menuInvite"
  | "panelPlayers"
  | "menuList"
  | "panelInitiative"
  | "openSearch"
  | "modePrepare"
  | "modePlay"
  | "toolMove"
  | "selectOwnCharacter";

export interface TourStep {
  target: TourTarget;
  text: MessageKey;
  wait?: TourWait;
  go?: TourGo;
  /** O passo pede algo fora do lugar destacado (arrastar da lista ao mapa): só contorna, sem escurecer o resto (B-84). */
  light?: boolean;
  /** Trilha do jogador no celular: a aba de baixo onde o lugar mora (o passo leva até ela). */
  tab?: MobileTab;
  /** Lugar no celular, quando é outro (o personagem entra no mapa pelo *Colocar no mapa* da ficha, e não pelo arraste). */
  mobileTarget?: TourTarget;
  /** Texto no celular, quando o do computador fala de mouse ou de tecla. */
  mobileText?: MessageKey;
}

export interface TrailDef {
  id: string;
  role: "gm" | "player";
  name: MessageKey;
  /** Tempo aproximado, em minutos, para a lista. */
  minutes: number;
  /** Trabalha numa cena de exemplo à parte ("Tutorial"), apagada no fim: não começa em combate. */
  scene?: boolean;
  /** O que já vem na cena de exemplo: `combat` são 2 mobs e o aliado "Herói" no mapa (M2). */
  setup?: "combat";
  steps: readonly TourStep[];
  /** Mensagem do fim. */
  done: MessageKey;
}

export const TRAILS = [
  {
    id: "m1",
    role: "gm",
    name: "tour.m1.name",
    minutes: 4,
    scene: true,
    done: "tour.m1.done",
    steps: [
      { target: "gm-mode", text: "tour.m1.s1", wait: "modePrepare" },
      { target: "panel:scenes", text: "tour.m1.s2", go: "panelScenes" },
      { target: "panel:map", text: "tour.m1.s3", go: "panelMap" },
      { target: "build-walls", text: "tour.m1.s4", wait: "toolWalls" },
      { target: "map", text: "tour.m1.s5", wait: "hasWall" },
      { target: "panel:bestiary", text: "tour.m1.s6", go: "panelBestiary" },
      { target: "map", text: "tour.m1.s7", light: true, wait: "mobOnMap" },
      { target: "gm-mode", text: "tour.m1.s8", wait: "modePlay" },
    ],
  },
  {
    id: "m2",
    role: "gm",
    name: "tour.m2.name",
    minutes: 4,
    scene: true,
    setup: "combat",
    done: "tour.m2.done",
    steps: [
      { target: "panel:initiative", text: "tour.m2.s1", go: "panelInitiative", wait: "mobsHaveInit" },
      { target: "panel:initiative", text: "tour.m2.s2", wait: "heroHasInit" },
      { target: "combat-start", text: "tour.m2.s3", wait: "combatActive" },
      { target: "map", text: "tour.m2.s4", wait: "tokenMenu" },
      { target: "token-menu", text: "tour.m2.s5", wait: "mobHurt" },
      { target: "combat-next", text: "tour.m2.s6", wait: "turnChanged" },
      { target: "combat-end", text: "tour.m2.s7", wait: "combatEnded" },
    ],
  },
  {
    id: "m3",
    role: "gm",
    name: "tour.m3.name",
    minutes: 4,
    scene: true,
    done: "tour.m3.done",
    steps: [
      { target: "build-terrain", text: "tour.m3.s1", go: "modePrepare", wait: "hasTerrain" },
      { target: "build-walls", text: "tour.m3.s2", wait: "hasDoor" },
      { target: "build-props", text: "tour.m3.s3", wait: "hasProp" },
      { target: "build-torches", text: "tour.m3.s4", wait: "hasTorch" },
      { target: "map", text: "tour.m3.s5", go: "toolMove", wait: "groundMenu" },
      { target: "storeys", text: "tour.m3.s6" },
      { target: "build-hammer", text: "tour.m3.s7", go: "modePlay" },
    ],
  },
  {
    id: "m4",
    role: "gm",
    name: "tour.m4.name",
    minutes: 1,
    done: "tour.m4.done",
    steps: [
      { target: "search", text: "tour.m4.s1", wait: "searchOpen" },
      { target: "search-input", text: "tour.m4.s2", go: "openSearch", wait: "searchTyped" },
      // Ao lado da busca, e não no meio da tela, onde cobriria a lista.
      { target: "search-input", text: "tour.m4.s3" },
    ],
  },
  {
    id: "m5",
    role: "gm",
    name: "tour.m5.name",
    minutes: 1,
    done: "tour.m5.done",
    steps: [
      { target: "menu-invite", text: "tour.m5.s1", go: "menuInvite" },
      { target: "invite-copy", text: "tour.m5.s2", wait: "linkCopied" },
      { target: "panel:players", text: "tour.m5.s3", go: "panelPlayers" },
    ],
  },
  {
    id: "m6",
    role: "gm",
    name: "tour.m6.name",
    minutes: 1,
    done: "tour.m6.done",
    steps: [
      { target: "session-save", text: "tour.m6.s1", go: "menuList", wait: "sessionSaved" },
      { target: "session-load", text: "tour.m6.s2", go: "menuList" },
    ],
  },
  // Jogador (docs/design/tutoriais.md): nada mexe na mesa além do que ele mesmo faria. Passo com a condição já
  // cumprida avança na hora (quem já tem personagem começa a J1 no passo 2).
  {
    id: "j1",
    role: "player",
    name: "tour.j1.name",
    minutes: 2,
    done: "tour.j1.done",
    steps: [
      { target: "panel:allies", text: "tour.j1.s1", tab: "sheet", wait: "hasCharacter" },
      { target: "panel:selected", text: "tour.j1.s2", tab: "sheet", go: "selectOwnCharacter" },
      { target: "map", text: "tour.j1.s3", mobileTarget: "selected-place", mobileText: "tour.j1.s3Mobile", light: true, tab: "sheet", wait: "characterOnMap" },
    ],
  },
  {
    id: "j2",
    role: "player",
    name: "tour.j2.name",
    minutes: 2,
    done: "tour.j2.done",
    steps: [
      { target: "map", text: "tour.j2.s1", tab: "map", wait: "characterMoved" },
      { target: "tool-ruler", text: "tour.j2.s2", mobileText: "tour.j2.s2Mobile", light: true, tab: "map", wait: "rulerUsed" },
      { target: "tool-ping", text: "tour.j2.s3", light: true, tab: "map", wait: "pingSent" },
      { target: "panel:dice", text: "tour.j2.s4", tab: "dice", wait: "playerRolled" },
    ],
  },
  {
    id: "j3",
    role: "player",
    name: "tour.j3.name",
    minutes: 1,
    done: "tour.j3.done",
    steps: [
      { target: "panel:initiative", text: "tour.j3.s1", tab: "combat" },
      // Só aparecem em combate, na sua vez: fora dele, a caixa fica no meio da tela.
      { target: "turn-actions", text: "tour.j3.s2", tab: "combat" },
      { target: "turn-pass", text: "tour.j3.s3", tab: "combat" },
    ],
  },
] as const satisfies readonly TrailDef[];

export type TrailId = (typeof TRAILS)[number]["id"];

export function trailById(id: string): TrailDef | undefined {
  return TRAILS.find((trail) => trail.id === id);
}
