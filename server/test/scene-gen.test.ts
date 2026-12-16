import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CellGrid,
  createNoise,
  createRandom,
  floorAt,
  fractalNoise,
  generateScene,
  largestOpenSquare,
  LIMITS,
  outlineWalls,
  parseSceneGenOptions,
  PROP_DEFAULTS,
  propClearance,
  reachableFrom,
  SCENE_SIZE_IDS,
  sconceHasWall,
  touchesWall,
  TERRAIN_FINE,
  terrainAt,
  type GeneratedScene,
  type Level,
  type SceneGenOptions,
  type SceneSize,
  type Wall,
} from "@rpg/shared";
import { parseMapTorch } from "../src/actions/mapTorches";
import { parseProp } from "../src/actions/props";
import { parseWall } from "../src/actions/walls";
import { act, join, useServer } from "./helpers";

// Gerador de cena (B-35, docs/design/gerador.md): mesma semente, mesmo mapa; tudo alcançável; dentro dos limites.

describe("gerador de cena: base", () => {
  it("o sorteio repete com a mesma semente e muda com outra", () => {
    const first = createRandom(42);
    const second = createRandom(42);
    const other = createRandom(43);
    const firstValues = Array.from({ length: 100 }, () => first.next());
    const secondValues = Array.from({ length: 100 }, () => second.next());
    const otherValues = Array.from({ length: 100 }, () => other.next());
    assert.deepEqual(firstValues, secondValues);
    assert.notDeepEqual(firstValues, otherValues);
    for (const value of firstValues) assert.ok(value >= 0 && value < 1, `fora de [0, 1): ${value}`);
  });

  it("int fica entre os limites, inclusive", () => {
    const random = createRandom(7);
    const seen = new Set<number>();
    for (let attempt = 0; attempt < 500; attempt++) seen.add(random.int(2, 5));
    assert.deepEqual([...seen].sort(), [2, 3, 4, 5]);
  });

  it("aceita opções válidas e recusa as inválidas com mensagem", () => {
    assert.deepEqual(parseSceneGenOptions({ kind: "dungeon", size: "small", levels: [1, 1], seed: 7 }), { kind: "dungeon", size: "small", levels: [1, 1], seed: 7 });
    const invalid: unknown[] = [
      { kind: "taverna", size: "small", levels: [1, 1], seed: 7 },
      { kind: "dungeon", size: "huge", levels: [1, 1], seed: 7 },
      { kind: "dungeon", size: "small", levels: [3, 1], seed: 7 },
      { kind: "dungeon", size: "small", levels: [1], seed: 7 },
      { kind: "dungeon", size: "small", levels: [1, 1], seed: -1 },
      { kind: "dungeon", size: "small", levels: [1, 1], seed: 2 ** 31 },
      { kind: "dungeon", size: "small", levels: [1, 1], seed: 1.5 },
      null,
    ];
    for (const raw of invalid) assert.equal(typeof parseSceneGenOptions(raw), "string", JSON.stringify(raw));
  });

  it("o contorno de um retângulo são 4 paredes", () => {
    const grid = new CellGrid(10, 10);
    grid.fillRect(1, 1, 3, 2);
    const segments = outlineWalls(grid).map((wall) => {
      const [start, end] = [wall.from, wall.to].sort((left, right) => left.col - right.col || left.row - right.row);
      return `${start.col},${start.row}-${end.col},${end.row}`;
    });
    assert.deepEqual(segments.sort(), ["1,1-1,3", "1,1-4,1", "1,3-4,3", "4,1-4,3"]);
  });

  it("o alcance não atravessa casa vazia", () => {
    const grid = new CellGrid(10, 4);
    grid.fillRect(0, 0, 3, 3);
    grid.fillRect(5, 0, 3, 3);
    const reached = reachableFrom(grid, { col: 0, row: 0 });
    assert.equal(reached.count(), 9);
    assert.equal(reached.get(5, 0), false);
  });

  it("a maior área aberta encolhe com uma casa bloqueada no meio", () => {
    const grid = new CellGrid(10, 10);
    grid.fillRect(0, 0, 8, 8);
    const blocked = new CellGrid(10, 10);
    assert.equal(largestOpenSquare(grid, blocked), 8);
    blocked.set(4, 4, true);
    assert.ok(largestOpenSquare(grid, blocked) < 8);
  });
});

describe("gerador de cena: ruído", () => {
  /** Pontos fracionados espalhados, inclusive negativos e longe da origem. */
  const samplePoints = Array.from({ length: 500 }, (_, index) => ({ x: (index % 25) * 0.73 - 4.1, y: Math.floor(index / 25) * 1.37 + 900.25 }));

  it("mesma semente, mesmos valores; semente diferente, outros; sempre em [0, 1)", () => {
    const firstNoise = createNoise(7);
    const secondNoise = createNoise(7);
    const otherNoise = createNoise(8);
    const firstValues = samplePoints.map((point) => firstNoise(point.x, point.y));
    assert.deepEqual(
      samplePoints.map((point) => secondNoise(point.x, point.y)),
      firstValues,
    );
    assert.notDeepEqual(
      samplePoints.map((point) => otherNoise(point.x, point.y)),
      firstValues,
    );
    for (const value of firstValues) assert.ok(value >= 0 && value < 1, `fora de [0, 1): ${value}`);
  });

  it("é contínuo (pontos vizinhos dão valores próximos) e varia de verdade", () => {
    const noise = createNoise(11);
    let lowest = 1;
    let highest = 0;
    for (const point of samplePoints) {
      const value = noise(point.x, point.y);
      assert.ok(Math.abs(noise(point.x + 0.001, point.y) - value) < 0.01, `salto em (${point.x}, ${point.y})`);
      assert.ok(Math.abs(noise(point.x, point.y + 0.001) - value) < 0.01, `salto em (${point.x}, ${point.y})`);
      lowest = Math.min(lowest, value);
      highest = Math.max(highest, value);
    }
    assert.ok(highest - lowest > 0.5, "ruído quase constante");
  });

  it("o fractal fica em [0, 1] e repete pela semente", () => {
    const noise = createNoise(3);
    const again = createNoise(3);
    for (const point of samplePoints) {
      const value = fractalNoise(noise, point.x, point.y, { octaves: 4, scale: 0.15 });
      assert.ok(value >= 0 && value <= 1, `fractal fora de [0, 1]: ${value}`);
      assert.equal(fractalNoise(again, point.x, point.y, { octaves: 4, scale: 0.15 }), value);
    }
  });
});

/** Os casos que todo tipo testa: cada tamanho, três densidades e cinco sementes. */
const LEVEL_SETS: Level[][] = [
  [0, 0],
  [1, 1],
  [2, 2],
];
const SEEDS = [1, 2, 3, 4, 5];

function dungeonCases(): { size: SceneSize; levels: Level[]; seed: number; scene: GeneratedScene }[] {
  const cases: { size: SceneSize; levels: Level[]; seed: number; scene: GeneratedScene }[] = [];
  for (const size of SCENE_SIZE_IDS)
    for (const levels of LEVEL_SETS) for (const seed of SEEDS) cases.push({ size, levels, seed, scene: generateScene({ kind: "dungeon", size, levels, seed }) });
  return cases;
}

/** As casas dos dois lados de cada trecho de uma casa da parede (paredes do gerador: retas, nos cantos do grid). */
function sidesOf(wall: Pick<Wall, "from" | "to">): [{ col: number; row: number }, { col: number; row: number }][] {
  const pairs: [{ col: number; row: number }, { col: number; row: number }][] = [];
  if (wall.from.row === wall.to.row) {
    const row = wall.from.row;
    for (let col = Math.min(wall.from.col, wall.to.col); col < Math.max(wall.from.col, wall.to.col); col++)
      pairs.push([
        { col, row: row - 1 },
        { col, row },
      ]);
  } else {
    const col = wall.from.col;
    for (let row = Math.min(wall.from.row, wall.to.row); row < Math.max(wall.from.row, wall.to.row); row++)
      pairs.push([
        { col: col - 1, row },
        { col, row },
      ]);
  }
  return pairs;
}

/** Casas de chão alcançáveis a partir de `start`, sem atravessar parede (porta passa). */
function walkFrom(scene: GeneratedScene, start: { col: number; row: number }): CellGrid {
  const blockedEdges = new Set<string>();
  for (const wall of scene.walls) {
    if (wall.door) continue;
    for (const [first, second] of sidesOf(wall)) blockedEdges.add(`${first.col},${first.row}|${second.col},${second.row}`);
  }
  const reached = new CellGrid(scene.cols, scene.rows);
  reached.set(start.col, start.row, true);
  const queue = [start];
  for (let cell = queue.pop(); cell; cell = queue.pop()) {
    const neighbors = [
      { col: cell.col + 1, row: cell.row, edge: `${cell.col},${cell.row}|${cell.col + 1},${cell.row}` },
      { col: cell.col - 1, row: cell.row, edge: `${cell.col - 1},${cell.row}|${cell.col},${cell.row}` },
      { col: cell.col, row: cell.row + 1, edge: `${cell.col},${cell.row}|${cell.col},${cell.row + 1}` },
      { col: cell.col, row: cell.row - 1, edge: `${cell.col},${cell.row - 1}|${cell.col},${cell.row}` },
    ];
    for (const next of neighbors) {
      if (!scene.walkable.get(next.col, next.row) || reached.get(next.col, next.row) || blockedEdges.has(next.edge)) continue;
      reached.set(next.col, next.row, true);
      queue.push({ col: next.col, row: next.row });
    }
  }
  return reached;
}

describe("gerador de cena: masmorra", () => {
  const cases = dungeonCases();

  it("mesma semente, mesmo mapa; outra semente, outras paredes", () => {
    const again = generateScene({ kind: "dungeon", size: "medium", levels: [1, 1], seed: 3 });
    const same = cases.find((item) => item.size === "medium" && item.levels[0] === 1 && item.seed === 3);
    assert.equal(JSON.stringify(again), JSON.stringify(same?.scene));
    const other = generateScene({ kind: "dungeon", size: "medium", levels: [1, 1], seed: 4 });
    assert.notDeepEqual(other.walls, again.walls);
  });

  it("a prévia é a cena criada sem a pintura do chão (leve para a janela)", () => {
    for (const item of cases) {
      const options = { kind: "dungeon" as const, size: item.size, levels: item.levels, seed: item.seed };
      const preview = generateScene(options, "preview");
      assert.deepEqual(preview.terrain, {});
      assert.deepEqual(preview.floors, {});
      const { terrain: _terrain, floors: _floors, ...layout } = item.scene;
      const { terrain: _noTerrain, floors: _noFloors, ...previewLayout } = preview;
      assert.equal(JSON.stringify(previewLayout), JSON.stringify(layout), `${item.size} ${item.levels} ${item.seed}`);
    }
  });

  it("tudo se alcança a partir da área de luta, que é grande o bastante", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      const reached = walkFrom(scene, { col: scene.arena.col, row: scene.arena.row });
      assert.equal(reached.count(), scene.walkable.count(), `casa sem caminho em ${label}`);
      assert.ok(scene.arena.side >= (size === "small" ? 6 : 8), `arena pequena em ${label}`);
      for (let row = scene.arena.row; row < scene.arena.row + scene.arena.side; row++)
        for (let col = scene.arena.col; col < scene.arena.col + scene.arena.side; col++) assert.ok(scene.walkable.get(col, row), `arena fora do chão em ${label}`);
    }
  });

  it("portas entre duas casas de chão; chão fechado por parede; nenhuma parede enterrada na rocha", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.ok(scene.walls.some((wall) => wall.door), `sem porta em ${label}`);
      const walled = new Set<string>();
      for (const wall of scene.walls) {
        for (const [first, second] of sidesOf(wall)) {
          walled.add(`${first.col},${first.row}|${second.col},${second.row}`);
          const open = [scene.walkable.get(first.col, first.row), scene.walkable.get(second.col, second.row)];
          if (wall.door) assert.deepEqual(open, [true, true], `porta mal posta em ${label}`);
          else assert.ok(open[0] || open[1], `parede enterrada em ${label}`);
        }
      }
      // Toda borda entre chão e rocha tem parede: a masmorra é fechada.
      for (const wall of outlineWalls(scene.walkable))
        for (const [first, second] of sidesOf(wall)) assert.ok(walled.has(`${first.col},${first.row}|${second.col},${second.row}`), `buraco na parede em ${label}`);
    }
  });

  it("dentro dos tetos e da moldura; terreno em tudo e piso no chão", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.ok(scene.walls.length <= 420, `paredes demais em ${label}`);
      assert.ok(Object.keys(scene.terrain).length <= 280, `terreno demais em ${label}`);
      for (const wall of scene.walls)
        for (const point of [wall.from, wall.to]) assert.ok(point.col >= 0 && point.row >= 0 && point.col <= scene.cols && point.row <= scene.rows, `parede fora em ${label}`);
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          const weights = Object.values(terrainAt(scene.terrain, col + 0.5, row + 0.5)).reduce((total, value) => total + value, 0);
          assert.ok(weights > 0, `casa sem terreno em ${label}`);
          if (scene.walkable.get(col, row))
            assert.equal(floorAt(scene.floors, col * TERRAIN_FINE + TERRAIN_FINE / 2, row * TERRAIN_FINE + TERRAIN_FINE / 2).material, "flagstone", `chão sem piso em ${label}`);
        }
    }
  });

  it("mais salas no nível alto", () => {
    for (const size of SCENE_SIZE_IDS) {
      const doorsAt = (level: Level) =>
        SEEDS.reduce((total, seed) => total + generateScene({ kind: "dungeon", size, levels: [level, 1], seed }).walls.filter((wall) => wall.door).length, 0);
      assert.ok(doorsAt(2) > doorsAt(0), `nível de salas sem efeito em ${size}`);
    }
  });
});

describe("gerador de cena: luz e enfeites da masmorra", () => {
  const cases = dungeonCases();

  it("paredes, tochas e objetos saem como o servidor guardaria (passam na validação sem mudar)", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      for (const wall of scene.walls) assert.deepEqual(parseWall(wall), wall, `parede em ${label}`);
      for (const torch of scene.torches) assert.deepEqual(parseMapTorch(torch), torch, `tocha em ${label}`);
      for (const prop of scene.props) assert.deepEqual(parseProp(prop), prop, `objeto em ${label}`);
    }
  });

  it("arandelas presas na parede, até 40, e nenhum canto do chão longe da luz", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.ok(scene.torches.length >= 1 && scene.torches.length <= 40, `${scene.torches.length} tochas em ${label}`);
      const walls = scene.walls.map((wall, index) => ({ ...wall, id: String(index) }));
      for (const torch of scene.torches) {
        assert.equal(torch.style, "sconce", `tocha solta em ${label}`);
        assert.ok(sconceHasWall({ x: torch.col, y: torch.row }, walls), `arandela sem parede em ${label}`);
      }
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          if (!scene.walkable.get(col, row)) continue;
          const nearest = Math.min(...scene.torches.map((torch) => Math.hypot(torch.col - col - 0.5, torch.row - row - 0.5)));
          assert.ok(nearest <= 9, `casa ${col},${row} no escuro em ${label}`);
        }
    }
  });

  it("objetos no chão, longe das paredes e uns dos outros; nada tapa a visão na área de luta", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.ok(scene.props.length <= 560, `objetos demais em ${label}`);
      const walls = scene.walls.map((wall, index) => ({ ...wall, id: String(index) }));
      for (const prop of scene.props) {
        assert.ok(scene.walkable.get(Math.floor(prop.col), Math.floor(prop.row)), `${prop.kind} fora do chão em ${label}`);
        assert.ok(!touchesWall({ x: prop.col, y: prop.row }, propClearance(prop.kind, prop.size), walls), `${prop.kind} na parede em ${label}`);
        const { arena } = scene;
        const inArena = prop.col >= arena.col && prop.col <= arena.col + arena.side && prop.row >= arena.row && prop.row <= arena.row + arena.side;
        assert.ok(!(prop.blocks && inArena), `${prop.kind} tapa a área de luta em ${label}`);
      }
      for (let first = 0; first < scene.props.length; first++)
        for (let second = first + 1; second < scene.props.length; second++) {
          const one = scene.props[first];
          const other = scene.props[second];
          const room = PROP_DEFAULTS[one.kind].foot * one.size + PROP_DEFAULTS[other.kind].foot * other.size;
          assert.ok(Math.hypot(one.col - other.col, one.row - other.row) >= room, `${one.kind} encavalado com ${other.kind} em ${label}`);
        }
    }
  });

  it("mais enfeites no nível alto", () => {
    for (const size of SCENE_SIZE_IDS) {
      const propsAt = (level: Level) => SEEDS.reduce((total, seed) => total + generateScene({ kind: "dungeon", size, levels: [1, level], seed }).props.length, 0);
      assert.ok(propsAt(2) > propsAt(0), `nível de enfeites sem efeito em ${size}`);
    }
  });
});

describe("gerar cena (ação)", () => {
  const { ctx, client } = useServer();
  const game = () => ctx.server.store.game;
  const options: SceneGenOptions = { kind: "dungeon", size: "medium", levels: [1, 1], seed: 99 };
  /** Sem os ids que o servidor dá. */
  const withoutIds = <T extends { id: string }>(items: T[]) => items.map(({ id: _id, ...rest }) => rest);

  async function setup() {
    const gm = await client();
    await join(gm, "Mestre");
    return gm;
  }

  it("o mestre cria uma cena nova igual à prévia, sem trocar para ela", async () => {
    const gm = await setup();
    const current = game().sceneId;
    const result = await act(gm, "scene:generate", { ...options, name: "Cripta" });
    assert.ok(result.ok, result.ok ? "" : result.error);
    const [sceneId] = result.ids ?? [];
    assert.equal(game().sceneId, current, "não troca");
    const scene = game().scenes.find((item) => item.id === sceneId);
    assert.equal(scene?.name, "Cripta");
    const stored = scene?.stored;
    assert.ok(stored);
    const preview = generateScene({ kind: "dungeon", size: "medium", levels: [1, 1], seed: 99 });
    assert.deepEqual(withoutIds(stored.walls), preview.walls);
    assert.deepEqual(withoutIds(stored.torches), preview.torches);
    assert.deepEqual(withoutIds(stored.props), preview.props);
    assert.deepEqual(stored.terrain, preview.terrain);
    assert.deepEqual(stored.floors, preview.floors);
    assert.deepEqual(stored.map.frame, { cols: 45, rows: 30, style: "stone" });
    assert.equal(stored.map.wallStyle, "stone");
    assert.equal(stored.map.image, null);
    assert.equal(stored.map.grid, undefined, "grid quadrado");
    assert.equal(stored.weather.indoor, true);
    assert.equal(new Set([...stored.walls, ...stored.torches, ...stored.props].map((item) => item.id)).size, stored.walls.length + stored.torches.length + stored.props.length, "ids únicos");

    assert.ok((await act(gm, "scene:switch", { id: sceneId })).ok);
    assert.equal(game().battle.walls.length, preview.walls.length);
    assert.equal(game().battle.weather.indoor, true);
  });

  it("jogador não gera", async () => {
    await setup();
    const ana = await client("10.41.0.1");
    await join(ana, "Ana");
    const before = game().scenes.length;
    assert.equal((await act(ana, "scene:generate", { ...options, name: "X" })).ok, false);
    assert.equal(game().scenes.length, before);
  });

  it("opções inválidas e falta de nome são recusadas sem criar cena", async () => {
    const gm = await setup();
    const before = game().scenes.length;
    const refusals: [Record<string, unknown>, RegExp][] = [
      [{ ...options, seed: 2 ** 31, name: "X" }, /Semente inválida/],
      [{ ...options, levels: [3, 0], name: "X" }, /Densidade inválida/],
      [{ ...options, kind: "x", name: "X" }, /Tipo de cena inválido/],
      [{ ...options, size: "huge", name: "X" }, /Tamanho de cena inválido/],
      [{ ...options, name: "  " }, /nome/],
    ];
    for (const [payload, message] of refusals) {
      const result = await act(gm, "scene:generate", payload as never);
      assert.equal(result.ok, false);
      assert.match(result.ok ? "" : result.error, message);
    }
    assert.equal(game().scenes.length, before);
  });

  it("sementes nos limites funcionam; o limite de cenas vale", async () => {
    const gm = await setup();
    assert.ok((await act(gm, "scene:generate", { ...options, seed: 0, name: "A" })).ok);
    assert.ok((await act(gm, "scene:generate", { ...options, seed: 2 ** 31 - 1, name: "B" })).ok);
    while (game().scenes.length < LIMITS.scenes) await act(gm, "scene:add", { name: "Mais" });
    const result = await act(gm, "scene:generate", { ...options, name: "Demais" });
    assert.match(result.ok ? "" : result.error, /Limite de 20 cenas/);
  });
});
