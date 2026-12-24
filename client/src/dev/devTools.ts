import { photographStage } from "../map/stagePhoto";
import Konva from "konva";
import {
  HOUSE_COVERS,
  HOUSE_MODELS,
  HOUSE_SIZE,
  PROP_KINDS,
  type ActionName,
  type ActionPayloads,
  type ActionResult,
  type ClientState,
  type FloorMaterial,
  type House,
} from "@rpg/shared";
import { act } from "../actions";
import { t } from "../i18n";
import { useGroundOutputs } from "../map/ground/groundOutputs";
import { useApp } from "../store";

/**
 * Atalhos do teste em tela (skill `teste-visual`), só no desenvolvimento: `window.rpgDev`. Monta cenas prontas pelas
 * ações do jogo, enquadra e tira a foto do mapa em tamanho real (gravada em `.dev/fotos/` pelo servidor de dev), para
 * comparar antes e depois sem montar tudo à mão nem depender da captura reduzida do navegador.
 */

/** Prefixo das cenas de teste (o `limpar` apaga todas). */
const TEST_PREFIX = "Teste: ";

export const DEV_SCENES = [
  "ponte",
  "objetos",
  "mar",
  "sombras",
  "clima",
  "escada",
  "terreno",
  "lote-a",
  "lote-b",
  "objetos-2-18",
  "agua-caverna",
  "rio-pedra",
  "taverna-moveis",
  "navio",
  "galeao",
  "deserto-objetos",
  "fazenda-objetos",
  "portoes-objetos",
  "cidade-objetos",
  "casas",
  "cachoeira",
] as const;
export type DevSceneName = (typeof DEV_SCENES)[number];

/** Uma área do mapa, em casas (para a foto). */
export interface DevArea {
  col: number;
  row: number;
  cols: number;
  rows: number;
}

function currentState(): ClientState {
  const state = useApp.getState().state;
  if (!state) throw new Error("Sem estado do jogo: abra o app como mestre (localhost) antes.");
  return state;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Espera o estado do jogo chegar com a condição (o servidor responde antes de o estado novo chegar). */
async function until(condition: () => boolean, timeoutMs = 5000) {
  const started = performance.now();
  while (!condition()) {
    if (performance.now() - started > timeoutMs) throw new Error("O estado do jogo não chegou a tempo.");
    await wait(50);
  }
}

/** Manda a ação; recusada, para com o motivo. Devolve os ids criados. */
async function must<K extends ActionName>(name: K, payload: ActionPayloads[K]): Promise<string[]> {
  const result: ActionResult = await act(name, payload);
  if (!result.ok) throw new Error(`${name}: ${result.error}`);
  return result.ids ?? [];
}

const rect = (terrain: ActionPayloads["terrain:paint"]["terrain"], from: [number, number], to: [number, number]) =>
  must("terrain:paint", { terrain, radius: 1, strength: 1, points: [], rect: { from: { x: from[0], y: from[1] }, to: { x: to[0], y: to[1] } } });

/** Pontos do pincel de meia em meia casa pelo caminho (a ação pinta só nos pontos, sem ligar um ao outro). */
function brushPath(path: readonly (readonly [number, number])[]): number[] {
  const points: number[] = [];
  for (const [index, [col, row]] of path.entries()) {
    const [nextCol, nextRow] = path[index + 1] ?? [col, row];
    const steps = Math.max(1, Math.ceil(Math.hypot(nextCol - col, nextRow - row) * 2));
    for (let step = 0; step < steps; step++) points.push(col + ((nextCol - col) * step) / steps, row + ((nextRow - row) * step) / steps);
  }
  return points;
}

/** O conteúdo de cada cena pronta (na cena de teste já ativa). */
const BUILDERS: Record<DevSceneName, () => Promise<void>> = {
  // ponte de tábuas sobre um rio, com pedras embaixo e um barril "acima dos tokens"
  ponte: async () => {
    await rect("grass", [0, 0], [16, 12]);
    await rect("water", [6, 0], [10, 12]);
    await must("bridge:add", { from: { x: 4.5, y: 6 }, to: { x: 11.5, y: 6 }, width: 2, kind: "plank" });
    for (const [kind, col, row] of [
      ["boulder", 7.6, 6.1],
      ["stones", 8.9, 5.6],
      ["rubble", 5.2, 6.3],
    ] as const)
      await must("prop:add", { kind, col, row, seed: 7 });
    await must("prop:add", { kind: "barrel", col: 9.6, row: 6.4, above: true, seed: 7 });
  },
  // todos os tipos de objeto, em fileiras de 8, com sementes fixas
  objetos: async () => {
    await rect("grass", [0, 0], [24, 3 * Math.ceil(PROP_KINDS.length / 8) + 1]);
    for (const [index, kind] of PROP_KINDS.entries())
      await must("prop:add", { kind, col: 1.5 + (index % 8) * 3, row: 1.5 + Math.floor(index / 8) * 3, seed: 11 + index });
  },
  // B-28, lote A: barcos e destroços na água (balançam) e um de cada em terra; armas, escudo, flechas, esqueleto e sangue
  "lote-a": async () => {
    await rect("grass", [0, 0], [20, 12]);
    await rect("water", [0, 0], [11, 5]);
    for (const [index, kind] of (["rowboat", "sailboat", "wreckage"] as const).entries()) {
      await must("prop:add", { kind, col: 2 + index * 3.5, row: 2.5, seed: 11 + index });
      await must("prop:add", { kind, col: 13 + index * 2.5, row: 2.5, seed: 21 + index, rotation: 30 });
    }
    const battle = ["skeleton", "sword", "axe", "spear", "shield", "arrows", "blood"] as const;
    for (const [index, kind] of battle.entries()) await must("prop:add", { kind, col: 1.5 + index * 2.5, row: 7.5, seed: 31 + index });
    for (const [kind, col, row] of [
      ["barrel", 3, 10],
      ["cart", 7, 10],
      ["crates", 11, 10],
    ] as const)
      await must("prop:add", { kind, col, row, seed: 5 });
  },
  // lote B da 2.18 (B-28): os 12 de acampamento e masmorra; embaixo, os em pé girados (0°, 45°, 90°, 180°) no entardecer
  "lote-b": async () => {
    await rect("grass", [0, 0], [24, 13]);
    const kinds = [
      "campfireOut",
      "cartTipped",
      "barrelBroken",
      "crateBroken",
      "fence",
      "signpost",
      "bedroll",
      "shackles",
      "cage",
      "coins",
      "pottery",
      "tapestry",
    ] as const;
    for (const [index, kind] of kinds.entries())
      await must("prop:add", { kind, col: 2 + (index % 6) * 4, row: 2 + Math.floor(index / 6) * 3.5, seed: 41 + index });
    for (const [index, rotation] of [0, 45, 90, 180].entries()) {
      for (const [line, kind] of (["signpost", "cage", "fence"] as const).entries())
        await must("prop:add", { kind, col: 3 + index * 5 + line * 1.6, row: 10.5, seed: 51 + line, rotation });
    }
    await must("weather:set", { light: "dusk" });
  },
  // B-49: a mobília de taverna em piso de tábua. Em cima, um balcão de 5 pedaços (ponta esquerda, 3 meios, ponta direita:
  // a semente diz qual) com banquetas altas; depois cada tipo parado, girado 90° e 180°, ao entardecer.
  "taverna-moveis": async () => {
    await rect("dirt", [0, 0], [26, 16]);
    await must("floor:paint", { material: "plank", vertical: false, shape: { kind: "rect", from: { x: 0, y: 0 }, to: { x: 26, y: 16 } } });
    const counterVariant = [1, 0, 0, 0, 2];
    for (const [index, variant] of counterVariant.entries()) await must("prop:add", { kind: "counter", col: 3.5 + index, row: 2.5, seed: 300 + variant });
    for (let index = 0; index < 4; index++) await must("prop:add", { kind: "stool", col: 4 + index, row: 3.6, seed: 400 + index * 2 });
    const kinds = ["bench", "stool", "longTable", "roundTable", "bottleShelf", "aleCask", "fireplace", "kitchenStove", "kitchenTable"] as const;
    for (const [index, kind] of kinds.entries())
      for (const [turn, rotation] of [0, 90, 180].entries())
        await must("prop:add", {
          kind,
          col: 11 + (index % 3) * 5 + turn * 1.6 - 1.6,
          row: 2.5 + Math.floor(index / 3) * 4.5 + (turn === 1 ? 0.4 : 0),
          seed: 61 + index * 3 + turn,
          rotation,
        });
    await must("weather:set", { light: "dusk" });
  },
  // B-68: os objetos do deserto na areia, quatro sementes de cada; a ossada também girada (45°, 90°, 180°)
  "deserto-objetos": async () => {
    await rect("sand", [0, 0], [20, 12]);
    for (let copy = 0; copy < 4; copy++) {
      await must("prop:add", { kind: "cactus", col: 2 + copy * 2.2, row: 2.5, seed: 71 + copy * 3 });
      await must("prop:add", { kind: "dryBush", col: 11.5 + copy * 2.2, row: 2.5, seed: 81 + copy * 3 });
      await must("prop:add", { kind: "carcass", col: 2.6 + copy * 4.8, row: 6, seed: 91 + copy * 3, rotation: [0, 45, 90, 180][copy] });
    }
    for (const [kind, col] of [
      ["boulder", 3],
      ["barrel", 6],
      ["cart", 9.5],
      ["palm", 13.5],
      ["bones", 17],
    ] as const)
      await must("prop:add", { kind, col, row: 10, seed: 5 });
  },
  // B-68: os objetos da fazenda; em cima, dois campos de faixas encostadas (deitadas e em pé), como o gerador planta
  "fazenda-objetos": async () => {
    await rect("grass", [0, 0], [24, 16]);
    await rect("dirt", [1, 1], [23, 6]);
    for (let row = 0; row < 4; row++)
      for (let strip = 0; strip < 3; strip++) {
        await must("prop:add", { kind: "wheat", col: 2.5 + strip * 2, row: 2 + row, seed: 11 + ((row + strip) % 4) * 5, rotation: 0 });
        await must("prop:add", { kind: "corn", col: 9.5 + strip * 2, row: 2 + row, seed: 12 + ((row + strip) % 4) * 5, rotation: 0 });
      }
    for (let strip = 0; strip < 2; strip++)
      for (let column = 0; column < 3; column++) {
        await must("prop:add", { kind: "wheat", col: 16 + column, row: 2.5 + strip * 2, seed: 11 + ((column + strip) % 4) * 5, rotation: 90 });
        await must("prop:add", { kind: "corn", col: 20 + column, row: 2.5 + strip * 2, seed: 12 + ((column + strip) % 4) * 5, rotation: 90 });
      }
    for (let copy = 0; copy < 4; copy++) {
      await must("prop:add", { kind: "vegetables", col: 2.5 + copy * 2, row: 8, seed: 20 + copy, rotation: 0 });
      await must("prop:add", { kind: "haystack", col: 11.5 + copy * 3, row: 8.2, seed: 31 + copy * 3, rotation: 0 });
      await must("prop:add", { kind: "hayBales", col: 2.5 + copy * 2.6, row: 11, seed: 41 + copy * 3, rotation: [0, 45, 90, 180][copy] });
      await must("prop:add", { kind: "trough", col: 13 + copy * 2.8, row: 11, seed: 51 + copy * 3, rotation: [0, 45, 90, 180][copy] });
      await must("prop:add", { kind: "scarecrow", col: 2.5 + copy * 2.6, row: 14.4, seed: 61 + copy * 3, rotation: 0 });
    }
    for (const [kind, col] of [
      ["barrel", 13],
      ["cart", 16],
      ["crates", 19],
      ["well", 22],
    ] as const)
      await must("prop:add", { kind, col, row: 14, seed: 5 });
  },
  // B-68: os objetos da cidade (quatro sementes e os giros), ao lado de objetos do app
  "cidade-objetos": async () => {
    await rect("grass", [0, 0], [24, 16]);
    await rect("packedEarth", [0, 0], [24, 11]);
    for (let copy = 0; copy < 4; copy++) {
      await must("prop:add", { kind: "fountain", col: 3 + copy * 4.4, row: 3, seed: 11 + copy * 3, rotation: 0 });
      await must("prop:add", { kind: "clothesline", col: 3 + copy * 4.4, row: 7.5, seed: 21 + copy * 3, rotation: [0, 0, 90, 45][copy] });
    }
    for (const [kind, col] of [
      ["well", 2],
      ["marketStall", 5],
      ["banner", 8],
      ["barrel", 10],
      ["cart", 12.5],
      ["trough", 15.5],
    ] as const)
      await must("prop:add", { kind, col, row: 12.5, seed: 5 });
  },
  // B-68: os objetos dos portões da cidade e as ameias (quina, T, diagonal e portão), ao lado da muralha
  "portoes-objetos": async () => {
    await rect("grass", [0, 0], [24, 16]);
    await rect("packedEarth", [0, 0], [24, 10]);
    for (let copy = 0; copy < 4; copy++) {
      const rotation = [0, 0, 90, 180][copy];
      await must("prop:add", { kind: "marketStall", col: 2 + copy * 3, row: 2, seed: 11 + copy * 3, rotation });
      await must("prop:add", { kind: "banner", col: 14 + copy * 2.4, row: 2.4, seed: 21 + copy * 3, rotation: 0 });
      await must("prop:add", { kind: "ballista", col: 2 + copy * 3, row: 5.4, seed: 31 + copy * 3, rotation });
      await must("prop:add", { kind: "weaponRack", col: 14 + copy * 2.4, row: 5.4, seed: 41 + copy * 3, rotation: 0 });
      await must("prop:add", { kind: "pillory", col: 2 + copy * 3, row: 8.6, seed: 51 + copy * 3, rotation: 0 });
    }
    for (const [kind, col] of [
      ["barrel", 14],
      ["cart", 17],
      ["crates", 20.5],
    ] as const)
      await must("prop:add", { kind, col, row: 8.4, seed: 5 });
    for (const [style, left] of [
      ["battlement", 1],
      ["rampart", 13],
    ] as const) {
      const wall = (from: [number, number], to: [number, number]) =>
        must("wall:add", { from: { col: left + from[0], row: from[1] }, to: { col: left + to[0], row: to[1] }, style, thickness: 0.35 });
      await wall([0, 11], [6, 11]);
      await wall([6, 11], [6, 15]);
      await wall([3, 11], [3, 14]);
      await wall([7.5, 11], [10, 14.5]);
    }
  },
  // B-28, fechamento: todos os objetos de antes uma vez e os 22 da 2.18 oito vezes cada (barcos e destroços na água, o
  // resto em terra), em giros sorteados (cada giro de um em pé é uma forma assada à parte), ao entardecer. Para medir.
  "objetos-2-18": async () => {
    await rect("grass", [0, 0], [40, 24]);
    await rect("water", [0, 0], [14, 10]);
    const newKinds = PROP_KINDS.slice(PROP_KINDS.indexOf("rowboat"));
    const floating = new Set<string>(["rowboat", "sailboat", "wreckage"]);
    let state = 7;
    const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
    const items: ActionPayloads["prop:addMany"]["items"] = PROP_KINDS.slice(0, PROP_KINDS.indexOf("rowboat")).map((kind, index) => ({
      kind,
      col: 16 + (index % 12) * 2,
      row: 1.5 + Math.floor(index / 12) * 2.5,
      seed: 100 + index,
    }));
    for (let copy = 0; copy < 8; copy++) {
      for (const kind of newKinds) {
        const onWater = floating.has(kind);
        items.push({
          kind,
          col: onWater ? 1.5 + random() * 11 : 1 + random() * 38,
          row: onWater ? 1.5 + random() * 7 : 10.5 + random() * 13,
          seed: 200 + items.length,
          rotation: Math.floor(random() * 360),
        });
      }
    }
    await must("prop:addMany", { items });
    await must("weather:set", { light: "dusk" });
  },
  // B-37: a escuna atracada num cais, com prancha (ponte de tábuas) e carga no convés; a pequena girada, no mar, e uma
  // sem velas em terra
  navio: async () => {
    await rect("grass", [0, 0], [34, 5]);
    await rect("sea", [0, 5], [34, 24]);
    await must("floor:paint", { material: "plank", vertical: false, shape: { kind: "rect", from: { x: 2, y: 4 }, to: { x: 24, y: 7 } } });
    await must("ship:add", { kind: "schooner", size: "large", col: 12, row: 10.5, seed: 11 });
    await must("ship:add", { kind: "schooner", size: "small", col: 25, row: 17, rotation: 40, seed: 77 });
    await must("ship:add", { kind: "schooner", size: "small", col: 29, row: 2.5, rotation: 180, seed: 5, rigging: false });
    await must("bridge:add", { from: { x: 11.5, y: 6 }, to: { x: 11.5, y: 9.5 }, width: 1, kind: "plank" });
    for (const [kind, col, row, size] of [
      ["rowboat", 11.7, 10.5, 0.9],
      ["barrel", 14, 9.4, 0.8],
      ["barrel", 15.5, 11.5, 0.7],
      ["crates", 8.5, 11.6, 0.6],
      ["rowboat", 6, 16, 1],
      ["sailboat", 14, 18, 1],
    ] as const)
      await must("prop:add", { kind, col, row, size, seed: 48 });
  },
  // B-37: o galeão abordado pela escuna, com carga, combatentes e lanternas em cada andar
  galeao: async () => {
    await rect("sea", [0, 0], [34, 20]);
    await must("ship:add", { kind: "galleon", col: 15, row: 6.5, seed: 11 });
    await must("ship:add", { kind: "schooner", size: "large", col: 15, row: 13.5, seed: 77 });
    await must("bridge:add", { from: { x: 14.5, y: 8.5 }, to: { x: 14.5, y: 12.5 }, width: 1, kind: "plank" });
    for (const [kind, col, row, size] of [
      ["barrel", 11.6, 5.4, 0.8],
      ["barrel", 19.4, 7.6, 0.8],
      ["crates", 13.5, 7.5, 0.7],
      ["barrel", 9.5, 4.5, 0.7],
      ["crates", 5, 5.4, 0.7],
      ["barrel", 23.5, 5.5, 0.7],
      ["barrel", 17.5, 12.5, 0.8],
      ["rowboat", 30, 16, 1],
    ] as const)
      await must("prop:add", { kind, col, row, size, seed: 48 });
    // tombadilho, castelo de popa, escada, convés do meio (um ao pé de cada castelo) e castelo de proa
    for (const [index, [col, row]] of [
      [4, 7],
      [9, 7],
      [11, 4],
      [11, 7],
      [16, 5],
      [20, 5],
      [22, 7],
      [14, 13],
    ].entries()) {
      const [mobId] = await must("mob:add", { name: `Convés ${index + 1}`, hpMax: 10, dexMod: 0 });
      await must("token:move", { id: mobId, pos: { col, row } });
    }
    for (const [col, row] of [
      [8.5, 5.5],
      [17.5, 8.5],
      [24.5, 7.5],
    ])
      await must("maptorch:add", { col, row, style: "lantern" });
    await must("weather:set", { light: "day" });
  },
  // B-68: rua de paralelepípedo e largo de pedra redonda, com os seis formatos de casa nos quatro telhados e uma girada
  casas: async () => {
    await rect("grass", [0, 0], [40, 26]);
    const street = (material: FloorMaterial, x1: number, y1: number, x2: number, y2: number) =>
      must("floor:paint", { material, vertical: false, shape: { kind: "rect", from: { x: x1, y: y1 }, to: { x: x2, y: y2 } } });
    await street("sett", 0, 10, 40, 14);
    await street("cobble", 16, 14, 26, 22);
    const houses: Omit<House, "id" | "blocks">[] = [];
    let left = 1;
    for (const [index, model] of HOUSE_MODELS.entries()) {
      const { cols, rows } = HOUSE_SIZE[model];
      houses.push({ model, cover: HOUSE_COVERS[index % 4]!, col: left + cols / 2, row: 9.5 - rows / 2, rotation: 0, seed: 40 + index * 7 });
      left += cols + 0.5;
    }
    for (const [index, cover] of HOUSE_COVERS.entries()) {
      const { cols, rows } = HOUSE_SIZE.house;
      const col = [0.5, 6.5, 27, 33.5][index]! + cols / 2;
      houses.push({ model: "house", cover, col, row: 14.5 + rows / 2, rotation: index === 3 ? 20 : 0, seed: 90 + index * 5 });
    }
    houses.push(
      { model: "hut", cover: "thatch", col: 4, row: 23, rotation: 180, seed: 3 },
      { model: "inn", cover: "slate", col: 33, row: 22.5, rotation: 180, seed: 8 },
    );
    for (const house of houses) await must("house:add", house);
    for (const [kind, col, row] of [
      ["cart", 21, 17],
      ["barrel", 18, 15.5],
      ["crates", 24, 20],
    ] as const)
      await must("prop:add", { kind, col, row, seed: 48 });
  },
  // B-45: rio largo com ponte de pedra e pedras na correnteza, chegando num mar com praia (areia) e costa de pedra
  "rio-pedra": async () => {
    await rect("grass", [0, 0], [32, 22]);
    await rect("water", [13, 0], [19, 16]);
    await rect("sand", [0, 14], [13, 17]);
    await rect("stone", [19, 14], [32, 17]);
    await rect("sea", [0, 16], [32, 22]);
    await must("bridge:add", { from: { x: 11, y: 6 }, to: { x: 21, y: 6 }, width: 2, kind: "stone" });
    for (const [kind, col, row] of [
      ["boulder", 15.2, 10.5],
      ["stones", 17.4, 3.2],
      ["boulder", 9, 19.5],
    ] as const)
      await must("prop:add", { kind, col, row, seed: 7 });
  },
  // neve em cima, mar embaixo e nada dos lados (a costa só junto à neve)
  mar: async () => {
    await rect("snow", [2, 2], [22, 6]);
    await rect("sea", [2, 6], [22, 12]);
  },
  // entardecer com árvores, pilar, pedregulho, parede e um morro do relevo (sombras compridas)
  sombras: async () => {
    await rect("grass", [0, 0], [16, 12]);
    for (const [kind, col, row] of [
      ["tree", 2.5, 2.5],
      ["tree", 13, 3],
      ["pillar", 3, 9.5],
      ["boulder", 13.5, 9.5],
    ] as const)
      await must("prop:add", { kind, col, row, seed: 5 });
    await must("wall:add", { from: { col: 12, row: 7 }, to: { col: 15, row: 7 } });
    await must("relief:paint", { level: 1, soft: false, radius: 2, points: [6, 6, 7, 6.5] });
    await must("weather:set", { light: "dusk" });
  },
  // B-79: dois rios caindo de um penhasco ondulado; o da esquerda num lago, com tocha ao lado; o da direita com ponte por cima
  cachoeira: async () => {
    await must("battle:grid", { frame: { cols: 24, rows: 16, style: "bronze" } });
    await rect("grass", [0, 0], [24, 16]);
    await must("relief:paint", {
      level: 1,
      soft: false,
      radius: 2.5,
      points: brushPath([
        [-1, 1],
        [25, 1],
      ]),
    });
    const edge = Array.from({ length: 53 }, (_, step) => step / 2 - 1).flatMap((x) => [x, 4.5 + Math.sin(x * 0.55) * 0.5 + Math.sin(x * 1.3 + 1) * 0.22]);
    await must("relief:paint", { level: 1, soft: false, radius: 2, points: edge });
    await must("terrain:paint", {
      terrain: "water",
      radius: 1.7,
      strength: 1,
      points: brushPath([
        [9, -1],
        [8, 3],
        [8.4, 6.5],
        [7.4, 10],
        [5, 13],
        [3, 17],
      ]),
    });
    await must("terrain:paint", { terrain: "water", radius: 3, strength: 1, points: [7.4, 10.2] });
    await must("terrain:paint", {
      terrain: "water",
      radius: 1.2,
      strength: 1,
      points: brushPath([
        [18, -1],
        [17.6, 6],
        [18.4, 10],
        [18, 17],
      ]),
    });
    await must("bridge:add", { from: { x: 15.4, y: 9.6 }, to: { x: 20.8, y: 9.6 }, width: 1, kind: "plank" });
    await must("maptorch:add", { col: 11.6, row: 8, style: "campfire" });
    for (const [kind, col, row] of [
      ["tree", 3, 2.5],
      ["pine", 13, 3],
      ["tree", 22, 4],
      ["bush", 11.4, 5],
      ["pine", 1.8, 9.5],
      ["boulder", 13.4, 11],
      ["tree", 13.5, 14],
    ] as const)
      await must("prop:add", { kind, col, row, seed: 7 });
  },
  // lago, mar e píer de tábuas com neve forte (o clima não pousa na água; o píer fica coberto)
  clima: async () => {
    await rect("grass", [0, 0], [30, 16]);
    await rect("water", [3, 3], [11, 9]);
    await rect("sea", [16, 0], [30, 16]);
    await must("floor:paint", { material: "plank", vertical: false, shape: { kind: "rect", from: { x: 12, y: 6 }, to: { x: 19, y: 8 } } });
    await must("weather:set", { kind: "snow", intensity: 1 });
  },
  // morro em volta de um lago, com escada de madeira subindo a encosta e ponte de tábuas (B-16)
  escada: async () => {
    await rect("grass", [0, 0], [20, 14]);
    await must("relief:paint", { level: 1, soft: true, radius: 6, points: [10, 6] });
    await must("relief:paint", { level: 2, soft: true, radius: 4, points: [10, 6] });
    await rect("water", [8, 4], [12, 8]);
    await must("relief:paint", { level: 0, soft: true, radius: 2.2, points: [10, 6] });
    await must("stair:add", {
      shape: "path",
      points: [
        { x: 2, y: 9 },
        { x: 5, y: 11.5 },
        { x: 10, y: 12 },
        { x: 14, y: 10.5 },
        { x: 16, y: 7 },
      ],
      width: 2,
      material: "wood",
      exit: "up",
    });
    await must("bridge:add", { from: { x: 6.5, y: 6 }, to: { x: 13.5, y: 6 }, width: 2, kind: "plank" });
    await must("weather:set", { light: "dusk" });
  },
  // B-35, água de caverna: lago cercado de pedra (margem de pedra) e lago cercado de grama (margem de terra, como
  // antes), com uma fogueira entre eles e tochas de vara; para a cena fechada, `weather:set` com `indoor: true`
  "agua-caverna": async () => {
    await must("battle:grid", { frame: { cols: 26, rows: 12, style: "stone" } });
    await rect("grass", [0, 0], [26, 12]);
    await rect("stone", [0, 0], [13, 12]);
    await rect("stoneLight", [3, 8], [9, 12]);
    await must("terrain:paint", { terrain: "water", radius: 2.6, strength: 1, points: [5, 5, 7.5, 6, 8.5, 4] });
    await must("terrain:paint", { terrain: "water", radius: 2.6, strength: 1, points: [17.5, 5, 20, 6, 21, 4] });
    for (const [style, col, row] of [
      ["campfire", 10.5, 6],
      ["stick", 3, 2.5],
      ["stick", 10.5, 9],
      ["stick", 23, 9],
    ] as const)
      await must("maptorch:add", { col, row, style });
    // a parte de pedra fechada por paredes de rocha, como a caverna (a luz das tochas conta com as paredes)
    await must("battle:grid", { wallStyle: "rock" });
    for (const [
      from,
      to,
    ] of /* prettier-ignore */ [[[0.5, 0.5], [12.5, 0.5]], [[12.5, 0.5], [12.5, 11.5]], [[12.5, 11.5], [0.5, 11.5]], [[0.5, 11.5], [0.5, 0.5]]] as const)
      await must("wall:add", { from: { col: from[0], row: from[1] }, to: { col: to[0], row: to[1] } });
  },
  // vários terrenos com bordas entre eles e um mar, sem clima (o chão guardado em blocos, B-21: antes e depois iguais)
  terreno: async () => {
    await rect("grass", [0, 0], [40, 24]);
    await rect("dirt", [4, 3], [14, 9]);
    await rect("stone", [18, 2], [26, 8]);
    await rect("grassDry", [3, 13], [15, 21]);
    await rect("stoneLight", [14, 11], [30, 13]);
    await rect("dirtDark", [8, 15], [12, 19]);
    await rect("sand", [28, 0], [34, 24]);
    await rect("sea", [33, 0], [40, 24]);
    await must("terrain:paint", { terrain: "packedEarth", radius: 2.5, strength: 1, points: [20, 18, 24, 19, 27, 17] });
  },
};

/** Monta uma cena pronta numa cena nova ("Teste: nome"), troca para ela e enquadra. Devolve o id. */
async function cena(name: DevSceneName): Promise<string> {
  if (!DEV_SCENES.includes(name)) throw new Error(`Cenas prontas: ${DEV_SCENES.join(", ")}.`);
  const [sceneId] = await must("scene:add", { name: `${TEST_PREFIX}${name}` });
  if (!sceneId) throw new Error("A cena de teste não veio com id.");
  await must("scene:switch", { id: sceneId });
  await until(() => currentState().sceneId === sceneId);
  await BUILDERS[name]();
  await wait(300);
  ajustar();
  return sceneId;
}

/** Apaga todas as cenas de teste (volta para outra cena antes, se preciso). */
async function limpar(): Promise<number> {
  const scenes = currentState().scenes ?? [];
  const tests = scenes.filter((scene) => scene.name.startsWith(TEST_PREFIX));
  const keep = scenes.find((scene) => !scene.name.startsWith(TEST_PREFIX));
  if (tests.some((scene) => scene.id === currentState().sceneId)) {
    if (!keep) throw new Error("Não há outra cena para voltar.");
    await must("scene:switch", { id: keep.id });
    await until(() => currentState().sceneId === keep.id);
  }
  for (const scene of tests) await must("scene:remove", { id: scene.id });
  return tests.length;
}

/** Enquadra o mapa inteiro (o botão do mapa). */
function ajustar() {
  // o rótulo do botão segue o idioma escolhido
  document.querySelector<HTMLButtonElement>(`button[aria-label="${t("map.fit")}"]`)?.click();
}

/** O palco do mapa (o maior da tela). */
function mapStage(): Konva.Stage {
  const stage = [...Konva.stages].sort((a, b) => b.width() * b.height() - a.width() * a.height())[0];
  if (!stage) throw new Error("Mapa não encontrado na tela.");
  return stage;
}

/**
 * Foto do mapa em tamanho real (densidade da tela), da tela inteira ou de uma área em casas, gravada pelo servidor de
 * dev em `.dev/fotos/<nome>.png` (`map/stagePhoto.ts`). Espera dois quadros antes (o desenho do chão em dia). Devolve
 * o caminho do arquivo.
 */
async function foto(name: string, area?: DevArea): Promise<string> {
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const stage = mapStage();
  const map = currentState().battle.map;
  const scale = stage.scaleX();
  // a área em pixels do palco (sem área: a tela inteira do palco)
  const region = area
    ? {
        x: stage.x() + (map.offsetX + area.col * map.cellPx) * scale,
        y: stage.y() + (map.offsetY + area.row * map.cellPx) * scale,
        width: area.cols * map.cellPx * scale,
        height: area.rows * map.cellPx * scale,
      }
    : undefined;
  const dataUrl = photographStage(stage, region).toDataURL("image/png");
  const response = await fetch("/__dev/foto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, dataUrl }) });
  if (!response.ok) throw new Error(`Foto recusada (${response.status}): o servidor está em modo dev?`);
  const body: { path: string } = await response.json();
  return body.path;
}

export const devTools = {
  act,
  estado: currentState,
  app: useApp,
  chao: useGroundOutputs,
  cena,
  cenas: DEV_SCENES,
  limpar,
  ajustar,
  foto,
  esperar: wait,
};

declare global {
  interface Window {
    /** Atalhos do teste em tela (só em desenvolvimento). */
    rpgDev?: typeof devTools;
  }
}
