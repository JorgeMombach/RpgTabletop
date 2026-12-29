import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bridgeLength,
  CellGrid,
  floorAt,
  GEN_CAPS,
  generateScene,
  houseAt,
  houseCorners,
  KIND_LEVELS,
  LIMITS,
  OUTDOOR_PROP_BUDGET,
  PROP_DEFAULTS,
  propClearance,
  reliefAt,
  SCENE_SIZE_IDS,
  sconceHasWall,
  seeThrough,
  TERRAIN_FINE,
  terrainAt,
  touchesWall,
  WALL_CLEARANCE,
  wallRooms,
  type GeneratedScene,
  type House,
  type Level,
  type PropKind,
  type SceneSize,
  type Wall,
} from "@rpg/shared";
import { parseHouse } from "../src/actions/houses";
import { parseMapTorch } from "../src/actions/mapTorches";
import { parseProp } from "../src/actions/props";
import { parseWall } from "../src/actions/walls";
import { entryScene } from "../src/storey";
import { act, join, useServer } from "./helpers";

// Gerador de cena, portões da cidade (B-68, docs/design/gerador.md).

const SEEDS = [1, 2, 3, 4, 5, 6];
const LEVEL_VALUES: readonly Level[] = [0, 1, 2];
const NORMAL: Level[] = [1, 2, 1, 1];
/** O lugar de cada linha de opção em `levels`. */
const [RAMPARTS, MOAT, HOUSES, CLUTTER] = [0, 1, 2, 3];

/** Sem a pintura do chão (mais rápida), guardada: vários testes usam a mesma cena. */
const previews = new Map<string, GeneratedScene>();
function gatesPreview(size: SceneSize, levels: Level[], seed: number): GeneratedScene {
  const key = `${size} ${levels} ${seed}`;
  const known = previews.get(key) ?? generateScene({ kind: "gates", size, levels, seed }, "preview");
  previews.set(key, known);
  return known;
}
const withLevel = (line: number, level: Level) => NORMAL.map((value, index) => (index === line ? level : value));

/** Cada tamanho com cada par de muralha e fosso, e as outras linhas acompanhando a muralha. */
const cases = SCENE_SIZE_IDS.flatMap((size) =>
  LEVEL_VALUES.flatMap((ramparts) =>
    LEVEL_VALUES.flatMap((moat) =>
      SEEDS.map((seed) => {
        const levels: Level[] = [ramparts, moat, ramparts, ramparts];
        return { size, ramparts, moat, seed, levels, scene: gatesPreview(size, levels, seed), label: `${size} ${levels} ${seed}` };
      }),
    ),
  ),
);

const countKinds = (scene: GeneratedScene, kinds: readonly PropKind[]) => scene.props.filter((prop) => kinds.includes(prop.kind)).length;
const withIds = (scene: GeneratedScene): Wall[] => scene.walls.map((wall, index) => ({ ...wall, id: `w${index}` }));

function insidePolygon(x: number, y: number, polygon: readonly number[]): boolean {
  let inside = false;
  for (let index = 0, previous = polygon.length - 2; index < polygon.length; previous = index, index += 2) {
    const [x1, y1, x2, y2] = [polygon[index], polygon[index + 1], polygon[previous], polygon[previous + 1]];
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside;
  }
  return inside;
}
function roofedCells(scene: GeneratedScene): CellGrid {
  const roofs = wallRooms(withIds(scene), scene.wallStyle);
  const roofed = new CellGrid(scene.cols, scene.rows);
  for (let row = 0; row < scene.rows; row++)
    for (let col = 0; col < scene.cols; col++) if (roofs.some((roof) => insidePolygon(col + 0.5, row + 0.5, roof))) roofed.set(col, row, true);
  return roofed;
}

/** O passo de uma casa à vizinha (de centro a centro) cruza a parede? Todas aqui são retas. */
function crosses(wall: Wall, from: { col: number; row: number }, to: { col: number; row: number }): boolean {
  const [low, high] = [
    { col: Math.min(wall.from.col, wall.to.col), row: Math.min(wall.from.row, wall.to.row) },
    { col: Math.max(wall.from.col, wall.to.col), row: Math.max(wall.from.row, wall.to.row) },
  ];
  const [left, right] = [Math.min(from.col, to.col) + 0.5, Math.max(from.col, to.col) + 0.5];
  const [top, bottom] = [Math.min(from.row, to.row) + 0.5, Math.max(from.row, to.row) + 0.5];
  return low.col <= right && high.col >= left && low.row <= bottom && high.row >= top;
}
/** As casas que se alcançam a partir de `start` sem atravessar `barriers`. */
function walkFrom(scene: GeneratedScene, start: { col: number; row: number }, barriers: readonly Wall[]): CellGrid {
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
      if (!scene.walkable.get(next.col, next.row) || reached.get(next.col, next.row)) continue;
      if (barriers.some((wall) => crosses(wall, cell, next))) continue;
      reached.set(next.col, next.row, true);
      queue.push(next);
    }
  }
  return reached;
}
const roofHouses = (scene: GeneratedScene): House[] => (scene.houses ?? []).map((house, index) => ({ ...house, id: `h${index}` }));
/** Os telhados da cidade, sem a casa da fazendinha. */
const townRoofs = (scene: GeneratedScene) => roofHouses(scene).filter((roof) => (roof.col - gateLeaves(scene, "wood")[0].from.col) * outwardOf(scene) < 0);
const arenaCorner = ({ arena }: GeneratedScene) => ({ col: arena.col, row: arena.row });
/** As folhas do portão: madeira aberta por fora, grade fechada por dentro. */
const gateLeaves = (scene: GeneratedScene, style: "wood" | "iron") =>
  withIds(scene).filter((wall) => wall.door && wall.thickness === 0.3 && wall.style === style);
/** O lado de fora fica à direita (1) ou à esquerda (-1). */
const outwardOf = (scene: GeneratedScene) => (scene.arena.col + scene.arena.side / 2 > gateLeaves(scene, "iron")[0].from.col ? 1 : -1);

describe("gerador de cena: portões da cidade", () => {
  it("mesma semente, mesma cena; outra semente, outra", () => {
    assert.deepEqual(KIND_LEVELS.gates, ["ramparts", "moat", "houses", "clutter"]);
    const gates = (seed: number) => generateScene({ kind: "gates", size: "small", levels: NORMAL, seed });
    assert.equal(JSON.stringify(gates(42)), JSON.stringify(gates(42)));
    assert.notEqual(JSON.stringify(gates(42).props), JSON.stringify(gates(43).props));
  });

  it("a prévia é a cena criada sem a pintura do chão", () => {
    for (const { size, levels, seed, scene, label } of cases.filter((item) => item.seed === 1)) {
      const { terrain: _terrain, floors: _floors, relief: _relief, ...layout } = generateScene({ kind: "gates", size, levels, seed });
      const { terrain, floors, relief, ...previewLayout } = scene;
      assert.deepEqual([terrain, floors, relief], [{}, {}, {}]);
      assert.equal(JSON.stringify(previewLayout), JSON.stringify(layout), label);
    }
  });

  it("objetos válidos, dentro da moldura, sem encavalar, fora das passagens, das paredes e das luzes; a área de luta livre", () => {
    for (const { size, scene, label } of cases) {
      const { arena, paths } = scene;
      const walls = withIds(scene);
      const doors = walls.filter((wall) => wall.door).map(({ door: _door, ...wall }) => wall);
      assert.equal(scene.indoor, false);
      assert.equal(arena.side, size === "small" ? 6 : 8, label);
      assert.ok(
        arena.col >= 0 && arena.row >= 0 && arena.col + arena.side <= scene.cols && arena.row + arena.side <= scene.rows,
        `área de luta fora em ${label}`,
      );
      assert.ok(paths, label);
      assert.ok(scene.props.length <= OUTDOOR_PROP_BUDGET && scene.walls.length <= GEN_CAPS.walls, label);
      for (const [index, prop] of scene.props.entries()) {
        assert.deepEqual(parseProp(prop), prop, `objeto em ${label}`);
        const at = { x: prop.col, y: prop.row };
        assert.ok(prop.col >= 0 && prop.row >= 0 && prop.col <= scene.cols && prop.row <= scene.rows, `${prop.kind} fora em ${label}`);
        assert.ok(!paths.get(Math.floor(prop.col), Math.floor(prop.row)), `${prop.kind} na passagem em ${label}`);
        assert.ok(!touchesWall(at, propClearance(prop.kind, prop.size), walls), `${prop.kind} na parede em ${label}`);
        assert.ok(!touchesWall(at, 0.6, doors), `${prop.kind} na porta em ${label}`);
        const inArena = prop.col >= arena.col && prop.col <= arena.col + arena.side && prop.row >= arena.row && prop.row <= arena.row + arena.side;
        assert.ok(!inArena, `${prop.kind} na área de luta em ${label}`);
        const foot = PROP_DEFAULTS[prop.kind].foot * prop.size;
        for (const torch of scene.torches) {
          if (torch.style === "candles") continue;
          const [alongCol, alongRow] = [torch.col - prop.col, torch.row - prop.row];
          assert.ok(alongCol * alongCol + alongRow * alongRow >= (foot + 0.25) * (foot + 0.25), `${prop.kind} em cima da luz em ${label}`);
        }
        for (const other of scene.props.slice(index + 1)) {
          if (prop.kind === "tableware" || other.kind === "tableware") continue;
          const room = foot + PROP_DEFAULTS[other.kind].foot * other.size;
          const [alongCol, alongRow] = [other.col - prop.col, other.row - prop.row];
          assert.ok(alongCol * alongCol + alongRow * alongRow >= room * room - 1e-9, `${prop.kind} e ${other.kind} encavalados em ${label}`);
        }
      }
    }
  });

  it("paredes, escadas, ponte e luzes dentro da moldura e aceitas pelo servidor", () => {
    for (const { scene, moat, label } of cases) {
      const walls = withIds(scene);
      for (const wall of scene.walls) {
        assert.notEqual(typeof parseWall(wall), "string", label);
        for (const end of [wall.from, wall.to])
          assert.ok(end.col >= 0 && end.row >= 0 && end.col <= scene.cols && end.row <= scene.rows, `parede fora em ${label}`);
      }
      assert.ok(scene.torches.length >= 8 && scene.torches.length <= GEN_CAPS.torches, `${scene.torches.length} luzes em ${label}`);
      for (const torch of scene.torches) {
        assert.notEqual(typeof parseMapTorch(torch), "string", label);
        const at = { x: torch.col, y: torch.row };
        if (torch.style === "sconce") assert.ok(sconceHasWall(at, walls), `arandela solta em ${label}`);
        else assert.ok(!touchesWall(at, WALL_CLEARANCE.torch, walls), `luz na parede em ${label}`);
      }
      assert.equal(scene.bridges.length, moat === 0 ? 0 : 1, label);
      for (const bridge of scene.bridges) {
        assert.equal(bridge.width, 3);
        assert.ok(bridgeLength(bridge) >= 2.5 && bridge.to.x > 0 && bridge.to.x < scene.cols, `ponte em ${label}`);
      }
      assert.ok(scene.stairs.length <= LIMITS.stairs);
    }
  });

  it("todo o chão andável se alcança da área de luta pelas portas; só o fundo do fosso com água não se anda", () => {
    for (const { scene, moat, label } of cases) {
      const total = scene.cols * scene.rows;
      if (moat < 2) assert.equal(scene.walkable.count(), total, `chão não andável em ${label}`);
      else assert.equal(scene.walkable.count(), total - scene.ground.count("waterDeep") + deepUnderBridge(scene), label);
      const solid = withIds(scene).filter((wall) => !wall.door);
      assert.equal(walkFrom(scene, arenaCorner(scene), solid).count(), scene.walkable.count(), `lugar fechado em ${label}`);
    }
  });
  /** Casas de água funda debaixo da ponte: andáveis. */
  function deepUnderBridge(scene: GeneratedScene): number {
    let cells = 0;
    for (let row = 0; row < scene.rows; row++)
      for (let col = 0; col < scene.cols; col++) if (scene.ground.get(col, row) === "waterDeep" && scene.walkable.get(col, row)) cells++;
    return cells;
  }

  it("o portão é a única passagem: a madeira sai aberta e a grade, fechada, separa a cidade do campo", () => {
    for (const { scene, label } of cases) {
      const [wood, iron] = [gateLeaves(scene, "wood"), gateLeaves(scene, "iron")];
      assert.deepEqual([wood.length, iron.length], [2, 2], label);
      assert.ok(wood.every((leaf) => leaf.door?.open) && iron.every((leaf) => !leaf.door?.open && seeThrough(leaf.style)), label);
      const cityEdge = { col: outwardOf(scene) === 1 ? 0 : scene.cols - 1, row: Math.floor(iron[0].from.row) };
      const closed = withIds(scene).filter((wall) => !wall.door?.open);
      const doorsShut = withIds(scene).filter((wall) => !wall.door || iron.some((leaf) => leaf.id === wall.id));
      assert.ok(!walkFrom(scene, arenaCorner(scene), closed).get(cityEdge.col, cityEdge.row), `cidade aberta em ${label}`);
      // Nem abrindo as outras portas (torres, escadas) se entra sem passar pela grade.
      assert.ok(!walkFrom(scene, arenaCorner(scene), doorsShut).get(cityEdge.col, cityEdge.row), `outra entrada em ${label}`);
      const ironShut = withIds(scene).filter((wall) => !wall.door);
      assert.ok(walkFrom(scene, arenaCorner(scene), ironShut).get(cityEdge.col, cityEdge.row), `portão sem passagem em ${label}`);
    }
  });

  it("Muralha: simples sem subida; com passarela, duas escadas e ameias; fortificada, mais torres (menos no pequeno) e balistas", () => {
    for (const size of SCENE_SIZE_IDS)
      for (const seed of SEEDS) {
        const [plain, walkway, fortified] = LEVEL_VALUES.map((level) => gatesPreview(size, withLevel(RAMPARTS, level), seed));
        const label = `${size} ${seed}`;
        const thick = (scene: GeneratedScene) => scene.walls.filter((wall) => wall.style === "rampart").length;
        assert.deepEqual([thick(plain), thick(walkway), thick(fortified)], [2, 0, 0], label);
        assert.deepEqual([plain.stairs.length, walkway.stairs.length, fortified.stairs.length], [0, 2, 2], label);
        for (const stair of walkway.stairs) {
          assert.deepEqual([stair.exit, stair.material, stair.shape], ["landing", "stone", "path"]);
          // o alto encosta na parede de dentro: nenhuma faixa de terra entre o último degrau e a porta
          const top = stair.points[stair.points.length - 1];
          const door = walkway.walls.find(
            (wall) =>
              wall.door &&
              wall.from.col === wall.to.col &&
              Math.abs(wall.from.col - top.x) < 0.01 &&
              Math.abs((wall.from.row + wall.to.row) / 2 - top.y) < 1.01,
          );
          assert.ok(door, `escada longe da porta em ${label}`);
        }
        const braziers = (scene: GeneratedScene) => scene.torches.filter((torch) => torch.style === "brazier").length;
        const towers = 2 + (size === "small" ? 0 : size === "medium" ? 2 : 4);
        assert.deepEqual([braziers(plain), braziers(walkway), braziers(fortified)], [2, 2, towers], label);
        assert.deepEqual([countKinds(plain, ["ballista"]), countKinds(walkway, ["ballista"]), countKinds(fortified, ["ballista"])], [0, 0, towers], label);
        // Apontadas para fora.
        for (const prop of fortified.props) if (prop.kind === "ballista") assert.equal(prop.rotation, outwardOf(fortified) === 1 ? 0 : 180, label);
      }
  });

  it("da rua não se vê a passarela nem o campo por cima da muralha: a parede de dentro é inteira e tapa; a de fora deixa ver", () => {
    for (const { scene, ramparts, label } of cases) {
      if (ramparts === 0) continue;
      const outward = outwardOf(scene);
      const walls = withIds(scene);
      const opaque = walls.filter((wall) => !seeThrough(wall.style) && !wall.door?.open);
      const fence = walls.filter((wall) => wall.style === "battlement");
      assert.ok(fence.length >= 6, label);
      const iron = gateLeaves(scene, "iron");
      const gateRows = iron.flatMap((leaf) => [leaf.from.row, leaf.to.row]);
      for (let row = 0; row < scene.rows; row++) {
        const middle = row + 0.5;
        if (middle > Math.min(...gateRows) && middle < Math.max(...gateRows)) continue;
        // Uma linha reta da cidade ao campo, na altura do meio da casa.
        const hits = (list: readonly Wall[]) =>
          list.filter(
            (wall) => wall.from.col === wall.to.col && Math.min(wall.from.row, wall.to.row) <= middle && Math.max(wall.from.row, wall.to.row) >= middle,
          );
        const nearest = Math.max(...hits(fence).map((wall) => wall.from.col * outward));
        const wallsAcross = hits(opaque).filter((wall) => Math.abs(wall.from.col * outward - nearest) <= 4);
        assert.ok(
          wallsAcross.some((wall) => wall.from.col * outward < nearest),
          `linha ${row} aberta em ${label}`,
        );
        assert.ok(!wallsAcross.some((wall) => wall.from.col * outward >= nearest), `linha ${row} tapada por fora em ${label}`);
      }
    }
  });

  it("Fosso: nenhum, seco (um degrau abaixo) ou com água (raso na beira), de borda a borda", () => {
    for (const size of SCENE_SIZE_IDS)
      for (const level of LEVEL_VALUES) {
        const scene = generateScene({ kind: "gates", size, levels: withLevel(MOAT, level), seed: 3 });
        const label = `${size} fosso ${level}`;
        const wetRows = Array.from({ length: scene.rows }, (_, row) =>
          Array.from({ length: scene.cols }, (_, col) => scene.ground.get(col, row)).some((kind) => kind.startsWith("water")),
        );
        assert.ok(level === 2 ? wetRows.every(Boolean) : !wetRows.some(Boolean), `água em ${label}`);
        const gateX = gateLeaves(scene, "wood")[0].from.col;
        const inMoat = gateX + outwardOf(scene);
        const levels = [1, scene.rows - 1].map((row) => reliefAt(scene.relief, inMoat * TERRAIN_FINE, row * TERRAIN_FINE).level);
        assert.deepEqual(levels, level === 1 ? [-1, -1] : [0, 0], `degrau em ${label}`);
      }
  });

  it("Casas: a da guarda e mais uma aberta no médio e no grande, com telhado de verdade, cama e lanterna; passarela, torres e passagem a céu aberto", () => {
    for (const size of SCENE_SIZE_IDS)
      for (const level of LEVEL_VALUES)
        for (const seed of SEEDS) {
          const scene = gatesPreview(size, withLevel(HOUSES, level), seed);
          const label = `${size} casas ${level} ${seed}`;
          const roofed = roofedCells(scene);
          for (let row = 0; row < scene.rows; row++)
            for (let col = 0; col < scene.cols; col++)
              if (scene.ground.get(col, row) === "plank") assert.ok(roofed.get(col, row), `tábua a céu aberto em ${col},${row} ${label}`);
          const barn = size !== "small" ? 42 : 0;
          assert.ok(roofed.count() - scene.ground.count("plank") <= barn, `só o celeiro tem chão de terra em ${label}`);
          const openHouses = size === "small" ? 1 : 2;
          assert.ok(countKinds(scene, ["bed"]) >= openHouses, `casa sem cama em ${label}`);
          assert.ok(scene.torches.filter((torch) => torch.style === "lantern").length >= openHouses, `porta sem lanterna em ${label}`);
          assert.ok(countKinds(scene, ["weaponRack"]) >= 1, `guarda sem armas em ${label}`);
        }
  });

  it("Casas só de telhado: mais a cada nível, válidas, sem encavalar, e nada debaixo delas nem na rua, na escada e na área de luta", () => {
    const least = { small: [1, 1, 1], medium: [2, 3, 4], large: [4, 7, 6] };
    for (const size of SCENE_SIZE_IDS) {
      const averages = LEVEL_VALUES.map((level) => {
        const counts = SEEDS.map((seed) => {
          const roofs = townRoofs(gatesPreview(size, withLevel(HOUSES, level), seed)).length;
          assert.ok(roofs >= least[size][level], `${roofs} telhados em ${size} casas ${level} ${seed}`);
          return roofs;
        });
        return counts.reduce((sum, count) => sum + count, 0) / counts.length;
      });
      // No pequeno com passarela, as escadas tomam o lugar da terceira.
      assert.ok(averages[0] < averages[1] && (size === "small" ? averages[1] <= averages[2] : averages[1] < averages[2]), `telhados em ${size}: ${averages}`);
    }
    for (const { scene, label } of cases) {
      const roofs = roofHouses(scene);
      const covered = new CellGrid(scene.cols, scene.rows);
      for (const roof of roofs) {
        const { id: _id, ...house } = roof;
        assert.deepEqual(parseHouse(house), house, label);
        const corners = houseCorners(roof);
        assert.ok(
          corners.every(({ x, y }) => x >= 1 && y >= 1 && x <= scene.cols - 1 && y <= scene.rows - 1),
          `telhado fora em ${label}`,
        );
        const [left, top] = [Math.min(...corners.map(({ x }) => x)), Math.min(...corners.map(({ y }) => y))];
        const [right, bottom] = [Math.max(...corners.map(({ x }) => x)), Math.max(...corners.map(({ y }) => y))];
        for (let row = top; row < bottom; row++)
          for (let col = left; col < right; col++) {
            assert.ok(Number.isInteger(row) && Number.isInteger(col), `telhado fora do grid em ${label}`);
            assert.ok(!covered.get(col, row), `telhados encavalados em ${label}`);
            covered.set(col, row, true);
            assert.ok(!scene.paths?.get(col, row), `telhado na passagem em ${label}`);
            assert.ok(
              !["cobble", "flagstone", "plank", "waterShallow", "waterDeep"].includes(scene.ground.get(col, row)),
              `telhado na ${scene.ground.get(col, row)} em ${label}`,
            );
            const inArena =
              col >= scene.arena.col && col < scene.arena.col + scene.arena.side && row >= scene.arena.row && row < scene.arena.row + scene.arena.side;
            assert.ok(!inArena, `telhado na área de luta em ${label}`);
          }
      }
      for (const thing of [...scene.props, ...scene.torches])
        assert.equal(houseAt(roofs, { x: thing.col, y: thing.row }), null, `algo debaixo do telhado em ${label}`);
      for (const wall of scene.walls)
        assert.equal(houseAt(roofs, { x: (wall.from.col + wall.to.col) / 2, y: (wall.from.row + wall.to.row) / 2 }), null, `parede no telhado em ${label}`);
      const drawings = new Set(roofs.map((roof) => `${roof.model} ${roof.cover} ${roof.seed % 3}`));
      assert.ok(drawings.size <= 14, `${drawings.size} desenhos de telhado em ${label}`);
    }
  });

  it("calçamento: na cidade de comércio até a borda, na rural só perto do portão; nunca do lado de fora; a pintura segue a prévia", () => {
    const moods = new Set<string>();
    for (const { size, scene, label } of cases) {
      const outward = outwardOf(scene);
      const gateX = gateLeaves(scene, "iron")[0].from.col;
      const edge = outward === 1 ? 0 : scene.cols - 1;
      const paved = (col: number) => Array.from({ length: scene.rows }, (_, row) => scene.ground.get(col, row)).filter((kind) => kind === "cobble").length;
      assert.ok(paved(gateX + (outward === 1 ? -1 : 0)) >= 2, `sem pedra no portão em ${label}`);
      for (let col = 0; col < scene.cols; col++) if ((col + 0.5 - gateX) * outward > 0) assert.equal(paved(col), 0, `calçado fora em ${label}`);
      moods.add(`${size} ${paved(edge) > 0}`);
      // Um trecho só em cada coluna: entre a feira, o largo e a rua não sobra buraco de terra.
      for (let col = 0; col < scene.cols; col++) {
        const stones = Array.from({ length: scene.rows }, (_, row) => row).filter((row) => scene.ground.get(col, row) === "cobble");
        if (stones.length > 0) assert.equal(stones[stones.length - 1] - stones[0] + 1, stones.length, `buraco no calçado, coluna ${col}, em ${label}`);
      }
      const covers = new Set(townRoofs(scene).map((roof) => roof.cover));
      if (paved(edge) > 0) assert.ok(!covers.has("thatch"), `palha na cidade de comércio em ${label}`);
      else assert.ok(!covers.has("clay") && !covers.has("slate"), `telha na cidade rural em ${label}`);
    }
    assert.equal(moods.size, 6, "as duas cidades nos três tamanhos");
    for (const size of SCENE_SIZE_IDS) {
      const scene = generateScene({ kind: "gates", size, levels: NORMAL, seed: 2 });
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          const material = floorAt(scene.floors, (col + 0.5) * TERRAIN_FINE, (row + 0.5) * TERRAIN_FINE).material;
          assert.equal(material === "sett" || material === "cobble", scene.ground.get(col, row) === "cobble", `pedra em ${col},${row} ${size}`);
        }
    }
  });

  it("Decorações: mais a cada nível; tronco do normal para cima, e a fazendinha do lado de fora, com celeiro e curral no médio e no grande", () => {
    for (const size of SCENE_SIZE_IDS) {
      const average = (level: Level, kinds: readonly PropKind[]) =>
        SEEDS.reduce((sum, seed) => sum + countKinds(gatesPreview(size, withLevel(CLUTTER, level), seed), kinds), 0) / SEEDS.length;
      const everything = Object.keys(PROP_DEFAULTS) as PropKind[];
      const totals = LEVEL_VALUES.map((level) => average(level, everything));
      assert.ok(totals[0] * 1.3 < totals[1] && totals[1] * 1.3 < totals[2], `objetos em ${size}: ${totals}`);
      assert.deepEqual([average(0, ["pillory"]), average(1, ["pillory"])], [0, 1], `tronco em ${size}`);
      const stalls = LEVEL_VALUES.map((level) => average(level, ["marketStall"]));
      assert.ok(stalls[0] >= 1 && stalls[2] > stalls[0], `barracas em ${size}: ${stalls}`);
      for (const seed of SEEDS) {
        const scene = gatesPreview(size, withLevel(CLUTTER, 2), seed);
        const gateX = gateLeaves(scene, "wood")[0].from.col;
        const isOutside = (col: number) => (col - gateX) * outwardOf(scene) > 0;
        const crops = scene.props.filter((prop) => prop.kind === "wheat" || prop.kind === "corn");
        assert.ok(crops.length > 0 && crops.every((crop) => isOutside(crop.col)), `campos em ${size} ${seed}`);
        assert.equal(roofHouses(scene).filter((roof) => isOutside(roof.col)).length, 1, `casa da fazenda em ${size} ${seed}`);
        const fences = scene.walls.filter((wall) => wall.style === "fence");
        assert.equal(fences.length > 0, size !== "small", `curral em ${size} ${seed}`);
        assert.ok(
          fences.every((fence) => isOutside(fence.from.col)),
          `curral na cidade em ${size} ${seed}`,
        );
      }
    }
  });

  it("chão: terreno em toda a moldura; a estrada vai de uma borda curta à outra", () => {
    for (const size of SCENE_SIZE_IDS) {
      const scene = generateScene({ kind: "gates", size, levels: NORMAL, seed: 5 });
      for (let fineRow = 0; fineRow <= scene.rows * TERRAIN_FINE; fineRow += 2)
        for (let fineCol = 0; fineCol <= scene.cols * TERRAIN_FINE; fineCol += 2) {
          const weights = terrainAt(scene.terrain, fineCol / TERRAIN_FINE, fineRow / TERRAIN_FINE);
          assert.ok(Object.values(weights).reduce((sum, value) => sum + value, 0) >= 250, `ponto sem terreno em ${size}`);
        }
      for (const col of [0, scene.cols - 1])
        assert.ok(Array.from({ length: scene.rows }, (_, row) => scene.paths?.get(col, row)).some(Boolean), `estrada não chega à coluna ${col} em ${size}`);
    }
  });
});

describe("gerador de cena: portões da cidade no servidor", () => {
  const { ctx, client } = useServer();

  it("a cena criada é a da prévia, com muralha, escadas, ponte e objetos, ao ar livre", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    const options = { kind: "gates" as const, size: "small" as const, levels: NORMAL, seed: 5 };
    const result = await act(gm, "scene:generate", { ...options, name: "Portões" });
    assert.ok(result.ok, result.ok ? "" : result.error);
    const stored = ctx.server.store.game.scenes.find((item) => item.id === result.ids?.[0])?.stored;
    assert.ok(stored);
    const expected = generateScene(options);
    assert.deepEqual(
      stored.storeys[0].props.map(({ id: _id, ...prop }) => prop),
      expected.props,
    );
    assert.deepEqual(
      stored.storeys[0].houses.map(({ id: _id, ...house }) => house),
      expected.houses,
    );
    assert.ok((expected.houses ?? []).length >= 2);
    assert.deepEqual([stored.storeys[0].walls.length, stored.storeys[0].stairs.length, stored.storeys[0].bridges.length], [expected.walls.length, 2, 1]);
    assert.deepEqual(stored.storeys[0].terrain, expected.terrain);
    assert.deepEqual(stored.storeys[0].floors, expected.floors);
    assert.notEqual(entryScene(stored).weather.indoor, true);
  });
});
