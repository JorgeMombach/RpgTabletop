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
export type TourWait = "modePrepare" | "modePlay" | "toolWalls" | "hasWall" | "mobOnMap";

/** O que o passo faz ao começar: leva até o lugar (troca de modo, de aba, de ferramenta). */
export type TourGo = "panelScenes" | "panelMap" | "panelBestiary";

export interface TourStep {
  target: TourTarget;
  text: MessageKey;
  wait?: TourWait;
  go?: TourGo;
}

export interface TrailDef {
  id: string;
  role: "gm" | "player";
  name: MessageKey;
  /** Tempo aproximado, em minutos, para a lista. */
  minutes: number;
  /** Trabalha numa cena de exemplo à parte ("Tutorial"), apagada no fim: não começa em combate. */
  scene?: boolean;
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
      { target: "map", text: "tour.m1.s7", wait: "mobOnMap" },
      { target: "gm-mode", text: "tour.m1.s8", wait: "modePlay" },
    ],
  },
] as const satisfies readonly TrailDef[];

export type TrailId = (typeof TRAILS)[number]["id"];

export function trailById(id: string): TrailDef | undefined {
  return TRAILS.find((trail) => trail.id === id);
}
