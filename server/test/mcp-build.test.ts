import { type StoreyScene } from "../src/storey";
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { Client, StreamableHTTPClientTransport, type CallToolResult } from "@modelcontextprotocol/client";
import { floorAt, TERRAIN_FINE, type ActionName, type Scene, type Wall } from "@rpg/shared";
import { applyAction } from "../src/actions/apply";
import { handlers } from "../src/actions/index";
import { aiPlayer } from "../src/mcp/draft";
import { openingSpot } from "../src/mcp/building";
import { startMcp } from "../src/mcp/listener";
import { contentOf } from "../src/mcp/scenes";
import { exportSession, parseSession } from "../src/session-file";
import { Store } from "../src/store";

// MCP, fase 4 (B-69, docs/design/mcp.md): construções, pontes, escadas, navios, baús e efeitos.
const KEY = "chave-da-ia-de-teste";
const store = new Store(6);
let mcp: Awaited<ReturnType<typeof startMcp>>;
let ai: Client;

before(async () => {
  mcp = await startMcp({ store, broadcast: () => undefined }, { port: 0, host: "127.0.0.1", key: KEY });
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
});

const call = (name: string, args: Record<string, unknown>): Promise<CallToolResult> => ai.callTool({ name, arguments: args });
const textOf = (result: CallToolResult) => result.content.map((part) => (part.type === "text" ? part.text : "")).join("");
async function ok(name: string, args: Record<string, unknown>): Promise<string> {
  const result = await call(name, { image: false, ...args });
  assert.ok(!result.isError, textOf(result));
  return textOf(result);
}
async function refused(name: string, args: Record<string, unknown>, message: RegExp) {
  const before = structuredClone(store.game);
  const result = await call(name, args);
  assert.ok(result.isError, "devia recusar");
  assert.match(textOf(result), message);
  assert.deepEqual(store.game, before, "recusa não muda nada");
}
function gmAct(name: ActionName, payload: unknown): string[] {
  const result = applyAction(store, aiPlayer(), name, payload);
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ids ?? [];
}
async function meadow(ground = "grass"): Promise<Scene> {
  await ok("create_scene", { name: "Campina", blank: { cols: 40, rows: 30, ground } });
  return store.game.scenes.find((candidate) => candidate.ai) ?? assert.fail("sem cena da IA");
}
const content = (scene: Scene): StoreyScene => contentOf(store, scene);
const ends = ({ from, to }: Wall) => [from.col, from.row, to.col, to.row];
const lengthOf = ({ from, to }: Wall) => Math.hypot(to.col - from.col, to.row - from.row);
const total = (walls: Wall[]) => walls.reduce((sum, wall) => sum + lengthOf(wall), 0);
const doorsOf = (scene: Scene) => content(scene).walls.filter((wall) => wall.door);

describe("MCP: construir", () => {
  it("cômodo: paredes, piso, porta e janela no lado pedido, sem os objetos de dentro", async () => {
    const scene = await meadow();
    await ok("place", {
      scene: scene.id,
      props: [
        { kind: "tree", col: 14, row: 8 },
        { kind: "tree", col: 30, row: 8 },
      ],
    });
    const room = {
      from: [10, 5],
      to: [18, 11],
      style: "wood",
      floor: "plank",
      clearProps: true,
      doors: [{ side: "south", at: 12, width: 2, locked: true }],
      windows: [{ side: "east", closed: true }],
    };
    const text = await ok("build", { scene: scene.id, rooms: [room] });
    assert.doesNotMatch(text, /não tem porta/);
    const { walls, props, floors } = content(scene);
    const [door] = walls.filter((wall) => wall.door);
    const [window] = walls.filter((wall) => wall.window);
    assert.deepEqual([ends(door), door.door, door.style], [[13, 11, 11, 11], { open: false, locked: true }, "wood"]);
    assert.deepEqual([ends(window), window.window], [[18, 8, 18, 9], { closed: true }]);
    assert.equal(total(walls), 28, "o contorno inteiro, sem sobra nem buraco");
    assert.ok(walls.every((wall) => wall.style === "wood"));
    assert.deepEqual(
      props.map((prop) => prop.col),
      [30],
    );
    const floorOf = (col: number, row: number) => floorAt(floors ?? {}, col * TERRAIN_FINE, row * TERRAIN_FINE).material;
    assert.deepEqual([floorOf(14, 8), floorOf(20, 8)], ["plank", null]);
  });

  it("cômodos vizinhos dividem a parede, com a porta que já estava nela; sem entrada, avisa", async () => {
    const scene = await meadow();
    const first = { from: [5, 5], to: [11, 11], doors: [{ side: "east" }] };
    const second = { from: [11, 3], to: [17, 11] };
    const text = await ok("build", { scene: scene.id, rooms: [first, second, { from: [25, 5], to: [30, 10] }] });
    assert.match(text, /cômodo de \(25, 5\) a \(30, 10\) não tem porta/);
    assert.equal(text.match(/não tem porta/g)?.length, 1);
    const shared = content(scene).walls.filter((wall) => wall.from.col === 11 && wall.to.col === 11);
    assert.equal(total(shared), 8, "de 3 a 11, uma vez só");
    assert.equal(shared.filter((wall) => wall.door).length, 1);
  });

  it("porta numa parede existente: em casas inteiras, no trecho corrido, sem passar da ponta", () => {
    const wall = (id: string, from: number[], to: number[]): Wall => ({ id, from: { col: from[0], row: from[1] }, to: { col: to[0], row: to[1] } });
    const run = [wall("a", [0, 4], [3, 4]), wall("b", [6, 4], [3, 4])];
    const spot = (col: number, row: number, width: number, walls = run) => {
      const found = openingSpot(walls, { col, row }, width);
      assert.ok("spot" in found);
      const { from, to } = found.spot;
      return [from, to].map((point) => [point.col, point.row]).sort((left, right) => left[0] - right[0]);
    };
    assert.deepEqual(spot(3, 4.3, 2), [
      [2, 4],
      [4, 4],
    ]);
    assert.deepEqual(spot(5.9, 4, 2), [
      [4, 4],
      [6, 4],
    ]);
    // na diagonal não há casa inteira: o meio fica no lugar pedido
    assert.deepEqual(spot(1, 1, 1, [wall("c", [0, 0], [3, 3])]), [
      [0.65, 0.65],
      [1.35, 1.35],
    ]);
    assert.throws(() => openingSpot(run, { col: 3, row: 6 }, 1), /Não há parede perto/);
    assert.throws(() => openingSpot(run, { col: 3, row: 4 }, 7), /só tem 6/);
  });

  it("paredes soltas, vão, mudança pelo id e porta que vira parede", async () => {
    const scene = await meadow();
    await ok("build", {
      scene: scene.id,
      walls: [
        {
          points: [
            [5, 5],
            [15, 5],
            [15, 15],
          ],
          closed: true,
          style: "rampart",
          thickness: 1,
        },
      ],
      gaps: [{ at: [10, 5], width: 2 }],
      doors: [{ at: [15, 10] }],
      windows: [{ at: [15, 13] }],
    });
    const { walls } = content(scene);
    assert.ok(walls.every((wall) => wall.thickness === 1 && wall.style === "rampart"));
    assert.equal(total(walls.filter((wall) => wall.from.row === 5 && wall.to.row === 5)), 8, "10 casas menos o vão");
    const [door] = doorsOf(scene);
    const window = walls.find((wall) => wall.window) ?? assert.fail("sem janela");
    await refused("build", { scene: scene.id, windows: [{ at: [15, 10.5] }] }, /já há uma porta/);
    await ok("build", { scene: scene.id, change: [{ ids: [door.id], open: true, secret: true, style: "stone" }] });
    assert.deepEqual([doorsOf(scene)[0].door, doorsOf(scene)[0].style], [{ open: true, secret: true }, "stone"]);
    await refused("build", { scene: scene.id, change: [{ ids: [window.id], open: true }] }, /não uma porta/);
    await refused("build", { scene: scene.id, change: [{ ids: ["nada"], fill: true }] }, /nenhuma parede/);
    await ok("build", {
      scene: scene.id,
      change: [
        { ids: [door.id], fill: true },
        { ids: [window.id], style: "scene" },
      ],
    });
    assert.equal(doorsOf(scene).length, 0);
    assert.equal(total(content(scene).walls.filter((wall) => wall.from.col === 15 && wall.to.col === 15)), 10);
    assert.equal(content(scene).walls.find((wall) => wall.id === window.id)?.style, undefined);
  });

  it("um erro desfaz a construção inteira e diz onde foi", async () => {
    const scene = await meadow();
    await refused(
      "build",
      {
        scene: scene.id,
        rooms: [
          { from: [5, 5], to: [9, 9] },
          { from: [35, 5], to: [45, 9] },
        ],
      },
      /rooms 2: Fora da moldura\. Nada/,
    );
    await refused("build", { scene: scene.id, rooms: [{ from: [5, 5], to: [9, 9], doors: [{ side: "north", at: 20 }] }] }, /at 20 fica fora do lado north/);
    await refused("build", { scene: scene.id }, /Informe ao menos um item/);
  });

  it("mover a porta fecha o lugar antigo e mantém o estado; onde não cabe, a porta fica", async () => {
    const scene = await meadow();
    await ok("build", { scene: scene.id, rooms: [{ from: [5, 5], to: [15, 11], doors: [{ side: "south", at: 7, locked: true }] }] });
    await ok("place", { scene: scene.id, move: [{ id: doorsOf(scene)[0].id, by: [4, 0] }] });
    const [door] = doorsOf(scene);
    assert.deepEqual([Math.min(door.from.col, door.to.col), door.door], [11, { open: false, locked: true }]);
    assert.equal(total(content(scene).walls), 32);
    await refused("place", { scene: scene.id, move: [{ id: door.id, by: [0, 9] }] }, /Não há parede perto/);
    const wall = content(scene).walls.find((other) => !other.door) ?? assert.fail("sem parede");
    await refused("place", { scene: scene.id, move: [{ id: wall.id, by: [1, 0] }] }, /é parede/);
  });
});

describe("MCP: pontes, escadas, navios e baús", () => {
  it("põe, lista com o id, move e tira", async () => {
    const scene = await meadow("sea");
    const text = await ok("place", {
      scene: scene.id,
      bridges: [{ kind: "rope", from: [2.1, 3.9], to: [9, 4], width: 1 }],
      stairs: [
        {
          points: [
            [20, 5],
            [24, 5],
          ],
          material: "wood",
          exit: "down",
        },
        {
          shape: "ladder",
          points: [
            [30, 5],
            [30, 20],
          ],
        },
      ],
      ships: [{ kind: "galleon", col: 20, row: 20, rotation: 180 }],
      chests: [
        { style: "ornate", col: 20.6, row: 20.2, name: "Arca do capitão", locked: true },
        { style: "wood", col: 20, row: 20 },
      ],
    });
    assert.match(text, /Não couberam: escada em \(30, 5\): Escada longa demais[^;]*; baú na casa \(20, 20\): Já tem um baú/);
    assert.doesNotMatch(text, /Aviso/, "navio na água e baú no convés estão certos");
    const [bridge] = content(scene).bridges;
    const [stair] = content(scene).stairs;
    const [ship] = content(scene).ships;
    const [chest] = content(scene).chests;
    assert.deepEqual([bridge.from, bridge.width], [{ x: 2, y: 4 }, 1]);
    assert.deepEqual([chest.name, chest.locked, chest.loot, chest.col], ["Arca do capitão", true, [], 20]);

    const list = await ok("view_scene", { scene: scene.id, area: { col: 0, row: 0, cols: 40, rows: 30 } });
    for (const { id } of [bridge, stair, ship, chest]) assert.match(list, new RegExp(id));
    assert.doesNotMatch(list, /capitão/, "o nome do baú pode ser anotação do mestre");

    await ok("place", {
      scene: scene.id,
      move: [
        { id: bridge.id, by: [1, 2] },
        { id: stair.id, col: 10, row: 10 },
        { id: ship.id, row: 22, rotation: 0 },
        { id: chest.id, by: [2, 2] },
      ],
    });
    assert.deepEqual(content(scene).bridges[0].to, { x: 10, y: 6 });
    assert.deepEqual(content(scene).stairs[0].points, [
      { x: 8, y: 10 },
      { x: 12, y: 10 },
    ]);
    assert.deepEqual([content(scene).ships[0].row, content(scene).ships[0].rotation], [22, 0]);
    assert.deepEqual([content(scene).chests[0].col, content(scene).chests[0].row], [22, 22]);
    await refused("place", { scene: scene.id, move: [{ id: bridge.id, rotation: 90 }] }, /ponte não gira/);

    await ok("remove", { scene: scene.id, ids: [bridge.id, stair.id] });
    await ok("remove", { scene: scene.id, kinds: ["ships", "chests"] });
    const { bridges, stairs, ships, chests } = content(scene);
    assert.deepEqual([bridges, stairs, ships, chests], [[], [], [], []]);
    await ok("undo", { scene: scene.id });
    assert.equal(content(scene).chests[0].name, "Arca do capitão");
  });

  it("navio em terra e objeto em cima de parede viram aviso", async () => {
    const scene = await meadow();
    await ok("place", { scene: scene.id, ships: [{ kind: "schooner", size: "small", col: 10, row: 10 }], props: [{ kind: "tree", col: 30, row: 10 }] });
    const text = await ok("build", {
      scene: scene.id,
      walls: [
        {
          points: [
            [25, 10],
            [35, 10],
          ],
        },
      ],
    });
    assert.match(text, /navio \S+ em \(10, 10\) não está todo na água/);
    assert.match(text, /1 objeto\(s\) em cima de parede: tree/);
  });

  it("baú que o mestre preencheu: a IA não vê o que tem nem tira, e o desfazer dela não o apaga", async () => {
    const scene = await meadow();
    await ok("place", { scene: scene.id, chests: [{ style: "iron", col: 5, row: 5 }] });
    gmAct("scene:switch", { id: scene.id });
    const [chest] = content(scene).chests;
    gmAct("chest:update", {
      id: chest.id,
      name: "Tesouro",
      style: "iron",
      locked: false,
      hidden: false,
      loot: [{ kind: "item", name: "Espada lunar", qty: 1 }],
    });
    await refused("remove", { scene: scene.id, ids: [chest.id] }, /quem tira é o mestre/);
    assert.match(await ok("remove", { scene: scene.id, kinds: ["chests"] }), /ficaram: quem tira é o mestre/);
    await refused("undo", { scene: scene.id }, /mestre mudou esta cena/);
    assert.doesNotMatch(await ok("view_scene", { scene: scene.id, area: { col: 0, row: 0, cols: 20, rows: 20 } }), /Espada|Tesouro/);
    await ok("place", { scene: scene.id, move: [{ id: chest.id, by: [1, 0] }] });
    assert.equal(content(scene).chests[0].loot.length, 1);
    // a cópia não duplica o tesouro
    await ok("create_scene", { name: "Cópia", copyOf: scene.id });
    const copy = store.game.scenes.find(({ name }) => name === "Cópia") ?? assert.fail("sem cópia");
    assert.deepEqual([content(copy).chests.length, content(copy).chests[0].loot], [1, []]);
  });
});

describe("MCP: efeitos e tirar paredes", () => {
  it("pinta casas inteiras, apaga na área e não toca na magia de quem joga", async () => {
    const scene = await meadow();
    gmAct("scene:switch", { id: scene.id });
    const [spell] = gmAct("effect:add", { name: "Teia do Kael", preset: "web", area: { kind: "cube", origin: { col: 20, row: 20 }, angle: 0, feet: 20 } });
    const stroke = (material: string, from: number[], to: number[]) => ({ layer: "effect", material, shape: { rect: { from, to } } });
    await ok("paint", { scene: scene.id, strokes: [stroke("fire", [2, 2], [6, 5]), stroke("ice", [10, 2], [12, 4])] });
    const painted = () =>
      content(scene)
        .effects.filter((effect) => effect.cells)
        .map(({ preset, cells = [] }) => [preset, cells.length / 2]);
    assert.deepEqual(painted(), [
      ["fire", 12],
      ["ice", 4],
    ]);
    await ok("paint", { scene: scene.id, strokes: [stroke("erase", [2, 2], [4, 5])] });
    assert.deepEqual(painted()[0], ["fire", 6]);
    await refused("paint", { scene: scene.id, strokes: [stroke("grass", [2, 2], [6, 5])] }, /effect precisa de material/);
    const list = await ok("view_scene", { scene: scene.id, area: { col: 0, row: 0, cols: 40, rows: 30 } });
    assert.match(list, /efeito fire em 6 casas/);
    assert.doesNotMatch(list, /Kael/);
    assert.doesNotMatch(list, new RegExp(spell));
    await refused("remove", { scene: scene.id, ids: [spell] }, /Não achei/);
    await ok("remove", { scene: scene.id, kinds: ["effects"], area: { rect: { from: [9, 1], to: [13, 5] } } });
    await ok("remove", { scene: scene.id, kinds: ["effects"] });
    assert.deepEqual(
      content(scene).effects.map((effect) => effect.id),
      [spell],
    );
  });

  it("tirar um cômodo pela área leva portas e janelas e deixa a parede que só passa por ali", async () => {
    const scene = await meadow();
    await ok("build", {
      scene: scene.id,
      rooms: [{ from: [5, 5], to: [10, 10], doors: [{ side: "north" }], windows: [{ side: "west" }] }],
      walls: [
        {
          points: [
            [2, 12],
            [30, 12],
          ],
        },
      ],
    });
    await ok("remove", { scene: scene.id, kinds: ["walls"], area: { rect: { from: [5, 5], to: [10, 13] } } });
    assert.deepEqual(content(scene).walls.map(ends), [[2, 12, 30, 12]]);
  });

  it("a cena construída vai e volta no arquivo de sessão", async () => {
    const scene = await meadow();
    await ok("build", { scene: scene.id, rooms: [{ from: [5, 5], to: [10, 10], doors: [{ side: "north", secret: true }] }] });
    await ok("place", { scene: scene.id, chests: [{ style: "wood", col: 7, row: 7, hidden: true }], bridges: [{ from: [20, 5], to: [25, 5] }] });
    await ok("paint", { scene: scene.id, strokes: [{ layer: "effect", material: "web", shape: { rect: { from: [6, 6], to: [8, 8] } } }] });
    const loaded = parseSession(JSON.parse(JSON.stringify(exportSession(store))));
    const back = loaded.game.scenes.find(({ id }) => id === scene.id);
    assert.deepEqual(back?.stored, scene.stored);
  });
});

describe("MCP: o mapa inteiro tem ferramenta", () => {
  /** O que as ferramentas usam por dentro. */
  const USED: readonly ActionName[] = [
    ...(["scene:generate", "battle:grid", "terrain:paint", "terrain:restore", "relief:restore", "floor:paint", "floor:restore", "current:add"] as const),
    ...(["current:remove", "prop:add", "prop:addMany", "prop:update", "prop:remove", "house:add", "house:update", "house:remove"] as const),
    ...(["maptorch:add", "maptorch:move", "maptorch:remove", "wall:add", "wall:remove", "wall:clear", "wall:style", "door:set", "window:set"] as const),
    ...(["bridge:add", "bridge:update", "bridge:remove", "stair:add", "stair:update", "stair:remove", "ship:add", "ship:update", "ship:remove"] as const),
    ...(["chest:add", "chest:update", "chest:set", "chest:move", "chest:remove", "effect:paint", "effect:remove", "weather:set"] as const),
  ];
  /** As outras ações do mapa e das cenas, com o motivo de ficarem fora. */
  const LEFT_OUT: Partial<Record<ActionName, string>> = {
    "relief:paint": "paint liga os pontos e entrega pedaços prontos (relief:restore)",
    "terrain:clear": "paint com erase",
    "relief:clear": "paint com level 0",
    "floor:clear": "paint com erase",
    "current:update": "tirar e pintar o rio de novo",
    "wall:erase": "build com gaps abre o vão exato; remove tira o trecho",
    "maptorch:erase": "remove com lights e area",
    "maptorch:clear": "remove com lights",
    "maptorch:light": "apagar e acender é do jogo, com a mesa vendo; a IA põe a tocha acesa",
    "battle:setMap": "a imagem de fundo é um arquivo do mestre",
    "map:importUvtt": "importar arquivo é do mestre",
    "battle:clear": "limpa a mesa: criaturas e combate",
    "effect:add": "magia de quem joga, com conjurador e duração",
    "effect:damage": "dano é da mesa",
    "effect:move": "é da magia; pintura não se move",
    "effect:follow": "é da magia",
    "effect:transform": "é da magia",
    "effect:toggle": "ligar e desligar é do jogo",
    "chest:open": "abrir é do jogo",
    "draw:add": "anotação do mestre",
    "draw:remove": "anotação do mestre",
    "draw:clear": "anotação do mestre",
    "draw:erase": "anotação do mestre",
    "marker:put": "anotação do mestre",
    "marker:remove": "anotação do mestre",
    "zone:put": "segredo do mestre",
    "zone:remove": "segredo do mestre",
    "zone:arm": "segredo do mestre",
    "zone:show": "quem dispara é o mestre",
    "zone:send": "quem dispara é o mestre",
    "zone:dismiss": "quem dispara é o mestre",
    "fog:set": "o que os jogadores veem é do mestre",
    "fog:paint": "o que os jogadores veem é do mestre",
    "fog:room": "o que os jogadores veem é do mestre",
    "fog:vision": "o que os jogadores veem é do mestre",
    "fog:range": "o que os jogadores veem é do mestre",
    "fog:reset": "o que os jogadores veem é do mestre",
    "scene:add": "create_scene faz a cena já com o conteúdo",
    "scene:rename": "o nome é dado em create_scene; depois, o mestre muda",
    "scene:switch": "abrir a cena é do mestre",
    "scene:remove": "apagar cena é do mestre",
    "scene:duplicate": "a IA copia por create_scene com copyOf, que leva só o mapa",
    "scene:import": "abrir arquivo é do mestre",
    "storey:view": "o que cada um vê é da mesa; a IA trabalha no andar de entrada",
    "stair:link": "os andares são do mestre; a IA trabalha no de entrada",
    "stair:linkBack": "os andares são do mestre; a IA trabalha no de entrada",
    "stair:use": "subir e descer é de quem joga",
    "storey:add": "os andares são do mestre; a IA trabalha no de entrada",
    "storey:duplicate": "os andares são do mestre; a IA trabalha no de entrada",
    "storey:rename": "os andares são do mestre; a IA trabalha no de entrada",
    "storey:move": "os andares são do mestre; a IA trabalha no de entrada",
    "storey:entry": "os andares são do mestre; a IA trabalha no de entrada",
    "storey:indoor": "os andares são do mestre; a IA trabalha no de entrada",
    "storey:remove": "os andares são do mestre; a IA trabalha no de entrada",
    "kit:save": "a biblioteca de conjuntos é do mestre",
    "kit:rename": "a biblioteca de conjuntos é do mestre",
    "kit:remove": "a biblioteca de conjuntos é do mestre",
    "kit:place": "a biblioteca de conjuntos é do mestre",
    "kit:undo": "a biblioteca de conjuntos é do mestre",
    "kit:import": "abrir arquivo é do mestre",
  };
  /** Famílias de ação que constroem mapa ou cena; ação nova de uma delas tem que entrar numa das listas. */
  const MAP_FAMILIES = new Set([...USED, ...Object.keys(LEFT_OUT)].map((name) => name.split(":")[0]));
  /** As outras famílias são da mesa, não do mapa: ficha, combate, dados, som, diário e, no mapa do mundo, outra tela. */
  const TABLE_FAMILIES = new Set(
    (
      "sheets sheet template catalog mob npc summon combatant ally hp death torch aura dice roll chat pause reaction token allies init combat turn slot slots " +
      "spell resource rest attack savedRoll item coins condition group hazard player sound loot table journal clock rules handout world"
    ).split(" "),
  );

  it("toda família de ação está classificada, e toda ação do mapa tem ferramenta ou motivo", () => {
    const names = Object.keys(handlers);
    const families = new Set(names.map((name) => name.split(":")[0]));
    assert.deepEqual(
      [...families].filter((family) => MAP_FAMILIES.has(family) === TABLE_FAMILIES.has(family)),
      [],
      "família nova: diga se é do mapa ou da mesa",
    );
    const listed: string[] = [...USED, ...Object.keys(LEFT_OUT)];
    assert.equal(new Set(listed).size, listed.length, "cada ação numa lista só");
    assert.deepEqual(
      names.filter((name) => MAP_FAMILIES.has(name.split(":")[0]) && !listed.includes(name)),
      [],
      "ação do mapa sem ferramenta na IA: dê uma ou escreva o motivo em LEFT_OUT",
    );
  });

  it("as ferramentas usam mesmo cada ação da lista, e nenhuma fora dela", async () => {
    const seen = new Set<string>();
    const entries = Object.entries(handlers);
    // só quem executa a ação lê a entrada dela na lista
    for (const [name, handler] of entries) {
      Object.defineProperty(handlers, name, {
        configurable: true,
        enumerable: true,
        get: () => {
          seen.add(name);
          return handler;
        },
      });
    }
    try {
      await ok("create_scene", { name: "Sorteada", generator: { kind: "forest", size: "small", seed: 1 } });
      Object.assign(store, new Store(6));
      const scene = await meadow();
      const { id } = scene;
      const rect = (from: number[], to: number[]) => ({ rect: { from, to } });
      const line = (row: number) => [
        [2, row],
        [12, row],
      ];
      await ok("paint", {
        scene: id,
        strokes: [
          { layer: "terrain", material: "water", shape: { path: line(28), width: 2 }, flows: true },
          { layer: "relief", level: 1, shape: rect([30, 1], [38, 6]) },
          { layer: "floor", material: "plank", shape: rect([30, 10], [34, 14]) },
          { layer: "effect", material: "fire", shape: rect([30, 20], [34, 24]) },
        ],
      });
      await ok("build", {
        scene: id,
        rooms: [{ from: [5, 5], to: [12, 12], floor: "tile", doors: [{ side: "north", locked: true }], windows: [{ side: "south", closed: true }] }],
        walls: [{ points: line(20) }],
      });
      await ok("place", {
        scene: id,
        props: [{ kind: "barrel", col: 20, row: 20 }],
        houses: [{ model: "house", col: 20, row: 25 }],
        lights: [{ style: "campfire", col: 25, row: 15 }],
        bridges: [{ from: [15, 2], to: [20, 2] }],
        stairs: [
          {
            points: [
              [15, 5],
              [18, 5],
            ],
          },
        ],
        ships: [{ kind: "schooner", size: "small", col: 24, row: 9 }],
        chests: [
          { style: "wood", col: 8, row: 8, name: "Arca" },
          { style: "iron", col: 9, row: 8, hidden: true },
        ],
      });
      await ok("scatter", { scene: id, kinds: [{ kind: "bush" }], count: 3, seed: 2 });
      const pieces = content(scene);
      const moved = [pieces.props[0], pieces.houses[0], pieces.torches[0], pieces.bridges[0], pieces.stairs[0], pieces.ships[0], pieces.chests[1]];
      await ok("place", { scene: id, move: moved.map((piece) => ({ id: piece.id, by: [1, 0] })) });
      const plain = pieces.walls.find((wall) => !wall.door && !wall.window) ?? assert.fail("sem parede");
      await ok("build", { scene: id, change: [{ ids: [plain.id], style: "brick" }] });
      await ok("set_weather", { scene: id, weather: "rain", image: undefined });
      await ok("remove", { scene: id, ids: [plain.id] });
      await ok("remove", { scene: id, kinds: ["props", "houses", "lights", "currents", "walls", "bridges", "stairs", "ships", "chests", "effects"] });
    } finally {
      for (const [name, value] of entries) Object.defineProperty(handlers, name, { configurable: true, enumerable: true, writable: true, value });
    }
    assert.deepEqual([...seen].sort(), [...USED].sort());
  });
});
