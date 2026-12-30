import { LIGHT_PRESETS, type LightId, type WeatherState } from "@rpg/shared";

/**
 * Luz da cena (docs/design/luz.md), com os números do teste aprovado (`docs/design/luz-teste.html`): cor ambiente, sol
 * (ou lua) com a direção para onde as sombras caem e o comprimento delas em casas (o teste era a 48 px por casa), e a
 * força das tochas.
 */
export interface SceneLight {
  ambient: [number, number, number];
  sun: [number, number, number];
  /** Para onde as sombras caem (unitário, no plano do mapa). */
  sunDirection: [number, number];
  /** Comprimento da sombra de uma parede, em casas (0 = sem sol nem lua). */
  shadowCells: number;
  torch: number;
}

/** Troca de luz da cena: meio segundo (o chão, e a chuva e a neve escurecendo junto). */
export const SCENE_BLEND_SECONDS = 0.5;

export const SCENE_LIGHT: Record<LightId, SceneLight> = {
  day: { ambient: [0.62, 0.62, 0.6], sun: [0.5, 0.48, 0.44], sunDirection: [0.55, 0.83], shadowCells: 34 / 48, torch: 0.12 },
  // Sombra do entardecer encurtada de 150/48 para 100/48 (~2,1 casas) no teste dos objetos (docs/design/objetos-teste.html).
  dusk: { ambient: [0.36, 0.27, 0.32], sun: [0.78, 0.46, 0.24], sunDirection: [0.97, 0.25], shadowCells: 100 / 48, torch: 0.55 },
  night: { ambient: [0.08, 0.1, 0.19], sun: [0, 0, 0], sunDirection: [0.6, 0.8], shadowCells: 0, torch: 1 },
  moon: { ambient: [0.16, 0.2, 0.33], sun: [0.17, 0.21, 0.33], sunDirection: [0.45, 0.89], shadowCells: 60 / 48, torch: 1 },
};

/**
 * Luzes da hora do dia que não têm nome (B-31, docs/design/hora-clima-teste.html): o amanhecer (sol do outro lado, sombra
 * longa), a manhã e o meio-dia (sombra curta, quase para baixo).
 */
const DAWN: SceneLight = { ambient: [0.33, 0.3, 0.38], sun: [0.8, 0.55, 0.4], sunDirection: [-0.97, 0.25], shadowCells: 100 / 48, torch: 0.55 };
const MORNING: SceneLight = { ambient: [0.6, 0.6, 0.6], sun: [0.52, 0.5, 0.45], sunDirection: [-0.6, 0.8], shadowCells: 50 / 48, torch: 0.12 };
const NOON: SceneLight = { ambient: [0.64, 0.64, 0.62], sun: [0.52, 0.5, 0.46], sunDirection: [0.05, 1], shadowCells: 16 / 48, torch: 0.1 };

/**
 * Roda do dia (hora → luz). As horas de `LIGHT_PRESETS` (15h30, 18h30, 22h) caem exatamente nas luzes de antes; das 20h
 * às 4h30 é a noite (luar ou escuro, pela lua).
 */
const DAY_KEYS: [number, SceneLight | "night"][] = [
  [0, "night"],
  [4.5, "night"],
  [6, DAWN],
  [8, MORNING],
  [12.5, NOON],
  [15.5, SCENE_LIGHT.day],
  [18.5, SCENE_LIGHT.dusk],
  [20, "night"],
  [24, "night"],
];

/** Luz da cena pela hora do dia (minutos desde a meia-noite) e pela lua: mistura suave entre os pontos da roda. */
export function sceneLightAt(minutes: number, moon: boolean): SceneLight {
  const hour = Math.min(24, Math.max(0, minutes / 60));
  const pick = (key: SceneLight | "night") => (key === "night" ? SCENE_LIGHT[moon ? "moon" : "night"] : key);
  for (let index = 1; index < DAY_KEYS.length; index++) {
    const [toHour, to] = DAY_KEYS[index];
    if (hour > toHour) continue;
    const [fromHour, from] = DAY_KEYS[index - 1];
    const k = (hour - fromHour) / (toHour - fromHour);
    const [start, end] = [pick(from), pick(to)];
    // Entre dois pontos iguais (a noite) a luz é ela mesma (a mistura renormalizaria a direção do luar).
    if (k <= 0 || start === end) return start;
    if (k >= 1) return end;
    return blendSceneLight(start, end, k * k * (3 - 2 * k));
  }
  return pick("night");
}

/**
 * Hora e lua que acendem o mapa. Cena fechada (B-32, caverna, masmorra): a hora do jogo anda, mas a luz é a da noite sem
 * lua, a qualquer hora (como a faixa `lightBand` do servidor).
 */
export function litClock(weather: Pick<WeatherState, "minutes" | "moon" | "indoor">): { minutes: number; moon: boolean } {
  return weather.indoor ? LIGHT_PRESETS.night : { minutes: weather.minutes, moon: weather.moon };
}

/** Luz de dentro dos cômodos fechados (docs/design/paredes.md): a parte do sol que entra ("bem de leve"). */
export const INDOOR_SUN = 0.45;

/** Brilho mínimo: a cor, e se ela soma à luz (`lifts`) ou só corta por baixo. */
export interface MinimumLight {
  color: [number, number, number];
  lifts: boolean;
}

/** Brilho mínimo do mestre (docs/design/luz.md): o ambiente do luar, para dar para trabalhar à noite. */
export const GM_FLOOR: MinimumLight = { color: SCENE_LIGHT.moon.ambient, lifts: false };

/** Brilho mínimo do mestre com uma ferramenta do *Construir* na mão, no escuro (docs/design/andares.md, fase 6). */
export const BUILD_FLOOR: MinimumLight = { color: [0.6, 0.6, 0.63], lifts: true };
/** Brilho mínimo do mestre num andar fechado, sem ferramenta na mão (B-104): dá para ler o porão, e a tocha ainda manda. */
export const CLOSED_FLOOR: MinimumLight = { color: [0.34, 0.36, 0.44], lifts: true };

/** Média da luz da cena (ambiente + sol) até a qual ela é escura: noite, luar e lugar fechado; o entardecer não. */
const DARK_SCENE = 0.5;

/**
 * O brilho mínimo na tela do mestre. Construindo (`building`) no escuro, clareia para dar para ver paredes e contorno; numa
 * cena clara não muda nada: apagaria as sombras do entardecer. Num lugar fechado (`closed`), clareia um pouco sempre.
 */
export function gmFloor(minutes: number, moon: boolean, building: boolean, closed = false): MinimumLight {
  if (!building) return closed ? CLOSED_FLOOR : GM_FLOOR;
  const { ambient, sun } = sceneLightAt(minutes, moon);
  const mean = [...ambient, ...sun].reduce((sum, value) => sum + value, 0) / 3;
  return mean < DARK_SCENE ? BUILD_FLOOR : GM_FLOOR;
}

const mix = (from: number, to: number, k: number) => from + (to - from) * k;
const mixTriple = (from: [number, number, number], to: [number, number, number], k: number): [number, number, number] => [
  mix(from[0], to[0], k),
  mix(from[1], to[1], k),
  mix(from[2], to[2], k),
];

/** Um passo da troca suave entre duas luzes da cena (`k` de 0 a 1). */
export function blendSceneLight(from: SceneLight, to: SceneLight, k: number): SceneLight {
  const direction: [number, number] = [mix(from.sunDirection[0], to.sunDirection[0], k), mix(from.sunDirection[1], to.sunDirection[1], k)];
  const length = Math.hypot(direction[0], direction[1]) || 1;
  return {
    ambient: mixTriple(from.ambient, to.ambient, k),
    sun: mixTriple(from.sun, to.sun, k),
    sunDirection: [direction[0] / length, direction[1] / length],
    shadowCells: mix(from.shadowCells, to.shadowCells, k),
    torch: mix(from.torch, to.torch, k),
  };
}

/** Sombra do sol: um nível tem 1,4 casa e sobe 1/(sombra × 1,6) por casa (como o relevo). */
const LEVEL_SHADOW = 1.6;
const LEVEL_HEIGHT = 1.4;

/**
 * Luz da face para o relevo fino, as paredes e o chão (relativa ao chão plano): de onde vem a luz (z = altura), quanto
 * ela marca e o brilho do ambiente e do sol. Sem sol, uma luz fraca de mentira, só para o volume se ler.
 */
export function faceLight(scene: SceneLight): { direction: [number, number, number]; amount: number; ambientLum: number; sunLum: number } {
  const sunny = scene.shadowCells > 0.01;
  const [dx, dy] = sunny ? scene.sunDirection : [0.6, 0.8];
  const lift = sunny ? (1 / (scene.shadowCells * LEVEL_SHADOW)) * LEVEL_HEIGHT : 1;
  const length = Math.hypot(dx, dy, lift) || 1;
  const luminance = (rgb: [number, number, number]) => rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11;
  return {
    direction: [-dx / length, -dy / length, lift / length],
    amount: sunny ? 1 : 0.4,
    ambientLum: luminance(scene.ambient),
    sunLum: sunny ? luminance(scene.sun) : luminance(scene.ambient) * 0.5,
  };
}
