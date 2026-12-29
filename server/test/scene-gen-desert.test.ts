import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CellGrid,
  generateScene,
  GROUND_WALKABLE,
  KIND_LEVELS,
  LIMITS,
  OUTDOOR_PROP_BUDGET,
  PROP_DEFAULTS,
  reachableFrom,
  reliefAt,
  SCENE_SIZE_IDS,
  TERRAIN_FINE,
  terrainAt,
  wallRooms,
  type GeneratedScene,
  type GroundKind,
  type Level,
  type PropKind,
  type SceneSize,
} from "@rpg/shared";
import { parseProp } from "../src/actions/props";
import { parseWall } from "../src/actions/walls";
import { entryScene } from "../src/storey";
import { act, join, useServer } from "./helpers";

// Gerador de cena, deserto (B-68, docs/design/gerador.md).

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const LEVEL_VALUES: readonly Level[] = [0, 1, 2];

interface DesertCase {
  size: SceneSize;
  levels: Level[];
  seed: number;
  scene: GeneratedScene;
  label: string;
}

const desert = (size: SceneSize, levels: Level[], seed: number) => generateScene({ kind: "desert", size, levels, seed });

/** Sem a pintura do chão (mais rápida), guardada: vários testes usam a mesma cena. */
const previews = new Map<string, GeneratedScene>();
function desertPreview(size: SceneSize, levels: Level[], seed: number): GeneratedScene {
  const key = `${size} ${levels} ${seed}`;
  const known = previews.get(key) ?? generateScene({ kind: "desert", size, levels, seed }, "preview");
  previews.set(key, known);
  return known;
}

/** Cada tamanho com todas as linhas no 0, no 1 e no 2. */
const cases: DesertCase[] = SCENE_SIZE_IDS.flatMap((size) =>
  LEVEL_VALUES.flatMap((value) =>
    SEEDS.map((seed) => {
      const levels = KIND_LEVELS.desert.map(() => value);
      return { size, levels, seed, scene: desert(size, levels, seed), label: `${size} ${levels} ${seed}` };
    }),
  ),
);

const WATER: ReadonlySet<GroundKind> = new Set<GroundKind>(["waterShallow", "waterDeep"]);
/** Só os marcos trazem estas peças. */
const LANDMARK_PIECES: Record<string, PropKind> = { caravana: "cartTipped", ruína: "pillar", acampamento: "tent" };
const landmarkOf = (scene: GeneratedScene) =>
  Object.entries(LANDMARK_PIECES)
    .filter(([, piece]) => scene.props.some((prop) => prop.kind === piece))
    .map(([name]) => name);

const countKinds = (scene: GeneratedScene, kinds: readonly PropKind[]) => scene.props.filter((prop) => kinds.includes(prop.kind)).length;
const countGround = (scene: GeneratedScene, kinds: ReadonlySet<GroundKind>) => {
  let total = 0;
  for (let row = 0; row < scene.rows; row++) for (let col = 0; col < scene.cols; col++) if (kinds.has(scene.ground.get(col, row))) total++;
  return total;
};
const duneShare = (scene: GeneratedScene) => {
  assert.ok(scene.dunes, "sem a altura das dunas");
  return scene.dunes.filter((height) => height > 0).length / (scene.cols * scene.rows);
};
/** Soma, nas sementes, do que `measure` conta com a linha `line` no nível `level` (as outras no normal). */
const sumAt = (size: SceneSize, line: number, level: Level, measure: (scene: GeneratedScene) => number) =>
  SEEDS.reduce(
    (sum, seed) =>
      sum +
      measure(
        desertPreview(
          size,
          KIND_LEVELS.desert.map((_, index) => (index === line ? level : 1)),
          seed,
        ),
      ),
    0,
  );

describe("gerador de cena: deserto", () => {
  it("mesma semente, mesmo deserto; outra semente, outro", () => {
    assert.deepEqual(KIND_LEVELS.desert, ["dunes", "oasis", "rocks", "clutter"]);
    assert.equal(JSON.stringify(desert("medium", [1, 1, 1, 1], 42)), JSON.stringify(desert("medium", [1, 1, 1, 1], 42)));
    assert.notEqual(JSON.stringify(desert("medium", [1, 1, 1, 1], 42).props), JSON.stringify(desert("medium", [1, 1, 1, 1], 43).props));
  });

  it("a prévia é a cena criada sem a pintura do chão (as dunas por casa vêm nas duas)", () => {
    for (const { size, levels, seed, scene, label } of cases.filter((_, index) => index % 4 === 0)) {
      const preview = generateScene({ kind: "desert", size, levels, seed }, "preview");
      assert.deepEqual([preview.terrain, preview.floors, preview.relief], [{}, {}, {}]);
      const { terrain: _terrain, floors: _floors, relief: _relief, ...layout } = scene;
      const { terrain: _noTerrain, floors: _noFloors, relief: _noRelief, ...previewLayout } = preview;
      assert.equal(JSON.stringify(previewLayout), JSON.stringify(layout), label);
      assert.deepEqual(previewLayout.dunes, layout.dunes, label);
    }
  });

  it("objetos válidos, dentro da moldura, sem encavalar, fora da trilha e da água; a arena livre", () => {
    for (const { size, scene, label } of cases) {
      const { arena, paths } = scene;
      assert.equal(scene.indoor, false);
      assert.equal(scene.torches.length, 0);
      assert.equal(arena.side, size === "small" ? 6 : 8, `arena em ${label}`);
      assert.ok(arena.col >= 0 && arena.row >= 0 && arena.col + arena.side <= scene.cols && arena.row + arena.side <= scene.rows, label);
      assert.ok(paths && paths.count() > 0, `sem trilha em ${label}`);
      assert.ok(scene.props.length <= OUTDOOR_PROP_BUDGET && scene.walls.length <= LIMITS.walls * 0.7, label);
      for (const [index, prop] of scene.props.entries()) {
        assert.deepEqual(parseProp(prop), prop, `objeto em ${label}`);
        const col = Math.floor(prop.col);
        const row = Math.floor(prop.row);
        assert.ok(prop.col >= 0 && prop.row >= 0 && prop.col <= scene.cols && prop.row <= scene.rows, `${prop.kind} fora em ${label}`);
        assert.ok(!paths.get(col, row), `${prop.kind} na trilha em ${label}`);
        assert.ok(!WATER.has(scene.ground.get(col, row)), `${prop.kind} na água em ${label}`);
        const inArena = prop.col >= arena.col && prop.col <= arena.col + arena.side && prop.row >= arena.row && prop.row <= arena.row + arena.side;
        assert.ok(!(inArena && (prop.blocks || prop.kind === "cactus" || prop.kind === "carcass")), `${prop.kind} na arena em ${label}`);
        for (const other of scene.props.slice(index + 1)) {
          const room = PROP_DEFAULTS[prop.kind].foot * prop.size + PROP_DEFAULTS[other.kind].foot * other.size;
          const alongCol = other.col - prop.col;
          const alongRow = other.row - prop.row;
          assert.ok(alongCol * alongCol + alongRow * alongRow >= room * room - 1e-9, `${prop.kind} e ${other.kind} encavalados em ${label}`);
        }
      }
    }
  });

  it("todo chão andável se alcança a partir da arena; só o meio fundo do oásis não é andável", () => {
    for (const { scene, label } of cases) {
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          const kind = scene.ground.get(col, row);
          assert.equal(scene.walkable.get(col, row), GROUND_WALKABLE[kind], label);
          if (!scene.walkable.get(col, row)) assert.equal(kind, "waterDeep", label);
        }
      const reached = reachableFrom(scene.walkable, { col: scene.arena.col, row: scene.arena.row });
      assert.equal(reached.count(), scene.walkable.count(), `chão ilhado em ${label}`);
    }
  });

  it("a trilha de caravana vai de uma borda curta à outra, sem buraco", () => {
    for (const { scene, label } of cases) {
      const paths = scene.paths ?? new CellGrid(0, 0);
      const start = Array.from({ length: scene.rows }, (_, row) => row).find((row) => paths.get(0, row));
      assert.ok(start !== undefined, `trilha não chega na esquerda em ${label}`);
      const reached = reachableFrom(paths, { col: 0, row: start });
      assert.ok(
        Array.from({ length: scene.rows }, (_, row) => row).some((row) => reached.get(scene.cols - 1, row)),
        `trilha não atravessa em ${label}`,
      );
    }
  });

  it("chão de deserto em toda a moldura: areia manda, sem terra solta", () => {
    for (const { scene, label } of cases) assert.ok(scene.ground.count("sand") >= scene.cols * scene.rows * 0.45, `pouca areia em ${label}`);
    for (const { scene, label } of cases.filter((item) => item.seed === SEEDS[0]))
      for (let fineRow = 0; fineRow <= scene.rows * TERRAIN_FINE; fineRow += 2)
        for (let fineCol = 0; fineCol <= scene.cols * TERRAIN_FINE; fineCol += 2) {
          const weights = terrainAt(scene.terrain, fineCol / TERRAIN_FINE, fineRow / TERRAIN_FINE);
          const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
          assert.ok(total >= 250, `ponto sem terreno (${total}) em ${label}`);
          assert.equal(weights.dirt ?? 0, 0, `terra solta em ${label}`);
        }
  });

  it("dunas e montes nunca na trilha, na água nem na arena; a altura por casa é a da pintura", () => {
    for (const { levels, scene, label } of cases) {
      const { arena } = scene;
      const tallest = levels[0] === 2 ? 3 : 2;
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          const height = scene.dunes?.[row * scene.cols + col] ?? 0;
          const middle = reliefAt(scene.relief, col * TERRAIN_FINE + 2, row * TERRAIN_FINE + 2);
          assert.equal(middle.dune, height, `duna de ${col},${row} em ${label}`);
          assert.ok(height <= tallest, `duna de ${height} em ${label}`);
          const inArena = col >= arena.col && col < arena.col + arena.side && row >= arena.row && row < arena.row + arena.side;
          if (!inArena && !scene.paths?.get(col, row) && !WATER.has(scene.ground.get(col, row))) continue;
          for (const [stepCol, stepRow] of [
            [0, 0],
            [TERRAIN_FINE, 0],
            [0, TERRAIN_FINE],
            [2, 2],
            [TERRAIN_FINE, TERRAIN_FINE],
          ]) {
            const point = reliefAt(scene.relief, col * TERRAIN_FINE + stepCol, row * TERRAIN_FINE + stepRow);
            assert.deepEqual([point.dune, point.level], [0, 0], `relevo em ${col},${row} em ${label}`);
          }
        }
    }
  });

  it("Dunas: cada nível cobre mais; perto de um quarto, metade e três quartos do mapa", () => {
    for (const size of SCENE_SIZE_IDS) {
      const shares = LEVEL_VALUES.map((level) => sumAt(size, 0, level, duneShare) / SEEDS.length);
      assert.ok(shares[0] >= 0.1 && shares[0] <= 0.35, `poucas em ${size}: ${shares}`);
      assert.ok(shares[1] >= 0.3 && shares[1] <= 0.6, `normal em ${size}: ${shares}`);
      assert.ok(shares[2] >= 0.5 && shares[2] <= 0.85, `muitas em ${size}: ${shares}`);
    }
  });

  it("Oásis: nenhum, poço raso ou lago fundo no meio, com palmeiras na margem e verde em volta", () => {
    const green: ReadonlySet<GroundKind> = new Set<GroundKind>(["grass", "grassDry"]);
    for (const size of SCENE_SIZE_IDS)
      for (const seed of SEEDS) {
        const [none, pool, lake] = LEVEL_VALUES.map((level) => desertPreview(size, [1, level, 1, 1], seed));
        const label = `${size} ${seed}`;
        assert.equal(countGround(none, WATER) + countGround(none, green) + countKinds(none, ["palm"]), 0, `oásis no nenhum em ${label}`);
        assert.equal(pool.ground.count("waterDeep"), 0, `poço fundo em ${label}`);
        const poolWater = countGround(pool, WATER);
        assert.ok(poolWater >= 6 && poolWater <= 22, `poço de ${poolWater} casas em ${label}`);
        assert.ok(countGround(lake, WATER) > poolWater, `lago menor que o poço em ${label}`);
        assert.ok(lake.ground.count("waterDeep") > 0, `lago raso em ${label}`);
        for (const scene of [pool, lake]) {
          assert.ok(countGround(scene, green) >= 12, `oásis sem verde em ${label}`);
          const palms = scene.props.filter((prop) => prop.kind === "palm");
          assert.ok(palms.length >= 3, `${palms.length} palmeiras em ${label}`);
          for (const palm of palms) {
            const nearWater = [-3, -2, -1, 0, 1, 2, 3].some((stepRow) =>
              [-3, -2, -1, 0, 1, 2, 3].some((stepCol) => WATER.has(scene.ground.get(Math.floor(palm.col) + stepCol, Math.floor(palm.row) + stepRow))),
            );
            assert.ok(nearWater, `palmeira longe da água em ${label}`);
          }
        }
      }
  });

  it("Rochas: mais pedregulhos a cada nível; mesa de rocha do normal para cima, menos no pequeno", () => {
    const cliffPoints = (scene: GeneratedScene) => {
      let total = 0;
      for (let row = 0; row < scene.rows; row++)
        for (let col = 0; col < scene.cols; col++) {
          const point = reliefAt(scene.relief, col * TERRAIN_FINE + 2, row * TERRAIN_FINE + 2);
          if (point.level === 1 && !point.soft) total++;
        }
      return total;
    };
    for (const size of SCENE_SIZE_IDS) {
      const boulders = LEVEL_VALUES.map((level) => sumAt(size, 2, level, (scene) => countKinds(scene, ["boulder"])));
      assert.ok(boulders[0] > 0 && boulders[0] < boulders[1] && boulders[1] < boulders[2], `pedregulhos em ${size}: ${boulders}`);
      const cliffs = LEVEL_VALUES.map((level) => [1, 2, 3].reduce((sum, seed) => sum + cliffPoints(desert(size, [1, 1, level, 1], seed)), 0));
      assert.equal(cliffs[0], 0, `mesa no pouco em ${size}`);
      if (size === "small") assert.deepEqual(cliffs, [0, 0, 0]);
      else assert.ok(cliffs[1] > 0 && cliffs[2] > cliffs[1], `mesas em ${size}: ${cliffs}`);
    }
  });

  it("Decorações: mais enfeites a cada nível; um marco só do normal para cima, e os três aparecem", () => {
    const dressing: readonly PropKind[] = ["cactus", "dryBush", "bones", "tallGrass", "pottery", "carcass"];
    const seen = new Set<string>();
    for (const size of SCENE_SIZE_IDS) {
      const dressed = LEVEL_VALUES.map((level) => sumAt(size, 3, level, (scene) => countKinds(scene, dressing)));
      assert.ok(dressed[0] > 0 && dressed[0] < dressed[1] && dressed[1] < dressed[2], `enfeites em ${size}: ${dressed}`);
      for (const seed of SEEDS)
        for (const level of LEVEL_VALUES) {
          const landmarks = landmarkOf(desertPreview(size, [1, 1, 1, level], seed));
          assert.equal(landmarks.length, level === 0 ? 0 : 1, `marcos ${landmarks} em ${size} ${level} ${seed}`);
          for (const name of landmarks) seen.add(name);
        }
    }
    assert.deepEqual([...seen].sort(), ["acampamento", "caravana", "ruína"]);
    for (const kind of ["cactus", "dryBush", "carcass"] as const)
      assert.ok(
        cases.some(({ scene }) => countKinds(scene, [kind]) > 0),
        `sem ${kind}`,
      );
  });

  it("a mureta da ruína entra pelo servidor e nunca fecha um cômodo", () => {
    let ruins = 0;
    for (const { scene, label } of cases) {
      if (scene.walls.length === 0) continue;
      ruins++;
      assert.equal(scene.wallStyle, "lowstone");
      const walls = scene.walls.map((wall, index) => ({ ...wall, id: `w${index}` }));
      for (const wall of scene.walls) assert.notEqual(typeof parseWall(wall), "string", label);
      assert.equal(wallRooms(walls, "lowstone", { allStyles: true }).length, 0, `cômodo fechado em ${label}`);
    }
    assert.ok(ruins > 0, "nenhuma ruína nos casos");
  });
});

describe("gerador de cena: deserto no servidor", () => {
  const { ctx, client } = useServer();

  it("a cena criada é a da prévia, com relevo e objetos, ao ar livre", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    const options = { kind: "desert" as const, size: "small" as const, levels: [1, 1, 1, 1] as Level[], seed: 5 };
    const result = await act(gm, "scene:generate", { ...options, name: "Dunas" });
    assert.ok(result.ok, result.ok ? "" : result.error);
    const stored = ctx.server.store.game.scenes.find((item) => item.id === result.ids?.[0])?.stored;
    assert.ok(stored);
    const expected = generateScene(options);
    assert.deepEqual(
      stored.storeys[0].props.map(({ id: _id, ...prop }) => prop),
      expected.props,
    );
    assert.deepEqual(stored.storeys[0].relief, expected.relief);
    assert.deepEqual(stored.storeys[0].terrain, expected.terrain);
    assert.notEqual(entryScene(stored).weather.indoor, true);
    assert.equal("dunes" in stored, false, "a altura das dunas é só da geração");
  });
});
