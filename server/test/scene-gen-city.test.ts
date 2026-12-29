import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CellGrid,
  floorAt,
  GEN_CAPS,
  generateScene,
  houseAt,
  houseCorners,
  KIND_LEVELS,
  OUTDOOR_PROP_BUDGET,
  PROP_DEFAULTS,
  propClearance,
  SCENE_SIZE_IDS,
  SCENE_SIZES,
  sconceHasWall,
  TERRAIN_FINE,
  terrainAt,
  touchesWall,
  WALL_CLEARANCE,
  type GeneratedScene,
  type House,
  type Level,
  type LightPoint,
  type PropKind,
  type SceneSize,
  type Wall,
} from "@rpg/shared";
import { planCity } from "../../shared/src/sceneGen/cityPlan";
import { createOutdoorNoises } from "../../shared/src/sceneGen/outdoor";
import { createRandom } from "../../shared/src/sceneGen/random";
import { parseHouse } from "../src/actions/houses";
import { parseMapTorch } from "../src/actions/mapTorches";
import { parseProp } from "../src/actions/props";
import { parseWall } from "../src/actions/walls";
import { entryScene } from "../src/storey";
import { act, join, useServer } from "./helpers";

// Gerador de cena, cidade (B-68, docs/design/gerador.md).

/** 7 e 8 são cidades de interior; as outras, de comércio. */
const SEEDS = [1, 2, 7, 3, 8, 4];
const LEVEL_VALUES: readonly Level[] = [0, 1, 2];
const NORMAL: Level[] = [1, 1, 1, 1];
/** O lugar de cada linha de opção em `levels`. */
const [LANDMARK, HOUSES, INTERIORS, CLUTTER] = [0, 1, 2, 3];
const [NO_LANDMARK, CANAL, CITY_WALL] = LEVEL_VALUES;

/** Sem a pintura do chão (mais rápida), guardada: vários testes usam a mesma cena. */
const previews = new Map<string, GeneratedScene>();
function cityPreview(size: SceneSize, levels: Level[], seed: number): GeneratedScene {
  const key = `${size} ${levels} ${seed}`;
  const known = previews.get(key) ?? generateScene({ kind: "city", size, levels, seed }, "preview");
  previews.set(key, known);
  return known;
}
const withLevel = (line: number, level: Level) => NORMAL.map((value, index) => (index === line ? level : value));

/** Cada tamanho com cada marco e cada densidade. */
const cases = SCENE_SIZE_IDS.flatMap((size) =>
  LEVEL_VALUES.flatMap((landmark) =>
    LEVEL_VALUES.flatMap((level) =>
      SEEDS.slice(0, 4).map((seed) => {
        const levels: Level[] = [landmark, level, level, level];
        return { size, landmark, level, seed, levels, scene: cityPreview(size, levels, seed), label: `${size} ${levels} ${seed}` };
      }),
    ),
  ),
);

const withIds = (scene: GeneratedScene): Wall[] => scene.walls.map((wall, index) => ({ ...wall, id: `w${index}` }));
const roofHouses = (scene: GeneratedScene): House[] => (scene.houses ?? []).map((house, index) => ({ ...house, id: `h${index}` }));
const countKinds = (scene: GeneratedScene, kinds: readonly PropKind[]) => scene.props.filter((prop) => kinds.includes(prop.kind)).length;
const cellsOf = (scene: GeneratedScene) =>
  Array.from({ length: scene.cols * scene.rows }, (_, index) => ({ col: index % scene.cols, row: Math.floor(index / scene.cols) }));

/** O passo de uma casa à vizinha cruza a parede? Todas aqui são retas. */
function crosses(wall: Wall, from: { col: number; row: number }, to: { col: number; row: number }): boolean {
  const [low, high] = [
    { col: Math.min(wall.from.col, wall.to.col), row: Math.min(wall.from.row, wall.to.row) },
    { col: Math.max(wall.from.col, wall.to.col), row: Math.max(wall.from.row, wall.to.row) },
  ];
  const [left, right] = [Math.min(from.col, to.col) + 0.5, Math.max(from.col, to.col) + 0.5];
  const [top, bottom] = [Math.min(from.row, to.row) + 0.5, Math.max(from.row, to.row) + 0.5];
  return low.col <= right && high.col >= left && low.row <= bottom && high.row >= top;
}
/** As casas de `walkable` que se alcançam da área de luta sem atravessar `barriers`. */
function walkFromArena(scene: GeneratedScene, walkable: (col: number, row: number) => boolean, barriers: readonly Wall[]): CellGrid {
  const start = { col: scene.arena.col, row: scene.arena.row };
  const reached = new CellGrid(scene.cols, scene.rows);
  reached.set(start.col, start.row, true);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const [stepCol, stepRow] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const next = { col: cell.col + stepCol, row: cell.row + stepRow };
      if (next.col < 0 || next.row < 0 || next.col >= scene.cols || next.row >= scene.rows) continue;
      if (reached.get(next.col, next.row) || !walkable(next.col, next.row)) continue;
      if (barriers.some((wall) => crosses(wall, cell, next))) continue;
      reached.set(next.col, next.row, true);
      queue.push(next);
    }
  }
  return reached;
}
/** As casas com o centro debaixo de um telhado. */
function roofedCells(scene: GeneratedScene): CellGrid {
  const roofs = roofHouses(scene);
  const covered = new CellGrid(scene.cols, scene.rows);
  for (const { col, row } of cellsOf(scene)) if (houseAt(roofs, { x: col + 0.5, y: row + 0.5 })) covered.set(col, row, true);
  return covered;
}
/** Quanto dois telhados entram um no outro (casas), pelos eixos dos lados; ≤ 0 = separados. */
function overlapOf(one: House, other: House): number {
  const [first, second] = [houseCorners(one), houseCorners(other)];
  let least = Infinity;
  for (const corners of [first, second])
    for (const side of [0, 1]) {
      const axis = { x: corners[side + 1].x - corners[side].x, y: corners[side + 1].y - corners[side].y };
      const length = Math.hypot(axis.x, axis.y);
      const spread = (points: LightPoint[]) => points.map((point) => (point.x * axis.x + point.y * axis.y) / length);
      const [along, across] = [spread(first), spread(second)];
      least = Math.min(least, Math.min(Math.max(...along), Math.max(...across)) - Math.max(Math.min(...along), Math.min(...across)));
    }
  return least;
}

describe("gerador de cena: cidade", () => {
  it("mesma semente, mesma cena; outra semente, outra", () => {
    assert.deepEqual(KIND_LEVELS.city, ["landmark", "houses", "interiors", "clutter"]);
    const city = (seed: number) => generateScene({ kind: "city", size: "small", levels: NORMAL, seed });
    assert.equal(JSON.stringify(city(42)), JSON.stringify(city(42)));
    assert.notEqual(JSON.stringify(city(42).houses), JSON.stringify(city(43).houses));
  });

  it("a prévia é a cena criada sem a pintura do chão", () => {
    for (const { size, levels, seed, scene, label } of cases.filter((item) => item.seed === 1 && item.level === 1)) {
      const { terrain: _terrain, floors: _floors, relief: _relief, ...layout } = generateScene({ kind: "city", size, levels, seed });
      const { terrain, floors, relief, ...previewLayout } = scene;
      assert.deepEqual([terrain, floors, relief], [{}, {}, {}]);
      assert.equal(JSON.stringify(previewLayout), JSON.stringify(layout), label);
    }
  });

  it("objetos válidos, dentro da moldura, sem encavalar, fora das ruas, das paredes e das luzes; a área de luta livre", () => {
    for (const { size, scene, label } of cases) {
      const { arena, paths } = scene;
      const walls = withIds(scene);
      const doors = walls.filter((wall) => wall.door).map(({ door: _door, ...wall }) => wall);
      assert.equal(scene.indoor, false);
      assert.equal(arena.side, size === "small" ? 6 : 8, label);
      for (let row = arena.row; row < arena.row + arena.side; row++)
        for (let col = arena.col; col < arena.col + arena.side; col++)
          assert.equal(scene.ground.get(col, row), "cobble", `área de luta fora da praça em ${label}`);
      assert.ok(paths, label);
      assert.ok(scene.props.length <= OUTDOOR_PROP_BUDGET && scene.walls.length <= GEN_CAPS.walls, label);
      for (const [index, prop] of scene.props.entries()) {
        assert.deepEqual(parseProp(prop), prop, `objeto em ${label}`);
        const at = { x: prop.col, y: prop.row };
        assert.ok(prop.col >= 0 && prop.row >= 0 && prop.col <= scene.cols && prop.row <= scene.rows, `${prop.kind} fora em ${label}`);
        assert.ok(!paths.get(Math.floor(prop.col), Math.floor(prop.row)), `${prop.kind} na rua em ${label}`);
        assert.ok(!touchesWall(at, propClearance(prop.kind, prop.size), walls), `${prop.kind} na parede em ${label}`);
        assert.ok(!touchesWall(at, 0.6, doors), `${prop.kind} na porta em ${label}`);
        const inArena = prop.col >= arena.col && prop.col <= arena.col + arena.side && prop.row >= arena.row && prop.row <= arena.row + arena.side;
        assert.ok(!inArena, `${prop.kind} na área de luta em ${label}`);
        const foot = PROP_DEFAULTS[prop.kind].foot * prop.size;
        for (const torch of scene.torches) {
          if (torch.style === "candles") continue;
          assert.ok(Math.hypot(torch.col - prop.col, torch.row - prop.row) >= foot + 0.25, `${prop.kind} em cima da luz em ${label}`);
        }
        for (const other of scene.props.slice(index + 1)) {
          if (prop.kind === "tableware" || other.kind === "tableware") continue;
          const room = foot + PROP_DEFAULTS[other.kind].foot * other.size;
          assert.ok(Math.hypot(other.col - prop.col, other.row - prop.row) >= room - 1e-9, `${prop.kind} e ${other.kind} encavalados em ${label}`);
        }
      }
    }
  });

  it("paredes, pontes e luzes dentro da moldura e aceitas pelo servidor", () => {
    for (const { scene, landmark, label } of cases) {
      const walls = withIds(scene);
      for (const wall of scene.walls) {
        assert.notEqual(typeof parseWall(wall), "string", label);
        for (const end of [wall.from, wall.to])
          assert.ok(end.col >= 0 && end.row >= 0 && end.col <= scene.cols && end.row <= scene.rows, `parede fora em ${label}`);
      }
      assert.ok(scene.torches.length >= 4 && scene.torches.length <= GEN_CAPS.torches, `${scene.torches.length} luzes em ${label}`);
      for (const torch of scene.torches) {
        assert.notEqual(typeof parseMapTorch(torch), "string", label);
        const at = { x: torch.col, y: torch.row };
        if (torch.style === "sconce") assert.ok(sconceHasWall(at, walls), `arandela solta em ${label}`);
        else assert.ok(!touchesWall(at, WALL_CLEARANCE.torch, walls), `luz na parede em ${label}`);
      }
      assert.deepEqual(
        scene.bridges.map((bridge) => bridge.kind),
        landmark === CANAL ? ["stone", "plank"] : [],
        label,
      );
      const gates = scene.walls.filter((wall) => wall.door && wall.style === "iron").length;
      assert.equal(gates, landmark === CITY_WALL ? 2 : 0, `portão em ${label}`);
    }
  });

  it("da praça se chega a todo o chão andável pelas portas, às duas margens e aos quatro lados; sem passar por baixo de telhado, a todo quintal", () => {
    for (const { scene, landmark, label } of cases) {
      const solid = withIds(scene).filter((wall) => !wall.door);
      const reached = walkFromArena(scene, (col, row) => scene.walkable.get(col, row), solid);
      assert.equal(reached.count(), scene.walkable.count(), `lugar fechado em ${label}`);
      if (landmark !== CANAL) assert.equal(scene.walkable.count(), scene.cols * scene.rows, label);

      const roofed = roofedCells(scene);
      const outside = walkFromArena(scene, (col, row) => scene.walkable.get(col, row) && !roofed.get(col, row), solid);
      for (const col of [0, scene.cols - 1])
        assert.ok(Array.from({ length: scene.rows }, (_, row) => outside.get(col, row)).some(Boolean), `a rua principal não chega à coluna ${col} em ${label}`);
      const shut = cellsOf(scene).filter(({ col, row }) => scene.walkable.get(col, row) && !roofed.get(col, row) && !outside.get(col, row));
      // Um vão de uma ou duas casas entre os fundos não é quintal.
      const shutCells = new CellGrid(scene.cols, scene.rows);
      for (const { col, row } of shut) shutCells.set(col, row, true);
      for (const { col, row } of shut) {
        const square = [0, 1].every((aside) => shutCells.get(col + aside, row) && shutCells.get(col + aside, row + 1));
        assert.ok(!square, `quintal fechado em ${col},${row} ${label}`);
      }
    }
  });

  it("Casas: mais a cada nível, dentro da faixa do desenho; válidas, sem encavalar, fora das ruas, da água, dos prédios e da área de luta", () => {
    const planned = { small: [3, 6, 9], medium: [11, 16, 20], large: [18, 26, 34] };
    for (const size of SCENE_SIZE_IDS) {
      const averages = LEVEL_VALUES.map((level) => {
        const counts = SEEDS.map((seed) => {
          const roofs = roofHouses(cityPreview(size, withLevel(HOUSES, level), seed)).length;
          // No pequeno, a taverna e a loja ocupam o lugar de várias casas.
          assert.ok(
            roofs >= (size === "small" ? 2 : planned[size][level] * 0.55) && roofs <= planned[size][level],
            `${roofs} telhados em ${size} casas ${level} ${seed}`,
          );
          return roofs;
        });
        return counts.reduce((sum, count) => sum + count, 0) / counts.length;
      });
      assert.ok(averages[0] < averages[1] && averages[1] < averages[2], `telhados em ${size}: ${averages}`);
    }
    for (const { scene, label } of cases) {
      const roofs = roofHouses(scene);
      roofs.forEach((roof, index) => {
        const { id: _id, ...house } = roof;
        assert.deepEqual(parseHouse(house), house, label);
        assert.ok(
          houseCorners(roof).every(({ x, y }) => x >= 0 && y >= 0 && x <= scene.cols && y <= scene.rows),
          `telhado fora em ${label}`,
        );
        for (const other of roofs.slice(index + 1)) assert.ok(overlapOf(roof, other) < 0.02, `telhados encavalados em ${label}`);
      });
      const roofed = roofedCells(scene);
      for (const { col, row } of cellsOf(scene)) {
        if (!roofed.get(col, row)) continue;
        assert.ok(!scene.paths?.get(col, row), `telhado na rua em ${label}`);
        assert.ok(
          !["cobble", "flagstone", "plank", "waterShallow", "waterDeep"].includes(scene.ground.get(col, row)),
          `telhado na ${scene.ground.get(col, row)} em ${label}`,
        );
      }
      // Encostado na parede da casa pode; embaixo dela, não.
      const isUnder = ({ col, row }: { col: number; row: number }) =>
        [-0.02, 0.02].every((aside) => houseAt(roofs, { x: col + aside, y: row + aside }) && houseAt(roofs, { x: col + aside, y: row - aside }));
      for (const thing of [...scene.props, ...scene.torches]) assert.ok(!isUnder(thing), `algo debaixo do telhado em ${label}`);
      for (const wall of scene.walls)
        assert.equal(houseAt(roofs, { x: (wall.from.col + wall.to.col) / 2, y: (wall.from.row + wall.to.row) / 2 }), null, `parede no telhado em ${label}`);
      const drawings = new Set(roofs.map((roof) => `${roof.model} ${roof.cover} ${roof.seed % 3}`));
      assert.ok(drawings.size <= 12, `${drawings.size} desenhos de telhado em ${label}`);
    }
  });

  it("as casas olham para os quatro lados, e a frente de quase todas dá para a rua, a praça, o cais ou um beco", () => {
    // A frente fica embaixo com giro 0; os quartos de volta são no sentido do relógio.
    const fronts = [
      { x: 0, y: 1 },
      { x: -1, y: 0 },
      { x: 0, y: -1 },
      { x: 1, y: 0 },
    ];
    const depth = { hut: 3, house: 4, narrow: 5, townhouse: 6, lshape: 6, inn: 6 };
    for (const size of SCENE_SIZE_IDS) {
      const turns = new Set<number>();
      let tilted = 0;
      let facing = 0;
      let total = 0;
      for (const seed of SEEDS) {
        const scene = cityPreview(size, NORMAL, seed);
        const open = (x: number, y: number) =>
          scene.paths?.get(Math.floor(x), Math.floor(y)) || ["cobble", "flagstone"].includes(scene.ground.get(Math.floor(x), Math.floor(y)));
        for (const roof of roofHouses(scene)) {
          const quarter = Math.round(roof.rotation / 90) % 4;
          turns.add(quarter);
          if (roof.rotation % 90 !== 0) tilted++;
          total++;
          const front = fronts[quarter];
          const reach = depth[roof.model] / 2;
          if ([0.3, 1, 1.7, 2.4].some((step) => open(roof.col + front.x * (reach + step), roof.row + front.y * (reach + step)))) facing++;
        }
      }
      assert.equal(turns.size, 4, `giros em ${size}: ${[...turns]}`);
      assert.ok(facing / total >= 0.75, `só ${facing} de ${total} de frente em ${size}`);
      if (size !== "small") assert.ok(tilted > 0, `nenhuma casa torta em ${size}`);
    }
  });

  it("ruas menores do mesmo lado ficam longe uma da outra, com lugar para casas no meio", () => {
    for (const size of SCENE_SIZE_IDS)
      for (const landmark of LEVEL_VALUES)
        for (let seed = 1; seed <= 40; seed++) {
          const { cols, rows } = SCENE_SIZES[size];
          const { sideStreets } = planCity(createRandom(seed), createOutdoorNoises(seed), size, cols, rows, landmark);
          assert.ok(sideStreets.length >= 1, `sem rua menor em ${size} ${landmark} ${seed}`);
          for (const up of [true, false]) {
            const starts = sideStreets.filter(({ points }) => points[points.length - 1].y < 0 === up).map(({ points }) => points[0].x);
            starts.sort((one, other) => one - other);
            starts
              .slice(1)
              .forEach((start, index) => assert.ok(start - starts[index] >= 11 - 1e-9, `ruas a ${start - starts[index]} casas em ${size} ${landmark} ${seed}`));
          }
        }
  });

  it("Marco: o canal vai de borda a borda, raso na beira, com cais dos dois lados; sem ele não há água", () => {
    for (const { scene, size, landmark, label } of cases) {
      const isWater = (col: number, row: number) => scene.ground.get(col, row).startsWith("water");
      if (landmark !== CANAL) {
        assert.ok(!cellsOf(scene).some(({ col, row }) => isWater(col, row)), `água em ${label}`);
        continue;
      }
      const width = size === "small" ? 2 : 3;
      const wetCols = Array.from({ length: scene.cols }, (_, col) => col).filter((col) => isWater(col, 0));
      assert.equal(wetCols.length, width, `largura do canal em ${label}`);
      const quay = size === "small" ? 1 : 2;
      for (let row = 0; row < scene.rows; row++) {
        for (let col = 0; col < scene.cols; col++) assert.equal(isWater(col, row), wetCols.includes(col), `água em ${col},${row} ${label}`);
        for (let step = 1; step <= quay; step++)
          for (const col of [wetCols[0] - step, wetCols[width - 1] + step])
            assert.equal(scene.ground.get(col, row), "flagstone", `sem cais em ${col},${row} ${label}`);
      }
    }
  });

  it("praça com a feira e o chafariz (ou o poço, na cidade de interior), e as duas cidades aparecem", () => {
    const moods = new Set<string>();
    for (const { size, level, scene, label } of cases) {
      const centers = [countKinds(scene, ["fountain"]), countKinds(scene, ["well"])];
      assert.deepEqual([...centers].sort(), [0, 1], `${centers} no meio da praça em ${label}`);
      assert.ok(countKinds(scene, ["marketStall"]) >= 1, `sem feira em ${label}`);
      const covers = new Set((scene.houses ?? []).map((roof) => roof.cover));
      if (centers[0] === 1) assert.ok(!covers.has("thatch"), `palha na cidade de comércio em ${label}`);
      else assert.ok(!covers.has("clay") && !covers.has("slate"), `telha na cidade de interior em ${label}`);
      moods.add(`${size} ${centers[0]}`);
      if (level === 2 && size !== "small") assert.ok(countKinds(scene, ["clothesline"]) >= 1, `sem varal em ${label}`);
    }
    assert.equal(moods.size, 6, "as duas cidades nos três tamanhos");
  });

  it("Decorações: mais objetos a cada nível", () => {
    const everything = Object.keys(PROP_DEFAULTS) as PropKind[];
    // Com poucos interiores: a mobília é a mesma em todo nível e encobriria a diferença de fora.
    const outdoors = (level: Level) => withLevel(CLUTTER, level).map((value, index): Level => (index === INTERIORS ? 0 : value));
    for (const size of SCENE_SIZE_IDS) {
      const totals = LEVEL_VALUES.map((level) => SEEDS.reduce((sum, seed) => sum + countKinds(cityPreview(size, outdoors(level), seed), everything), 0));
      assert.ok(totals[0] * 1.2 < totals[1] && totals[1] * 1.2 < totals[2], `objetos em ${size}: ${totals}`);
    }
  });

  it("prédios com função: taverna, loja e capela no Normal; a capela é de pedra; na muralha, a casa da guarda", () => {
    for (const size of ["medium", "large"] as const)
      for (const landmark of LEVEL_VALUES) {
        let complete = 0;
        for (const seed of SEEDS) {
          const scene = cityPreview(size, withLevel(LANDMARK, landmark), seed);
          const label = `${size} marco ${landmark} ${seed}`;
          assert.ok(countKinds(scene, ["aleCask"]) >= 1 && countKinds(scene, ["counter"]) >= 2, `sem taverna em ${label}`);
          const [shops, chapels, racks] = [countKinds(scene, ["shelf"]), countKinds(scene, ["altar"]), countKinds(scene, ["weaponRack"])];
          assert.ok(chapels <= 1, label);
          if (shops >= 1 && chapels === 1) complete++;
          if (landmark === CITY_WALL) assert.ok(racks >= 1, `sem casa da guarda em ${label}`);
          const altar = scene.props.find((prop) => prop.kind === "altar");
          if (altar) assert.equal(scene.ground.get(Math.floor(altar.col), Math.floor(altar.row)), "flagstone", `capela sem piso de pedra em ${label}`);
        }
        assert.ok(complete >= SEEDS.length - 1, `loja e capela só em ${complete} de ${SEEDS.length} em ${size} marco ${landmark}`);
      }
  });

  it("de noite: todo cômodo tem luz, e a praça também, na frente da feira", () => {
    for (const { scene, label } of cases) {
      const solid = withIds(scene);
      const roofless = cellsOf(scene).filter(({ col, row }) => scene.ground.get(col, row) === "plank");
      const lit = new CellGrid(scene.cols, scene.rows);
      for (const torch of scene.torches) lit.set(Math.floor(torch.col), Math.floor(torch.row), true);
      const seen = new CellGrid(scene.cols, scene.rows);
      for (const cell of roofless) {
        if (seen.get(cell.col, cell.row)) continue;
        // O cômodo: as casas de tábua que se alcançam sem passar parede nem porta.
        const queue = [cell];
        seen.set(cell.col, cell.row, true);
        let lights = 0;
        for (let head = 0; head < queue.length; head++) {
          const here = queue[head];
          if (lit.get(here.col, here.row)) lights++;
          for (const [stepCol, stepRow] of /* prettier-ignore */ [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const next = { col: here.col + stepCol, row: here.row + stepRow };
            if (next.col < 0 || next.row < 0 || next.col >= scene.cols || next.row >= scene.rows || seen.get(next.col, next.row)) continue;
            if (scene.ground.get(next.col, next.row) !== "plank" || solid.some((wall) => crosses(wall, here, next))) continue;
            seen.set(next.col, next.row, true);
            queue.push(next);
          }
        }
        assert.ok(lights >= 1, `cômodo no escuro em ${cell.col},${cell.row} ${label}`);
      }
      const stalls = scene.props.filter((prop) => prop.kind === "marketStall");
      const lamps = scene.torches.filter((torch) => torch.style === "lantern");
      assert.ok(
        stalls.some((stall) => lamps.some((lamp) => lamp.row > stall.row + 0.9 && lamp.row < stall.row + 3 && Math.abs(lamp.col - stall.col) < 4)),
        `feira sem luz na frente em ${label}`,
      );
      const centerpiece = scene.props.find((prop) => prop.kind === "fountain" || prop.kind === "well");
      assert.ok(centerpiece, `praça sem chafariz nem poço em ${label}`);
      assert.ok(
        lamps.some((lamp) => Math.sqrt((lamp.col - centerpiece.col) ** 2 + (lamp.row - centerpiece.row) ** 2) < 3),
        `chafariz no escuro em ${label}`,
      );
    }
  });

  it("peça alta (balcão e prateleira) não sobe por cima da parede do alto da tela", () => {
    for (const { scene, label } of cases)
      for (const { kind, col, row } of scene.props) {
        if (kind !== "counter" && kind !== "bottleShelf" && kind !== "shelf") continue;
        const above = scene.walls.some(
          ({ from, to }) =>
            from.row === to.row && Math.min(from.col, to.col) <= col && Math.max(from.col, to.col) >= col && from.row <= row && row - from.row < 0.79,
        );
        assert.ok(!above, `${kind} em ${col},${row} encostado demais em ${label}`);
      }
  });

  it("com muralha e decorações, o posto da guarda fica perto do portão", () => {
    for (const size of ["medium", "large"] as const)
      for (let seed = 1; seed <= 6; seed++) {
        const scene = generateScene({ kind: "city", size, levels: withLevel(LANDMARK, CITY_WALL), seed });
        assert.ok(
          scene.torches.some((torch) => torch.style === "campfire"),
          `sem posto em ${size} ${seed}`,
        );
      }
  });

  it("chão: terreno em toda a moldura, e o calçamento pintado segue a prévia", () => {
    for (const size of SCENE_SIZE_IDS)
      for (const landmark of [NO_LANDMARK, CANAL, CITY_WALL]) {
        const scene = generateScene({ kind: "city", size, levels: withLevel(LANDMARK, landmark), seed: 2 });
        const label = `${size} marco ${landmark}`;
        for (let fineRow = 0; fineRow <= scene.rows * TERRAIN_FINE; fineRow += 2)
          for (let fineCol = 0; fineCol <= scene.cols * TERRAIN_FINE; fineCol += 2) {
            const weights = terrainAt(scene.terrain, fineCol / TERRAIN_FINE, fineRow / TERRAIN_FINE);
            assert.ok(Object.values(weights).reduce((sum, value) => sum + value, 0) >= 250, `ponto sem terreno em ${label}`);
          }
        for (const { col, row } of cellsOf(scene)) {
          const material = floorAt(scene.floors, (col + 0.5) * TERRAIN_FINE, (row + 0.5) * TERRAIN_FINE).material;
          const kind = scene.ground.get(col, row);
          assert.equal(material === "sett" || material === "cobble", kind === "cobble", `calçada em ${col},${row} ${label}`);
          assert.equal(material === "flagstone", kind === "flagstone", `laje em ${col},${row} ${label}`);
        }
      }
  });
});

describe("gerador de cena: cidade no servidor", () => {
  const { ctx, client } = useServer();

  it("a cena criada é a da prévia, com telhados, pontes e objetos, ao ar livre", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    const options = { kind: "city" as const, size: "small" as const, levels: NORMAL, seed: 5 };
    const result = await act(gm, "scene:generate", { ...options, name: "Cidade" });
    assert.ok(result.ok, result.ok ? "" : result.error);
    const stored = ctx.server.store.game.scenes.find((item) => item.id === result.ids?.[0])?.stored;
    assert.ok(stored);
    const expected = generateScene(options);
    assert.deepEqual(
      stored.storeys[0].houses.map(({ id: _id, ...house }) => house),
      expected.houses,
    );
    assert.deepEqual(
      [stored.storeys[0].walls.length, stored.storeys[0].bridges.length, stored.storeys[0].props.length],
      [expected.walls.length, 2, expected.props.length],
    );
    assert.deepEqual(stored.storeys[0].floors, expected.floors);
    assert.notEqual(entryScene(stored).weather.indoor, true);
  });
});
