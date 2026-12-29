import { type StoreyScene } from "../src/storey";
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { inflateSync } from "node:zlib";
import { Client, StreamableHTTPClientTransport, type CallToolResult } from "@modelcontextprotocol/client";
import { floorAt, PROP_DEFAULTS, reliefAt, TERRAIN_FINE, terrainAt, type FloorChunks, type Scene } from "@rpg/shared";
import { applyAction } from "../src/actions/apply";
import { aiPlayer } from "../src/mcp/draft";
import { UNDO_STEPS } from "../src/mcp/edit";
import { fallsIn } from "../src/mcp/ground";
import { guideText } from "../src/mcp/guide";
import { startMcp } from "../src/mcp/listener";
import { drawPlan } from "../src/mcp/plan";
import { contentOf } from "../src/mcp/scenes";
import { insideShape, segmentDistance, shapeField } from "../src/mcp/shapes";
import { Store, type ServerPlayer } from "../src/store";

// MCP, fase 2 (B-69, docs/design/mcp.md): a IA do mestre ajusta a cena dela.
const KEY = "chave-da-ia-de-teste";
const store = new Store(6);
let mcp: Awaited<ReturnType<typeof startMcp>>;
let ai: Client;
let broadcasts = 0;

before(async () => {
  mcp = await startMcp({ store, broadcast: () => broadcasts++ }, { port: 0, host: "127.0.0.1", key: KEY });
  ai = new Client({ name: "teste", version: "1" });
  await ai.connect(
    new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${mcp.port}/mcp`), { requestInit: { headers: { authorization: `Bearer ${KEY}` } } }),
  );
});
after(async () => {
  await ai.close();
  await mcp.close();
});
beforeEach(() => {
  Object.assign(store, new Store(6));
  broadcasts = 0;
});

const call = (name: string, args: Record<string, unknown>): Promise<CallToolResult> => ai.callTool({ name, arguments: { image: false, ...args } });
const textOf = (result: CallToolResult) => result.content.map((part) => (part.type === "text" ? part.text : "")).join("");
async function ok(name: string, args: Record<string, unknown>): Promise<string> {
  const result = await call(name, args);
  assert.ok(!result.isError, textOf(result));
  return textOf(result);
}
async function refused(name: string, args: Record<string, unknown>, message: RegExp) {
  const before = structuredClone(store.game);
  const [revision, sent] = [store.revision, broadcasts];
  const result = await call(name, args);
  assert.ok(result.isError, "devia recusar");
  assert.match(textOf(result), message);
  assert.deepEqual(store.game, before, "recusa não muda nada");
  assert.deepEqual([store.revision, broadcasts], [revision, sent]);
}

const gm: ServerPlayer = aiPlayer();
function gmAct(name: Parameters<typeof applyAction>[2], payload: unknown): string[] {
  const result = applyAction(store, gm, name, payload);
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ids ?? [];
}

/** Cena da IA em branco, com grama. */
async function meadow(cols = 30, rows = 20): Promise<Scene> {
  await ok("create_scene", { name: "Campina", blank: { cols, rows, ground: "grass" } });
  const scene = store.game.scenes.find((candidate) => candidate.ai);
  assert.ok(scene);
  broadcasts = 0;
  return scene;
}
const content = (scene: Scene): StoreyScene => contentOf(store, scene);
const terrain = (scene: Scene, x: number, y: number) => terrainAt(content(scene).terrain ?? {}, x, y);
const relief = (scene: Scene, x: number, y: number) => reliefAt(content(scene).relief ?? {}, x * TERRAIN_FINE, y * TERRAIN_FINE);
const floors = (scene: Scene): FloorChunks => content(scene).floors ?? {};
const floor = (scene: Scene, x: number, y: number) => floorAt(floors(scene), x * TERRAIN_FINE, y * TERRAIN_FINE).material;

describe("MCP: formas", () => {
  it("o caminho liga os pontos distantes, passa por eles e respeita a largura", () => {
    const field = shapeField(
      {
        path: [
          [0, 10],
          [10, 4],
          [20, 10],
        ],
        width: 2,
      },
      { cols: 30, rows: 20 },
    );
    for (const [col, row] of [
      [0, 10],
      [10, 4],
      [20, 10],
    ])
      assert.ok(insideShape(field, col, row), `${col}, ${row}`);
    assert.ok(field.line);
    for (const point of field.line) assert.ok(insideShape(field, point.x, point.y), "sem buraco no meio");
    assert.ok(!insideShape(field, 10, 6));
    assert.ok(!insideShape(field, 29, 19));
  });

  it("contorno com reentrância: o vão fica fora; retângulo inclui a borda", () => {
    const clip = { cols: 30, rows: 20 };
    const corner = shapeField(
      {
        polygon: [
          [2, 2],
          [12, 2],
          [12, 6],
          [6, 6],
          [6, 12],
          [2, 12],
        ],
        smooth: false,
      },
      clip,
    );
    assert.ok(insideShape(corner, 4, 10) && insideShape(corner, 10, 4));
    assert.ok(!insideShape(corner, 10, 10));
    const box = shapeField({ rect: { from: [8, 7], to: [3, 4] } }, clip);
    assert.ok(insideShape(box, 3, 4) && insideShape(box, 8, 7) && !insideShape(box, 8.5, 7));
  });

  it("a distância é a do trecho mais perto, mesmo dos que passam por fora da moldura", () => {
    const path = [
      [-6, 3],
      [12, 25],
      [20, -4],
      [34, 12],
      [9, 9],
    ];
    const field = shapeField({ path, width: 20, smooth: false }, { cols: 30, rows: 20 }, 3);
    let worst = 0;
    for (let line = 0; line < field.height; line++) {
      for (let column = 0; column < field.width; column++) {
        const [x, y] = [(field.left + column) / TERRAIN_FINE, (field.top + line) / TERRAIN_FINE];
        const away = path.slice(1).map(([toX, toY], index) => segmentDistance(x, y, { x: path[index][0], y: path[index][1] }, { x: toX, y: toY }));
        worst = Math.max(worst, Math.abs(10 - Math.min(13, ...away) - field.signed[line * field.width + column]));
      }
    }
    assert.ok(worst < 0.1, `erro de ${worst} casa`);
  });
});

describe("MCP: pintar", () => {
  it("rio de lado a lado: contínuo, com correnteza no sentido do desenho e sem os objetos do leito", async () => {
    const scene = await meadow();
    await ok("place", {
      scene: scene.id,
      props: [
        { kind: "tree", col: 10, row: 8 },
        { kind: "tree", col: 10, row: 15 },
      ],
    });
    await ok("paint", {
      scene: scene.id,
      strokes: [
        {
          layer: "terrain",
          material: "water",
          shape: {
            path: [
              [-1, 8],
              [31, 8],
            ],
            width: 3,
          },
          flows: true,
          clearProps: true,
        },
      ],
    });
    for (let col = 0; col <= 30; col += 0.5) assert.equal(terrain(scene, col, 8).water, 255, `coluna ${col}`);
    assert.equal(terrain(scene, 10, 11).water, undefined);
    assert.deepEqual(
      content(scene).props.map((prop) => prop.row),
      [15],
    );
    const [current] = content(scene).currents;
    assert.ok(current.points[0] < current.points[current.points.length - 2], "corre para a direita");
    assert.ok(current.points.every((value) => value >= 0 && value <= 30));
  });

  it("montanha com slope sobe em degraus da borda para o meio; soft e dunas não se apagam", async () => {
    const scene = await meadow();
    const shape = { ellipse: { center: [15, 10], radii: [8, 8] } };
    await ok("paint", {
      scene: scene.id,
      strokes: [
        { layer: "dunes", level: 2, shape },
        { layer: "relief", level: 3, slope: 2, soft: false, shape },
      ],
    });
    assert.deepEqual(
      [22.5, 20, 15].map((col) => relief(scene, col, 10).level),
      [1, 2, 3],
    );
    assert.deepEqual(relief(scene, 15, 10), { level: 3, soft: false, dune: 2 });
    await ok("paint", { scene: scene.id, strokes: [{ layer: "relief", level: -2, slope: 1, shape: { rect: { from: [0, 0], to: [6, 6] } } }] });
    assert.deepEqual([relief(scene, 0, 3).level, relief(scene, 3, 3).level], [-1, -2]);
  });

  it("tábua sobre a água vira píer; carpete pula a água e, só na água, é recusado", async () => {
    const scene = await meadow();
    await ok("paint", {
      scene: scene.id,
      strokes: [
        { layer: "terrain", material: "water", shape: { rect: { from: [10, 0], to: [30, 20] } } },
        { layer: "floor", material: "plank", shape: { rect: { from: [8, 5], to: [14, 7] } } },
      ],
    });
    assert.deepEqual([floor(scene, 9, 6), floor(scene, 13, 6)], ["plank", "plank"]);
    const carpet = (from: number[], to: number[]) => ({ scene: scene.id, strokes: [{ layer: "floor", material: "carpet", shape: { rect: { from, to } } }] });
    assert.match(await ok("paint", carpet([4, 10], [14, 12])), /pulou a parte com água/);
    assert.deepEqual([floor(scene, 5, 11), floor(scene, 13, 11)], ["carpet", null]);
    await refused("paint", carpet([20, 10], [24, 12]), /não vai sobre a água/);
  });

  it("uma passada errada descarta todas, e a mensagem diz qual", async () => {
    const scene = await meadow();
    const good = { layer: "terrain", material: "sand", shape: { rect: { from: [0, 0], to: [5, 5] } } };
    const paint = (bad: Record<string, unknown>) => ({ scene: scene.id, strokes: [good, bad] });
    await refused("paint", paint({ ...good, material: "carpet" }), /Passada 2.*terrain precisa de material/);
    await refused("paint", paint({ layer: "relief", shape: good.shape }), /level/);
    await refused("paint", paint({ ...good, shape: { rect: { from: [40, 40], to: [50, 50] } } }), /fora da moldura/);
    await refused(
      "paint",
      paint({
        ...good,
        shape: {
          ...good.shape,
          path: [
            [0, 0],
            [5, 5],
          ],
        },
      }),
      /exatamente um/,
    );
    await refused("paint", paint({ ...good, flows: true }), /flows/);
    // o que não existe nem chega a rodar
    const result = await call("paint", paint({ ...good, material: "waterfall" }));
    assert.ok(result.isError);
  });
});

describe("MCP: peças", () => {
  it("o que não couber volta com o motivo e o resto vale; nada coube, recusa", async () => {
    const scene = await meadow();
    const text = await ok("place", {
      scene: scene.id,
      props: [
        { kind: "coins", col: 15, row: 10 },
        { kind: "coins", col: 99, row: 10 },
      ],
      houses: [{ model: "hut", col: 5.2, row: 5.4 }],
      lights: [
        { style: "campfire", col: 20, row: 10 },
        { style: "sconce", col: 22, row: 10 },
      ],
    });
    assert.match(text, /coins em \(99, 10\): Fora da moldura/);
    assert.match(text, /sconce em \(22, 10\): A arandela precisa de uma parede/);
    const { props, houses, torches } = content(scene);
    assert.deepEqual([props.length, torches.length], [1, 1]);
    assert.deepEqual([houses[0].col, houses[0].row], [5, 5.5], "a casa encaixa no grid");
    await refused("place", { scene: scene.id, props: [{ kind: "coins", col: 99, row: 10 }] }, /Nada mudou/);
    await refused("place", { scene: scene.id }, /ao menos uma peça/);
  });

  it("casa no meio da mata: tira as árvores de baixo; sem tirar, o resumo avisa", async () => {
    const scene = await meadow();
    const tree = { kind: "tree", col: 10, row: 10 };
    await ok("place", { scene: scene.id, props: [tree, { ...tree, col: 20 }] });
    assert.match(await ok("place", { scene: scene.id, houses: [{ model: "house", col: 10, row: 10 }] }), /1 árvore\(s\) no telhado/);
    const text = await ok("place", { scene: scene.id, houses: [{ model: "house", col: 20, row: 10 }], clearProps: true });
    assert.match(text, /1 objeto\(s\) saíram de baixo/);
    assert.deepEqual(
      content(scene).props.map((prop) => prop.col),
      [10],
    );
  });

  it("mover pelo id, que a vista de um pedaço mostra", async () => {
    const scene = await meadow();
    await ok("place", {
      scene: scene.id,
      props: [{ kind: "coins", col: 15, row: 10 }],
      houses: [{ model: "hut", col: 6, row: 5.5 }],
      lights: [{ style: "lantern", col: 25, row: 15 }],
    });
    const { props, houses, torches } = content(scene);
    const seen = await ok("view_scene", { scene: scene.id, area: { col: 12, row: 8, cols: 6, rows: 5 } });
    assert.match(seen, new RegExp(`${props[0].id} coins \\(15, 10\\)`));
    assert.doesNotMatch(seen, /luz lantern/);
    await ok("place", {
      scene: scene.id,
      move: [
        { id: props[0].id, by: [-2, 1], size: 2 },
        { id: houses[0].id, col: 8 },
        { id: torches[0].id, by: [0, -3] },
      ],
    });
    const moved = content(scene);
    assert.deepEqual([moved.props[0].col, moved.props[0].row, moved.props[0].size], [13, 11, 2]);
    assert.deepEqual([moved.houses[0].col, moved.houses[0].row], [8, 5.5]);
    assert.deepEqual([moved.torches[0].col, moved.torches[0].row], [25, 12]);
    await refused("place", { scene: scene.id, move: [{ id: "nada", by: [1, 1] }] }, /nenhuma peça/);
  });

  it("espalhar: só na área, sem água, casa nem piso, sem encavalar, e a semente repete", async () => {
    const scene = await meadow();
    await ok("paint", {
      scene: scene.id,
      strokes: [
        { layer: "terrain", material: "water", shape: { rect: { from: [10, 0], to: [14, 20] } } },
        { layer: "floor", material: "cobble", shape: { rect: { from: [0, 9], to: [9, 11] } } },
      ],
    });
    await ok("place", { scene: scene.id, houses: [{ model: "hut", col: 5, row: 4.5 }] });
    const args = {
      scene: scene.id,
      area: { rect: { from: [0, 0], to: [20, 20] } },
      kinds: [{ kind: "pine", weight: 3 }, { kind: "bush" }],
      count: 40,
      seed: 9,
    };
    await ok("scatter", args);
    const { props } = content(scene);
    assert.ok(props.length > 15, `${props.length}`);
    for (const { col, row } of props) {
      assert.ok(col <= 20.2, "dentro da área");
      assert.ok(!terrain(scene, col, row).water, `água em ${col}, ${row}`);
      assert.ok(!(col < 9 && row > 9 && row < 11), "no piso");
      assert.ok(!(Math.abs(col - 5) < 2 && Math.abs(row - 4.5) < 1.5), "na casa");
    }
    const places = props.map(({ kind, col, row }) => [kind, col, row]);
    await ok("undo", { scene: scene.id });
    await ok("scatter", args);
    assert.deepEqual(
      content(scene).props.map(({ kind, col, row }) => [kind, col, row]),
      places,
    );
    await ok("scatter", { scene: scene.id, kinds: [{ kind: "rowboat" }], on: ["water"], count: 3 });
    for (const boat of content(scene).props.filter((prop) => prop.kind === "rowboat")) assert.ok(terrain(scene, boat.col, boat.row).water);
    await refused("scatter", { scene: scene.id, kinds: [{ kind: "tree" }], on: ["snow"], count: 5 }, /Nenhum objeto coube/);
  });

  it("espalhar na beira do rio: nenhuma árvore com o pé na água, e o aviso concorda", async () => {
    const scene = await meadow();
    await ok("paint", {
      scene: scene.id,
      strokes: [
        {
          layer: "terrain",
          material: "water",
          shape: {
            path: [
              [-1, 4],
              [10, 7],
              [18, 13],
              [31, 16],
            ],
            width: 3,
          },
        },
        { layer: "terrain", material: "water", shape: { ellipse: { center: [22, 5], radii: [4, 3] } } },
      ],
    });
    const text = await ok("scatter", { scene: scene.id, kinds: [{ kind: "tree" }, { kind: "boulder" }], count: 200, gap: 0, seed: 11 });
    assert.doesNotMatch(text, /dentro d'água/);
    const isWet = (col: number, row: number) => {
      const { water = 0, grass = 0 } = terrain(scene, col, row);
      return water > grass;
    };
    const wet = content(scene).props.filter(({ kind, col, row, size }) => {
      const foot = PROP_DEFAULTS[kind].foot * size;
      return isWet(col - foot, row) || isWet(col + foot, row) || isWet(col, row - foot) || isWet(col, row + foot);
    });
    assert.deepEqual(wet, []);
  });

  it("tirar por id, por tipo e por área; id que não existe recusa tudo", async () => {
    const scene = await meadow();
    await ok("place", {
      scene: scene.id,
      props: [
        { kind: "tree", col: 5, row: 5 },
        { kind: "tree", col: 25, row: 5 },
        { kind: "bush", col: 6, row: 6 },
      ],
      lights: [{ style: "campfire", col: 15, row: 15 }],
    });
    const [first] = content(scene).props;
    await refused("remove", { scene: scene.id, ids: [first.id, "nada"] }, /Não achei: nada/);
    await refused("remove", { scene: scene.id }, /Diga o que tirar/);
    await ok("remove", { scene: scene.id, kinds: ["tree"], area: { rect: { from: [0, 0], to: [10, 10] } } });
    assert.deepEqual(
      content(scene).props.map((prop) => prop.kind),
      ["tree", "bush"],
    );
    await ok("remove", { scene: scene.id, kinds: ["props", "lights"] });
    assert.deepEqual([content(scene).props.length, content(scene).torches.length], [0, 0]);
  });
});

describe("MCP: clima", () => {
  it("muda só o que vier, e nunca a hora", async () => {
    const scene = await meadow();
    const { minutes } = content(scene).weather;
    await ok("set_weather", { scene: scene.id, weather: "leaves", intensity: 0.4 });
    await ok("set_weather", { scene: scene.id, wind: 20, indoor: true });
    const { weather } = content(scene);
    assert.deepEqual([weather.kind, weather.intensity, weather.wind, weather.indoor, weather.minutes], ["leaves", 0.4, 20, true, minutes]);
    await ok("set_weather", { scene: scene.id, weather: "none", indoor: false });
    assert.deepEqual([content(scene).weather.kind, content(scene).weather.indoor], [null, undefined]);
  });
});

describe("MCP: desfazer", () => {
  const sand = { layer: "terrain", material: "sand", shape: { rect: { from: [0, 0], to: [5, 5] } } };

  it("volta passo a passo até a cena criada; sem passos, recusa", async () => {
    const scene = await meadow();
    const start = structuredClone(content(scene));
    await ok("paint", { scene: scene.id, strokes: [sand] });
    await ok("place", { scene: scene.id, props: [{ kind: "coins", col: 15, row: 10 }] });
    await ok("set_weather", { scene: scene.id, weather: "rain" });
    assert.match(await ok("undo", { scene: scene.id }), /mais 2/);
    assert.equal(content(scene).weather.kind, null);
    await ok("undo", { scene: scene.id, steps: 5 });
    assert.deepEqual(content(scene), start);
    await refused("undo", { scene: scene.id }, /nada para desfazer/);
  });

  it(`guarda os últimos ${UNDO_STEPS}; passo que não mudou nada não conta`, async () => {
    const scene = await meadow();
    for (let step = 0; step < UNDO_STEPS + 2; step++) await ok("place", { scene: scene.id, props: [{ kind: "coins", col: 1 + step, row: 10 }] });
    assert.match(await ok("remove", { scene: scene.id, kinds: ["tree"] }), /ficou igual/);
    await ok("undo", { scene: scene.id, steps: UNDO_STEPS });
    assert.equal(content(scene).props.length, 2);
  });

  it("não apaga o que o mestre mudou depois; mudança dele em outra camada não atrapalha", async () => {
    const scene = await meadow();
    gmAct("scene:switch", { id: scene.id });
    await ok("paint", { scene: scene.id, strokes: [sand] });
    await ok("place", { scene: scene.id, props: [{ kind: "coins", col: 15, row: 10 }] });
    gmAct("clock:advance", { minutes: 600 });
    gmAct("wall:add", { from: { col: 20, row: 2 }, to: { col: 24, row: 2 } });
    await ok("undo", { scene: scene.id });
    assert.equal(content(scene).walls.length, 1);
    await ok("place", { scene: scene.id, props: [{ kind: "coins", col: 15, row: 10 }] });
    gmAct("prop:add", { kind: "barrel", col: 3, row: 3 });
    await refused("undo", { scene: scene.id }, /O mestre mudou/);
  });
});

describe("MCP: a mesa fica protegida", () => {
  const tree = [{ kind: "tree", col: 5, row: 5 }];

  it("cena do mestre: nenhuma ferramenta muda", async () => {
    const scene = store.game.sceneId;
    const strokes = [{ layer: "terrain", material: "sand", shape: { rect: { from: [0, 0], to: [5, 5] } } }];
    await refused("paint", { scene, strokes }, /do mestre/);
    await refused("place", { scene, props: tree }, /do mestre/);
    await refused("scatter", { scene, kinds: [{ kind: "tree" }], count: 3 }, /do mestre/);
    await refused("remove", { scene, kinds: ["props"] }, /do mestre/);
    await refused("set_weather", { scene, weather: "rain" }, /do mestre/);
    await refused("undo", { scene }, /do mestre/);
  });

  it("cena da IA fechada: muda mesmo com combate na mesa, que fica igual", async () => {
    const scene = await meadow();
    gmAct("npc:add", { name: "Guarda", hpMax: 9, ac: 10, dexMod: 1 });
    store.game.battle.combat.active = true;
    const table = structuredClone(store.game.battle);
    await ok("place", { scene: scene.id, props: tree });
    assert.deepEqual(store.game.battle, table);
    assert.equal(broadcasts, 1);
  });

  it("cena da IA aberta: só o mapa muda, com o terreno marcado para envio; em combate, recusa", async () => {
    const scene = await meadow();
    gmAct("scene:switch", { id: scene.id });
    gmAct("npc:add", { name: "Guarda", hpMax: 9, ac: 10, dexMod: 1 });
    store.terrainDirty.clear();
    const { npcs } = store.game.battle;
    const revision = store.revision;
    await ok("paint", { scene: scene.id, strokes: [{ layer: "terrain", material: "sand", shape: { rect: { from: [1, 1], to: [5, 5] } } }] });
    assert.deepEqual([...store.terrainDirty.values()], [new Set(["0,0"])], "só o pedaço que mudou");
    assert.equal(store.game.battle.npcs, npcs, "criaturas nem são tocadas");
    assert.equal(store.revision, revision + 1);
    store.game.battle.combat.active = true;
    await refused("place", { scene: scene.id, props: tree }, /em combate/);
  });
});

// B-79: a queda sai da água com o relevo; a IA sabe dela pelo resumo e pela planta
describe("MCP: cachoeira", () => {
  /** Um rio de 4 casas descendo a cena (coluna 10) por um patamar que acaba na linha 8. */
  async function riverOverEdge(
    soft: boolean,
    path = [
      [10, -1],
      [10, 21],
    ],
  ): Promise<Scene> {
    const scene = await meadow();
    await ok("paint", {
      scene: scene.id,
      strokes: [
        { layer: "relief", level: 2, soft, shape: { rect: { from: [0, 0], to: [30, 8] } } },
        {
          layer: "terrain",
          material: "water",
          shape: { path, width: 4 },
          flows: true,
        },
      ],
    });
    return scene;
  }
  /** A cor da planta num lugar da cena (30 × 20: 32 pixels por casa e 22 de margem). */
  function planColor(scene: Scene, col: number, row: number): number[] {
    const { png, width } = drawPlan(content(scene), { col: 0, row: 0, cols: 30, rows: 20 });
    const raw = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
    const start = Math.round(row * 32 + 22) * (width * 3 + 1) + 1 + Math.round(col * 32 + 22) * 3;
    return [...raw.subarray(start, start + 3)];
  }

  it("rio que passa por um penhasco: o resumo diz onde, a largura e para onde cai; a planta mostra a faixa branca", async () => {
    const scene = await riverOverEdge(false);
    const text = await ok("view_scene", { scene: scene.id });
    const found = /Cachoeiras: ([\d.]+) casas de largura em \(([\d.]+), ([\d.]+)\), caindo 2 níveis para o sul\./.exec(text);
    assert.ok(found, text);
    const [width, col, row] = found.slice(1).map(Number);
    assert.ok(Math.abs(width - 4) <= 0.75 && Math.abs(col - 10) <= 0.5 && Math.abs(row - 8) <= 0.75, found[0]);
    assert.ok(Math.min(...planColor(scene, 10.3, 8.7)) > 200, "a queda aparece branca na planta");
    assert.ok(Math.min(...planColor(scene, 10.3, 4.3)) < 120, "o rio acima dela continua azul");
    assert.ok(Math.min(...planColor(scene, 20.3, 8.7)) < 120, "no penhasco seco não há queda");
  });

  it("rio atravessado: a faixa da planta tem a largura da queda do mapa, não só a do trecho contado", async () => {
    const scene = await riverOverEdge(false, [
      [20, -1],
      [4, 21],
    ]);
    const [fall] = fallsIn(content(scene), { col: 0, row: 0, cols: 30, rows: 20 });
    assert.ok(fall.wet.length > fall.lip.length, "a cena precisa ter beira molhada além da contada");
    for (const { i, j } of fall.wet) {
      const color = planColor(scene, (i + 0.5) / TERRAIN_FINE, (j + 0.5) / TERRAIN_FINE + 0.6);
      // a linha da correnteza passa por cima e azula um pouco
      assert.ok(Math.min(...color) > 180, `coluna ${i / TERRAIN_FINE}: ${color}`);
    }
  });

  it("encosta suave: nem no resumo nem na planta", async () => {
    const scene = await riverOverEdge(true);
    assert.doesNotMatch(await ok("view_scene", { scene: scene.id }), /Cachoeiras/);
    assert.ok(Math.min(...planColor(scene, 10.3, 8.7)) < 120);
  });

  it("queda fora da moldura não conta", async () => {
    const scene = await meadow(30, 12);
    gmAct("scene:switch", { id: scene.id });
    gmAct("relief:paint", { level: 1, soft: false, radius: 3, points: Array.from({ length: 16 }, (_, step) => [step * 2, 14]).flat() });
    gmAct("terrain:paint", { terrain: "water", radius: 1.5, strength: 1, points: Array.from({ length: 24 }, (_, step) => [10, 11 + step / 2]).flat() });
    assert.doesNotMatch(await ok("view_scene", { scene: scene.id }), /Cachoeiras/);
  });

  it("o guia ensina a fazer uma e não diz mais que ela não existe", () => {
    assert.match(guideText("interview"), /"Uma cachoeira"/);
    assert.doesNotMatch(guideText("interview"), /não existe no app: cachoeira/);
  });
});

describe("MCP: a conversa do exemplo", () => {
  it("floresta com rio, poço, casinhas e folhas ao vento, e depois mais fechada a leste", async () => {
    await ok("create_scene", { name: "Cachoeira do Outono", generator: { kind: "forest", size: "large", seed: 77 } });
    const scene = store.game.scenes[1];
    await ok("paint", {
      scene: scene.id,
      strokes: [
        {
          layer: "relief",
          level: 2,
          soft: false,
          shape: {
            polygon: [
              [0, 0],
              [60, 0],
              [60, 11],
              [30, 9],
              [0, 11],
            ],
            smooth: false,
          },
        },
        {
          layer: "terrain",
          material: "water",
          shape: {
            path: [
              [30, -1],
              [30, 12],
              [32, 23],
              [44, 33],
              [47, 41],
            ],
            width: 3.4,
          },
          flows: true,
          clearProps: true,
        },
        { layer: "terrain", material: "water", shape: { ellipse: { center: [30.5, 16], radii: [5, 5] } }, clearProps: true },
      ],
    });
    await ok("place", {
      scene: scene.id,
      clearProps: true,
      houses: [
        { model: "house", cover: "thatch", col: 14, row: 26, rotation: 15 },
        { model: "hut", cover: "shingle", col: 23, row: 32, rotation: 340 },
      ],
    });
    await ok("paint", {
      scene: scene.id,
      strokes: [
        {
          layer: "terrain",
          material: "packedEarth",
          shape: {
            path: [
              [14, 29],
              [23, 35],
              [34, 40],
            ],
            width: 1.8,
          },
          clearProps: true,
        },
      ],
    });
    await ok("set_weather", { scene: scene.id, weather: "leaves", intensity: 0.4 });
    const before = content(scene).props.length;
    const text = await ok("scatter", {
      scene: scene.id,
      area: { rect: { from: [44, 12], to: [60, 32] } },
      kinds: [
        { kind: "pine", weight: 3 },
        { kind: "bush", weight: 2 },
      ],
      count: 15,
      seed: 3,
    });
    assert.doesNotMatch(text, /dentro d'água|no telhado/);
    assert.ok(content(scene).props.length > before);
    assert.equal(content(scene).houses.length, 2);
    assert.equal(content(scene).currents.length, 1);
    assert.equal(terrain(scene, 30.5, 16).water, 255);
    assert.match(text, /Cachoeiras: [\d.]+ casas de largura/, "o rio cai do penhasco no poço");
    const view = await ai.callTool({ name: "view_scene", arguments: { scene: scene.id } });
    assert.ok(view.content.some((part) => part.type === "image"));
  });
});
