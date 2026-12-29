import { APP_VERSION, DAY_MINUTES, type AttackElement, type AttackForm } from "@rpg/shared";
import Konva from "konva";
import { gpuName } from "../map/ground/gpuName";
import { addCurrent, paintReliefStroke, paintTerrainStroke, undo } from "../map/mapHistory";
import { buildBenchScene, removeBenchScene } from "./benchScene";
import { beach } from "./beach";
import { falls } from "./falls";
import { bigScreen } from "./bigScreen";
import { kits } from "./kits";
import { building } from "./building";
import { storeys } from "./storeys";
import { zones } from "./zones";
import { markers } from "./markers";
import { ships } from "./ships";
import { world } from "./world";
import { glCounts, type GlCounts } from "./glCounters";
import { dragBridge, drawStairDraft, hoverPropGhost, undoBridge, withTool } from "./draftDrag";
import { dragBrush, withFloorBrush, withReliefBrush, withReliefTimers, withTerrainBrush, type ReliefDragDetail } from "./reliefDrag";
import { addGroup, select, useApp } from "../store";
import { setSkyDraft } from "../map/skyDraft";
import { useGroundOutputs } from "../map/ground/groundOutputs";
import { act } from "../actions";
import { t } from "../i18n";

/**
 * Teste de desempenho repetível (docs/design/desempenho.md): monta a cena pesada, roda os cenários e devolve a tabela.
 * Só em desenvolvimento, com `?bench` no endereço: `await window.rpgBench.run()` (todos) ou `run(["forestWind"])` (só
 * esses; o que prepara a cena para os seguintes roda sem medir). Instruções em
 * `.claude/skills/desempenho/SKILL.md`.
 */

export type ScenarioId =
  | "idle"
  | "zoom"
  | "pan"
  | "fastPan"
  | "keyPan"
  | "firstWater"
  | "water50"
  | "relief"
  | "reliefDrag"
  | "terrainDrag"
  | "floorDrag"
  | "bridgeDraft"
  | "stairDraft"
  | "propGhost"
  | "tokenDrag"
  | "torchTokenDrag"
  | "groupDrag"
  | "torchGroupDrag"
  | "tokenSlide"
  | "attacks"
  | "areaDamage"
  | "heals"
  | "dayCycle"
  | "dayCycleWatch"
  | "wind"
  | "chat"
  | "forestWind";

export interface ScenarioResult {
  frames: number;
  medianMs: number;
  p95Ms: number;
  worstMs: number;
  /** Memória do JS no fim (MB); `null` fora do Chromium. */
  heapMb: number | null;
  gl: GlCounts;
  /** Menor resolução do chão durante o cenário (B-38; 1 = os pixels da tela): o regulador baixa com quadros perdidos. */
  resolutionMin: number;
}

export interface BenchReport {
  when: string;
  version: string;
  screen: { width: number; height: number; dpr: number };
  /** Placa de vídeo que desenhou o mapa (B-06); `null` = o navegador não informou. Compare só medições da mesma placa. */
  gpu: string | null;
  /** Os cenários pedidos (todos, sem filtro). */
  scenarios: Partial<Record<ScenarioId, ScenarioResult>>;
  /** Só com o "água 50×": memória e objetos da placa antes de começar. */
  water50Before?: { heapMb: number | null; gl: GlCounts };
  /** Só com o "relevo arrastando" (B-10): cronômetros das peças do relevo e quadros longos durante o arraste. */
  reliefDrag?: ReliefDragDetail;
  /** Só com o "terreno/piso arrastando" (B-22): os mesmos cronômetros, durante o arraste de cada pincel. */
  terrainDrag?: ReliefDragDetail;
  floorDrag?: ReliefDragDetail;
  /** Conexões na mesa ao começar; mais de 1 = outra aba do app redesenhando junto, e a medição não vale. */
  connections: number | null;
}

declare global {
  interface Window {
    /** O teste de desempenho (só em desenvolvimento, com `?bench`). */
    rpgBench?: {
      run: (only?: readonly ScenarioId[]) => Promise<BenchReport>;
      repeatZoom: (times: number) => Promise<ScenarioResult[]>;
      repeatWater: (times: number) => Promise<ScenarioResult>;
      repeatReliefDrag: typeof repeatReliefDrag;
      beach: typeof beach;
      ships: typeof ships;
      falls: typeof falls;
      markers: typeof markers;
      kits: typeof kits;
      zones: typeof zones;
      storeys: typeof storeys;
      building: typeof building;
      bigScreen: typeof bigScreen;
      groundResolution: typeof groundResolution;
      world: typeof world;
    };
  }
}

/** A praia com chuva à noite (B-39), exposta junto com o resto do teste. */
export { beach };
/** O mapa do mundo (B-36). */
export { world };

/** Sem e com navios na cena (B-37). */
export { ships };

/** Cachoeiras (B-79). */
export { falls };

/** Sem e com 60 marcadores (B-91). */
export { markers };

/** Silhueta de um conjunto grande no mouse (B-89). */
export { kits };

/** Sem e com 30 zonas com gatilho (B-93). */
export { zones };

/** Um andar e cinco, e a troca entre eles (B-88). */
export { storeys };

/** O mapa clareado para construir no escuro (B-103). */
export { building };

/** Mesa e telão no mesmo computador (B-94). */
export { bigScreen };
/** A resolução do chão nesta janela agora (a mesa lê a do telão). */
export const groundResolution = () => useGroundOutputs.getState().resolution;

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Memória do JS em MB (`performance.memory` só existe no Chromium). */
function heapMb(): number | null {
  const memory: unknown = Reflect.get(performance, "memory");
  if (typeof memory !== "object" || memory === null) return null;
  const used: unknown = Reflect.get(memory, "usedJSHeapSize");
  return typeof used === "number" ? Math.round((used / 1048576) * 10) / 10 : null;
}

/**
 * Quantas conexões entraram na mesa (rota de dev do servidor); avisa no console se há outra além desta. Outra aba do
 * app aberta (o `npm run dev` abre uma sozinho) segue a cena de teste e redesenha a cena pesada junto: o `water50` foi
 * de 50 para 66–83 ms só por isso (B-01). `null` = não deu para perguntar.
 */
export async function checkConnections(): Promise<number | null> {
  try {
    const response = await fetch("/__dev/conexoes");
    if (!response.ok) return null;
    const body: unknown = await response.json();
    const connections = typeof body === "object" && body !== null && "connections" in body ? body.connections : null;
    if (typeof connections !== "number") return null;
    if (connections > 1)
      console.warn(
        `[rpgBench] ${connections} conexões na mesa: feche as outras abas e janelas do app (o \`npm run dev\` abre uma sozinho), senão a medição não vale.`,
      );
    return connections;
  } catch {
    return null;
  }
}

/** Mede os intervalos entre quadros enquanto `action` roda (mais `tailMs` depois, para o que vem atrasado). */
export async function measure(action: () => Promise<void>, tailMs = 500): Promise<ScenarioResult> {
  const intervals: number[] = [];
  let running = true;
  let previous = performance.now();
  let resolutionMin = useGroundOutputs.getState().resolution;
  const tick = (now: number) => {
    intervals.push(now - previous);
    previous = now;
    resolutionMin = Math.min(resolutionMin, useGroundOutputs.getState().resolution);
    if (running) requestAnimationFrame(tick);
  };
  requestAnimationFrame((now) => {
    previous = now;
    requestAnimationFrame(tick);
  });
  await action();
  await wait(tailMs);
  running = false;
  await wait(50);
  const sorted = [...intervals].sort((a, b) => a - b);
  const at = (fraction: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))] : 0);
  const round = (value: number) => Math.round(value * 10) / 10;
  return {
    frames: intervals.length,
    medianMs: round(at(0.5)),
    p95Ms: round(at(0.95)),
    worstMs: round(sorted[sorted.length - 1] ?? 0),
    heapMb: heapMb(),
    gl: glCounts(),
    resolutionMin: Math.round(resolutionMin * 100) / 100,
  };
}

/** O palco do mapa (o maior conteúdo do Konva na tela); com uma janela de mapa aberta, o dela, que está por cima. */
export function stageContent(): HTMLElement {
  const inWindow = document.querySelectorAll<HTMLElement>("[role=dialog] .konvajs-content");
  const contents = [...(inWindow.length ? inWindow : document.querySelectorAll<HTMLElement>(".konvajs-content"))];
  const largest = contents.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
  if (!largest) throw new Error("Mapa não encontrado na tela.");
  return largest;
}

export function centerOf(element: HTMLElement) {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/** Quadro mais longo que ainda conta como mapa parado (ms): um quadro perdido a 60 Hz já passa disso. */
const SETTLED_FRAME_MS = 25;

/**
 * Espera o mapa assentar (relevo calculando, água chegando): até 1 s sem quadro perdido, no máximo `maxMs`. Com 50 ms,
 * o fim do cálculo do relevo na placa (quadros de 33 ms) contava como assentado e caía na medição seguinte (o
 * forestWind).
 */
export async function settle(maxMs = 15000) {
  const started = performance.now();
  let calmSince = performance.now();
  let previous = performance.now();
  await new Promise<void>((resolve) => {
    const tick = (now: number) => {
      if (now - previous > SETTLED_FRAME_MS) calmSince = now;
      previous = now;
      if (now - calmSince > 1000 || now - started > maxMs) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** O palco do mapa (o maior do Konva). */
export function mapStage(): Konva.Stage {
  const stage = [...Konva.stages].sort((a, b) => b.width() * b.height() - a.width() * a.height())[0];
  if (!stage) throw new Error("Mapa não encontrado na tela.");
  return stage;
}

/** Ponto da tela (px do navegador) em cima da casa (col, row) do mapa. */
export function screenPointOf(col: number, row: number) {
  const state = useApp.getState().state;
  if (!state) throw new Error("Sem estado do jogo.");
  const grid = state.battle.map;
  const stage = mapStage();
  const box = stage.container().getBoundingClientRect();
  return {
    x: box.left + stage.x() + (grid.offsetX + (col + 0.5) * grid.cellPx) * stage.scaleX(),
    y: box.top + stage.y() + (grid.offsetY + (row + 0.5) * grid.cellPx) * stage.scaleY(),
  };
}

/** Enquadra o mapa inteiro (o botão do mapa). */
export function fitMap() {
  // pelo texto traduzido: em inglês ou espanhol o teste também enquadra
  const button = document.querySelector<HTMLButtonElement>(`button[aria-label="${t("map.fit")}"]`);
  if (!button) throw new Error("Botão de enquadrar o mapa não encontrado.");
  button.click();
}

export async function zoomScenario() {
  const content = stageContent();
  const { x, y } = centerOf(content);
  for (let step = 0; step < 40; step++) {
    const deltaY = step < 20 ? -100 : 100;
    content.dispatchEvent(new WheelEvent("wheel", { clientX: x, clientY: y, deltaY, bubbles: true, cancelable: true }));
    await wait(16);
  }
}

async function panScenario() {
  await dragStage(-1);
}

/** Arrasta o palco 600 px na horizontal em ~1 s (`direction` -1 = para a esquerda, 1 = para a direita). */
export async function dragStage(direction: -1 | 1) {
  const content = stageContent();
  const start = centerOf(content);
  // Só eventos de mouse: o Konva 9 começa o arraste no `mousedown` e o move no `mousemove` da janela. Com só os de
  // ponteiro (até o B-07) o palco não saía do lugar e o cenário media o mapa parado; com os dois juntos, andava duas
  // vezes por passo.
  const fire = (target: EventTarget, type: string, x: number, y: number) => {
    target.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: type.endsWith("up") ? 0 : 1 }));
  };
  fire(content, "mousedown", start.x, start.y);
  for (let step = 1; step <= 60; step++) {
    fire(window, "mousemove", start.x + direction * step * 10, start.y);
    await wait(16);
  }
  fire(window, "mouseup", start.x + direction * 600, start.y);
}

/**
 * Arraste rápido (B-63): o palco vai e volta 40 px por quadro (~2400 px/s) por 3 s, como quem sacode o mapa. Mais rápido
 * que a folga do chão, refaz o desenho com folga várias vezes; e cada passo redesenha todas as camadas do Konva.
 */
export async function fastPanScenario() {
  const content = stageContent();
  const start = centerOf(content);
  const reach = Math.min(450, content.clientWidth / 2 - 20);
  const fire = (target: EventTarget, type: string, x: number) => {
    target.dispatchEvent(
      new MouseEvent(type, { clientX: x, clientY: start.y, bubbles: true, cancelable: true, button: 0, buttons: type.endsWith("up") ? 0 : 1 }),
    );
  };
  let x = start.x;
  let direction = 1;
  fire(content, "mousedown", x);
  for (let step = 0; step < 180; step++) {
    x += direction * 40;
    if (Math.abs(x - start.x) > reach) direction = -direction;
    fire(window, "mousemove", x);
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  fire(window, "mouseup", x);
}

interface Cell {
  col: number;
  row: number;
}

/**
 * Casas do token de teste (B-29), em volta do centro da tela: sem imagem de fundo, o "Ajustar" não enquadra a cena
 * pesada (volta à escala 1 no canto), e uma casa fixa podia cair fora da tela.
 */
function tokenCells(): { home: Cell; away: Cell; slides: Cell[] } {
  const state = useApp.getState().state;
  if (!state) throw new Error("Sem estado do jogo.");
  const grid = state.battle.map;
  const center = useApp.getState().viewCenter;
  const col = Math.floor((center.x - grid.offsetX) / grid.cellPx);
  const row = Math.floor((center.y - grid.offsetY) / grid.cellPx);
  const home = { col: col - 3, row };
  const away = { col: col + 3, row };
  return { home, away, slides: [away, { col: col + 5, row: row + 2 }, { col: col - 1, row: row + 3 }, home] };
}

/** Um mob na cena pesada, na casa de partida do arraste. Devolve o id e as casas. */
export async function placeBenchToken(): Promise<{ tokenId: string; cells: ReturnType<typeof tokenCells> }> {
  const cells = tokenCells();
  const added = await act("mob:add", { name: "Teste", hpMax: 10, dexMod: 0 });
  const tokenId = added.ok ? added.ids?.[0] : undefined;
  if (!tokenId) throw new Error(`Pôr o token de teste: ${added.ok ? "sem id" : added.error}`);
  const moved = await act("token:move", { id: tokenId, pos: cells.home });
  if (!moved.ok) throw new Error(`Pôr o token de teste no mapa: ${moved.error}`);
  await wait(500);
  return { tokenId, cells };
}

/**
 * Arrasta o token de uma casa a outra em ~1 s e larga; espera o pouso (poeira e quique). Se o token não chegar lá, o
 * cenário para dizendo o que estava embaixo do ponteiro (senão mediria o mapa parado).
 */
async function dragToken(tokenId: string, from: { col: number; row: number }, to: { col: number; row: number }) {
  const content = stageContent();
  const start = screenPointOf(from.col, from.row);
  const stage = mapStage();
  const box = stage.container().getBoundingClientRect();
  const under = stage.getIntersection({ x: start.x - box.left, y: start.y - box.top });
  const end = screenPointOf(to.col, to.row);
  // só eventos de mouse, como no `dragStage` (o Konva 9 arrasta pelo `mousedown` e o `mousemove` da janela)
  const fire = (target: EventTarget, type: string, x: number, y: number) => {
    target.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: type.endsWith("up") ? 0 : 1 }));
  };
  fire(content, "mousedown", start.x, start.y);
  for (let step = 1; step <= 60; step++) {
    fire(window, "mousemove", start.x + ((end.x - start.x) * step) / 60, start.y + ((end.y - start.y) * step) / 60);
    await wait(16);
  }
  fire(window, "mouseup", end.x, end.y);
  await wait(1000);
  const token = useApp.getState().state?.battle.mobs.find((mob) => mob.id === tokenId);
  if (token?.pos?.col !== to.col || token.pos.row !== to.row) {
    const what = under ? `${under.getParent()?.getClassName() ?? "?"} › ${under.getClassName()} (${under.name() || "sem nome"})` : "nada";
    throw new Error(
      `O arraste do token não chegou a ${to.col},${to.row} (está em ${token?.pos ? `${token.pos.col},${token.pos.row}` : "lugar nenhum"}; embaixo do ponteiro: ${what}).`,
    );
  }
}

/** Arrasta o token seis casas e volta (B-29: pegar, arrastar, largar e o pouso, duas vezes). */
export async function dragTokenThereAndBack(tokenId: string, cells: ReturnType<typeof tokenCells>) {
  await dragToken(tokenId, cells.home, cells.away);
  await dragToken(tokenId, cells.away, cells.home);
}

/** Casas dos 8 do grupo em volta da de partida (o primeiro é o que a mão pega). */
const BENCH_GROUP: readonly (readonly [number, number])[] = [
  [0, 0],
  [-1, 0],
  [0, -1],
  [-1, -1],
  [0, 1],
  [-1, 1],
  [0, 2],
  [-1, 2],
];

/**
 * Arraste do grupo (B-86): 8 mobs escolhidos, no mesmo trajeto do `tokenDrag`; depois com 2 de tocha acesa. Tira os
 * tokens e a seleção no fim, mesmo com erro.
 */
async function groupDragScenarios(wanted: (id: ScenarioId) => boolean, scenarios: Partial<Record<ScenarioId, ScenarioResult>>) {
  const cells = tokenCells();
  const ids: string[] = [];
  try {
    for (const [col, row] of BENCH_GROUP) {
      const added = await act("mob:add", { name: "Teste", hpMax: 10, dexMod: 0 });
      const id = added.ok ? added.ids?.[0] : undefined;
      if (!id) throw new Error(`Pôr o token de teste: ${added.ok ? "sem id" : added.error}`);
      ids.push(id);
      const moved = await act("token:move", { id, pos: { col: cells.home.col + col, row: cells.home.row + row } });
      if (!moved.ok) throw new Error(`Pôr o token de teste no mapa: ${moved.error}`);
    }
    const [leaderId] = ids;
    select(leaderId);
    addGroup(ids);
    await settle();
    if (wanted("groupDrag")) {
      scenarios.groupDrag = await measure(() => dragTokenThereAndBack(leaderId, cells), 0);
      await settle();
    }
    if (wanted("torchGroupDrag")) {
      for (const id of [leaderId, ids[ids.length - 1]]) {
        const lit = await act("torch:set", { id, lit: true });
        if (!lit.ok) throw new Error(`Acender a tocha do token: ${lit.error}`);
      }
      await settle();
      scenarios.torchGroupDrag = await measure(() => dragTokenThereAndBack(leaderId, cells), 0);
      await settle();
    }
  } finally {
    select(null);
    for (const id of ids) await act("mob:remove", { id });
  }
}

/** O token muda de casa sem arraste, como chega de outro jogador: desliza e pousa (B-29). Quatro vezes. */
async function slideToken(tokenId: string, cells: ReturnType<typeof tokenCells>) {
  for (const pos of cells.slides) {
    await act("token:move", { id: tokenId, pos });
    await wait(1000);
  }
}

/** Os 8 ataques do cenário `attacks` (B-30): elementos e formas diferentes, para passar pelos sprites e peças de cada um. */
const BENCH_ATTACKS: readonly (readonly [AttackElement, AttackForm])[] = [
  ["fogo", "feixe"],
  ["relampago", "feixe"],
  ["frio", "projetil"],
  ["perfuracao", "projetil"],
  ["corte", "golpe"],
  ["necrotico", "toque"],
  ["acido", "projetil"],
  ["trovao", "feixe"],
];

/**
 * Oito ataques com dois alvos cada, todos de uma vez (o pior caso do desenho, docs/design/ataques.md), e depois os oito
 * danos: é o efeito no mapa que se mede, com os dados 3D desligados durante o cenário.
 */
async function attacksScenario(attackerId: string, targetIds: string[]) {
  const rolls = (kind: "attack" | "damage") =>
    BENCH_ATTACKS.map(([element, form]) =>
      act("dice:roll", { expr: kind === "attack" ? "1d20+5" : "2d6", kind, asId: attackerId, targetIds, fx: { element, form } }),
    );
  await Promise.all(rolls("attack"));
  await wait(1600);
  await Promise.all(rolls("damage"));
  await wait(1600);
}

/**
 * Dano em área cheia (B-87): 30 mobs dentro de uma bola de fogo, três danos seguidos. Mede o impacto em todos os
 * tokens de uma vez e a linha do log com 30 alvos, com os dados 3D desligados. Tira tudo no fim, mesmo com erro.
 */
async function areaDamageScenario(): Promise<ScenarioResult> {
  const { home } = tokenCells();
  const ids: string[] = [];
  const { diceAnim } = useApp.getState();
  let effectId: string | undefined;
  useApp.setState({ diceAnim: false });
  try {
    for (let index = 0; index < 30; index++) {
      const added = await act("mob:add", { name: "Teste", hpMax: 10, dexMod: 0 });
      const id = added.ok ? added.ids?.[0] : undefined;
      if (!id) throw new Error(`Pôr o token de teste: ${added.ok ? "sem id" : added.error}`);
      ids.push(id);
      const moved = await act("token:move", { id, pos: { col: home.col + (index % 6), row: home.row + Math.floor(index / 6) } });
      if (!moved.ok) throw new Error(`Pôr o token de teste no mapa: ${moved.error}`);
    }
    const area = { kind: "sphere", origin: { col: home.col + 3, row: home.row + 2.5 }, angle: 0, feet: 20 } as const;
    const added = await act("effect:add", { name: "Teste", preset: "fire", area, casterId: null });
    effectId = added.ok ? added.ids?.[0] : undefined;
    if (!effectId) throw new Error(`Pôr a área de teste: ${added.ok ? "sem id" : added.error}`);
    await settle();
    return await measure(async () => {
      for (let round = 0; round < 3; round++) {
        await act("dice:roll", { expr: "8d6", kind: "damage", targetEffectId: effectId, fx: { element: "fogo", form: "feixe" } });
        await wait(1500);
      }
    }, 0);
  } finally {
    useApp.setState({ diceAnim });
    if (effectId) await act("effect:remove", { id: effectId });
    for (const id of ids) await act("mob:remove", { id });
  }
}

/**
 * Curas (B-67): oito curas com dois alvos cada, todas de uma vez (a bola de cura e as estrelinhas), e depois as 16
 * aplicadas juntas: o brilho subindo e o "+N" nos dois tokens, o pior caso do brilho. Os alvos levam dano antes, para a
 * vida ter para onde subir.
 */
async function healsScenario(healerId: string, targetIds: string[]) {
  for (const id of targetIds) await act("hp:change", { id, delta: -9 });
  const rolled = await Promise.all(
    Array.from({ length: 8 }, () => act("dice:roll", { expr: "1d4", kind: "heal", asId: healerId, targetIds, fx: { element: "cura", form: "feixe" } })),
  );
  await wait(1600);
  const logIds = rolled.flatMap((result) => (result.ok ? (result.ids ?? []) : []));
  // Um envio por alvo, para comparar com as medições guardadas.
  await Promise.all(logIds.flatMap((logId) => targetIds.map((targetId) => act("roll:apply", { logId, targetIds: [targetId] }))));
  await wait(1600);
}

/**
 * Girar a hora do dia (B-31), como o relógio do mapa faz desde o B-38: um dia inteiro em ~11,5 s, a hora local
 * (`setSkyDraft`) mudando a cada quadro e um envio ao servidor a cada 500 ms. A luz, as sombras das paredes e o sol do
 * relevo andam juntos; no fim solta e volta para a noite da cena. (Até o B-38: um envio a cada 120 ms, sem hora local.)
 */
async function dayCycleScenario() {
  const durationMs = 11_500;
  // Parte da hora da cena, como a mão do relógio (um salto grande no começo seria a troca suave, não o giro).
  const startMinutes = useApp.getState().state?.battle.weather.minutes ?? 0;
  const started = performance.now();
  let lastSend = -Infinity;
  for (let elapsed = 0; elapsed < durationMs; elapsed = performance.now() - started) {
    const minutes = Math.round(startMinutes + (elapsed / durationMs) * DAY_MINUTES) % DAY_MINUTES;
    setSkyDraft(minutes);
    if (elapsed - lastSend >= 500) {
      lastSend = elapsed;
      void act("weather:set", { minutes });
    }
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  setSkyDraft(null);
  await act("weather:set", { light: "night" });
  await settle();
}

/**
 * O mesmo giro visto por quem só recebe (B-38: os jogadores): sem hora local, um envio a cada 500 ms, cada um ~1 h
 * depois do anterior (saltos grandes: a luz troca suave).
 */
async function dayCycleWatchScenario() {
  for (let step = 0; step < 23; step++) {
    void act("weather:set", { minutes: Math.round((step / 23) * DAY_MINUTES) });
    await wait(500);
  }
  await act("weather:set", { light: "night" });
  await settle();
}

/**
 * Vento girando (B-38): de 0° a 60°, até -60° e de volta a 0°, um envio a cada 120 ms, como quem arrasta o controle do
 * vento. Mexe no mapa (a direção da chuva da cena pesada); no fim volta ao vento que estava.
 */
async function windScenario() {
  const before = useApp.getState().state?.battle.weather.wind ?? 0;
  for (let step = 0; step <= 40; step++) {
    const wind = step <= 10 ? step * 6 : step <= 30 ? 60 - (step - 10) * 6 : -60 + (step - 30) * 6;
    void act("weather:set", { wind });
    await wait(120);
  }
  await act("weather:set", { wind: before });
  await settle();
}

/**
 * Doze mensagens no chat, uma a cada 300 ms (B-38): envio do estado que não muda nada do mapa, só o log. Separa o custo
 * de receber o estado do custo de redesenhar o mapa.
 */
async function chatScenario() {
  for (let index = 0; index < 12; index++) {
    void act("chat:send", { text: `Teste de desempenho ${index + 1}` });
    await wait(300);
  }
  await settle();
}

/** Segura o D por 1 s (B-07): o mapa anda pelo teclado, para comparar com o arraste do `pan`. */
async function keyPanScenario() {
  const press = (type: "keydown" | "keyup") =>
    document.body.dispatchEvent(new KeyboardEvent(type, { key: "d", code: "KeyD", bubbles: true, cancelable: true }));
  press("keydown");
  await wait(1000);
  press("keyup");
}

/**
 * Só o arraste do pincel de relevo, `times` vezes na cena pesada (B-10; cada vez desfeita depois): o p95 de cada um e
 * os cronômetros da última. `withPasses`: também o tempo de placa de cada passo do desenho (deixa o arraste mais lento).
 */
export async function repeatReliefDrag(times: number, withPasses = false): Promise<{ results: ScenarioResult[]; detail: ReliefDragDetail | null }> {
  await checkConnections();
  const scene = await buildBenchScene();
  try {
    fitMap();
    await settle();
    const results: ScenarioResult[] = [];
    let detail: ReliefDragDetail | null = null;
    for (let index = 0; index < times; index++) {
      detail = await withReliefBrush(() =>
        withReliefTimers(async () => {
          results.push(await measure(dragBrush, 0));
        }, withPasses),
      );
      await settle();
      await undo("relief");
      await settle();
    }
    return { results, detail };
  } finally {
    await removeBenchScene(scene);
  }
}

export async function run(only?: readonly ScenarioId[]): Promise<BenchReport> {
  const wanted = (id: ScenarioId) => !only || only.includes(id);
  // a primeira água e o relevo ficam na cena: pedido só o forestWind, eles rodam sem medir (a cena igual à do teste inteiro)
  const prepares = (id: ScenarioId) => wanted(id) || wanted("forestWind");
  const scenarios: Partial<Record<ScenarioId, ScenarioResult>> = {};
  let water50Before: BenchReport["water50Before"];
  const connections = await checkConnections();
  const scene = await buildBenchScene();
  try {
    fitMap();
    await settle();
    if (wanted("idle")) scenarios.idle = await measure(() => wait(3000), 0);
    if (wanted("zoom")) {
      scenarios.zoom = await measure(zoomScenario);
      await settle();
      fitMap();
      await settle();
    }
    if (wanted("pan")) {
      scenarios.pan = await measure(panScenario);
      fitMap();
      await settle();
    }
    if (wanted("fastPan")) {
      scenarios.fastPan = await measure(fastPanScenario);
      fitMap();
      await settle();
    }
    if (wanted("keyPan")) {
      scenarios.keyPan = await measure(keyPanScenario);
      fitMap();
      await settle();
    }
    const firstWater = async () => {
      await paintTerrainStroke({ terrain: "waterDark", radius: 4, strength: 1, points: [14, 30, 16, 30] });
      await settle(8000);
    };
    if (wanted("firstWater")) scenarios.firstWater = await measure(firstWater, 0);
    else if (prepares("firstWater")) await firstWater();
    if (wanted("water50")) {
      water50Before = { heapMb: heapMb(), gl: glCounts() };
      scenarios.water50 = await measure(async () => {
        for (let index = 0; index < 50; index++) {
          const col = 4 + (index % 10) * 5;
          await paintTerrainStroke({ terrain: "water", radius: 1, strength: 1, points: [col, 38, col + 2, 38] });
          await addCurrent([col, 37, col + 3, 37]);
          await undo("terrain");
          await undo("terrain");
        }
        await settle(8000);
        // tempo para o coletor de lixo do JS passar antes de ler a memória
        await wait(3000);
      }, 0);
    }
    const relief = async () => {
      await paintReliefStroke({ level: 3, soft: true, radius: 3, points: [36, 34, 40, 36] });
      await paintReliefStroke({ level: 0, soft: true, dune: 3, radius: 4, points: [52, 30, 56, 30] });
      await settle();
    };
    if (wanted("relief")) scenarios.relief = await measure(relief, 0);
    else if (prepares("relief")) await relief();
    let reliefDrag: ReliefDragDetail | undefined;
    if (wanted("reliefDrag")) {
      // só o arraste conta; o traço confirmado depois (servidor, relevo novo) assenta fora da medida e é desfeito
      reliefDrag = await withReliefBrush(() =>
        withReliefTimers(async () => {
          scenarios.reliefDrag = await measure(dragBrush, 0);
        }),
      );
      await settle();
      await undo("relief");
      await settle();
    }
    // pincel de terreno e de piso arrastando (B-22), como o de relevo; o traço confirmado é desfeito fora da medida
    let terrainDrag: ReliefDragDetail | undefined;
    if (wanted("terrainDrag")) {
      terrainDrag = await withTerrainBrush(() =>
        withReliefTimers(async () => {
          scenarios.terrainDrag = await measure(dragBrush, 0);
        }),
      );
      await settle();
      await undo("terrain");
      await settle();
    }
    let floorDrag: ReliefDragDetail | undefined;
    if (wanted("floorDrag")) {
      floorDrag = await withFloorBrush(() =>
        withReliefTimers(async () => {
          scenarios.floorDrag = await measure(dragBrush, 0);
        }),
      );
      await settle();
      await undo("floor");
      await settle();
    }
    // rascunho de ponte e de escada seguindo o mouse (B-12); a ponte posta no fim é desfeita fora da medida
    if (wanted("bridgeDraft")) {
      scenarios.bridgeDraft = await withTool("bridge", () => measure(dragBridge, 0));
      await undoBridge();
    }
    if (wanted("stairDraft")) {
      scenarios.stairDraft = await withTool("stair", () => measure(drawStairDraft, 0));
      await settle();
    }
    if (wanted("propGhost")) {
      scenarios.propGhost = await withTool("props", () => measure(hoverPropGhost, 0));
      await settle();
    }
    // token pego, arrastado e largado (com o pouso) e o deslize de quem não arrastou (B-29)
    if (wanted("tokenDrag") || wanted("torchTokenDrag") || wanted("tokenSlide")) {
      // enquadra antes: as casas do token saem do centro da tela
      fitMap();
      await settle();
      const { tokenId, cells } = await placeBenchToken();
      try {
        await settle();
        if (wanted("tokenDrag")) {
          scenarios.tokenDrag = await measure(() => dragTokenThereAndBack(tokenId, cells), 0);
          await settle();
        }
        // com tocha, a luz também anda com ele
        if (wanted("torchTokenDrag")) {
          const lit = await act("torch:set", { id: tokenId, lit: true });
          if (!lit.ok) throw new Error(`Acender a tocha do token: ${lit.error}`);
          await settle();
          scenarios.torchTokenDrag = await measure(() => dragTokenThereAndBack(tokenId, cells), 0);
          await act("torch:set", { id: tokenId, lit: false });
          await settle();
        }
        if (wanted("tokenSlide")) {
          scenarios.tokenSlide = await measure(() => slideToken(tokenId, cells), 0);
          await settle();
        }
      } finally {
        await act("mob:remove", { id: tokenId });
      }
    }
    if (wanted("groupDrag") || wanted("torchGroupDrag")) {
      fitMap();
      await settle();
      await groupDragScenarios(wanted, scenarios);
      await settle();
    }
    if (wanted("areaDamage")) {
      fitMap();
      await settle();
      scenarios.areaDamage = await areaDamageScenario();
      await settle();
    }
    // efeitos de ataque de um token no outro (B-30): 8 ataques com 2 alvos de uma vez, depois os danos; e as curas (B-67)
    if (wanted("attacks") || wanted("heals")) {
      fitMap();
      await settle();
      const cells = tokenCells();
      const placed: string[] = [];
      const diceAnim = useApp.getState().diceAnim;
      useApp.setState({ diceAnim: false });
      try {
        for (const pos of [cells.home, cells.away, { col: cells.away.col + 1, row: cells.away.row + 2 }]) {
          const added = await act("mob:add", { name: "Teste", hpMax: 10, dexMod: 0 });
          const id = added.ok ? added.ids?.[0] : undefined;
          if (!id) throw new Error(`Pôr o token de teste: ${added.ok ? "sem id" : added.error}`);
          placed.push(id);
          const moved = await act("token:move", { id, pos });
          if (!moved.ok) throw new Error(`Pôr o token de teste no mapa: ${moved.error}`);
        }
        await settle();
        const [attackerId, ...targetIds] = placed;
        if (wanted("attacks")) {
          scenarios.attacks = await measure(() => attacksScenario(attackerId, targetIds), 0);
          await settle();
        }
        if (wanted("heals")) {
          scenarios.heals = await measure(() => healsScenario(attackerId, targetIds), 0);
          await settle();
        }
      } finally {
        useApp.setState({ diceAnim });
        for (const id of placed) await act("mob:remove", { id });
      }
    }
    if (wanted("dayCycle")) {
      fitMap();
      await settle();
      scenarios.dayCycle = await measure(dayCycleScenario, 0);
    }
    if (wanted("dayCycleWatch")) {
      fitMap();
      await settle();
      scenarios.dayCycleWatch = await measure(dayCycleWatchScenario, 0);
    }
    // vento girando e chat (B-38): envios do estado que mexem no mapa e que não mexem
    if (wanted("wind")) {
      await settle();
      scenarios.wind = await measure(windScenario, 0);
    }
    if (wanted("chat")) {
      await settle();
      scenarios.chat = await measure(chatScenario, 0);
    }
    if (wanted("forestWind")) scenarios.forestWind = await measure(() => wait(5000), 0);
    return {
      when: new Date().toISOString(),
      version: APP_VERSION,
      screen: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
      gpu: gpuName(),
      scenarios,
      ...(water50Before && { water50Before }),
      ...(reliefDrag && { reliefDrag }),
      ...(terrainDrag && { terrainDrag }),
      ...(floorDrag && { floorDrag }),
      connections,
    };
  } finally {
    await removeBenchScene(scene);
  }
}

/**
 * Só o zoom, `times` vezes na mesma cena pesada (para separar ruído de piora: o p95 de um zoom sai de poucos quadros).
 * Cada vez enquadra o mapa e espera assentar antes.
 */
export async function repeatZoom(times: number): Promise<ScenarioResult[]> {
  await checkConnections();
  const scene = await buildBenchScene();
  try {
    const results: ScenarioResult[] = [];
    for (let index = 0; index < times; index++) {
      fitMap();
      await settle();
      results.push(await measure(zoomScenario));
    }
    return results;
  } finally {
    await removeBenchScene(scene);
  }
}

/** O arraste rápido (`fastPan`, B-63) `times` vezes na cena pesada, uma medida por vez (para comparar sem ruído). */
export async function repeatFastPan(times: number): Promise<ScenarioResult[]> {
  await checkConnections();
  const scene = await buildBenchScene();
  try {
    const results: ScenarioResult[] = [];
    for (let index = 0; index < times; index++) {
      fitMap();
      await settle();
      results.push(await measure(fastPanScenario));
    }
    return results;
  } finally {
    await removeBenchScene(scene);
  }
}

/** Só os traços de água do "água 50×", `times` vezes, na cena pesada (para achar de onde vêm os quadros lentos). */
export async function repeatWater(times: number): Promise<ScenarioResult> {
  await checkConnections();
  const scene = await buildBenchScene();
  try {
    fitMap();
    await settle();
    return await measure(async () => {
      for (let index = 0; index < times; index++) {
        const col = 4 + (index % 10) * 5;
        await paintTerrainStroke({ terrain: "water", radius: 1, strength: 1, points: [col, 38, col + 2, 38] });
        await addCurrent([col, 37, col + 3, 37]);
        await undo("terrain");
        await undo("terrain");
      }
      await settle(8000);
    }, 0);
  } finally {
    await removeBenchScene(scene);
  }
}
