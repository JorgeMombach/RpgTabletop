import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CellGrid,
  decodeLayer,
  reliefAt,
  validReliefByte,
  contourWalls,
  createNoise,
  createOutdoorNoises,
  createPropPlacer,
  drawOutdoorGround,
  FOREST_GROVE,
  nearestOpenSquare,
  OUTDOOR_PROP_BUDGET,
  paintOutdoorGround,
  patchWeights,
  plantGroves,
  raiseHills,
  trailLine,
  type Trail,
  bridgeAcross,
  bridgeCells,
  createWaterNoise,
  riverCurrent,
  waterAt,
  type Coast,
  type Island,
  type River,
  type WaterPlan,
  createRandom,
  floorAt,
  fractalNoise,
  generateScene,
  generateTavern,
  KIND_LEVELS,
  SCENE_SIZES,
  TAVERN_LIGHT_COVER,
  TAVERN_LIGHT_REACH,
  TAVERN_ROLES,
  TABLE_KINDS,
  PROP_VARIANTS,
  type FurniturePiece,
  type TavernFurniture,
  largestOpenSquare,
  largestOpenSquareAt,
  LIMITS,
  outlineWalls,
  parseSceneGenOptions,
  PROP_DEFAULTS,
  propClearance,
  reachableFrom,
  SCENE_SIZE_IDS,
  sconceHasWall,
  touchesWall,
  WALL_CLEARANCE,
  wallRooms,
  TERRAIN_FINE,
  terrainAt,
  type GeneratedScene,
  type Level,
  type ActionResult,
  type SceneGenOptions,
  type SceneKind,
  type SceneSize,
  type Wall,
} from "@rpg/shared";
import { parseBridge } from "../src/actions/bridges";
import { parseCurrent } from "../src/actions/currents";
import { parseMapTorch } from "../src/actions/mapTorches";
import { parseProp } from "../src/actions/props";
import { parseStair } from "../src/actions/stairs";
import { parseWall } from "../src/actions/walls";
import { entryScene } from "../src/storey";
import { act, join, stateWhere, useServer } from "./helpers";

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
    assert.deepEqual(parseSceneGenOptions({ kind: "dungeon", size: "small", levels: [1, 1, 1], seed: 7 }), {
      kind: "dungeon",
      size: "small",
      levels: [1, 1, 1],
      seed: 7,
    });
    const invalid: unknown[] = [
      { kind: "taverna", size: "small", levels: [1, 1], seed: 7 },
      { kind: "dungeon", size: "huge", levels: [1, 1], seed: 7 },
      { kind: "dungeon", size: "small", levels: [3, 1, 1], seed: 7 },
      { kind: "dungeon", size: "small", levels: [1], seed: 7 },
      { kind: "dungeon", size: "small", levels: [1, 1], seed: 7 },
      { kind: "dungeon", size: "small", levels: [1, 1, 1], seed: -1 },
      { kind: "dungeon", size: "small", levels: [1, 1, 1], seed: 2 ** 31 },
      { kind: "dungeon", size: "small", levels: [1, 1, 1], seed: 1.5 },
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

  it("a maior área aberta diz onde fica", () => {
    const grid = new CellGrid(12, 10);
    grid.fillRect(3, 2, 6, 5);
    const blocked = new CellGrid(12, 10);
    assert.deepEqual(largestOpenSquareAt(grid, blocked), { col: 3, row: 2, side: 5 });
    blocked.set(3, 2, true);
    const moved = largestOpenSquareAt(grid, blocked);
    assert.equal(moved.side, 5);
    assert.deepEqual({ col: moved.col, row: moved.row }, { col: 4, row: 2 });
    assert.deepEqual(largestOpenSquareAt(new CellGrid(4, 4), blocked).side, 0);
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

describe("gerador de cena: peças do ar livre", () => {
  const cols = 45;
  const rows = 30;
  const mix = { dry: 0.55, dirt: 0.62 };
  const planOf = (seed: number) => {
    const noises = createOutdoorNoises(seed);
    const road: Trail = { points: trailLine(noises.trail, { x: -1, y: rows * 0.3 }, { x: cols + 1, y: rows * 0.7 }, 5), halfWidth: 1.5, kind: "packedEarth" };
    return { cols, rows, noises, mix, trails: [road] };
  };

  it("manchas e trilha repetem pela semente; as manchas somam 1 e trazem os três chãos", () => {
    const first = drawOutdoorGround(planOf(7));
    const again = drawOutdoorGround(planOf(7));
    const other = drawOutdoorGround(planOf(8));
    let differs = false;
    const seen = new Set<string>();
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        assert.equal(again.ground.get(col, row), first.ground.get(col, row));
        if (other.ground.get(col, row) !== first.ground.get(col, row)) differs = true;
        seen.add(first.ground.get(col, row));
        const weights = patchWeights(createOutdoorNoises(7), mix, col + 0.5, row + 0.5);
        assert.ok(Math.abs(weights.grass + weights.grassDry + weights.dirt - 1) < 1e-9);
      }
    assert.ok(differs, "outra semente deu o mesmo chão");
    for (const kind of ["grass", "grassDry", "dirt", "packedEarth"]) assert.ok(seen.has(kind), `sem ${kind}`);
  });

  it("a trilha liga as duas bordas, sem buraco (4 vizinhos), e desvia da reta", () => {
    for (const seed of SEEDS) {
      const { trailCells } = drawOutdoorGround(planOf(seed));
      const startRow = Array.from({ length: rows }, (_, row) => row).find((row) => trailCells.get(0, row));
      assert.ok(startRow !== undefined, `trilha não chega na esquerda (semente ${seed})`);
      const reached = reachableFrom(trailCells, { col: 0, row: startRow });
      assert.equal(reached.count(), trailCells.count(), `trilha em pedaços (semente ${seed})`);
      assert.ok(
        Array.from({ length: rows }, (_, row) => row).some((row) => reached.get(cols - 1, row)),
        `trilha não chega na direita (semente ${seed})`,
      );
    }
    const noises = createOutdoorNoises(1);
    const line = trailLine(noises.trail, { x: 0, y: 10 }, { x: 40, y: 10 }, 5);
    assert.deepEqual(line[0], { x: 0, y: 10 });
    assert.deepEqual(line[line.length - 1], { x: 40, y: 10 });
    assert.ok(
      line.some((point) => Math.abs(point.y - 10) > 1),
      "trilha reta demais",
    );
    for (let index = 1; index < line.length; index++) assert.ok(line[index].x > line[index - 1].x, "trilha voltou para trás");
  });

  it("a pintura enche a moldura e o meio de cada casa é o chão do retrato", () => {
    const plan = planOf(3);
    const { ground } = drawOutdoorGround(plan);
    const terrain = paintOutdoorGround(plan);
    const FINE = TERRAIN_FINE;
    let blended = 0;
    for (let fineRow = 0; fineRow <= rows * FINE; fineRow++)
      for (let fineCol = 0; fineCol <= cols * FINE; fineCol++) {
        const weights = terrainAt(terrain, fineCol / FINE, fineRow / FINE);
        const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
        assert.ok(total >= 250, `ponto ${fineCol},${fineRow} sem terreno (${total})`);
        if (Object.values(weights).filter((value) => value >= 32).length >= 2) blended++;
      }
    assert.ok(blended > 0, "nenhuma divisa misturada");
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const weights = terrainAt(terrain, col + 0.5, row + 0.5);
        const kind = ground.get(col, row);
        assert.equal((weights.packedEarth ?? 0) >= 128, kind === "packedEarth", `estrada ${weights.packedEarth ?? 0} na casa ${col},${row} (${kind})`);
        if (kind === "grass" || kind === "grassDry" || kind === "dirt") {
          const winner = (["grass", "grassDry", "dirt"] as const).reduce((best, id) => ((weights[id] ?? 0) > (weights[best] ?? 0) ? id : best));
          assert.equal(winner, kind, `casa ${col},${row}`);
        }
      }
  });

  it("outeiros suaves, nunca na zona plana nem a uma casa dela", () => {
    const flat = new CellGrid(cols, rows);
    flat.fillRect(10, 8, 12, 10);
    const relief = raiseHills(createOutdoorNoises(5).hills, flat, 0.5);
    let raised = 0;
    for (const [key, text] of Object.entries(relief)) {
      const bytes = decodeLayer(text);
      assert.ok(bytes && bytes.every(validReliefByte), `pedaço ${key} inválido`);
    }
    for (let fineRow = 0; fineRow <= rows * TERRAIN_FINE; fineRow++)
      for (let fineCol = 0; fineCol <= cols * TERRAIN_FINE; fineCol++) {
        const point = reliefAt(relief, fineCol, fineRow);
        const x = fineCol / TERRAIN_FINE;
        const y = fineRow / TERRAIN_FINE;
        if (x >= 9 && x <= 23 && y >= 7 && y <= 19) assert.equal(point.level, 0, `outeiro na zona plana em ${x},${y}`);
        if (point.level !== 0) {
          raised++;
          assert.deepEqual(point, { level: 1, soft: true, dune: 0 });
        }
      }
    assert.ok(raised > 0, "nenhum outeiro");
  });

  it("o quadrado livre mais perto do alvo; nenhum quando não cabe", () => {
    const free = new CellGrid(20, 12);
    free.fillRect(0, 0, 20, 12);
    assert.deepEqual(nearestOpenSquare(free, 6, { x: 17, y: 9 }), { col: 14, row: 6, side: 6 });
    assert.deepEqual(nearestOpenSquare(free, 6, { x: 0, y: 0 }), { col: 0, row: 0, side: 6 });
    assert.equal(nearestOpenSquare(free, 13, { x: 5, y: 5 }), null);
  });

  it("bosques: só onde há mata, copas sem invadir, dentro do orçamento, repetem pela semente", () => {
    const grow = (seed: number, budget: number) => {
      const walkable = new CellGrid(cols, rows);
      walkable.fillRect(0, 0, cols, rows);
      const arena = { col: 18, row: 10, side: 8 };
      const random = createRandom(seed);
      const placer = createPropPlacer(random, [], walkable, arena);
      const count = plantGroves(random, placer, { cols, rows, density: (x) => (x < cols / 2 ? 0.9 : 0), entries: FOREST_GROVE, budget, attemptsPerCell: 3 });
      return { count, props: placer.props, arena };
    };
    const { count, props, arena } = grow(11, 400);
    assert.equal(count, props.length);
    assert.ok(count > 40, `poucas plantas: ${count}`);
    assert.equal(JSON.stringify(grow(11, 400).props), JSON.stringify(props));
    const roomOf = (kind: string) => FOREST_GROVE.find((entry) => entry.kind === kind)?.room ?? 0;
    for (const [index, prop] of props.entries()) {
      assert.ok(prop.col < cols / 2, `planta fora da mata em ${prop.col}`);
      assert.ok(["tree", "pine", "bush"].includes(prop.kind));
      const inArena = prop.col >= arena.col && prop.col <= arena.col + arena.side && prop.row >= arena.row && prop.row <= arena.row + arena.side;
      assert.ok(!(prop.blocks && inArena), "árvore na arena");
      for (const other of props.slice(index + 1)) {
        const reach = (roomOf(prop.kind) * prop.size) / PROP_DEFAULTS[prop.kind].size + (roomOf(other.kind) * other.size) / PROP_DEFAULTS[other.kind].size;
        const alongCol = other.col - prop.col;
        const alongRow = other.row - prop.row;
        // Folga de 15%: a copa é conferida pelo tamanho sorteado antes do ±15% do `place`.
        assert.ok(alongCol * alongCol + alongRow * alongRow >= reach * reach * 0.7, `copas encavaladas em ${prop.col},${prop.row}`);
      }
    }
    assert.equal(grow(11, 10).count, 10);
  });
});

describe("gerador de cena: peças da água", () => {
  const cols = 45;
  const rows = 30;
  const mix = { dry: 0.58, dirt: 1 };
  const landPlan = (seed: number, water: WaterPlan) => ({ cols, rows, noises: createOutdoorNoises(seed), mix, trails: [], water });
  const riverOf = (seed: number, deepHalfWidth: number): { river: River; water: WaterPlan } => {
    const noise = createWaterNoise(seed);
    const river: River = {
      points: trailLine(createOutdoorNoises(seed).trail, { x: cols * 0.45, y: -1 }, { x: cols * 0.55, y: rows + 1 }, 4),
      halfWidth: 2.5,
      deepHalfWidth,
    };
    return { river, water: { cols, rows, base: "land", rivers: [river], coast: null, islands: [], noise } };
  };
  const isWet = (kind: string) => kind === "waterShallow" || kind === "waterDeep" || kind === "sea";

  it("o rio atravessa de borda a borda sem buraco, fundo só no meio, e repete pela semente", () => {
    for (const seed of SEEDS) {
      const { water } = riverOf(seed, 1.2);
      const { ground } = drawOutdoorGround(landPlan(seed, water));
      const again = drawOutdoorGround(landPlan(seed, riverOf(seed, 1.2).water)).ground;
      const wet = new CellGrid(cols, rows);
      let deep = 0;
      for (let row = 0; row < rows; row++)
        for (let col = 0; col < cols; col++) {
          const kind = ground.get(col, row);
          assert.equal(again.get(col, row), kind, `semente ${seed} não repete`);
          if (isWet(kind)) wet.set(col, row, true);
          if (kind !== "waterDeep") continue;
          deep++;
          // O fundo é cercado de água: nunca encosta na margem.
          for (const [stepCol, stepRow] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ])
            assert.ok(
              isWet(ground.get(col + stepCol, row + stepRow)) || row + stepRow < 0 || row + stepRow >= rows,
              `fundo na margem em ${col},${row} (semente ${seed})`,
            );
        }
      assert.ok(deep > 0, `rio sem fundo (semente ${seed})`);
      const top = Array.from({ length: cols }, (_, col) => col).find((col) => wet.get(col, 0));
      assert.ok(top !== undefined, "rio não chega em cima");
      const reached = reachableFrom(wet, { col: top, row: 0 });
      assert.ok(
        Array.from({ length: cols }, (_, col) => col).some((col) => reached.get(col, rows - 1)),
        `rio cortado (semente ${seed})`,
      );
    }
    const shallow = drawOutdoorGround(landPlan(1, riverOf(1, 0).water)).ground;
    assert.equal(shallow.count("waterDeep"), 0, "rio raso com fundo");
    assert.ok(shallow.count("waterShallow") > 0);
  });

  it("a costa: mar encostado na moldura do lado dela, nunca no oposto, e areia entre o mar e a grama", () => {
    for (const seed of SEEDS) {
      const coast: Coast = { side: "bottom", depth: 8, wobble: 2, beach: 3, rockCut: 1 };
      const water: WaterPlan = { cols, rows, base: "land", rivers: [], coast, islands: [], noise: createWaterNoise(seed) };
      const { ground } = drawOutdoorGround(landPlan(seed, water));
      for (let col = 0; col < cols; col++) {
        assert.equal(ground.get(col, rows - 1), "sea", `sem mar embaixo na coluna ${col}`);
        assert.notEqual(ground.get(col, 0), "sea", `mar em cima na coluna ${col}`);
        let row = rows - 1;
        while (row >= 0 && ground.get(col, row) === "sea") row--;
        assert.equal(ground.get(col, row), "sand", `sem areia na coluna ${col} (semente ${seed})`);
      }
    }
    const rocky: WaterPlan = {
      cols,
      rows,
      base: "land",
      rivers: [],
      coast: { side: "left", depth: 8, wobble: 2, beach: 3, rockCut: 0.45 },
      islands: [],
      noise: createWaterNoise(3),
    };
    const rockyGround = drawOutdoorGround(landPlan(3, rocky)).ground;
    assert.ok(rockyGround.count("stone") > 0, "costa sem pedra");
    for (let row = 0; row < rows; row++) assert.equal(rockyGround.get(0, row), "sea", "mar fora do lado esquerdo");
  });

  it("a ilha tem o centro em terra, areia na beira e mar em volta", () => {
    for (const seed of SEEDS) {
      const island: Island = { x: cols / 2, y: rows / 2, radius: 8, beach: 1.5 };
      const water: WaterPlan = { cols, rows, base: "sea", rivers: [], coast: null, islands: [island], noise: createWaterNoise(seed) };
      const { ground } = drawOutdoorGround(landPlan(seed, water));
      assert.ok(!isWet(ground.get(cols / 2, rows / 2)), "centro na água");
      assert.ok(ground.count("sand") > 0, "ilha sem areia");
      for (let row = 0; row < rows; row++)
        for (let col = 0; col < cols; col++) {
          if (isWet(ground.get(col, row))) continue;
          const alongCol = col + 0.5 - island.x;
          const alongRow = row + 0.5 - island.y;
          assert.ok(alongCol * alongCol + alongRow * alongRow <= (island.radius * 1.25 + 1) ** 2, `terra longe da ilha em ${col},${row}`);
        }
      assert.equal(ground.get(0, 0), "sea");
    }
  });

  it("a pintura com água enche a moldura e põe a água onde o retrato diz", () => {
    const island: Island = { x: 15, y: 15, radius: 7, beach: 1.5 };
    const { water } = riverOf(4, 1.2);
    const plans = [
      landPlan(4, water),
      landPlan(5, {
        cols,
        rows,
        base: "land",
        rivers: [],
        coast: { side: "top", depth: 7, wobble: 2, beach: 3, rockCut: 0.5 },
        islands: [],
        noise: createWaterNoise(5),
      }),
      landPlan(6, { cols, rows, base: "sea", rivers: [], coast: null, islands: [island], noise: createWaterNoise(6) }),
    ];
    const layerOf: Record<string, string> = { sea: "sea", waterShallow: "water", waterDeep: "waterDark", sand: "sand", stone: "stone" };
    for (const plan of plans) {
      const terrain = paintOutdoorGround(plan);
      const { ground } = drawOutdoorGround(plan);
      for (let fineRow = 0; fineRow <= rows * TERRAIN_FINE; fineRow++)
        for (let fineCol = 0; fineCol <= cols * TERRAIN_FINE; fineCol++) {
          const weights = terrainAt(terrain, fineCol / TERRAIN_FINE, fineRow / TERRAIN_FINE);
          const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
          assert.ok(total >= 250, `ponto ${fineCol},${fineRow} sem terreno (${total})`);
        }
      for (let row = 0; row < rows; row++)
        for (let col = 0; col < cols; col++) {
          const layer = layerOf[ground.get(col, row)];
          if (!layer) continue;
          const weights: Record<string, number | undefined> = terrainAt(terrain, col + 0.5, row + 0.5);
          if (isWet(ground.get(col, row))) {
            const wet = (weights.sea ?? 0) + (weights.water ?? 0) + (weights.waterDark ?? 0);
            assert.ok(wet >= 127, `casa ${col},${row} de água com ${wet}`);
          }
          assert.ok((weights[layer] ?? 0) > 0, `casa ${col},${row} sem ${layer}`);
        }
    }
  });

  it("a correnteza do rio fica na moldura, de borda a borda, e o servidor aceita", () => {
    for (const seed of SEEDS) {
      const { river } = riverOf(seed, 1.2);
      const current = riverCurrent(river, cols, rows);
      assert.deepEqual(parseCurrent(current), current);
      const { points } = current;
      assert.ok(points.length >= 4 && points.length <= LIMITS.currentNumbers);
      for (let index = 0; index < points.length; index += 2) {
        assert.ok(points[index] >= 0 && points[index] <= cols && points[index + 1] >= 0 && points[index + 1] <= rows, "ponto fora da moldura");
        if (index >= 2) assert.ok(points[index + 1] >= points[index - 1], "correnteza voltou");
      }
      assert.equal(points[1], 0, "não começa na borda de cima");
      assert.equal(points[points.length - 1], rows, "não chega na borda de baixo");
    }
  });

  it("a ponte cruza de terra seca a terra seca, com o meio na água, e o servidor aceita", () => {
    for (const seed of SEEDS) {
      const { river, water } = riverOf(seed, 1.2);
      const bridge = bridgeAcross(water, river, Math.floor(river.points.length / 2), "plank", 2);
      assert.ok(bridge, `sem ponte (semente ${seed})`);
      assert.deepEqual(parseBridge(bridge), bridge);
      assert.ok(waterAt(water, bridge.from.x, bridge.from.y) < 0.01 && waterAt(water, bridge.to.x, bridge.to.y) < 0.01, "ponta na água");
      assert.ok(waterAt(water, (bridge.from.x + bridge.to.x) / 2, (bridge.from.y + bridge.to.y) / 2) > 0.5, "meio fora da água");
      const cells = bridgeCells(bridge, cols, rows);
      assert.ok(cells.get(Math.floor((bridge.from.x + bridge.to.x) / 2), Math.floor((bridge.from.y + bridge.to.y) / 2)), "casa do meio fora da ponte");
      assert.ok(cells.count() >= 2 * 5, `ponte com ${cells.count()} casas`);
    }
  });

  it("o colocador põe na água pela grade dela, com a mesma lista e o mesmo pé", () => {
    const walkable = new CellGrid(10, 10);
    walkable.fillRect(0, 0, 5, 10);
    const wet = new CellGrid(10, 10);
    wet.fillRect(5, 0, 5, 10);
    const placer = createPropPlacer(createRandom(1), [], walkable, { col: 0, row: 0, side: 0 });
    const onWater = placer.on(wet);
    assert.equal(onWater.place("rowboat", 2.5, 2.5), false, "barco na terra");
    assert.equal(onWater.place("rowboat", 7.5, 2.5), true);
    assert.equal(placer.place("barrel", 7.5, 6.5), false, "barril na água");
    assert.equal(placer.place("barrel", 2.5, 6.5), true);
    assert.equal(placer.props.length, 2);
    assert.equal(onWater.place("sailboat", 7.6, 2.6), false, "barcos encavalados");
  });
});

/** Os casos que todo tipo testa: cada tamanho, todas as linhas no 0, no 1 e no 2, e cinco sementes. */
const LEVEL_VALUES: readonly Level[] = [0, 1, 2];
const SEEDS = [1, 2, 3, 4, 5];

function casesOf(kind: SceneKind): { size: SceneSize; levels: Level[]; seed: number; scene: GeneratedScene }[] {
  const levelSets = LEVEL_VALUES.map((value) => KIND_LEVELS[kind].map(() => value));
  const cases: { size: SceneSize; levels: Level[]; seed: number; scene: GeneratedScene }[] = [];
  for (const size of SCENE_SIZE_IDS)
    for (const levels of levelSets) for (const seed of SEEDS) cases.push({ size, levels, seed, scene: generateScene({ kind, size, levels, seed }) });
  return cases;
}

/** Um passo entre duas casas vizinhas (do centro de uma ao centro da outra); `first` vem antes, lendo a grade. */
interface Step {
  first: { col: number; row: number };
  second: { col: number; row: number };
}
const stepKey = ({ first, second }: Step) => `${first.col},${first.row}|${second.col},${second.row}`;

/** Os dois segmentos se tocam ou se cruzam? (orientação pelo produto vetorial; encostar conta) */
function segmentsMeet(start: Point, end: Point, otherStart: Point, otherEnd: Point): boolean {
  const side = (from: Point, to: Point, point: Point) => Math.sign((to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x));
  const within = (from: Point, to: Point, point: Point) =>
    Math.min(from.x, to.x) <= point.x && point.x <= Math.max(from.x, to.x) && Math.min(from.y, to.y) <= point.y && point.y <= Math.max(from.y, to.y);
  const first = side(start, end, otherStart);
  const second = side(start, end, otherEnd);
  const third = side(otherStart, otherEnd, start);
  const fourth = side(otherStart, otherEnd, end);
  if (first !== second && third !== fourth) return true;
  return (
    (first === 0 && within(start, end, otherStart)) ||
    (second === 0 && within(start, end, otherEnd)) ||
    (third === 0 && within(otherStart, otherEnd, start)) ||
    (fourth === 0 && within(otherStart, otherEnd, end))
  );
}
interface Point {
  x: number;
  y: number;
}

/**
 * Os passos entre casas que a parede corta (qualquer parede: de eixo, diagonal, com pontas fracionadas). Só olha as
 * casas em volta da caixa da parede.
 */
function stepsCutBy(wall: Pick<Wall, "from" | "to">, cols: number, rows: number): Step[] {
  const steps: Step[] = [];
  const fromPoint = { x: wall.from.col, y: wall.from.row };
  const toPoint = { x: wall.to.col, y: wall.to.row };
  const lowCol = Math.max(-1, Math.floor(Math.min(fromPoint.x, toPoint.x)) - 1);
  const highCol = Math.min(cols, Math.ceil(Math.max(fromPoint.x, toPoint.x)) + 1);
  const lowRow = Math.max(-1, Math.floor(Math.min(fromPoint.y, toPoint.y)) - 1);
  const highRow = Math.min(rows, Math.ceil(Math.max(fromPoint.y, toPoint.y)) + 1);
  for (let row = lowRow; row <= highRow; row++)
    for (let col = lowCol; col <= highCol; col++)
      for (const [nextCol, nextRow] of [
        [col + 1, row],
        [col, row + 1],
      ]) {
        const center = { x: col + 0.5, y: row + 0.5 };
        if (segmentsMeet(center, { x: nextCol + 0.5, y: nextRow + 0.5 }, fromPoint, toPoint))
          steps.push({ first: { col, row }, second: { col: nextCol, row: nextRow } });
      }
  return steps;
}

/** Passos barrados por parede (porta passa) e passos com porta, da cena inteira. */
function wallSteps(scene: GeneratedScene): { blocked: Set<string>; doors: Step[]; perWall: Step[][] } {
  const blocked = new Set<string>();
  const doors: Step[] = [];
  const perWall = scene.walls.map((wall) => stepsCutBy(wall, scene.cols, scene.rows));
  scene.walls.forEach((wall, index) => {
    for (const step of perWall[index]) {
      if (wall.door) doors.push(step);
      else blocked.add(stepKey(step));
    }
  });
  return { blocked, doors, perWall };
}

/** Casas de chão alcançáveis a partir de `start`, sem atravessar parede (porta passa, se `doorsBlock` não pedir o contrário). */
function walkFrom(scene: GeneratedScene, start: { col: number; row: number }, { doorsBlock = false } = {}): CellGrid {
  const { blocked, doors } = wallSteps(scene);
  if (doorsBlock) for (const door of doors) blocked.add(stepKey(door));
  const reached = new CellGrid(scene.cols, scene.rows);
  reached.set(start.col, start.row, true);
  const queue = [start];
  for (let cell = queue.pop(); cell; cell = queue.pop()) {
    const neighbors: Step[] = [
      { first: cell, second: { col: cell.col + 1, row: cell.row } },
      { first: { col: cell.col - 1, row: cell.row }, second: cell },
      { first: cell, second: { col: cell.col, row: cell.row + 1 } },
      { first: { col: cell.col, row: cell.row - 1 }, second: cell },
    ];
    for (const step of neighbors) {
      const next = step.first === cell ? step.second : step.first;
      if (!scene.walkable.get(next.col, next.row) || reached.get(next.col, next.row) || blocked.has(stepKey(step))) continue;
      reached.set(next.col, next.row, true);
      queue.push(next);
    }
  }
  return reached;
}

/** O lado de fora da taverna: o quintal e o que se alcança dele sem passar porta (a varanda, B-48). */
function yardReach(scene: GeneratedScene): CellGrid {
  const reached = new CellGrid(scene.cols, scene.rows);
  for (let row = 0; row < scene.rows; row++)
    for (let col = 0; col < scene.cols; col++) {
      if (scene.ground.get(col, row) !== "packedEarth" || reached.get(col, row)) continue;
      const part = walkFrom(scene, { col, row }, { doorsBlock: true });
      for (let partRow = 0; partRow < scene.rows; partRow++)
        for (let partCol = 0; partCol < scene.cols; partCol++) if (part.get(partCol, partRow)) reached.set(partCol, partRow, true);
    }
  return reached;
}

/**
 * Cena fechada: toda porta entre duas casas de chão; nenhuma parede enterrada (toda parede corta ao menos um passo
 * que encosta no chão); todo passo do chão para fora do chão, dentro da moldura, cortado por parede. As bordas na
 * própria moldura ficam de fora: a entrada pelo lado e o quintal da taverna chegam nela.
 */
function assertClosed(scene: GeneratedScene, label: string) {
  const { blocked, doors, perWall } = wallSteps(scene);
  const open = (cell: { col: number; row: number }) => scene.walkable.get(cell.col, cell.row);
  for (const door of doors) assert.ok(open(door.first) && open(door.second), `porta mal posta em ${label}`);
  perWall.forEach((steps, index) =>
    assert.ok(
      steps.some((step) => open(step.first) || open(step.second)),
      `parede ${index} enterrada em ${label}`,
    ),
  );
  const inside = (cell: { col: number; row: number }) => cell.col >= 0 && cell.row >= 0 && cell.col < scene.cols && cell.row < scene.rows;
  for (let row = 0; row < scene.rows; row++)
    for (let col = 0; col < scene.cols; col++)
      for (const second of [
        { col: col + 1, row },
        { col, row: row + 1 },
      ]) {
        const step = { first: { col, row }, second };
        if (!inside(second) || open(step.first) === open(second)) continue;
        assert.ok(blocked.has(stepKey(step)), `buraco na parede entre ${col},${row} e ${second.col},${second.row} em ${label}`);
      }
}

/** Impressão digital curta de um texto (FNV-1a de 32 bits). */
function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, "0");
}

/**
 * A masmorra antes da fase 2 (gravada em 2026-12-16; em 2026-12-26 só os objetos mudaram, no B-84: grilhão e
 * tapeçaria encostados do jeito certo, carga fora da parede): as peças comuns tiradas dela não podem mudar paredes, luzes,
 * objetos, terreno, piso nem arena. Mudou a receita de propósito? Grave de novo e diga no CHANGELOG.
 */
const DUNGEON_FINGERPRINTS: Record<string, string> = {
  "small 0,0 1": "ea70fbb7",
  "small 0,0 2": "222ba89a",
  "small 0,0 3": "75683d4a",
  "small 2,2 1": "dc7666b3",
  "small 2,2 2": "0446712b",
  "small 2,2 3": "a21889ae",
  "medium 0,0 1": "657000fd",
  "medium 0,0 2": "ca6ba2b6",
  "medium 0,0 3": "c365b956",
  "medium 2,2 1": "5ce8144e",
  "medium 2,2 2": "62f3b608",
  "medium 2,2 3": "1dd9fd54",
  "large 0,0 1": "f97b7f5b",
  "large 0,0 2": "0ce2b2a4",
  "large 0,0 3": "43528f1a",
  "large 2,2 1": "b63cc4e6",
  "large 2,2 2": "061a0630",
  "large 2,2 3": "7821fe11",
};

describe("gerador de cena: masmorra", () => {
  const cases = casesOf("dungeon");

  it("continua a mesma masmorra de antes das peças comuns", () => {
    for (const [key, expected] of Object.entries(DUNGEON_FINGERPRINTS)) {
      const [size, levelText, seedText] = key.split(" ");
      // A entrada veio depois: *Nenhuma* (0) é a masmorra de antes.
      const options = parseSceneGenOptions({ kind: "dungeon", size, levels: [...levelText.split(",").map(Number), 0], seed: Number(seedText) });
      assert.notEqual(typeof options, "string", key);
      if (typeof options === "string") continue;
      const scene = generateScene(options);
      const text = JSON.stringify({
        walls: scene.walls,
        torches: scene.torches,
        props: scene.props,
        terrain: scene.terrain,
        floors: scene.floors,
        arena: scene.arena,
      });
      assert.equal(fingerprint(text), expected, `masmorra mudou em ${key}`);
    }
  });

  it("os ajudantes do teste acham buraco na parede e respeitam parede diagonal", () => {
    const scene = generateScene({ kind: "dungeon", size: "small", levels: [1, 1, 0], seed: 1 });
    const solidIndex = scene.walls.findIndex((wall) => !wall.door);
    assert.throws(() => assertClosed({ ...scene, walls: scene.walls.filter((_, index) => index !== solidIndex) }, "sem uma parede"), /buraco/);
    // Um quadrado de 4 × 4 casas cortado na diagonal por uma parede de canto a canto: metade não se alcança.
    const walkable = new CellGrid(scene.cols, scene.rows);
    walkable.fillRect(0, 0, 4, 4);
    const cut = { ...scene, walkable, walls: [{ from: { col: 0, row: 4 }, to: { col: 4, row: 0 } }] };
    const reached = walkFrom(cut, { col: 0, row: 0 });
    assert.ok(reached.get(1, 1) && !reached.get(3, 3), "a diagonal não barrou o caminho");
  });

  it("o retrato do chão é laje onde se anda e rocha no resto", () => {
    for (const { size, levels, seed, scene } of cases)
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++)
          assert.equal(scene.ground.get(col, row), scene.walkable.get(col, row) ? "flagstone" : "rock", `${size} ${levels} ${seed} em ${col},${row}`);
  });

  it("mesma semente, mesmo mapa; outra semente, outras paredes", () => {
    const again = generateScene({ kind: "dungeon", size: "medium", levels: [1, 1, 1], seed: 3 });
    const same = cases.find((item) => item.size === "medium" && item.levels[0] === 1 && item.seed === 3);
    assert.equal(JSON.stringify(again), JSON.stringify(same?.scene));
    const other = generateScene({ kind: "dungeon", size: "medium", levels: [1, 1, 1], seed: 4 });
    assert.notDeepEqual(other.walls, again.walls);
  });

  it("a prévia é a cena criada sem a pintura do chão (leve para a janela)", () => {
    for (const item of cases) {
      const options = { kind: "dungeon" as const, size: item.size, levels: item.levels, seed: item.seed };
      const preview = generateScene(options, "preview");
      assert.deepEqual(preview.terrain, {});
      assert.deepEqual(preview.floors, {});
      const { terrain: _terrain, floors: _floors, relief: _relief, ...layout } = item.scene;
      const { terrain: _noTerrain, floors: _noFloors, relief: _noRelief, ...previewLayout } = preview;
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
        for (let col = scene.arena.col; col < scene.arena.col + scene.arena.side; col++)
          assert.ok(scene.walkable.get(col, row), `arena fora do chão em ${label}`);
    }
  });

  it("portas entre duas casas de chão; chão fechado por parede; nenhuma parede enterrada na rocha", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.ok(
        scene.walls.some((wall) => wall.door),
        `sem porta em ${label}`,
      );
      assertClosed(scene, label);
    }
  });

  it("dentro dos tetos e da moldura; terreno em tudo e piso no chão", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.ok(scene.walls.length <= 420, `paredes demais em ${label}`);
      assert.ok(Object.keys(scene.terrain).length <= 280, `terreno demais em ${label}`);
      for (const wall of scene.walls)
        for (const point of [wall.from, wall.to])
          assert.ok(point.col >= 0 && point.row >= 0 && point.col <= scene.cols && point.row <= scene.rows, `parede fora em ${label}`);
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          const weights = Object.values(terrainAt(scene.terrain, col + 0.5, row + 0.5)).reduce((total, value) => total + value, 0);
          assert.ok(weights > 0, `casa sem terreno em ${label}`);
          if (scene.walkable.get(col, row))
            assert.equal(
              floorAt(scene.floors, col * TERRAIN_FINE + TERRAIN_FINE / 2, row * TERRAIN_FINE + TERRAIN_FINE / 2).material,
              "flagstone",
              `chão sem piso em ${label}`,
            );
        }
    }
  });

  it("mais salas no nível alto", () => {
    for (const size of SCENE_SIZE_IDS) {
      const doorsAt = (level: Level) =>
        SEEDS.reduce(
          (total, seed) => total + generateScene({ kind: "dungeon", size, levels: [level, 1, 0], seed }).walls.filter((wall) => wall.door).length,
          0,
        );
      assert.ok(doorsAt(2) > doorsAt(0), `nível de salas sem efeito em ${size}`);
    }
  });
});

describe("gerador de cena: luz e enfeites da masmorra", () => {
  const cases = casesOf("dungeon");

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
      const propsAt = (level: Level) =>
        SEEDS.reduce((total, seed) => total + generateScene({ kind: "dungeon", size, levels: [1, level, 0], seed }).props.length, 0);
      assert.ok(propsAt(2) > propsAt(0), `nível de enfeites sem efeito em ${size}`);
    }
  });
});

describe("gerador de cena: entrada da masmorra", () => {
  const cases = casesOf("dungeon");
  /** Alguma casa de chão encostada na moldura? */
  const touchesFrame = (scene: GeneratedScene) => {
    for (let col = 0; col < scene.cols; col++) if (scene.walkable.get(col, 0) || scene.walkable.get(col, scene.rows - 1)) return true;
    for (let row = 0; row < scene.rows; row++) if (scene.walkable.get(0, row) || scene.walkable.get(scene.cols - 1, row)) return true;
    return false;
  };
  const entranceOf = (levels: Level[]) => levels[KIND_LEVELS.dungeon.indexOf("entrance")];

  it("nenhuma: sem escada e sem chão na moldura", () => {
    for (const { size, levels, seed, scene } of cases.filter((item) => entranceOf(item.levels) === 0)) {
      assert.equal(scene.stairs.length, 0, `${size} ${levels} ${seed}`);
      assert.ok(!touchesFrame(scene), `chão na moldura em ${size} ${levels} ${seed}`);
    }
  });

  it("por cima: uma escada caracol de pedra subindo, no chão, longe de parede, porta, objetos e da área de luta", () => {
    for (const { size, levels, seed, scene } of cases.filter((item) => entranceOf(item.levels) === 1)) {
      const label = `${size} ${levels} ${seed}`;
      assert.equal(scene.stairs.length, 1, `sem escada em ${label}`);
      const [stair] = scene.stairs;
      assert.deepEqual(parseStair(stair), stair, `escada inválida em ${label}`);
      assert.equal(stair.shape, "spiral");
      assert.equal(stair.exit, "up");
      assert.equal(stair.material, "stone");
      assert.ok(!touchesFrame(scene), `chão na moldura em ${label}`);
      const [center] = stair.points;
      const radius = stair.width / 2;
      assert.ok(scene.walkable.get(Math.floor(center.x), Math.floor(center.y)), `escada fora do chão em ${label}`);
      const walls = scene.walls.map((wall, index) => ({ ...wall, id: String(index), door: undefined }));
      assert.ok(!touchesWall(center, radius, walls), `escada na parede ou porta em ${label}`);
      const { arena } = scene;
      const nearArena =
        center.x > arena.col - radius &&
        center.x < arena.col + arena.side + radius &&
        center.y > arena.row - radius &&
        center.y < arena.row + arena.side + radius;
      assert.ok(!nearArena, `escada na área de luta em ${label}`);
      for (const prop of scene.props) {
        const room = radius + PROP_DEFAULTS[prop.kind].foot * prop.size;
        assert.ok((prop.col - center.x) ** 2 + (prop.row - center.y) ** 2 >= room * room, `${prop.kind} em cima da escada em ${label}`);
      }
      for (const torch of scene.torches)
        assert.ok((torch.col - center.x) ** 2 + (torch.row - center.y) ** 2 >= radius * radius, `arandela em cima da escada em ${label}`);
    }
  });

  it("pelo lado: um corredor que chega na moldura, sem escada", () => {
    for (const { size, levels, seed, scene } of cases.filter((item) => entranceOf(item.levels) === 2)) {
      const label = `${size} ${levels} ${seed}`;
      assert.equal(scene.stairs.length, 0, `escada em ${label}`);
      assert.ok(touchesFrame(scene), `sem saída na moldura em ${label}`);
    }
  });
});

describe("gerador de cena: contorno sem escada", () => {
  const isDiagonal = (wall: Pick<Wall, "from" | "to">) => wall.from.col !== wall.to.col && wall.from.row !== wall.to.row;

  it("um retângulo vira 4 lados retos e 4 cantos chanfrados, fechado", () => {
    const grid = new CellGrid(10, 10);
    grid.fillRect(2, 2, 4, 3);
    const walls = contourWalls(grid);
    assert.equal(walls.length, 8);
    assert.equal(walls.filter(isDiagonal).length, 4);
    const scene = { ...generateScene({ kind: "dungeon", size: "small", levels: [0, 0, 0], seed: 1 }), cols: 10, rows: 10, walkable: grid, walls };
    assertClosed(scene, "retângulo");
  });

  it("nada de parede na linha da moldura: o chão que encosta nela fica aberto", () => {
    const grid = new CellGrid(10, 10);
    grid.fillRect(0, 3, 4, 3);
    const walls = contourWalls(grid);
    for (const wall of walls) {
      for (const point of [wall.from, wall.to]) assert.ok(point.col >= 0 && point.row >= 0 && point.col <= 10 && point.row <= 10, "ponta fora da moldura");
      assert.ok(!(wall.from.col === 0 && wall.to.col === 0), "parede na moldura");
    }
    for (const wall of walls) assert.deepEqual(parseWall(wall), wall);
  });

  it("um degrau de escada vira uma diagonal só", () => {
    // Escada de 6 degraus: cada linha uma casa mais para a direita.
    const grid = new CellGrid(20, 20);
    for (let row = 2; row < 14; row++) grid.fillRect(2, row, 2 + row, 1);
    const longDiagonals = contourWalls(grid).filter((wall) => isDiagonal(wall) && (wall.to.col - wall.from.col) ** 2 + (wall.to.row - wall.from.row) ** 2 > 25);
    assert.ok(longDiagonals.length >= 1, "o degrau ficou em escada");
  });
});

describe("gerador de cena: caverna", () => {
  const cases = casesOf("cave");
  const caveLevels = (overrides: Partial<Record<"halls" | "water" | "clutter" | "entrance", Level>>): Level[] =>
    KIND_LEVELS.cave.map((key) => overrides[key as "halls" | "water" | "clutter" | "entrance"] ?? 1);

  it("mesma semente, mesma caverna; outra semente, outras paredes", () => {
    const options: SceneGenOptions = { kind: "cave", size: "medium", levels: caveLevels({}), seed: 3 };
    assert.equal(JSON.stringify(generateScene(options)), JSON.stringify(generateScene(options)));
    assert.notDeepEqual(generateScene({ ...options, seed: 4 }).walls, generateScene(options).walls);
  });

  it("a prévia é a cena criada sem a pintura do chão", () => {
    for (const item of cases.filter((_, index) => index % 3 === 0)) {
      const preview = generateScene({ kind: "cave", size: item.size, levels: item.levels, seed: item.seed }, "preview");
      const { terrain: _terrain, floors: _floors, relief: _relief, ...layout } = item.scene;
      const { terrain: _noTerrain, floors: _noFloors, relief: _noRelief, ...previewLayout } = preview;
      assert.equal(JSON.stringify(previewLayout), JSON.stringify(layout), `${item.size} ${item.levels} ${item.seed}`);
    }
  });

  it("tudo se alcança da área de luta, que é grande o bastante; fechada por paredes de rocha", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.equal(scene.wallStyle, "rock");
      assert.equal(scene.indoor, true);
      const reached = walkFrom(scene, { col: scene.arena.col, row: scene.arena.row });
      assert.equal(reached.count(), scene.walkable.count(), `casa sem caminho em ${label}`);
      assert.ok(scene.arena.side >= (size === "small" ? 6 : 8), `arena de ${scene.arena.side} em ${label}`);
      for (let row = scene.arena.row; row < scene.arena.row + scene.arena.side; row++)
        for (let col = scene.arena.col; col < scene.arena.col + scene.arena.side; col++)
          assert.ok(scene.walkable.get(col, row), `arena fora do chão em ${label}`);
      assertClosed(scene, label);
    }
  });

  it("sem escada: paredes diagonais, nenhuma curta demais, todas válidas e dentro dos tetos", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.ok(
        scene.walls.some((wall) => wall.from.col !== wall.to.col && wall.from.row !== wall.to.row),
        `sem diagonal em ${label}`,
      );
      assert.ok(scene.walls.length <= 420, `${scene.walls.length} paredes em ${label}`);
      assert.ok(Object.keys(scene.terrain).length <= 280, `terreno demais em ${label}`);
      for (const wall of scene.walls) {
        assert.deepEqual(parseWall(wall), wall, `parede em ${label}`);
        for (const point of [wall.from, wall.to])
          assert.ok(point.col >= 0 && point.row >= 0 && point.col <= scene.cols && point.row <= scene.rows, `parede fora em ${label}`);
      }
    }
  });

  it("o retrato do chão: pedra, pedra clara e poças no chão; rocha fora", () => {
    for (const { size, levels, seed, scene } of cases)
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          const kind = scene.ground.get(col, row);
          if (scene.walkable.get(col, row))
            assert.ok(kind === "stone" || kind === "stoneLight" || kind === "waterShallow", `${kind} no chão em ${size} ${levels} ${seed}`);
          else assert.equal(kind, "rock", `${size} ${levels} ${seed} em ${col},${row}`);
        }
  });

  it("a pintura do chão para nas paredes: nada de pedra ou água do lado de fora das diagonais", () => {
    const FINE = 4;
    const floorTerrains = ["stone", "stoneLight", "water"] as const;
    // Amostra: média e grande, cada uma com dois níveis (o teste passa por cada ponto fino perto de parede).
    for (const { size, levels, seed, scene } of cases.filter((item) => item.size !== "small" && item.seed === SEEDS[0] && item.levels[0] !== 1)) {
      const label = `${size} ${levels} ${seed}`;
      // Paredes de cada casa (pela caixa, com folga), para não testar todas em cada ponto.
      const nearWalls = Array.from({ length: scene.cols * scene.rows }, (): Wall[] => []);
      scene.walls.forEach((wall, index) => {
        for (let row = Math.floor(Math.min(wall.from.row, wall.to.row)) - 2; row <= Math.max(wall.from.row, wall.to.row) + 1; row++)
          for (let col = Math.floor(Math.min(wall.from.col, wall.to.col)) - 2; col <= Math.max(wall.from.col, wall.to.col) + 1; col++)
            if (col >= 0 && row >= 0 && col < scene.cols && row < scene.rows) nearWalls[row * scene.cols + col].push({ ...wall, id: String(index) });
      });
      // De quais centros de casa (chão ou rocha, até uma casa de distância) o ponto se alcança em linha reta sem tocar parede.
      const reachedFrom = (x: number, y: number) => {
        const col = Math.min(scene.cols - 1, Math.floor(x));
        const row = Math.min(scene.rows - 1, Math.floor(y));
        const walls = nearWalls[row * scene.cols + col];
        let floor = false;
        let rock = false;
        for (let centerRow = row - 1; centerRow <= row + 1; centerRow++)
          for (let centerCol = col - 1; centerCol <= col + 1; centerCol++) {
            if (centerCol < 0 || centerRow < 0 || centerCol >= scene.cols || centerRow >= scene.rows) continue;
            const center = { x: centerCol + 0.5, y: centerRow + 0.5 };
            if (walls.some((wall) => segmentsMeet(center, { x, y }, { x: wall.from.col, y: wall.from.row }, { x: wall.to.col, y: wall.to.row }))) continue;
            if (scene.walkable.get(centerCol, centerRow)) floor = true;
            else rock = true;
          }
        return { floor, rock };
      };
      let wrongFloor = 0;
      let wrongRock = 0;
      for (let fineRow = 0; fineRow <= scene.rows * FINE; fineRow++)
        for (let fineCol = 0; fineCol <= scene.cols * FINE; fineCol++) {
          const x = fineCol / FINE;
          const y = fineRow / FINE;
          // Longe de parede (a casa e as 8 vizinhas do mesmo tipo), a pintura por casa já está certa.
          const col = Math.min(scene.cols - 1, Math.floor(x));
          const row = Math.min(scene.rows - 1, Math.floor(y));
          let mixed = false;
          for (let around = 0; around < 9 && !mixed; around++) {
            const aroundCol = Math.min(scene.cols - 1, Math.max(0, col - 1 + (around % 3)));
            const aroundRow = Math.min(scene.rows - 1, Math.max(0, row - 1 + Math.floor(around / 3)));
            mixed = scene.walkable.get(aroundCol, aroundRow) !== scene.walkable.get(col, row);
          }
          if (!mixed) continue;
          const weights = terrainAt(scene.terrain, x, y);
          const floorWeight = floorTerrains.reduce((total, id) => total + (weights[id] ?? 0), 0);
          const { floor, rock } = reachedFrom(x, y);
          if (floorWeight >= 128 && !floor && rock) wrongFloor++;
          if ((weights.dirtDark ?? 0) >= 128 && floor && !rock) wrongRock++;
        }
      assert.equal(wrongFloor, 0, `${wrongFloor} pontos de chão fora das paredes em ${label}`);
      assert.equal(wrongRock, 0, `${wrongRock} pontos de terra dentro das paredes em ${label}`);
    }
  });

  it("pintura macia: o meio de cada casa é o chão do retrato, as divisas se misturam, a moldura fica cheia", () => {
    const FINE = 4;
    for (const { size, levels, seed, scene } of cases.filter((item) => item.seed <= SEEDS[1])) {
      const label = `${size} ${levels} ${seed}`;
      let blended = 0;
      for (let fineRow = 0; fineRow <= scene.rows * FINE; fineRow++)
        for (let fineCol = 0; fineCol <= scene.cols * FINE; fineCol++) {
          const weights = terrainAt(scene.terrain, fineCol / FINE, fineRow / FINE);
          const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
          assert.ok(total >= 250, `ponto ${fineCol},${fineRow} sem terreno (${total}) em ${label}`);
          const floorKinds = (["stone", "stoneLight", "water"] as const).filter((id) => (weights[id] ?? 0) >= 32);
          if (floorKinds.length >= 2) blended++;
        }
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          if (!scene.walkable.get(col, row)) continue;
          // Água a partir da metade (é onde o motor desenha a superfície); no seco, a pedra do retrato vence a outra.
          const weights = terrainAt(scene.terrain, col + 0.5, row + 0.5);
          const kind = scene.ground.get(col, row);
          const at = `casa ${col},${row} (${kind}) em ${label}`;
          assert.equal((weights.water ?? 0) >= 128, kind === "waterShallow", `água ${weights.water ?? 0} na ${at}`);
          if (kind === "stone") assert.ok((weights.stone ?? 0) > (weights.stoneLight ?? 0), `pedra clara vence na ${at}`);
          if (kind === "stoneLight") assert.ok((weights.stoneLight ?? 0) > (weights.stone ?? 0), `pedra vence na ${at}`);
        }
      assert.ok(blended > 0, `nenhuma divisa misturada em ${label}`);
    }
  });

  it("relevo em volta: a rocha sobe atrás das paredes, o chão da caverna fica plano", () => {
    const FINE = 4;
    for (const { size, levels, seed, scene } of cases.filter((item) => item.seed === SEEDS[0])) {
      const label = `${size} ${levels} ${seed}`;
      for (const [key, text] of Object.entries(scene.relief)) {
        const bytes = decodeLayer(text);
        assert.ok(bytes && bytes.every(validReliefByte), `pedaço ${key} inválido em ${label}`);
      }
      let raised = 0;
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          // Miolo da casa (sem as bordas): o ponto do meio e os 8 em volta, a 1/4 de casa.
          for (let stepRow = 1; stepRow <= 3; stepRow++)
            for (let stepCol = 1; stepCol <= 3; stepCol++) {
              const point = reliefAt(scene.relief, col * FINE + stepCol, row * FINE + stepRow);
              assert.equal(point.soft, false, `relevo suave em ${label}`);
              if (scene.walkable.get(col, row)) assert.equal(point.level, 0, `chão da caverna fora do nível em ${col},${row} em ${label}`);
            }
          let nearFloor = false;
          for (let aroundRow = row - 2; aroundRow <= row + 2 && !nearFloor; aroundRow++)
            for (let aroundCol = col - 2; aroundCol <= col + 2 && !nearFloor; aroundCol++) nearFloor = scene.walkable.get(aroundCol, aroundRow);
          if (nearFloor) continue;
          const level = reliefAt(scene.relief, col * FINE + 2, row * FINE + 2).level;
          assert.ok(level >= 1, `rocha a ${col},${row} sem relevo em ${label}`);
          if (level >= 2) raised++;
        }
      if (size !== "small") assert.ok(raised > 0, `nenhum patamar acima de 1 em ${label}`);
    }
    const preview = generateScene({ kind: "cave", size: "medium", levels: caveLevels({}), seed: 1 }, "preview");
    assert.deepEqual(preview.relief, {});
    assert.deepEqual(generateScene({ kind: "dungeon", size: "medium", levels: [1, 1, 1], seed: 1 }).relief, {});
  });

  it("luz: fogueira na área de luta, tochas fincadas no chão seco, até 40, nenhuma casa a mais de 9 passos de luz", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.ok(scene.torches.length >= 1 && scene.torches.length <= 40, `${scene.torches.length} tochas em ${label}`);
      const walls = scene.walls.map((wall, index) => ({ ...wall, id: String(index) }));
      const { arena } = scene;
      assert.ok(
        scene.torches.some(
          (torch) =>
            torch.style === "campfire" &&
            torch.col >= arena.col &&
            torch.col <= arena.col + arena.side &&
            torch.row >= arena.row &&
            torch.row <= arena.row + arena.side,
        ),
        `sem fogueira na área de luta em ${label}`,
      );
      if (levels[0] >= 1) assert.ok(scene.torches.filter((torch) => torch.style === "campfire").length >= 2, `sem a segunda fogueira em ${label}`);
      for (const torch of scene.torches) {
        assert.deepEqual(parseMapTorch(torch), torch, `tocha em ${label}`);
        assert.ok(torch.style === "campfire" || torch.style === "stick", `${torch.style} em ${label}`);
        const col = Math.floor(torch.col);
        const row = Math.floor(torch.row);
        assert.ok(scene.walkable.get(col, row) && scene.ground.get(col, row) !== "waterShallow", `tocha fora do chão seco em ${label}`);
        assert.ok(!touchesWall({ x: torch.col, y: torch.row }, WALL_CLEARANCE.torch, walls), `tocha na parede em ${label}`);
      }
      // Passos (4 vizinhos, pelo chão) de cada casa até a luz mais perto.
      const distances = new Int32Array(scene.cols * scene.rows).fill(-1);
      const queue = scene.torches.map((torch) => ({ col: Math.floor(torch.col), row: Math.floor(torch.row) }));
      for (const cell of queue) distances[cell.row * scene.cols + cell.col] = 0;
      for (let head = 0; head < queue.length; head++) {
        const cell = queue[head];
        for (const [stepCol, stepRow] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const next = { col: cell.col + stepCol, row: cell.row + stepRow };
          if (!scene.walkable.get(next.col, next.row) || distances[next.row * scene.cols + next.col] >= 0) continue;
          distances[next.row * scene.cols + next.col] = distances[cell.row * scene.cols + cell.col] + 1;
          queue.push(next);
        }
      }
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          if (!scene.walkable.get(col, row)) continue;
          const steps = distances[row * scene.cols + col];
          assert.ok(steps >= 0 && steps <= 9, `casa ${col},${row} a ${steps} passos da luz em ${label}`);
        }
    }
  });

  it("enfeites: no chão seco, longe das paredes, da luz, da escada e uns dos outros; nada tapa a área de luta", () => {
    const CAVE_CLUTTER = new Set(["boulder", "stones", "mushrooms", "bones", "skeleton", "rubble", "campfireOut"]);
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.ok(scene.props.length <= 560, `objetos demais em ${label}`);
      const walls = scene.walls.map((wall, index) => ({ ...wall, id: String(index) }));
      const { arena } = scene;
      for (const prop of scene.props) {
        assert.deepEqual(parseProp(prop), prop, `objeto em ${label}`);
        assert.ok(CAVE_CLUTTER.has(prop.kind), `${prop.kind} na caverna em ${label}`);
        const col = Math.floor(prop.col);
        const row = Math.floor(prop.row);
        assert.ok(scene.walkable.get(col, row) && scene.ground.get(col, row) !== "waterShallow", `${prop.kind} fora do chão seco em ${label}`);
        assert.ok(!touchesWall({ x: prop.col, y: prop.row }, propClearance(prop.kind, prop.size), walls), `${prop.kind} na parede em ${label}`);
        const inArena = prop.col >= arena.col && prop.col <= arena.col + arena.side && prop.row >= arena.row && prop.row <= arena.row + arena.side;
        assert.ok(!(prop.blocks && inArena), `${prop.kind} tapa a área de luta em ${label}`);
        const foot = PROP_DEFAULTS[prop.kind].foot * prop.size;
        for (const torch of scene.torches)
          assert.ok(Math.hypot(torch.col - prop.col, torch.row - prop.row) >= foot + 0.3, `${prop.kind} em cima da luz em ${label}`);
        for (const stair of scene.stairs)
          for (const point of stair.points)
            assert.ok(Math.hypot(point.x - prop.col, point.y - prop.row) >= foot + stair.width / 2, `${prop.kind} na escada em ${label}`);
      }
      for (let first = 0; first < scene.props.length; first++)
        for (let second = first + 1; second < scene.props.length; second++) {
          const one = scene.props[first];
          const other = scene.props[second];
          const room = PROP_DEFAULTS[one.kind].foot * one.size + PROP_DEFAULTS[other.kind].foot * other.size;
          assert.ok(Math.hypot(one.col - other.col, one.row - other.row) >= room, `${one.kind} encavalado com ${other.kind} em ${label}`);
        }
    }
    for (const size of SCENE_SIZE_IDS) {
      const propsAt = (level: Level) =>
        SEEDS.reduce((total, seed) => total + generateScene({ kind: "cave", size, levels: caveLevels({ clutter: level }), seed }).props.length, 0);
      assert.ok(propsAt(2) > propsAt(0) && propsAt(0) > 0, `nível de enfeites sem efeito em ${size}`);
    }
  });

  it("mais água no nível alto de Água; mais chão no nível alto de Salões", () => {
    for (const size of SCENE_SIZE_IDS) {
      const sum = (levels: Level[], measure: (scene: GeneratedScene) => number) =>
        SEEDS.reduce((total, seed) => total + measure(generateScene({ kind: "cave", size, levels, seed })), 0);
      const water = (scene: GeneratedScene) => scene.ground.count("waterShallow");
      assert.ok(sum(caveLevels({ water: 2 }), water) > sum(caveLevels({ water: 0 }), water), `água sem efeito em ${size}`);
      const floor = (scene: GeneratedScene) => scene.walkable.count();
      assert.ok(sum(caveLevels({ halls: 2 }), floor) > sum(caveLevels({ halls: 0 }), floor), `salões sem efeito em ${size}`);
    }
  });

  it("entrada: escada de mão por cima, boca na moldura pelo lado, nada com Nenhuma", () => {
    const touchesFrame = (scene: GeneratedScene) => {
      for (let col = 0; col < scene.cols; col++) if (scene.walkable.get(col, 0) || scene.walkable.get(col, scene.rows - 1)) return true;
      for (let row = 0; row < scene.rows; row++) if (scene.walkable.get(0, row) || scene.walkable.get(scene.cols - 1, row)) return true;
      return false;
    };
    for (const size of SCENE_SIZE_IDS)
      for (const seed of SEEDS) {
        const label = `${size} ${seed}`;
        const none = generateScene({ kind: "cave", size, levels: caveLevels({ entrance: 0 }), seed });
        assert.equal(none.stairs.length, 0, `escada sem entrada em ${label}`);
        assert.ok(!touchesFrame(none), `chão na moldura sem entrada em ${label}`);
        const above = generateScene({ kind: "cave", size, levels: caveLevels({ entrance: 1 }), seed });
        assert.equal(above.stairs.length, 1, `sem escada em ${label}`);
        const [ladder] = above.stairs;
        assert.deepEqual(parseStair(ladder), ladder, `escada inválida em ${label}`);
        assert.equal(ladder.shape, "ladder");
        assert.equal(ladder.exit, "up");
        for (const point of ladder.points) assert.ok(above.walkable.get(Math.floor(point.x), Math.floor(point.y)), `escada fora do chão em ${label}`);
        const walls = above.walls.map((wall, index) => ({ ...wall, id: String(index) }));
        const [foot, top] = ladder.points;
        assert.ok(
          !walls.some((wall) => segmentsMeet(foot, top, { x: wall.from.col, y: wall.from.row }, { x: wall.to.col, y: wall.to.row })),
          `escada cruza parede em ${label}`,
        );
        assert.ok(!touchesFrame(above), `chão na moldura por cima em ${label}`);
        const side = generateScene({ kind: "cave", size, levels: caveLevels({ entrance: 2 }), seed });
        assert.equal(side.stairs.length, 0, `escada pelo lado em ${label}`);
        assert.ok(touchesFrame(side), `sem boca em ${label}`);
      }
  });
});

describe("gerador de cena: taverna", () => {
  const cases = casesOf("tavern");
  const tavernLevels = (overrides: Partial<Record<"chambers" | "furniture" | "mess", Level>>): Level[] =>
    KIND_LEVELS.tavern.map((key) => overrides[key as "chambers" | "furniture" | "mess"] ?? 1);
  const placesOf = (scene: GeneratedScene) => scene.places ?? [];

  it("mesma semente, mesma taverna; outra semente, outras paredes", () => {
    const options: SceneGenOptions = { kind: "tavern", size: "medium", levels: tavernLevels({}), seed: 3 };
    assert.equal(JSON.stringify(generateScene(options)), JSON.stringify(generateScene(options)));
    assert.notDeepEqual(generateScene({ ...options, seed: 4 }).walls, generateScene(options).walls);
  });

  it("tudo se alcança da área de luta pelas portas; a área é grande e sem nada que tape a visão", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.equal(scene.wallStyle, "wood");
      const reached = walkFrom(scene, { col: scene.arena.col, row: scene.arena.row });
      assert.equal(reached.count(), scene.walkable.count(), `casa sem caminho em ${label}`);
      assert.ok(scene.arena.side >= (size === "small" ? 6 : 8), `arena de ${scene.arena.side} em ${label}`);
      for (let row = scene.arena.row; row < scene.arena.row + scene.arena.side; row++)
        for (let col = scene.arena.col; col < scene.arena.col + scene.arena.side; col++)
          assert.equal(scene.ground.get(col, row), "plank", `arena fora do salão em ${label}`);
      const inArena = (col: number, row: number) =>
        col >= scene.arena.col && col <= scene.arena.col + scene.arena.side && row >= scene.arena.row && row <= scene.arena.row + scene.arena.side;
      for (const prop of scene.props) assert.ok(!prop.blocks || !inArena(prop.col, prop.row), `${prop.kind} tapando a área de luta em ${label}`);
      for (const place of placesOf(scene)) assert.ok(place.role !== "table" || !inArena(place.col, place.row), `mesa na área de luta em ${label}`);
    }
  });

  it("lugares: balcão, lareira e ao menos quatro assentos, cada um junto de uma mesa", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      const places = placesOf(scene);
      const count = (role: string) => places.filter((place) => place.role === role).length;
      assert.ok(count("counter") >= 1, `sem balcão em ${label}`);
      assert.ok(count("fireplace") >= 1, `sem lareira em ${label}`);
      // cada banco da mesa comprida conta como dois lugares
      assert.ok(count("seat") + 2 * count("bench") >= 4, `${count("seat")} assentos e ${count("bench")} bancos em ${label}`);
      const tables = places.filter((place) => place.role === "table");
      for (const seat of places.filter((place) => place.role === "seat"))
        assert.ok(
          tables.some((table) => (table.col - seat.col) * (table.col - seat.col) + (table.row - seat.row) * (table.row - seat.row) < 1.5 * 1.5),
          `assento longe de mesa em ${label}`,
        );
      const counter = places.find((place) => place.role === "counter");
      assert.ok(counter?.length !== undefined && counter.length >= 3 && counter.length <= 6, `balcão de ${counter?.length} em ${label}`);
      for (const place of places) {
        assert.ok(scene.walkable.get(Math.floor(place.col), Math.floor(place.row)), `${place.role} fora do chão em ${label}`);
        assert.ok(Number.isInteger(place.rotation) && place.rotation >= 0 && place.rotation < 360, `giro ${place.rotation} em ${label}`);
      }
    }
  });

  it("fechada por paredes de madeira, dentro dos tetos; a porta da frente dá no quintal, que chega na moldura", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assertClosed(scene, label);
      assert.ok(scene.walls.length <= 420, `${scene.walls.length} paredes em ${label}`);
      assert.ok(scene.props.length <= 560, `${scene.props.length} objetos em ${label}`);
      for (const wall of scene.walls) {
        assert.deepEqual(parseWall(wall), wall, `parede em ${label}`);
        for (const point of [wall.from, wall.to])
          assert.ok(point.col >= 0 && point.row >= 0 && point.col <= scene.cols && point.row <= scene.rows, `parede fora em ${label}`);
      }
      for (const prop of scene.props) assert.deepEqual(parseProp(prop), prop, `objeto em ${label}`);
      for (const torch of scene.torches) assert.deepEqual(parseMapTorch(torch), torch, `tocha em ${label}`);
      // A porta da frente: de um lado o salão (sem passar outra porta até a área de luta), do outro o quintal ou a
      // varanda que dá nele (B-48).
      const { perWall } = wallSteps(scene);
      const hall = walkFrom(scene, { col: scene.arena.col, row: scene.arena.row }, { doorsBlock: true });
      const outside = yardReach(scene);
      const frontDoor = scene.walls.some(
        (wall, index) =>
          wall.door &&
          perWall[index].some(
            (step) =>
              (hall.get(step.first.col, step.first.row) && outside.get(step.second.col, step.second.row)) ||
              (hall.get(step.second.col, step.second.row) && outside.get(step.first.col, step.first.row)),
          ),
      );
      assert.ok(frontDoor, `sem porta da frente em ${label}`);
      let yardOnFrame = false;
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          const onFrame = col === 0 || row === 0 || col === scene.cols - 1 || row === scene.rows - 1;
          if (onFrame && scene.ground.get(col, row) === "packedEarth") yardOnFrame = true;
          const kind = scene.ground.get(col, row);
          assert.equal(scene.walkable.get(col, row), kind !== "rock", `andável errado em ${col},${row} em ${label}`);
          assert.ok(["plank", "carpet", "packedEarth", "grass", "grassDry", "dirt"].includes(kind), `${kind} na taverna em ${label}`);
        }
      assert.ok(yardOnFrame, `quintal sem chegar na moldura em ${label}`);
    }
  });

  it("mais cômodos, mais portas; mais mobília, mais mesas", () => {
    for (const size of SCENE_SIZE_IDS)
      for (const seed of SEEDS) {
        const doors = (chambers: Level) =>
          generateScene({ kind: "tavern", size, levels: tavernLevels({ chambers }), seed }).walls.filter((wall) => wall.door).length;
        assert.ok(doors(2) > doors(0), `portas em ${size} ${seed}`);
        const tables = (furniture: Level) =>
          placesOf(generateScene({ kind: "tavern", size, levels: tavernLevels({ furniture }), seed })).filter(
            (place) => place.role === "table" || place.role === "longTable",
          ).length;
        assert.ok(tables(2) > tables(0), `mesas em ${size} ${seed}`);
      }
  });

  it("prédio por blocos num pátio (B-48): do tamanho do mapa, salão com teto, contorno variado, varandas", () => {
    /** Casas do salão, no máximo, por tamanho (o salão não cresce com o mapa: sobra para cômodos e pátio). */
    const HALL_MAX: Record<SceneSize, number> = { small: 210, medium: 330, large: 420 };
    let porches = 0;
    for (const size of SCENE_SIZE_IDS) {
      const ofSize = cases.filter((item) => item.size === size);
      const outlines = new Set<string>();
      let shaped = 0;
      for (const { levels, seed, scene } of ofSize) {
        const label = `${size} ${levels} ${seed}`;
        // O prédio: tábua e tapete que não se alcançam do pátio sem passar porta (a varanda fica de fora).
        const outside = yardReach(scene);
        const cells: string[] = [];
        let [left, top, right, bottom] = [scene.cols, scene.rows, -1, -1];
        let porch = false;
        let patio = 0;
        for (let row = 0; row < scene.rows; row++)
          for (let col = 0; col < scene.cols; col++) {
            const kind = scene.ground.get(col, row);
            if (kind !== "plank" && kind !== "carpet") {
              patio++;
              continue;
            }
            if (outside.get(col, row)) {
              porch = true;
              continue;
            }
            cells.push(`${col},${row}`);
            [left, top, right, bottom] = [Math.min(left, col), Math.min(top, row), Math.max(right, col), Math.max(bottom, row)];
          }
        const box = (right - left + 1) * (bottom - top + 1);
        const map = scene.cols * scene.rows;
        assert.ok(box >= map * 0.22 && box <= map * 0.8, `prédio de ${box} casas num mapa de ${map} em ${label}`);
        assert.ok(patio >= map * 0.25, `pátio de ${patio} casas em ${label}`);
        const hall = walkFrom(scene, { col: scene.arena.col, row: scene.arena.row }, { doorsBlock: true });
        assert.ok(hall.count() <= HALL_MAX[size], `salão de ${hall.count()} casas em ${label}`);
        if (cells.length < box) shaped++;
        if (porch) porches++;
        outlines.add(fingerprint(cells.join(";")));
      }
      assert.ok(shaped >= ofSize.length / 2, `${shaped} de ${ofSize.length} com forma em ${size}`);
      assert.ok(outlines.size >= ofSize.length * 0.6, `${outlines.size} contornos em ${size}`);
    }
    assert.ok(porches >= 4, `${porches} varandas`);
  });

  it("janelas e luz de fora (B-47): cena aberta; janelas só na parede do prédio com o pátio, no meio de trecho reto e longe de porta; o telhado cobre o prédio e não o pátio", () => {
    const insidePolygon = (x: number, y: number, polygon: number[]) => {
      let inside = false;
      for (let index = 0, previous = polygon.length - 2; index < polygon.length; previous = index, index += 2) {
        const [x1, y1, x2, y2] = [polygon[index], polygon[index + 1], polygon[previous], polygon[previous + 1]];
        if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside;
      }
      return inside;
    };
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.equal(scene.indoor, false, `cena fechada em ${label}`);
      const isIndoors = (col: number, row: number) => {
        if (col < 0 || row < 0 || col >= scene.cols || row >= scene.rows) return false;
        const kind = scene.ground.get(col, row);
        return kind === "plank" || kind === "carpet";
      };
      const windows = scene.walls.filter((wall) => wall.window);
      assert.ok(windows.length >= (size === "small" ? 2 : 4), `${windows.length} janelas em ${label}`);
      for (const window of windows) {
        const horizontal = window.from.row === window.to.row;
        assert.equal(Math.abs(window.to.col - window.from.col) + Math.abs(window.to.row - window.from.row), 1, `janela de mais de uma casa em ${label}`);
        const low = { col: Math.min(window.from.col, window.to.col), row: Math.min(window.from.row, window.to.row) };
        const [before, after] = horizontal
          ? [
              { col: low.col, row: low.row - 1 },
              { col: low.col, row: low.row },
            ]
          : [
              { col: low.col - 1, row: low.row },
              { col: low.col, row: low.row },
            ];
        // Um lado no prédio, o outro no pátio (não na varanda, que também é de tábua).
        assert.notEqual(
          isIndoors(before.col, before.row),
          isIndoors(after.col, after.row),
          `janela fora da parede de fora em ${label} (${low.col},${low.row})`,
        );
        // Nas duas pontas, a parede segue reta e lisa: nem canto, nem parede de dentro encontrando, nem porta.
        for (const end of [window.from, window.to]) {
          const touching = scene.walls.filter(
            (wall) => wall !== window && [wall.from, wall.to].some((point) => point.col === end.col && point.row === end.row),
          );
          assert.ok(touching.length > 0, `janela solta em ${label}`);
          for (const wall of touching) {
            assert.equal(wall.from.row === wall.to.row, horizontal, `janela no canto em ${label} (${end.col},${end.row})`);
            assert.ok(!wall.door && !wall.window, `janela encostada em porta ou janela em ${label}`);
          }
        }
      }
      // O telhado invisível (cômodos fechados) cobre a área de luta e deixa o pátio de fora.
      const rooms = wallRooms(
        scene.walls.map((wall, index): Wall => ({ ...wall, id: `w${index}` })),
        scene.wallStyle,
      );
      const covered = (x: number, y: number) => rooms.some((room) => insidePolygon(x, y, room));
      const arenaMiddle = scene.arena.side / 2;
      assert.ok(covered(scene.arena.col + arenaMiddle, scene.arena.row + arenaMiddle), `salão sem telhado em ${label}`);
      for (let row = 0; row < scene.rows; row += 3)
        for (let col = 0; col < scene.cols; col += 3)
          if (scene.ground.get(col, row) === "packedEarth") assert.ok(!covered(col + 0.5, row + 0.5), `pátio com telhado em ${label} (${col},${row})`);
    }
  });

  it("com muitos cômodos, os quartos ficam dos dois lados do salão ou atrás e do lado, não num canto só (B-48)", () => {
    for (const { size, levels, seed, scene } of cases.filter((item) => item.levels[0] === 2 && item.size !== "small")) {
      const label = `${size} ${levels} ${seed}`;
      const hall = walkFrom(scene, { col: scene.arena.col, row: scene.arena.row }, { doorsBlock: true });
      const outside = yardReach(scene);
      let [hallLeft, hallTop, hallRight, hallBottom] = [scene.cols, scene.rows, -1, -1];
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++)
          if (hall.get(col, row))
            [hallLeft, hallTop, hallRight, hallBottom] = [Math.min(hallLeft, col), Math.min(hallTop, row), Math.max(hallRight, col), Math.max(hallBottom, row)];
      const sides = new Set<string>();
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          const kind = scene.ground.get(col, row);
          if ((kind !== "plank" && kind !== "carpet") || hall.get(col, row) || outside.get(col, row)) continue;
          if (col < hallLeft) sides.add("left");
          else if (col > hallRight) sides.add("right");
          else if (row < hallTop) sides.add("back");
          else if (row > hallBottom) sides.add("front");
        }
      assert.ok(sides.size >= 2, `cômodos só em ${[...sides]} em ${label}`);
    }
  });

  it("a prévia é a cena criada sem a pintura do chão", () => {
    for (const item of cases.filter((_, index) => index % 3 === 0)) {
      const preview = generateScene({ kind: "tavern", size: item.size, levels: item.levels, seed: item.seed }, "preview");
      assert.deepEqual(preview.terrain, {});
      assert.deepEqual(preview.floors, {});
      const { terrain: _terrain, floors: _floors, relief: _relief, ...layout } = item.scene;
      const { terrain: _noTerrain, floors: _noFloors, relief: _noRelief, ...previewLayout } = preview;
      assert.equal(JSON.stringify(previewLayout), JSON.stringify(layout), `${item.size} ${item.levels} ${item.seed}`);
    }
  });

  it("terreno em toda a moldura; tábua e tapete no prédio, terra batida no quintal", () => {
    for (const { size, levels, seed, scene } of cases.filter((_, index) => index % 2 === 0)) {
      const label = `${size} ${levels} ${seed}`;
      assert.ok(Object.keys(scene.terrain).length <= 280, `terreno demais em ${label}`);
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          const weights = terrainAt(scene.terrain, col + 0.5, row + 0.5);
          assert.ok(Object.values(weights).reduce((total, value) => total + value, 0) > 0, `casa sem terreno em ${label}`);
          const kind = scene.ground.get(col, row);
          const floor = floorAt(scene.floors, col * TERRAIN_FINE + TERRAIN_FINE / 2, row * TERRAIN_FINE + TERRAIN_FINE / 2);
          if (kind === "plank" || kind === "carpet") assert.equal(floor.material, kind, `piso errado em ${col},${row} em ${label}`);
          else assert.equal(floor.material, null, `piso fora do prédio em ${col},${row} em ${label}`);
          if (kind === "packedEarth") assert.ok((weights.packedEarth ?? 0) > 0.5, `quintal sem terra batida em ${label}`);
        }
    }
  });

  it("luz: lareira de pedra com arandela do lado, até 40, no chão, arandela presa e o resto fora da parede; nenhuma casa de dentro longe do miolo de uma luz (sem passar parede nem porta)", () => {
    const TAVERN_LIGHTS = new Set(["brazier", "candles", "candelabra", "oilLamp", "lantern", "sconce"]);
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.ok(scene.torches.length >= 1 && scene.torches.length <= 40, `${scene.torches.length} luzes em ${label}`);
      const walls = scene.walls.map((wall, index) => ({ ...wall, id: String(index) }));
      const fireplaces = placesOf(scene).filter((place) => place.role === "fireplace");
      for (const fireplace of fireplaces) {
        assert.ok(
          scene.props.some((prop) => prop.kind === "fireplace" && Math.hypot(prop.col - fireplace.col, prop.row - fireplace.row) < 0.05),
          `lugar da lareira sem lareira em ${label}`,
        );
        assert.ok(
          scene.torches.some((torch) => torch.style === "sconce" && Math.hypot(torch.col - fireplace.col, torch.row - fireplace.row) < 1.6),
          `lareira sem arandela do lado em ${label}`,
        );
      }
      for (const torch of scene.torches) {
        assert.ok(TAVERN_LIGHTS.has(torch.style), `${torch.style} na taverna em ${label}`);
        assert.ok(scene.walkable.get(Math.floor(torch.col), Math.floor(torch.row)), `luz fora do chão em ${label}`);
        if (torch.style === "sconce") assert.ok(sconceHasWall({ x: torch.col, y: torch.row }, walls), `arandela sem parede em ${label}`);
        else assert.ok(!touchesWall({ x: torch.col, y: torch.row }, WALL_CLEARANCE.torch, walls), `luz na parede em ${label}`);
      }
      // Pedaços fechados (salão, cada cômodo, quintal): parede e porta fechada barram a luz.
      const { blocked, doors } = wallSteps(scene);
      for (const door of doors) blocked.add(stepKey(door));
      const areas = new Int32Array(scene.cols * scene.rows).fill(-1);
      let area = 0;
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          if (!scene.walkable.get(col, row) || areas[row * scene.cols + col] >= 0) continue;
          areas[row * scene.cols + col] = area;
          const queue = [{ col, row }];
          for (let head = 0; head < queue.length; head++) {
            const cell = queue[head];
            const neighbors: Step[] = [
              { first: cell, second: { col: cell.col + 1, row: cell.row } },
              { first: { col: cell.col - 1, row: cell.row }, second: cell },
              { first: cell, second: { col: cell.col, row: cell.row + 1 } },
              { first: { col: cell.col, row: cell.row - 1 }, second: cell },
            ];
            for (const step of neighbors) {
              const next = step.first === cell ? step.second : step.first;
              if (!scene.walkable.get(next.col, next.row) || areas[next.row * scene.cols + next.col] >= 0 || blocked.has(stepKey(step))) continue;
              areas[next.row * scene.cols + next.col] = area;
              queue.push(next);
            }
          }
          area++;
        }
      // Toda casa de tábua ou tapete (o prédio e a varanda) perto do miolo (em linha reta) de uma luz do mesmo pedaço
      // (B-48): no fim do alcance a luz já é quase escuro. O pátio segue o relógio (B-47).
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          const kind = scene.ground.get(col, row);
          if (kind !== "plank" && kind !== "carpet") continue;
          const sameArea = scene.torches.filter((torch) => areas[Math.floor(torch.row) * scene.cols + Math.floor(torch.col)] === areas[row * scene.cols + col]);
          const lit = sameArea.some(
            (torch) => Math.hypot(torch.col - col - 0.5, torch.row - row - 0.5) <= (TAVERN_LIGHT_REACH[torch.style] ?? 0) * TAVERN_LIGHT_COVER + 1e-9,
          );
          assert.ok(lit, `casa ${col},${row} no escuro em ${label}`);
        }
    }
  });

  it("objetos: no chão, fora de parede e porta, sem encavalar nem tapar a área de luta; luz só em cima da mesa", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      const walls = scene.walls.map((wall, index) => ({ ...wall, id: String(index) }));
      const doors = walls.filter((wall) => wall.door).map(({ door: _door, ...wall }) => wall);
      for (const prop of scene.props) {
        assert.ok(scene.walkable.get(Math.floor(prop.col), Math.floor(prop.row)), `${prop.kind} fora do chão em ${label}`);
        assert.ok(!touchesWall({ x: prop.col, y: prop.row }, propClearance(prop.kind, prop.size), walls), `${prop.kind} na parede em ${label}`);
        assert.ok(!touchesWall({ x: prop.col, y: prop.row }, 0.8, doors), `${prop.kind} na porta em ${label}`);
        const foot = PROP_DEFAULTS[prop.kind].foot * prop.size;
        for (const torch of scene.torches) {
          if (torch.style === "candles" && (TABLE_KINDS.has(prop.kind) || prop.kind === "tableware")) continue;
          assert.ok(Math.hypot(torch.col - prop.col, torch.row - prop.row) >= foot + 0.3, `${prop.kind} em cima da luz ${torch.style} em ${label}`);
        }
      }
      for (const torch of scene.torches.filter((item) => item.style === "candles"))
        assert.ok(
          scene.props.some((prop) => TABLE_KINDS.has(prop.kind) && Math.hypot(prop.col - torch.col, prop.row - torch.row) < 0.3),
          `velas sem mesa em ${label}`,
        );
      for (let first = 0; first < scene.props.length; first++)
        for (let second = first + 1; second < scene.props.length; second++) {
          const one = scene.props[first];
          const other = scene.props[second];
          // a louça fica de propósito em cima do móvel
          if (one.kind === "tableware" || other.kind === "tableware") continue;
          const room = PROP_DEFAULTS[one.kind].foot * one.size + PROP_DEFAULTS[other.kind].foot * other.size;
          assert.ok(Math.hypot(one.col - other.col, one.row - other.row) >= room, `${one.kind} encavalado com ${other.kind} em ${label}`);
        }
    }
  });

  it("mais bagunça e mais mobília dão mais objetos; bagunça alta tem restos de briga", () => {
    const BRAWL = new Set(["barrelBroken", "crateBroken", "blood", "sword", "axe"]);
    for (const size of SCENE_SIZE_IDS) {
      const scenesAt = (overrides: Partial<Record<"chambers" | "furniture" | "mess", Level>>) =>
        SEEDS.map((seed) => generateScene({ kind: "tavern", size, levels: tavernLevels(overrides), seed }, "preview"));
      const propsOf = (scenes: GeneratedScene[]) => scenes.reduce((total, scene) => total + scene.props.length, 0);
      assert.ok(propsOf(scenesAt({ mess: 2 })) > propsOf(scenesAt({ mess: 0 })), `bagunça sem efeito em ${size}`);
      assert.ok(propsOf(scenesAt({ furniture: 2 })) > propsOf(scenesAt({ furniture: 0 })), `mobília sem efeito em ${size}`);
      for (const scene of scenesAt({ mess: 2 })) assert.ok(scene.props.filter((prop) => BRAWL.has(prop.kind)).length >= 3, `pouca briga em ${size}`);
      for (const scene of scenesAt({ mess: 0 })) assert.ok(scene.props.filter((prop) => BRAWL.has(prop.kind)).length <= 1, `briga sem bagunça em ${size}`);
    }
  });

  it("mobília de taverna (B-49): balcão de pedaços com as pontas, banquetas, mesas redondas e compridas com bancos, lareira, prateleira, chope, fogão e bancada", () => {
    let longTables = 0;
    let taps = 0;
    let tablewares = 0;
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      const places = placesOf(scene);
      const near = (place: { col: number; row: number }, prop: { col: number; row: number }, reach: number) =>
        Math.hypot(prop.col - place.col, prop.row - place.row) < reach;
      const variantOf = (prop: { kind: keyof typeof PROP_VARIANTS; seed: number }) => (prop.seed % 997) % (PROP_VARIANTS[prop.kind] ?? 1);
      // o balcão: um pedaço por casa, encostados (tamanho 1), ponta esquerda e direita nos extremos e meio no resto
      const counter = places.find((place) => place.role === "counter");
      assert.ok(counter?.length, `taverna sem balcão em ${label}`);
      // em ordem ao longo do balcão, da esquerda para a direita de quem está na frente dele (o giro diz para onde)
      const quarter = Math.round(counter.rotation / 90) % 4;
      const alongOf = (prop: { col: number; row: number }) => [prop.col, prop.row, -prop.col, -prop.row][quarter];
      const pieces = scene.props.filter((prop) => prop.kind === "counter").sort((one, other) => alongOf(one) - alongOf(other));
      assert.equal(pieces.length, counter.length, `balcão com pedaço faltando em ${label}`);
      for (const piece of pieces) assert.equal(piece.size, 1, `pedaço do balcão de outro tamanho em ${label}`);
      const ends = pieces.map((piece) => variantOf({ kind: "counter", seed: piece.seed }));
      assert.deepEqual(
        ends,
        pieces.map((_, index) => (index === 0 ? 1 : index === pieces.length - 1 ? 2 : 0)),
        `pontas do balcão em ${label}`,
      );
      // banquetas: altas na frente do balcão, baixas em volta das mesas redondas
      for (const stool of scene.props.filter((prop) => prop.kind === "stool")) {
        const byCounter = pieces.some((piece) => near(piece, stool, 1.05));
        assert.equal(variantOf({ kind: "stool", seed: stool.seed }), byCounter ? 0 : 1, `banqueta de altura errada em ${label}`);
      }
      // nada da mobília de antes no lugar da nova
      assert.ok(!scene.props.some((prop) => prop.kind === "table" || prop.kind === "shelf"), `mesa ou estante de antes em ${label}`);
      // mesa comprida com dois bancos, um de cada lado; sem banquetas
      for (const table of places.filter((place) => place.role === "longTable")) {
        longTables++;
        assert.ok(
          scene.props.some((prop) => prop.kind === "longTable" && near(table, prop, 0.05)),
          `lugar da mesa comprida vazio em ${label}`,
        );
        const benches = places.filter((place) => place.role === "bench" && near(table, place, 0.8));
        assert.equal(benches.length, 2, `mesa comprida sem os dois bancos em ${label}`);
      }
      for (const [role, kind] of [
        ["fireplace", "fireplace"],
        ["shelf", "bottleShelf"],
        ["stove", "kitchenStove"],
        ["tap", "aleCask"],
      ] as const)
        for (const place of places.filter((item) => item.role === role))
          assert.ok(
            scene.props.some((prop) => prop.kind === kind && near(place, prop, 0.05)),
            `${role} sem ${kind} em ${label}`,
          );
      if (places.some((place) => place.role === "tap")) taps++;
      // louça: logo depois do móvel em que está, no mesmo lugar, giro e tamanho, com o arranjo dele
      const arrangement: Partial<Record<string, number>> = { roundTable: 0, longTable: 1, counter: 2 };
      scene.props.forEach((prop, index) => {
        if (prop.kind !== "tableware") return;
        tablewares++;
        const under = scene.props[index - 1];
        assert.ok(under && arrangement[under.kind] !== undefined, `louça sem móvel embaixo em ${label}`);
        assert.deepEqual([prop.col, prop.row, prop.size, prop.rotation], [under.col, under.row, under.size, under.rotation], `louça fora do móvel em ${label}`);
        assert.equal(variantOf({ kind: "tableware", seed: prop.seed }), arrangement[under.kind], `louça com o arranjo de outro móvel em ${label}`);
      });
      if (places.some((place) => place.role === "stove"))
        assert.ok(
          places.some((place) => place.role === "worktable"),
          `cozinha sem bancada em ${label}`,
        );
    }
    assert.ok(longTables > 0, "nenhuma mesa comprida em todos os casos");
    assert.ok(tablewares > 0, "nenhuma louça em todos os casos");
    // os barris de chope ficam de fora só quando a parede de trás não tem lugar longe das portas
    assert.ok(taps >= cases.length * 0.85, `barris de chope em só ${taps} de ${cases.length}`);
  });

  it("trocar a tabela de mobília não mexe na planta nem nos lugares", () => {
    const crate: readonly FurniturePiece[] = [{ prop: "crate" }];
    const allCrates: TavernFurniture = {
      table: crate,
      seat: crate,
      counter: crate,
      fireplace: crate,
      shelf: crate,
      bed: crate,
      barrel: crate,
      storage: crate,
      stove: crate,
      lantern: crate,
      longTable: crate,
      bench: crate,
      tap: crate,
      worktable: crate,
    };
    assert.deepEqual(Object.keys(allCrates).sort(), [...TAVERN_ROLES].sort());
    for (const size of SCENE_SIZE_IDS)
      for (const seed of SEEDS) {
        const { cols, rows } = SCENE_SIZES[size];
        const levels = { chambers: 1, furniture: 2, mess: 0 } as const;
        const today = generateTavern(seed, size, cols, rows, levels, "full");
        const fake = generateTavern(seed, size, cols, rows, levels, "full", allCrates);
        assert.deepEqual(fake.walls, today.walls);
        assert.equal(JSON.stringify(fake.ground), JSON.stringify(today.ground));
        assert.deepEqual(fake.places, today.places);
        // A mobília vira caixote; o pátio (árvores, poço, carroça) não sai da tabela e fica como estava.
        const furnitureKinds = new Set([
          "roundTable",
          "longTable",
          "bench",
          "stool",
          "counter",
          "fireplace",
          "bottleShelf",
          "aleCask",
          "kitchenStove",
          "kitchenTable",
          "bed",
        ]);
        assert.ok(
          fake.props.some((prop) => prop.kind === "crate"),
          `${size} ${seed}`,
        );
        assert.ok(!fake.props.some((prop) => furnitureKinds.has(prop.kind)), `mobília de hoje na tabela trocada em ${size} ${seed}`);
        const patioOf = (scene: GeneratedScene) => scene.props.filter((prop) => ["tree", "pine", "well", "cart"].includes(prop.kind));
        assert.deepEqual(patioOf(fake), patioOf(today), `pátio mudou com a tabela em ${size} ${seed}`);
        assert.notDeepEqual(fake.props, today.props);
      }
  });
});

/** O que todo tipo ao ar livre cumpre (docs/design/gerador.md, *Régua de qualidade*). */
function assertOutdoorBasics(scene: GeneratedScene, size: SceneSize, label: string) {
  assert.equal(scene.indoor, false, `fechada em ${label}`);
  assert.equal(scene.walkable.count(), scene.cols * scene.rows, `casa sem chão em ${label}`);
  // A área de luta: 8 × 8 (6 × 6 no pequeno), dentro da moldura, sem nada que tape a visão.
  const { arena } = scene;
  assert.ok(arena.side >= (size === "small" ? 6 : 8), `arena de ${arena.side} em ${label}`);
  assert.ok(arena.col >= 0 && arena.row >= 0 && arena.col + arena.side <= scene.cols && arena.row + arena.side <= scene.rows, `arena fora em ${label}`);
  const paths = scene.paths;
  assert.ok(paths && paths.count() > 0, `sem trilha em ${label}`);
  assert.ok(scene.props.length <= OUTDOOR_PROP_BUDGET, `${scene.props.length} objetos em ${label}`);
  for (const [index, prop] of scene.props.entries()) {
    assert.deepEqual(parseProp(prop), prop, `objeto em ${label}`);
    assert.ok(prop.col >= 0 && prop.row >= 0 && prop.col <= scene.cols && prop.row <= scene.rows, `objeto fora em ${label}`);
    const inArena = prop.col >= arena.col && prop.col <= arena.col + arena.side && prop.row >= arena.row && prop.row <= arena.row + arena.side;
    assert.ok(!(prop.blocks && inArena), `${prop.kind} tapa a arena em ${label}`);
    assert.ok(!paths.get(Math.floor(prop.col), Math.floor(prop.row)), `${prop.kind} na trilha em ${prop.col},${prop.row} em ${label}`);
    for (const other of scene.props.slice(index + 1)) {
      const room = PROP_DEFAULTS[prop.kind].foot * prop.size + PROP_DEFAULTS[other.kind].foot * other.size;
      const alongCol = other.col - prop.col;
      const alongRow = other.row - prop.row;
      assert.ok(alongCol * alongCol + alongRow * alongRow >= room * room - 1e-9, `${prop.kind} e ${other.kind} encavalados em ${label}`);
    }
  }
  for (const torch of scene.torches) assert.deepEqual(parseMapTorch(torch), torch, `tocha em ${label}`);
}

/** Terreno em toda a moldura e relevo só de outeiro suave, nunca na arena. */
function assertOutdoorPaint(scene: GeneratedScene, label: string) {
  for (let fineRow = 0; fineRow <= scene.rows * TERRAIN_FINE; fineRow++)
    for (let fineCol = 0; fineCol <= scene.cols * TERRAIN_FINE; fineCol++) {
      const weights = terrainAt(scene.terrain, fineCol / TERRAIN_FINE, fineRow / TERRAIN_FINE);
      const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
      assert.ok(total >= 250, `ponto ${fineCol},${fineRow} sem terreno (${total}) em ${label}`);
      const point = reliefAt(scene.relief, fineCol, fineRow);
      if (point.level !== 0) assert.deepEqual(point, { level: 1, soft: true, dune: 0 }, `relevo em ${label}`);
    }
  for (let row = scene.arena.row; row < scene.arena.row + scene.arena.side; row++)
    for (let col = scene.arena.col; col < scene.arena.col + scene.arena.side; col++)
      assert.equal(reliefAt(scene.relief, col * TERRAIN_FINE + 2, row * TERRAIN_FINE + 2).level, 0, `outeiro na arena em ${label}`);
  assert.ok(Object.keys(scene.terrain).length <= 280, `pedaços de terreno em ${label}`);
}

describe("gerador de cena: floresta", () => {
  const cases = casesOf("forest");
  const TREES: ReadonlySet<string> = new Set(["tree", "pine"]);

  it("mesma semente, mesma floresta; outra semente, outra", () => {
    const options: SceneGenOptions = { kind: "forest", size: "medium", levels: [1, 1], seed: 42 };
    assert.equal(JSON.stringify(generateScene(options)), JSON.stringify(generateScene(options)));
    assert.notEqual(JSON.stringify(generateScene(options).props), JSON.stringify(generateScene({ ...options, seed: 43 }).props));
  });

  it("a prévia é a cena criada sem a pintura do chão", () => {
    for (const item of cases.filter((_, index) => index % 3 === 0)) {
      const preview = generateScene({ kind: "forest", size: item.size, levels: item.levels, seed: item.seed }, "preview");
      assert.deepEqual(preview.terrain, {});
      assert.deepEqual(preview.relief, {});
      const { terrain: _terrain, floors: _floors, relief: _relief, ...layout } = item.scene;
      const { terrain: _noTerrain, floors: _noFloors, relief: _noRelief, ...previewLayout } = preview;
      assert.equal(JSON.stringify(previewLayout), JSON.stringify(layout), `${item.size} ${item.levels} ${item.seed}`);
    }
  });

  it("ao ar livre: arena livre, nada na trilha nem encavalado, dentro do orçamento; a trilha atravessa", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assertOutdoorBasics(scene, size, label);
      assert.equal(scene.walls.length, 0);
      assert.equal(scene.torches.length, 0);
      // A trilha principal chega em dois lados opostos da moldura.
      const paths = scene.paths ?? new CellGrid(0, 0);
      const touches = (cells: { col: number; row: number }[]) => cells.some(({ col, row }) => paths.get(col, row));
      const column = (col: number) => Array.from({ length: scene.rows }, (_, row) => ({ col, row }));
      const line = (row: number) => Array.from({ length: scene.cols }, (_, col) => ({ col, row }));
      const across = (touches(column(0)) && touches(column(scene.cols - 1))) || (touches(line(0)) && touches(line(scene.rows - 1)));
      assert.ok(across, `trilha não atravessa em ${label}`);
    }
  });

  it("terreno em toda a moldura, outeiros só suaves e fora da arena", () => {
    for (const { size, levels, seed, scene } of cases.filter((item) => item.seed === SEEDS[0])) assertOutdoorPaint(scene, `${size} ${levels} ${seed}`);
  });

  it("mais árvores no nível alto de Árvores; mais enfeites no alto de Enfeites; mata de verdade no normal", () => {
    for (const size of SCENE_SIZE_IDS)
      for (const seed of SEEDS) {
        const count = (levels: Level[], wanted: (kind: string) => boolean) =>
          generateScene({ kind: "forest", size, levels, seed }).props.filter((prop) => wanted(prop.kind)).length;
        const isTree = (kind: string) => TREES.has(kind);
        const isClutter = (kind: string) => !TREES.has(kind) && kind !== "bush";
        assert.ok(count([2, 1], isTree) > count([0, 1], isTree), `árvores em ${size} ${seed}`);
        assert.ok(count([1, 2], isClutter) > count([1, 0], isClutter), `enfeites em ${size} ${seed}`);
        const cells = SCENE_SIZES[size].cols * SCENE_SIZES[size].rows;
        assert.ok(count([1, 1], isTree) >= cells / 25, `só ${count([1, 1], isTree)} árvores em ${size} ${seed}`);
      }
  });
});

describe("gerador de cena: clareira", () => {
  const cases = casesOf("clearing");
  const TREES: ReadonlySet<string> = new Set(["tree", "pine"]);
  const fireOf = (scene: GeneratedScene) => {
    const fires = scene.torches.filter((torch) => torch.style === "campfire");
    assert.equal(fires.length, 1, "uma fogueira");
    return fires[0];
  };

  it("mesma semente, mesma clareira; outra semente, outra", () => {
    const options: SceneGenOptions = { kind: "clearing", size: "medium", levels: [1, 1, 1], seed: 42 };
    assert.equal(JSON.stringify(generateScene(options)), JSON.stringify(generateScene(options)));
    assert.notEqual(JSON.stringify(generateScene(options).props), JSON.stringify(generateScene({ ...options, seed: 43 }).props));
  });

  it("a prévia é a cena criada sem a pintura do chão", () => {
    for (const item of cases.filter((_, index) => index % 3 === 0)) {
      const preview = generateScene({ kind: "clearing", size: item.size, levels: item.levels, seed: item.seed }, "preview");
      assert.deepEqual(preview.terrain, {});
      assert.deepEqual(preview.relief, {});
      const { terrain: _terrain, floors: _floors, relief: _relief, ...layout } = item.scene;
      const { terrain: _noTerrain, floors: _noFloors, relief: _noRelief, ...previewLayout } = preview;
      assert.equal(JSON.stringify(previewLayout), JSON.stringify(layout), `${item.size} ${item.levels} ${item.seed}`);
    }
  });

  it("ao ar livre: arena livre, nada na trilha nem encavalado, dentro do orçamento", () => {
    for (const { size, levels, seed, scene } of cases) assertOutdoorBasics(scene, size, `${size} ${levels} ${seed}`);
  });

  it("fogueira fora da arena e encostada nela, com terra batida em volta e nada em cima; sem árvore perto", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      const fire = fireOf(scene);
      const { arena } = scene;
      const inArena = fire.col >= arena.col && fire.col <= arena.col + arena.side && fire.row >= arena.row && fire.row <= arena.row + arena.side;
      assert.ok(!inArena, `fogueira na arena em ${label}`);
      // Distância da fogueira até a arena (o ponto da arena mais perto).
      const nearX = Math.min(Math.max(fire.col, arena.col), arena.col + arena.side) - fire.col;
      const nearY = Math.min(Math.max(fire.row, arena.row), arena.row + arena.side) - fire.row;
      assert.ok(nearX * nearX + nearY * nearY <= 4 * 4, `arena longe da fogueira em ${label}`);
      assert.equal(scene.ground.get(Math.floor(fire.col), Math.floor(fire.row)), "packedEarth", `fogueira fora da terra batida em ${label}`);
      for (const prop of scene.props) {
        const alongX = prop.col - fire.col;
        const alongY = prop.row - fire.row;
        const squared = alongX * alongX + alongY * alongY;
        assert.ok(squared >= 0.7 * 0.7, `${prop.kind} em cima da fogueira em ${label}`);
        if (TREES.has(prop.kind)) assert.ok(squared >= 3.5 * 3.5, `${prop.kind} a ${Math.sqrt(squared).toFixed(1)} da fogueira em ${label}`);
      }
    }
  });

  it("as trilhas ligam a borda do mapa à fogueira", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      const paths = scene.paths ?? new CellGrid(0, 0);
      const fire = fireOf(scene);
      // A casa de trilha mais perto da fogueira: dela se chega na borda.
      let start = { col: -1, row: -1 };
      let best = Infinity;
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          if (!paths.get(col, row)) continue;
          const distance = (col + 0.5 - fire.col) ** 2 + (row + 0.5 - fire.row) ** 2;
          if (distance < best) {
            best = distance;
            start = { col, row };
          }
        }
      assert.ok(best <= 2.5 * 2.5, `trilha não chega na fogueira em ${label}`);
      const reached = reachableFrom(paths, start);
      let onFrame = false;
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++)
          if (reached.get(col, row) && (col === 0 || row === 0 || col === scene.cols - 1 || row === scene.rows - 1)) onFrame = true;
      assert.ok(onFrame, `trilha não chega na borda em ${label}`);
    }
  });

  it("terreno em toda a moldura, outeiros só suaves e fora da arena", () => {
    for (const { size, levels, seed, scene } of cases.filter((item) => item.seed === SEEDS[0])) assertOutdoorPaint(scene, `${size} ${levels} ${seed}`);
  });

  it("clareira grande abre mais chão sem árvore; mais árvores e mais enfeites nos níveis altos", () => {
    for (const size of SCENE_SIZE_IDS)
      for (const seed of SEEDS) {
        const scene = (levels: Level[]) => generateScene({ kind: "clearing", size, levels, seed });
        const trees = (levels: Level[]) => scene(levels).props.filter((prop) => TREES.has(prop.kind)).length;
        const clutter = (levels: Level[]) => scene(levels).props.filter((prop) => !TREES.has(prop.kind) && prop.kind !== "bush").length;
        // Casas sem árvore a menos de 1,5 casa: o aberto da clareira.
        const openCells = (levels: Level[]) => {
          const props = scene(levels).props.filter((prop) => TREES.has(prop.kind));
          let open = 0;
          for (let row = 0; row < SCENE_SIZES[size].rows; row++)
            for (let col = 0; col < SCENE_SIZES[size].cols; col++)
              if (props.every((prop) => (prop.col - col - 0.5) ** 2 + (prop.row - row - 0.5) ** 2 >= 1.5 * 1.5)) open++;
          return open;
        };
        assert.ok(openCells([2, 1, 1]) > openCells([0, 1, 1]), `clareira em ${size} ${seed}`);
        assert.ok(trees([1, 2, 1]) > trees([1, 0, 1]), `árvores em ${size} ${seed}`);
        assert.ok(clutter([1, 1, 2]) > clutter([1, 1, 0]), `enfeites em ${size} ${seed}`);
      }
  });
});

describe("gerador de cena: campo", () => {
  const cases = casesOf("field");
  const TREES: ReadonlySet<string> = new Set(["tree", "pine"]);
  /** Distância ao quadrado do ponto até a casa de estrada ou caminho mais perto (pelo centro dela). */
  const squaredToPath = (scene: GeneratedScene, x: number, y: number) => {
    let best = Infinity;
    const paths = scene.paths ?? new CellGrid(0, 0);
    for (let row = 0; row < scene.rows; row++)
      for (let col = 0; col < scene.cols; col++) if (paths.get(col, row)) best = Math.min(best, (col + 0.5 - x) ** 2 + (row + 0.5 - y) ** 2);
    return best;
  };

  it("mesma semente, mesmo campo; outra semente, outro", () => {
    const options: SceneGenOptions = { kind: "field", size: "medium", levels: [1, 1, 1], seed: 42 };
    assert.equal(JSON.stringify(generateScene(options)), JSON.stringify(generateScene(options)));
    assert.notEqual(JSON.stringify(generateScene(options).props), JSON.stringify(generateScene({ ...options, seed: 43 }).props));
  });

  it("a prévia é a cena criada sem a pintura do chão", () => {
    for (const item of cases.filter((_, index) => index % 3 === 0)) {
      const preview = generateScene({ kind: "field", size: item.size, levels: item.levels, seed: item.seed }, "preview");
      assert.deepEqual(preview.terrain, {});
      assert.deepEqual(preview.relief, {});
      const { terrain: _terrain, floors: _floors, relief: _relief, ...layout } = item.scene;
      const { terrain: _noTerrain, floors: _noFloors, relief: _noRelief, ...previewLayout } = preview;
      assert.equal(JSON.stringify(previewLayout), JSON.stringify(layout), `${item.size} ${item.levels} ${item.seed}`);
    }
  });

  it("ao ar livre: arena livre, nada na estrada nem encavalado, dentro do orçamento", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assertOutdoorBasics(scene, size, label);
      assert.equal(scene.torches.length, 0);
      assert.equal(scene.wallStyle, "fence");
    }
  });

  it("cerca: válida, fora da estrada e da arena, nunca fecha um cercado; sempre existe", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.ok(scene.walls.length > 0, `sem cerca em ${label}`);
      const paths = scene.paths ?? new CellGrid(0, 0);
      const { arena } = scene;
      for (const wall of scene.walls) {
        assert.deepEqual(parseWall(wall), wall, `cerca em ${label}`);
        assert.equal(wall.door, undefined);
        for (let step = 0; step <= 8; step++) {
          const x = wall.from.col + ((wall.to.col - wall.from.col) * step) / 8;
          const y = wall.from.row + ((wall.to.row - wall.from.row) * step) / 8;
          assert.ok(x > 0 && y > 0 && x < scene.cols && y < scene.rows, `cerca fora em ${label}`);
          assert.ok(!paths.get(Math.floor(x), Math.floor(y)), `cerca na estrada em ${x},${y} em ${label}`);
          const inArena = x >= arena.col && x <= arena.col + arena.side && y >= arena.row && y <= arena.row + arena.side;
          assert.ok(!inArena, `cerca na arena em ${label}`);
        }
      }
      // Andando com a cerca barrando, tudo se alcança a partir da arena.
      const reached = walkFrom(scene, { col: arena.col, row: arena.row });
      assert.equal(reached.count(), scene.cols * scene.rows, `cercado fechado em ${label}`);
    }
  });

  it("o campo grande tem cerca mesmo com a estrada muito curva (a reserva mais longe dela)", () => {
    // Sementes 6, 9, 13, 21, 31 e 32 ficavam sem cerca: na parte de dentro da curva, a cerca encostava na estrada.
    for (let seed = 1; seed <= 40; seed++) {
      const scene = generateScene({ kind: "field", size: "large", levels: [1, 1, 1], seed }, "preview");
      assert.ok(scene.walls.length > 0, `sem cerca na semente ${seed}`);
      const reached = walkFrom(scene, { col: scene.arena.col, row: scene.arena.row });
      assert.equal(reached.count(), scene.cols * scene.rows, `cercado fechado na semente ${seed}`);
    }
  });

  it("carroça e placa na beira da estrada", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      const carts = scene.props.filter((prop) => prop.kind === "cart" || prop.kind === "cartTipped");
      const signs = scene.props.filter((prop) => prop.kind === "signpost");
      assert.equal(carts.length, 1, `${carts.length} carroças em ${label}`);
      assert.equal(signs.length, 1, `${signs.length} placas em ${label}`);
      for (const prop of [...carts, ...signs]) assert.ok(squaredToPath(scene, prop.col, prop.row) <= 3 * 3, `${prop.kind} longe da estrada em ${label}`);
    }
  });

  it("terreno em toda a moldura, outeiros só suaves e fora da arena", () => {
    for (const { size, levels, seed, scene } of cases.filter((item) => item.seed === SEEDS[0])) assertOutdoorPaint(scene, `${size} ${levels} ${seed}`);
  });

  it("árvores longe da estrada; mais árvores, mais pedras e mais enfeites nos níveis altos", () => {
    for (const { size, levels, seed, scene } of cases)
      for (const prop of scene.props.filter((item) => TREES.has(item.kind)))
        assert.ok(squaredToPath(scene, prop.col, prop.row) >= 1.5 * 1.5, `${prop.kind} colada na estrada em ${size} ${levels} ${seed}`);
    for (const size of SCENE_SIZE_IDS)
      for (const seed of SEEDS) {
        const count = (levels: Level[], kinds: readonly string[]) =>
          generateScene({ kind: "field", size, levels, seed }).props.filter((prop) => kinds.includes(prop.kind)).length;
        assert.ok(count([2, 1, 1], ["tree", "pine"]) > count([0, 1, 1], ["tree", "pine"]), `árvores em ${size} ${seed}`);
        assert.ok(count([1, 2, 1], ["boulder", "stones"]) > count([1, 0, 1], ["boulder", "stones"]), `pedras em ${size} ${seed}`);
        assert.ok(count([1, 1, 2], ["tallGrass", "flowers"]) > count([1, 1, 0], ["tallGrass", "flowers"]), `enfeites em ${size} ${seed}`);
      }
  });
});

describe("gerador de cena: campo com rio", () => {
  const cases = casesOf("river");
  const WATER: ReadonlySet<string> = new Set(["waterShallow", "waterDeep"]);
  /** O que pode ficar na água rasa (o resto só no seco). */
  const IN_WATER: ReadonlySet<string> = new Set(["rowboat", "stones", "boulder"]);
  const groundAt = (scene: GeneratedScene, x: number, y: number) => scene.ground.get(Math.floor(x), Math.floor(y));

  it("mesma semente, mesmo rio; outra semente, outro", () => {
    const options: SceneGenOptions = { kind: "river", size: "medium", levels: [1, 1, 1], seed: 42 };
    assert.equal(JSON.stringify(generateScene(options)), JSON.stringify(generateScene(options)));
    assert.notEqual(JSON.stringify(generateScene(options).props), JSON.stringify(generateScene({ ...options, seed: 43 }).props));
  });

  it("a prévia é a cena criada sem a pintura do chão (com a ponte e a correnteza)", () => {
    for (const item of cases.filter((_, index) => index % 3 === 0)) {
      const preview = generateScene({ kind: "river", size: item.size, levels: item.levels, seed: item.seed }, "preview");
      assert.deepEqual(preview.terrain, {});
      assert.deepEqual(preview.relief, {});
      const { terrain: _terrain, floors: _floors, relief: _relief, ...layout } = item.scene;
      const { terrain: _noTerrain, floors: _noFloors, relief: _noRelief, ...previewLayout } = preview;
      assert.equal(JSON.stringify(previewLayout), JSON.stringify(layout), `${item.size} ${item.levels} ${item.seed}`);
    }
  });

  it("arena no seco e livre; nada na estrada nem na ponte; na água só pedras e barco; nada encavalado", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.equal(scene.indoor, false);
      assert.equal(scene.torches.length, 0);
      const { arena } = scene;
      assert.ok(arena.side >= (size === "small" ? 6 : 8), `arena de ${arena.side} em ${label}`);
      for (let row = arena.row; row < arena.row + arena.side; row++)
        for (let col = arena.col; col < arena.col + arena.side; col++) assert.ok(!WATER.has(scene.ground.get(col, row)), `arena na água em ${label}`);
      const paths = scene.paths ?? new CellGrid(0, 0);
      assert.ok(scene.props.length <= OUTDOOR_PROP_BUDGET, `${scene.props.length} objetos em ${label}`);
      for (const [index, prop] of scene.props.entries()) {
        assert.deepEqual(parseProp(prop), prop, `objeto em ${label}`);
        const kind = groundAt(scene, prop.col, prop.row);
        assert.notEqual(kind, "waterDeep", `${prop.kind} na água funda em ${label}`);
        if (kind === "waterShallow") assert.ok(IN_WATER.has(prop.kind), `${prop.kind} na água em ${label}`);
        if (prop.kind === "rowboat") assert.equal(kind, "waterShallow", `barco fora da água em ${label}`);
        assert.ok(!paths.get(Math.floor(prop.col), Math.floor(prop.row)), `${prop.kind} na estrada ou na ponte em ${label}`);
        const inArena = prop.col >= arena.col && prop.col <= arena.col + arena.side && prop.row >= arena.row && prop.row <= arena.row + arena.side;
        assert.ok(!(prop.blocks && inArena), `${prop.kind} tapa a arena em ${label}`);
        for (const other of scene.props.slice(index + 1)) {
          const room = PROP_DEFAULTS[prop.kind].foot * prop.size + PROP_DEFAULTS[other.kind].foot * other.size;
          const alongCol = other.col - prop.col;
          const alongRow = other.row - prop.row;
          assert.ok(alongCol * alongCol + alongRow * alongRow >= room * room - 1e-9, `${prop.kind} e ${other.kind} encavalados em ${label}`);
        }
      }
    }
  });

  it("ponte de terra seca a terra seca (de pedra no rio largo) e uma correnteza; o servidor aceita as duas", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.equal(scene.bridges.length, 1, `sem ponte em ${label}`);
      const [bridge] = scene.bridges;
      assert.deepEqual(parseBridge(bridge), bridge, `ponte em ${label}`);
      assert.equal(bridge.kind, levels[0] === 2 ? "stone" : "plank");
      for (const end of [bridge.from, bridge.to]) assert.ok(!WATER.has(groundAt(scene, end.x, end.y)), `ponta da ponte na água em ${label}`);
      assert.ok(WATER.has(groundAt(scene, (bridge.from.x + bridge.to.x) / 2, (bridge.from.y + bridge.to.y) / 2)), `ponte fora do rio em ${label}`);
      assert.equal(scene.currents.length, 1);
      assert.deepEqual(parseCurrent(scene.currents[0]), scene.currents[0], `correnteza em ${label}`);
    }
  });

  it("tudo se alcança da arena pela ponte; no rio normal e no largo, sem ela não se cruza", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      const start = { col: scene.arena.col, row: scene.arena.row };
      assert.equal(walkFrom(scene, start).count(), scene.walkable.count(), `chão sem caminho em ${label}`);
      if (levels[0] === 0) continue;
      const withoutBridge = new CellGrid(scene.cols, scene.rows);
      const onBridge = bridgeCells(scene.bridges[0], scene.cols, scene.rows);
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) withoutBridge.set(col, row, scene.walkable.get(col, row) && !onBridge.get(col, row));
      const reached = walkFrom({ ...scene, walkable: withoutBridge }, start);
      assert.ok(reached.count() < withoutBridge.count() * 0.9, `o fundo não barra em ${label}`);
    }
  });

  it("árvores no seco; barco a remo encostado na margem no médio e no grande", () => {
    let boats = 0;
    let boatCases = 0;
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      for (const prop of scene.props.filter((item) => item.kind === "tree" || item.kind === "pine"))
        assert.ok(!WATER.has(groundAt(scene, prop.col, prop.row)), `${prop.kind} na água em ${label}`);
      const rowboats = scene.props.filter((prop) => prop.kind === "rowboat");
      if (size === "small") {
        assert.equal(rowboats.length, 0, `barco no pequeno em ${label}`);
        continue;
      }
      boatCases++;
      boats += rowboats.length;
      for (const boat of rowboats) {
        const col = Math.floor(boat.col);
        const row = Math.floor(boat.row);
        const besideBank = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([stepCol, stepRow]) => !WATER.has(scene.ground.get(col + stepCol, row + stepRow)));
        assert.ok(besideBank, `barco longe da margem em ${label}`);
      }
    }
    assert.ok(boats >= boatCases * 0.8, `só ${boats} barcos em ${boatCases} cenas`);
  });

  it("terreno em toda a moldura, outeiros só suaves, fora da arena e longe da água", () => {
    for (const { size, levels, seed, scene } of cases.filter((item) => item.seed === SEEDS[0])) {
      const label = `${size} ${levels} ${seed}`;
      assertOutdoorPaint(scene, label);
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++)
          if (WATER.has(scene.ground.get(col, row)))
            assert.equal(reliefAt(scene.relief, col * TERRAIN_FINE + 2, row * TERRAIN_FINE + 2).level, 0, `outeiro na água em ${label}`);
    }
  });

  it("os níveis mudam o que devem: largura e fundo do rio, árvores e enfeites", () => {
    for (const size of SCENE_SIZE_IDS)
      for (const seed of SEEDS) {
        const scene = (levels: Level[]) => generateScene({ kind: "river", size, levels, seed }, "preview");
        const water = (levels: Level[]) => scene(levels).ground.count("waterShallow") + scene(levels).ground.count("waterDeep");
        assert.equal(scene([0, 1, 1]).ground.count("waterDeep"), 0, `rio estreito com fundo em ${size} ${seed}`);
        assert.ok(scene([1, 1, 1]).ground.count("waterDeep") > 0, `rio normal sem fundo em ${size} ${seed}`);
        assert.ok(water([2, 1, 1]) > water([1, 1, 1]) && water([1, 1, 1]) > water([0, 1, 1]), `largura em ${size} ${seed}`);
        const count = (levels: Level[], kinds: readonly string[]) => scene(levels).props.filter((prop) => kinds.includes(prop.kind)).length;
        assert.ok(count([1, 2, 1], ["tree", "pine"]) > count([1, 0, 1], ["tree", "pine"]), `árvores em ${size} ${seed}`);
        assert.ok(count([1, 1, 2], ["tallGrass", "flowers", "log"]) > count([1, 1, 0], ["tallGrass", "flowers", "log"]), `enfeites em ${size} ${seed}`);
      }
  });
});

describe("gerador de cena: costa", () => {
  const cases = casesOf("coast");
  /** O que pode ficar no mar (o barco a remo também vai na areia). */
  const IN_SEA: ReadonlySet<string> = new Set(["rowboat", "sailboat", "boulder"]);
  const ON_SHORE: ReadonlySet<string> = new Set(["rowboat", "wreckage", "crate", "barrel", "planks", "stones", "boulder"]);
  const TREES: ReadonlySet<string> = new Set(["tree", "pine"]);
  const groundAt = (scene: GeneratedScene, x: number, y: number) => scene.ground.get(Math.floor(x), Math.floor(y));
  /** As casas da borda de cada lado da moldura. */
  const edgeCells = (scene: GeneratedScene, side: "top" | "bottom" | "left" | "right") =>
    side === "top" || side === "bottom"
      ? Array.from({ length: scene.cols }, (_, col) => scene.ground.get(col, side === "top" ? 0 : scene.rows - 1))
      : Array.from({ length: scene.rows }, (_, row) => scene.ground.get(side === "left" ? 0 : scene.cols - 1, row));

  it("mesma semente, mesma costa; outra semente, outra", () => {
    const options: SceneGenOptions = { kind: "coast", size: "medium", levels: [1, 1, 1], seed: 42 };
    assert.equal(JSON.stringify(generateScene(options)), JSON.stringify(generateScene(options)));
    assert.notEqual(JSON.stringify(generateScene(options).props), JSON.stringify(generateScene({ ...options, seed: 43 }).props));
  });

  it("a prévia é a cena criada sem a pintura do chão nem o piso do píer", () => {
    for (const item of cases.filter((_, index) => index % 3 === 0)) {
      const preview = generateScene({ kind: "coast", size: item.size, levels: item.levels, seed: item.seed }, "preview");
      assert.deepEqual(preview.terrain, {});
      assert.deepEqual(preview.floors, {});
      assert.deepEqual(preview.relief, {});
      const { terrain: _terrain, floors: _floors, relief: _relief, ...layout } = item.scene;
      const { terrain: _noTerrain, floors: _noFloors, relief: _noRelief, ...previewLayout } = preview;
      assert.equal(JSON.stringify(previewLayout), JSON.stringify(layout), `${item.size} ${item.levels} ${item.seed}`);
    }
  });

  it("o mar encosta numa borda comprida inteira e nunca na oposta; areia ou pedra entre o mar e a terra", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      const sides = scene.cols >= scene.rows ? (["top", "bottom"] as const) : (["left", "right"] as const);
      const seaSide = sides.find((side) => edgeCells(scene, side).every((kind) => kind === "sea"));
      assert.ok(seaSide, `sem mar numa borda comprida em ${label}`);
      const opposite = sides.find((side) => side !== seaSide) ?? sides[0];
      assert.ok(
        edgeCells(scene, opposite).every((kind) => kind !== "sea"),
        `mar na borda oposta em ${label}`,
      );
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          if (scene.ground.get(col, row) !== "sea") continue;
          for (const [stepCol, stepRow] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const next = scene.ground.get(col + stepCol, row + stepRow);
            assert.ok(
              !["grass", "grassDry", "dirt", "packedEarth"].includes(next) ||
                col + stepCol < 0 ||
                row + stepRow < 0 ||
                col + stepCol >= scene.cols ||
                row + stepRow >= scene.rows,
              `mar encostado na grama em ${col},${row} em ${label}`,
            );
          }
        }
    }
  });

  it("arena em terra firme e livre; tudo se alcança dela; objetos no lugar deles e sem encavalar", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.equal(scene.indoor, false);
      assert.equal(scene.torches.length, 0);
      const { arena } = scene;
      assert.ok(arena.side >= (size === "small" ? 6 : 8), `arena de ${arena.side} em ${label}`);
      for (let row = arena.row; row < arena.row + arena.side; row++)
        for (let col = arena.col; col < arena.col + arena.side; col++)
          assert.ok(!["sea", "plank"].includes(scene.ground.get(col, row)), `arena no mar ou no píer em ${label}`);
      assert.equal(walkFrom(scene, { col: arena.col, row: arena.row }).count(), scene.walkable.count(), `chão sem caminho em ${label}`);
      const paths = scene.paths ?? new CellGrid(0, 0);
      assert.ok(scene.props.length <= OUTDOOR_PROP_BUDGET, `${scene.props.length} objetos em ${label}`);
      for (const [index, prop] of scene.props.entries()) {
        assert.deepEqual(parseProp(prop), prop, `objeto em ${label}`);
        const kind = groundAt(scene, prop.col, prop.row);
        if (kind === "sea") assert.ok(IN_SEA.has(prop.kind), `${prop.kind} no mar em ${label}`);
        if (kind === "sand" || kind === "stone") assert.ok(ON_SHORE.has(prop.kind), `${prop.kind} na praia em ${label}`);
        if (prop.kind === "sailboat") assert.equal(kind, "sea", `barco a vela fora do mar em ${label}`);
        if (TREES.has(prop.kind)) assert.ok(["grass", "grassDry", "dirt"].includes(kind), `${prop.kind} fora da terra em ${label}`);
        assert.ok(!paths.get(Math.floor(prop.col), Math.floor(prop.row)), `${prop.kind} na trilha ou no píer em ${label}`);
        const inArena = prop.col >= arena.col && prop.col <= arena.col + arena.side && prop.row >= arena.row && prop.row <= arena.row + arena.side;
        assert.ok(!(prop.blocks && inArena), `${prop.kind} tapa a arena em ${label}`);
        for (const other of scene.props.slice(index + 1)) {
          const room = PROP_DEFAULTS[prop.kind].foot * prop.size + PROP_DEFAULTS[other.kind].foot * other.size;
          const alongCol = other.col - prop.col;
          const alongRow = other.row - prop.row;
          assert.ok(alongCol * alongCol + alongRow * alongRow >= room * room - 1e-9, `${prop.kind} e ${other.kind} encavalados em ${label}`);
        }
      }
    }
  });

  it("píer de tábuas da areia até o mar, com um barco a remo ao lado; barco a vela no médio e no grande", () => {
    let piers = 0;
    let sailCases = 0;
    let sails = 0;
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      if (size !== "small") {
        sailCases++;
        sails += scene.props.filter((prop) => prop.kind === "sailboat").length;
      }
      const planks: { col: number; row: number }[] = [];
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) if (scene.ground.get(col, row) === "plank") planks.push({ col, row });
      if (planks.length === 0) continue;
      piers++;
      const neighbors = new Set<string>();
      for (const { col, row } of planks) {
        for (const [stepCol, stepRow] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          neighbors.add(scene.ground.get(col + stepCol, row + stepRow));
        assert.equal(floorAt(scene.floors, col * TERRAIN_FINE + 2, row * TERRAIN_FINE + 2).material, "plank", `píer sem piso em ${label}`);
      }
      assert.ok(neighbors.has("sand") && neighbors.has("sea"), `píer não liga areia e mar em ${label}`);
      const boatBeside = scene.props.some(
        (prop) =>
          prop.kind === "rowboat" &&
          groundAt(scene, prop.col, prop.row) === "sea" &&
          planks.some(({ col, row }) => (col + 0.5 - prop.col) ** 2 + (row + 0.5 - prop.row) ** 2 <= 2.5 * 2.5),
      );
      assert.ok(boatBeside, `sem barco ao lado do píer em ${label}`);
    }
    assert.ok(piers >= cases.length * 0.75, `só ${piers} de ${cases.length} com píer`);
    assert.ok(sails >= sailCases * 0.8, `só ${sails} barcos a vela em ${sailCases} cenas`);
  });

  it("terreno em toda a moldura; relevo só na costa de pedra, um degrau, fora da arena", () => {
    for (const { size, levels, seed, scene } of cases.filter((item) => item.seed === SEEDS[0])) {
      const label = `${size} ${levels} ${seed}`;
      for (let fineRow = 0; fineRow <= scene.rows * TERRAIN_FINE; fineRow++)
        for (let fineCol = 0; fineCol <= scene.cols * TERRAIN_FINE; fineCol++) {
          const weights = terrainAt(scene.terrain, fineCol / TERRAIN_FINE, fineRow / TERRAIN_FINE);
          const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
          assert.ok(total >= 250, `ponto ${fineCol},${fineRow} sem terreno (${total}) em ${label}`);
          const point = reliefAt(scene.relief, fineCol, fineRow);
          if (point.level === 0) continue;
          assert.deepEqual(point, { level: 1, soft: false, dune: 0 }, `relevo em ${label}`);
          assert.ok((weights.stone ?? 0) >= 127, `degrau fora da pedra em ${fineCol},${fineRow} em ${label}`);
        }
      for (let row = scene.arena.row; row < scene.arena.row + scene.arena.side; row++)
        for (let col = scene.arena.col; col < scene.arena.col + scene.arena.side; col++)
          assert.equal(reliefAt(scene.relief, col * TERRAIN_FINE + 2, row * TERRAIN_FINE + 2).level, 0, `degrau na arena em ${label}`);
    }
  });

  it("os níveis mudam o que devem: mar, rochas e enfeites", () => {
    for (const size of SCENE_SIZE_IDS)
      for (const seed of SEEDS) {
        const scene = (levels: Level[]) => generateScene({ kind: "coast", size, levels, seed }, "preview");
        assert.ok(scene([2, 1, 1]).ground.count("sea") > scene([0, 1, 1]).ground.count("sea"), `mar em ${size} ${seed}`);
        const rocky = (levels: Level[]) => scene(levels).ground.count("stone") + scene(levels).props.filter((prop) => prop.kind === "boulder").length;
        assert.ok(rocky([1, 2, 1]) > rocky([1, 0, 1]), `rochas em ${size} ${seed}`);
        const count = (levels: Level[]) => scene(levels).props.filter((prop) => !TREES.has(prop.kind) && prop.kind !== "boulder").length;
        assert.ok(count([1, 1, 2]) > count([1, 1, 0]), `enfeites em ${size} ${seed}`);
      }
  });
});

describe("gerador de cena: mar", () => {
  const cases = casesOf("sea");
  const IN_SEA: ReadonlySet<string> = new Set(["rowboat", "sailboat", "boulder", "stones", "wreckage"]);
  const ON_GRASS_ONLY: ReadonlySet<string> = new Set(["palm", "bush", "tallGrass", "flowers"]);
  const groundAt = (scene: GeneratedScene, x: number, y: number) => scene.ground.get(Math.floor(x), Math.floor(y));
  /** Tamanho de cada pedaço de chão andável (ilha), o da arena primeiro. */
  const landParts = (scene: GeneratedScene): number[] => {
    const seen = walkFrom(scene, { col: scene.arena.col, row: scene.arena.row });
    const sizes = [seen.count()];
    for (let row = 0; row < scene.rows; row++)
      for (let col = 0; col < scene.cols; col++) {
        if (!scene.walkable.get(col, row) || seen.get(col, row)) continue;
        const part = walkFrom(scene, { col, row });
        sizes.push(part.count());
        for (let partRow = 0; partRow < scene.rows; partRow++)
          for (let partCol = 0; partCol < scene.cols; partCol++) if (part.get(partCol, partRow)) seen.set(partCol, partRow, true);
      }
    return sizes;
  };

  it("mesma semente, mesmo mar; outra semente, outro", () => {
    const options: SceneGenOptions = { kind: "sea", size: "medium", levels: [1, 1, 1], seed: 42 };
    assert.equal(JSON.stringify(generateScene(options)), JSON.stringify(generateScene(options)));
    assert.notEqual(JSON.stringify(generateScene(options).props), JSON.stringify(generateScene({ ...options, seed: 43 }).props));
  });

  it("a prévia é a cena criada sem a pintura do chão", () => {
    for (const item of cases.filter((_, index) => index % 3 === 0)) {
      const preview = generateScene({ kind: "sea", size: item.size, levels: item.levels, seed: item.seed }, "preview");
      assert.deepEqual(preview.terrain, {});
      assert.deepEqual(preview.relief, {});
      const { terrain: _terrain, relief: _relief, ...layout } = item.scene;
      const { terrain: _noTerrain, relief: _noRelief, ...previewLayout } = preview;
      assert.equal(JSON.stringify(previewLayout), JSON.stringify(layout), `${item.size} ${item.levels} ${item.seed}`);
    }
  });

  it("mar em toda a borda; a arena fica na maior ilha, em terra, e toda ela se alcança da arena", () => {
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      assert.equal(scene.indoor, false);
      assert.equal(scene.torches.length, 0);
      for (let col = 0; col < scene.cols; col++)
        assert.ok(scene.ground.get(col, 0) === "sea" && scene.ground.get(col, scene.rows - 1) === "sea", `terra na borda em ${label}`);
      for (let row = 0; row < scene.rows; row++)
        assert.ok(scene.ground.get(0, row) === "sea" && scene.ground.get(scene.cols - 1, row) === "sea", `terra na borda em ${label}`);
      const { arena } = scene;
      assert.ok(arena.side >= (size === "small" ? 6 : 8), `arena de ${arena.side} em ${label}`);
      for (let row = arena.row; row < arena.row + arena.side; row++)
        for (let col = arena.col; col < arena.col + arena.side; col++) assert.notEqual(scene.ground.get(col, row), "sea", `arena no mar em ${label}`);
      const [arenaPart, ...others] = landParts(scene);
      assert.ok(
        others.every((part) => part < arenaPart),
        `ilhota maior que a ilha da arena em ${label}`,
      );
    }
  });

  it("ilhotas pelo nível; objetos no lugar deles e sem encavalar; barcos a remo encostados na areia", () => {
    let fewIslets = 0;
    let manyIslets = 0;
    for (const { size, levels, seed, scene } of cases) {
      const label = `${size} ${levels} ${seed}`;
      if (levels[0] === 0) fewIslets += landParts(scene).length - 1;
      if (levels[0] === 2) manyIslets += landParts(scene).length - 1;
      const { arena } = scene;
      assert.ok(scene.props.length <= OUTDOOR_PROP_BUDGET, `${scene.props.length} objetos em ${label}`);
      for (const [index, prop] of scene.props.entries()) {
        assert.deepEqual(parseProp(prop), prop, `objeto em ${label}`);
        const kind = groundAt(scene, prop.col, prop.row);
        if (kind === "sea") assert.ok(IN_SEA.has(prop.kind), `${prop.kind} no mar em ${label}`);
        if (prop.kind === "sailboat") assert.equal(kind, "sea", `barco a vela fora do mar em ${label}`);
        if (ON_GRASS_ONLY.has(prop.kind)) assert.ok(["grass", "grassDry", "dirt"].includes(kind), `${prop.kind} fora da grama em ${label}`);
        if (prop.kind === "rowboat") {
          const besideSand = [-1, 0, 1].some((stepRow) => [-1, 0, 1].some((stepCol) => groundAt(scene, prop.col + stepCol, prop.row + stepRow) === "sand"));
          assert.ok(besideSand, `barco a remo longe da areia em ${label}`);
        }
        const inArena = prop.col >= arena.col && prop.col <= arena.col + arena.side && prop.row >= arena.row && prop.row <= arena.row + arena.side;
        assert.ok(!(prop.blocks && inArena), `${prop.kind} tapa a arena em ${label}`);
        for (const other of scene.props.slice(index + 1)) {
          const room = PROP_DEFAULTS[prop.kind].foot * prop.size + PROP_DEFAULTS[other.kind].foot * other.size;
          const alongCol = other.col - prop.col;
          const alongRow = other.row - prop.row;
          assert.ok(alongCol * alongCol + alongRow * alongRow >= room * room - 1e-9, `${prop.kind} e ${other.kind} encavalados em ${label}`);
        }
      }
    }
    assert.ok(manyIslets > fewIslets, `ilhotas: ${fewIslets} em Poucas, ${manyIslets} em Muitas`);
  });

  it("terreno em toda a moldura; outeiro suave fora da arena", () => {
    for (const { size, levels, seed, scene } of cases.filter((item) => item.seed === SEEDS[0])) assertOutdoorPaint(scene, `${size} ${levels} ${seed}`);
  });

  it("os níveis mudam o que devem: ilhas, rochas e barcos", () => {
    for (const size of SCENE_SIZE_IDS)
      for (const seed of SEEDS) {
        const scene = (levels: Level[]) => generateScene({ kind: "sea", size, levels, seed }, "preview");
        const count = (levels: Level[], kinds: readonly string[]) => scene(levels).props.filter((prop) => kinds.includes(prop.kind)).length;
        assert.ok(scene([2, 1, 1]).walkable.count() >= scene([0, 1, 1]).walkable.count(), `ilhas em ${size} ${seed}`);
        assert.ok(count([1, 2, 1], ["boulder", "stones"]) > count([1, 0, 1], ["boulder", "stones"]), `rochas em ${size} ${seed}`);
        assert.ok(count([1, 1, 2], ["rowboat", "sailboat", "wreckage"]) > count([1, 1, 0], ["rowboat", "sailboat", "wreckage"]), `barcos em ${size} ${seed}`);
      }
  });
});

describe("gerar cena (ação)", () => {
  const { ctx, client } = useServer();
  const game = () => ctx.server.store.game;
  const options: SceneGenOptions = { kind: "dungeon", size: "medium", levels: [1, 1, 1], seed: 99 };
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
    const preview = generateScene({ kind: "dungeon", size: "medium", levels: [1, 1, 1], seed: 99 });
    assert.deepEqual(withoutIds(stored.storeys[0].walls), preview.walls);
    assert.deepEqual(withoutIds(stored.storeys[0].torches), preview.torches);
    assert.deepEqual(withoutIds(stored.storeys[0].props), preview.props);
    assert.equal(preview.stairs.length, 1, "entrada por cima");
    assert.deepEqual(withoutIds(stored.storeys[0].stairs), preview.stairs);
    assert.ok(
      stored.storeys[0].stairs.every((stair) => stair.id.length > 0),
      "escada com id",
    );
    assert.deepEqual(stored.storeys[0].terrain, preview.terrain);
    assert.deepEqual(stored.storeys[0].floors, preview.floors);
    assert.deepEqual(stored.storeys[0].map.frame, { cols: 45, rows: 30, style: "stone" });
    assert.equal(stored.storeys[0].map.wallStyle, "stone");
    assert.equal(stored.storeys[0].map.image, null);
    assert.equal(stored.storeys[0].map.grid, undefined, "grid quadrado");
    assert.equal(entryScene(stored).weather.indoor, true);
    assert.equal(
      new Set([...stored.storeys[0].walls, ...stored.storeys[0].torches, ...stored.storeys[0].props].map((item) => item.id)).size,
      stored.storeys[0].walls.length + stored.storeys[0].torches.length + stored.storeys[0].props.length,
      "ids únicos",
    );

    assert.ok((await act(gm, "scene:switch", { id: sceneId })).ok);
    assert.equal(game().battle.storeys[0].walls.length, preview.walls.length);
    assert.equal(entryScene(game().battle).weather.indoor, true);
  });

  it("com `fog`, nasce coberta: ao abrir, o jogador não recebe paredes, objetos nem tochas (B-84)", async () => {
    const gm = await setup();
    const ana = await client("10.43.0.1");
    await join(ana, "Ana");
    const covered = await act(gm, "scene:generate", { ...options, name: "Cripta", fog: true });
    assert.ok(covered.ok);
    const [sceneId] = covered.ids ?? [];
    assert.equal(game().scenes.find((item) => item.id === sceneId)?.stored?.storeys[0].fog.enabled, true);
    const opened = stateWhere(ana, (state) => state.sceneId === sceneId);
    await act(gm, "scene:switch", { id: sceneId });
    const { battle } = await opened;
    assert.deepEqual([battle.fog.enabled, battle.walls, battle.props, battle.torches], [true, [], [], []]);
    assert.ok(game().battle.storeys[0].walls.length > 0);

    // Só coberta, os personagens não revelam; com `vision`, sim (B-102). Sem névoa, a visão não liga nada.
    const fogOf = (made: ActionResult) => game().scenes.find((item) => item.id === (made.ok && made.ids?.[0]))?.stored?.storeys[0].fog;
    assert.ok(!game().battle.storeys[0].fog.vision);
    const seeing = await act(gm, "scene:generate", { ...options, name: "Cripta à vista", fog: true, vision: true });
    assert.deepEqual([fogOf(seeing)?.enabled, fogOf(seeing)?.vision], [true, true]);
    const open = await act(gm, "scene:generate", { ...options, name: "Sem névoa", vision: true });
    assert.deepEqual([fogOf(open)?.enabled, fogOf(open)?.vision], [false, false]);
    assert.equal((await act(gm, "scene:generate", { ...options, name: "Y", fog: true, vision: "sim" } as never)).ok, false);

    // Sem o campo (a IA, versões anteriores), continua sem névoa; valor estranho é recusado.
    const plain = await act(gm, "scene:generate", { ...options, name: "Aberta" });
    assert.ok(plain.ok);
    assert.equal(game().scenes.find((item) => item.id === plain.ids?.[0])?.stored?.storeys[0].fog.enabled, false);
    assert.equal((await act(gm, "scene:generate", { ...options, name: "X", fog: "sim" } as never)).ok, false);
  });

  it("o rio sai com a ponte e a correnteza da prévia, com ids novos", async () => {
    const gm = await setup();
    const riverOptions: SceneGenOptions = { kind: "river", size: "medium", levels: [1, 1, 1], seed: 7 };
    const result = await act(gm, "scene:generate", { ...riverOptions, name: "Vau" });
    assert.ok(result.ok, result.ok ? "" : result.error);
    const stored = game().scenes.find((item) => item.id === result.ids?.[0])?.stored;
    assert.ok(stored);
    const preview = generateScene(riverOptions, "preview");
    assert.equal(preview.bridges.length, 1);
    assert.deepEqual(withoutIds(stored.storeys[0].bridges), preview.bridges);
    assert.deepEqual(withoutIds(stored.storeys[0].currents), preview.currents);
    assert.ok(
      [...stored.storeys[0].bridges, ...stored.storeys[0].currents].every((item) => item.id.length > 0),
      "sem id",
    );
    assert.notEqual(entryScene(stored).weather.indoor, true, "ao ar livre");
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
      [{ ...options, levels: [3, 0, 0], name: "X" }, /Densidade inválida/],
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
