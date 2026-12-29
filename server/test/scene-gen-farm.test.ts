import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CellGrid,
  generateScene,
  KIND_LEVELS,
  LIMITS,
  OUTDOOR_PROP_BUDGET,
  PROP_DEFAULTS,
  propClearance,
  SCENE_SIZE_IDS,
  sconceHasWall,
  TAVERN_LIGHT_COVER,
  TAVERN_LIGHT_REACH,
  TERRAIN_FINE,
  terrainAt,
  touchesWall,
  WALL_CLEARANCE,
  wallRooms,
  type GeneratedScene,
  type Level,
  type PropKind,
  type SceneSize,
  type Wall,
} from "@rpg/shared";
import { parseMapTorch } from "../src/actions/mapTorches";
import { parseProp } from "../src/actions/props";
import { parseWall } from "../src/actions/walls";
import { entryScene } from "../src/storey";
import { act, join, useServer } from "./helpers";

// Gerador de cena, fazenda (B-68, docs/design/gerador.md).

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const LEVEL_VALUES: readonly Level[] = [0, 1, 2];
const NORMAL: Level[] = [1, 1, 1, 1];
/** O lugar de cada linha de opção em `levels`. */
const [CROPS, TREES, CLUTTER] = [0, 2, 3];
const CROPS_KINDS: readonly PropKind[] = ["wheat", "corn"];
const PLANTS: ReadonlySet<PropKind> = new Set<PropKind>(["wheat", "corn", "vegetables"]);
/** Uma faixa de plantação ocupa 2 × 1 casas. */
const STRIP_CELLS = 2;

interface FarmCase {
  size: SceneSize;
  levels: Level[];
  seed: number;
  scene: GeneratedScene;
  label: string;
}

/** Sem a pintura do chão (mais rápida), guardada: vários testes usam a mesma cena. */
const previews = new Map<string, GeneratedScene>();
function farmPreview(size: SceneSize, levels: Level[], seed: number): GeneratedScene {
  const key = `${size} ${levels} ${seed}`;
  const known = previews.get(key) ?? generateScene({ kind: "farm", size, levels, seed }, "preview");
  previews.set(key, known);
  return known;
}

/** Cada tamanho com todas as linhas no 0, no 1 e no 2. */
const cases: FarmCase[] = SCENE_SIZE_IDS.flatMap((size) =>
  LEVEL_VALUES.flatMap((value) =>
    SEEDS.map((seed) => {
      const levels = KIND_LEVELS.farm.map(() => value);
      return { size, levels, seed, scene: generateScene({ kind: "farm", size, levels, seed }), label: `${size} ${levels} ${seed}` };
    }),
  ),
);

const countKinds = (scene: GeneratedScene, kinds: readonly PropKind[]) => scene.props.filter((prop) => kinds.includes(prop.kind)).length;
const plantedShare = (scene: GeneratedScene) => (countKinds(scene, CROPS_KINDS) * STRIP_CELLS) / (scene.cols * scene.rows);
/** Média, nas sementes, do que `measure` conta com a linha `line` no nível `level` (as outras no normal). */
const averageAt = (size: SceneSize, line: number, level: Level, measure: (scene: GeneratedScene) => number) => {
  const levels = NORMAL.map((value, index) => (index === line ? level : value));
  return SEEDS.reduce((sum, seed) => sum + measure(farmPreview(size, levels, seed)), 0) / SEEDS.length;
};

const withIds = (scene: GeneratedScene): Wall[] => scene.walls.map((wall, index) => ({ ...wall, id: `w${index}` }));

/** Os cômodos fechados por parede sólida: o telhado invisível de cada prédio. */
const roofsOf = (scene: GeneratedScene) => wallRooms(withIds(scene), scene.wallStyle);
function insidePolygon(x: number, y: number, polygon: readonly number[]): boolean {
  let inside = false;
  for (let index = 0, previous = polygon.length - 2; index < polygon.length; previous = index, index += 2) {
    const [x1, y1, x2, y2] = [polygon[index], polygon[index + 1], polygon[previous], polygon[previous + 1]];
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside;
  }
  return inside;
}
/** As casas debaixo de algum telhado. */
function roofedCells(scene: GeneratedScene): CellGrid {
  const roofs = roofsOf(scene);
  const roofed = new CellGrid(scene.cols, scene.rows);
  for (let row = 0; row < scene.rows; row++)
    for (let col = 0; col < scene.cols; col++) if (roofs.some((roof) => insidePolygon(col + 0.5, row + 0.5, roof))) roofed.set(col, row, true);
  return roofed;
}

/** O passo de uma casa à vizinha (de centro a centro) cruza a parede? Paredes e cercas da fazenda são retas. */
function crosses(wall: Wall, from: { col: number; row: number }, to: { col: number; row: number }): boolean {
  const [low, high] = [
    { col: Math.min(wall.from.col, wall.to.col), row: Math.min(wall.from.row, wall.to.row) },
    { col: Math.max(wall.from.col, wall.to.col), row: Math.max(wall.from.row, wall.to.row) },
  ];
  const [left, right] = [Math.min(from.col, to.col) + 0.5, Math.max(from.col, to.col) + 0.5];
  const [top, bottom] = [Math.min(from.row, to.row) + 0.5, Math.max(from.row, to.row) + 0.5];
  return low.col <= right && high.col >= left && low.row <= bottom && high.row >= top;
}
/** As casas que se alcançam a partir de `start`, sem atravessar parede nem cerca; as portas abrem ou não. */
function walkFrom(scene: GeneratedScene, start: { col: number; row: number }, doorsOpen: boolean): CellGrid {
  const barriers = withIds(scene).filter((wall) => !(doorsOpen && wall.door));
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
      if (!scene.walkable.get(next.col, next.row) || reached.get(next.col, next.row)) continue;
      if (barriers.some((wall) => crosses(wall, cell, next))) continue;
      reached.set(next.col, next.row, true);
      queue.push(next);
    }
  }
  return reached;
}

/** As portas da frente: parede sólida com porta entre um telhado e o lado de fora. */
function frontDoors(scene: GeneratedScene): { col: number; row: number; horizontal: boolean }[] {
  const roofed = roofedCells(scene);
  return scene.walls
    .filter((wall) => wall.door && wall.style !== "fence")
    .map((wall) => ({ col: (wall.from.col + wall.to.col) / 2, row: (wall.from.row + wall.to.row) / 2, horizontal: wall.from.row === wall.to.row }))
    .filter(({ col, row, horizontal }) => {
      const sides = horizontal ? [roofed.get(Math.floor(col), row - 1), roofed.get(Math.floor(col), row)] : [roofed.get(col - 1, Math.floor(row)), roofed.get(col, Math.floor(row))]; // prettier-ignore
      return sides[0] !== sides[1];
    });
}

describe("gerador de cena: fazenda", () => {
  it("mesma semente, mesma fazenda; outra semente, outra", () => {
    assert.deepEqual(KIND_LEVELS.farm, ["crops", "buildings", "trees", "clutter"]);
    const farm = (seed: number) => generateScene({ kind: "farm", size: "medium", levels: NORMAL, seed });
    assert.equal(JSON.stringify(farm(42)), JSON.stringify(farm(42)));
    assert.notEqual(JSON.stringify(farm(42).props), JSON.stringify(farm(43).props));
  });

  it("a prévia é a cena criada sem a pintura do chão", () => {
    for (const { size, levels, seed, scene, label } of cases.filter((_, index) => index % 4 === 0)) {
      const preview = generateScene({ kind: "farm", size, levels, seed }, "preview");
      assert.deepEqual([preview.terrain, preview.floors, preview.relief], [{}, {}, {}]);
      const { terrain: _terrain, floors: _floors, relief: _relief, ...layout } = scene;
      const { terrain: _noTerrain, floors: _noFloors, relief: _noRelief, ...previewLayout } = preview;
      assert.equal(JSON.stringify(previewLayout), JSON.stringify(layout), label);
    }
  });

  it("objetos válidos, dentro da moldura, sem encavalar, fora da passagem, das paredes e das luzes; o terreiro livre", () => {
    for (const { size, scene, label } of cases) {
      const { arena, paths } = scene;
      const walls = withIds(scene);
      const doors = walls.filter((wall) => wall.door).map(({ door: _door, ...wall }) => wall);
      assert.equal(scene.indoor, false);
      assert.equal(arena.side, size === "small" ? 6 : 8, `terreiro em ${label}`);
      assert.ok(arena.col >= 0 && arena.row >= 0 && arena.col + arena.side <= scene.cols && arena.row + arena.side <= scene.rows, label);
      assert.ok(paths && paths.count() > 0, `sem estrada em ${label}`);
      assert.ok(scene.props.length <= OUTDOOR_PROP_BUDGET && scene.walls.length <= LIMITS.walls * 0.7, label);
      for (const [index, prop] of scene.props.entries()) {
        assert.deepEqual(parseProp(prop), prop, `objeto em ${label}`);
        const at = { x: prop.col, y: prop.row };
        assert.ok(prop.col >= 0 && prop.row >= 0 && prop.col <= scene.cols && prop.row <= scene.rows, `${prop.kind} fora em ${label}`);
        assert.ok(!paths.get(Math.floor(prop.col), Math.floor(prop.row)), `${prop.kind} na passagem em ${label}`);
        assert.ok(!touchesWall(at, propClearance(prop.kind, prop.size), walls), `${prop.kind} na parede em ${label}`);
        assert.ok(!touchesWall(at, 0.6, doors), `${prop.kind} na porta em ${label}`);
        const inArena = prop.col >= arena.col && prop.col <= arena.col + arena.side && prop.row >= arena.row && prop.row <= arena.row + arena.side;
        assert.ok(!inArena, `${prop.kind} no terreiro em ${label}`);
        const foot = PROP_DEFAULTS[prop.kind].foot * prop.size;
        for (const torch of scene.torches) {
          if (torch.style === "candles") continue;
          const [alongCol, alongRow] = [torch.col - prop.col, torch.row - prop.row];
          assert.ok(alongCol * alongCol + alongRow * alongRow >= (foot + 0.25) * (foot + 0.25), `${prop.kind} em cima da luz em ${label}`);
        }
        for (const other of scene.props.slice(index + 1)) {
          // Louça vai em cima da mesa.
          if (prop.kind === "tableware" || other.kind === "tableware") continue;
          const room = foot + PROP_DEFAULTS[other.kind].foot * other.size;
          const [alongCol, alongRow] = [other.col - prop.col, other.row - prop.row];
          assert.ok(alongCol * alongCol + alongRow * alongRow >= room * room - 1e-9, `${prop.kind} e ${other.kind} encavalados em ${label}`);
        }
      }
    }
  });

  it("todo o mapa é andável e se alcança a partir do terreiro, pelas portas e aberturas; o terreiro e a estrada, sem abrir nada", () => {
    for (const { scene, label } of cases) {
      assert.equal(scene.walkable.count(), scene.cols * scene.rows, `chão não andável em ${label}`);
      const start = { col: scene.arena.col, row: scene.arena.row };
      assert.equal(walkFrom(scene, start, true).count(), scene.cols * scene.rows, `lugar fechado em ${label}`);
      const open = walkFrom(scene, start, false);
      for (let col = 0; col < scene.cols; col++)
        assert.ok(
          Array.from({ length: scene.rows }, (_, row) => row).some((row) => scene.paths?.get(col, row) && open.get(col, row)),
          `estrada cortada na coluna ${col} em ${label}`,
        );
      for (let row = 0; row < scene.arena.side; row++)
        for (let col = 0; col < scene.arena.side; col++) assert.ok(open.get(scene.arena.col + col, scene.arena.row + row), `terreiro cortado em ${label}`);
    }
  });

  it("Construções: a casa, a casa e o celeiro, ou o sítio com barracão; todas com telhado, porta para o terreiro e lanterna", () => {
    for (const size of SCENE_SIZE_IDS)
      for (const level of LEVEL_VALUES) {
        let complete = 0;
        for (const seed of SEEDS) {
          const label = `${size} construções ${level} ${seed}`;
          const scene = farmPreview(size, [1, level, 1, 1], seed);
          const expected = level === 0 ? 1 : level === 1 || size === "small" ? 2 : 3;
          const doors = frontDoors(scene);
          assert.ok(doors.length >= Math.min(expected, 2), `${doors.length} prédios em ${label}`);
          if (doors.length === expected) complete++;
          assert.ok(doors.length <= expected, `${doors.length} portas da frente em ${label}`);
          const lanterns = scene.torches.filter((torch) => torch.style === "lantern");
          const middle = { col: scene.arena.col + scene.arena.side / 2, row: scene.arena.row + scene.arena.side / 2 };
          for (const door of doors) {
            // A porta dá para o lado do terreiro: na parede de frente para ele, na altura dele (com alguma folga).
            const across = door.horizontal ? Math.abs(door.col - middle.col) : Math.abs(door.row - middle.row);
            const away = door.horizontal ? Math.abs(door.row - middle.row) : Math.abs(door.col - middle.col);
            assert.ok(away >= scene.arena.side / 2 && across <= scene.arena.side / 2 + 4, `porta longe do terreiro em ${label}`);
            assert.ok(
              lanterns.some((torch) => Math.abs(torch.col - door.col) <= 2.5 && Math.abs(torch.row - door.row) <= 2.5),
              `porta sem lanterna em ${label}`,
            );
          }
          assert.ok(scene.places?.some((place) => place.role === "fireplace") && countKinds(scene, ["bed"]) > 0, `casa sem lareira ou cama em ${label}`);
        }
        assert.ok(complete >= SEEDS.length - 1, `só ${complete} de ${SEEDS.length} completas em ${size} ${level}`);
      }
  });

  it("telhado só nos prédios: terreiro, plantações, horta e curral ficam a céu aberto, e nenhuma cerca fecha cômodo", () => {
    for (const { scene, label } of cases) {
      const roofed = roofedCells(scene);
      assert.ok(roofed.count() >= 40, `prédio sem telhado em ${label}`);
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) if (scene.ground.get(col, row) === "plank") assert.ok(roofed.get(col, row), `casa sem telhado em ${label}`);
      assert.ok(!roofed.get(scene.arena.col, scene.arena.row), `terreiro com telhado em ${label}`);
      for (const prop of scene.props)
        if (PLANTS.has(prop.kind)) assert.ok(!roofed.get(Math.floor(prop.col), Math.floor(prop.row)), `${prop.kind} dentro de casa em ${label}`);
      const windows = scene.walls.filter((wall) => wall.window);
      assert.ok(windows.length >= 2, `${windows.length} janelas em ${label}`);
    }
  });

  it("paredes, cercas e luzes entram pelo servidor", () => {
    for (const { scene, label } of cases) {
      for (const wall of scene.walls) assert.notEqual(typeof parseWall(wall), "string", label);
      for (const torch of scene.torches) assert.notEqual(typeof parseMapTorch(torch), "string", label);
    }
  });

  it("luz: nenhuma casa de dentro longe do miolo de uma luz do mesmo cômodo; no celeiro, só lanterna; fora, só as das portas", () => {
    for (const { scene, label } of cases) {
      const walls = withIds(scene);
      assert.ok(scene.torches.length >= 2 && scene.torches.length <= 40, `${scene.torches.length} luzes em ${label}`);
      const roofed = roofedCells(scene);
      const outdoors = scene.torches.filter((torch) => !roofed.get(Math.floor(torch.col), Math.floor(torch.row)));
      assert.equal(outdoors.length, frontDoors(scene).length, `luzes de fora em ${label}`);
      for (const torch of scene.torches) {
        const at = { x: torch.col, y: torch.row };
        if (torch.style === "sconce") assert.ok(sconceHasWall(at, walls), `arandela solta em ${label}`);
        else assert.ok(!touchesWall(at, WALL_CLEARANCE.torch, walls), `luz na parede em ${label}`);
        const onEarth = scene.ground.get(Math.floor(torch.col), Math.floor(torch.row)) === "packedEarth";
        if (onEarth && roofed.get(Math.floor(torch.col), Math.floor(torch.row))) assert.equal(torch.style, "lantern", `fogo aberto no celeiro em ${label}`);
      }
      const solid = { ...scene, walls: scene.walls.filter((wall) => wall.style !== "fence") };
      const lit = new CellGrid(scene.cols, scene.rows);
      for (const torch of scene.torches) {
        const reach = (TAVERN_LIGHT_REACH[torch.style] ?? 0) * TAVERN_LIGHT_COVER + 1e-9;
        const sameRoom = walkFrom(solid, { col: Math.floor(torch.col), row: Math.floor(torch.row) }, false);
        for (let row = 0; row < scene.rows; row++)
          for (let col = 0; col < scene.cols; col++) {
            const [alongCol, alongRow] = [torch.col - col - 0.5, torch.row - row - 0.5];
            if (alongCol * alongCol + alongRow * alongRow <= reach * reach && sameRoom.get(col, row)) lit.set(col, row, true);
          }
      }
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) if (roofed.get(col, row)) assert.ok(lit.get(col, row), `casa ${col},${row} no escuro em ${label}`);
    }
  });

  it("chão: terreno em toda a moldura, sem a terra avermelhada; terra escura nas plantações, terra batida no terreiro e no celeiro", () => {
    for (const { scene, label } of cases.filter((item) => item.seed <= 2)) {
      for (let fineRow = 0; fineRow <= scene.rows * TERRAIN_FINE; fineRow += 2)
        for (let fineCol = 0; fineCol <= scene.cols * TERRAIN_FINE; fineCol += 2) {
          const weights = terrainAt(scene.terrain, fineCol / TERRAIN_FINE, fineRow / TERRAIN_FINE);
          const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
          assert.ok(total >= 250, `ponto sem terreno (${total}) em ${label}`);
          assert.equal(weights.dirt ?? 0, 0, `terra avermelhada em ${label}`);
        }
      const middle = scene.arena.side / 2;
      const yard = terrainAt(scene.terrain, scene.arena.col + middle, scene.arena.row + middle);
      assert.ok((yard.packedEarth ?? 0) > 200, `terreiro sem terra batida em ${label}`);
      for (const prop of scene.props)
        if (PLANTS.has(prop.kind)) assert.ok((terrainAt(scene.terrain, prop.col, prop.row).dirtDark ?? 0) > 100, `${prop.kind} fora da terra em ${label}`);
    }
  });

  it("Plantações: cada nível planta mais, nos três tamanhos; as faixas de uma cena têm o mesmo giro e poucas sementes", () => {
    for (const size of SCENE_SIZE_IDS) {
      const shares = LEVEL_VALUES.map((level) => averageAt(size, CROPS, level, plantedShare));
      assert.ok(shares[0] >= 0.05 && shares[2] <= 0.25, `parcelas em ${size}: ${shares}`);
      assert.ok(shares[1] >= shares[0] * 1.2 && shares[2] >= shares[1] * 1.1, `níveis parecidos em ${size}: ${shares}`);
    }
    for (const { scene, label } of cases) {
      const strips = scene.props.filter((prop) => CROPS_KINDS.includes(prop.kind));
      assert.ok(strips.length > 0, `sem plantação em ${label}`);
      assert.equal(new Set(strips.map((prop) => prop.rotation)).size, 1, `faixas em dois sentidos em ${label}`);
      for (const kind of CROPS_KINDS) {
        const ofKind = strips.filter((prop) => prop.kind === kind);
        assert.ok(new Set(ofKind.map((prop) => prop.seed)).size <= 5, `sementes demais de ${kind} em ${label}`);
        // De cima para baixo na tela: a faixa da frente cobre a de trás.
        assert.ok(new Set(ofKind.map((prop) => prop.size)).size <= 1, `faixas de tamanhos diferentes em ${label}`);
      }
      assert.ok(countKinds(scene, ["vegetables"]) > 0, `sem horta em ${label}`);
    }
  });

  it("Árvores e Decorações: mais a cada nível; curral, espantalho e porteira só do normal para cima", () => {
    const dressing: readonly PropKind[] = ["tallGrass", "flowers", "stones", "stump"];
    for (const size of SCENE_SIZE_IDS) {
      const trees = LEVEL_VALUES.map((level) => averageAt(size, TREES, level, (scene) => countKinds(scene, ["tree", "pine"])));
      assert.ok(trees[0] > 0 && trees[0] < trees[1] && trees[1] < trees[2], `árvores em ${size}: ${trees}`);
      const dressed = LEVEL_VALUES.map((level) => averageAt(size, CLUTTER, level, (scene) => countKinds(scene, dressing)));
      assert.ok(dressed[0] > 0 && dressed[0] < dressed[1] && dressed[1] < dressed[2], `enfeites em ${size}: ${dressed}`);
      for (const seed of SEEDS)
        for (const level of LEVEL_VALUES) {
          const scene = farmPreview(size, [1, 1, 1, level], seed);
          const label = `${size} decorações ${level} ${seed}`;
          const gates = scene.walls.filter((wall) => wall.style === "fence" && wall.door).length;
          assert.equal(countKinds(scene, ["scarecrow"]), level === 0 ? 0 : 1, `espantalho em ${label}`);
          assert.ok(countKinds(scene, ["well"]) <= 1, label);
          // No pequeno os campos têm preferência, e o curral pode não caber.
          if (level === 0) assert.equal(gates, 0, `curral em ${label}`);
          else if (size !== "small") assert.equal(gates, 1, `sem curral em ${label}`);
        }
    }
  });
});

describe("gerador de cena: fazenda no servidor", () => {
  const { ctx, client } = useServer();

  it("a cena criada é a da prévia, com paredes, luzes e objetos, ao ar livre", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    const options = { kind: "farm" as const, size: "small" as const, levels: NORMAL, seed: 5 };
    const result = await act(gm, "scene:generate", { ...options, name: "Sítio" });
    assert.ok(result.ok, result.ok ? "" : result.error);
    const stored = ctx.server.store.game.scenes.find((item) => item.id === result.ids?.[0])?.stored;
    assert.ok(stored);
    const expected = generateScene(options);
    assert.deepEqual(
      stored.storeys[0].props.map(({ id: _id, ...prop }) => prop),
      expected.props,
    );
    assert.equal(stored.storeys[0].walls.length, expected.walls.length);
    assert.deepEqual(stored.storeys[0].terrain, expected.terrain);
    assert.deepEqual(stored.storeys[0].floors, expected.floors);
    assert.notEqual(entryScene(stored).weather.indoor, true);
  });
});
