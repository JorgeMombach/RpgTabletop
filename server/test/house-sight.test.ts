import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateScene, geometryOf, sightCells, sightVolumes, type ActionResult, type GridKind, type House, type MapProp, type Wall } from "@rpg/shared";
import { exportSession, importSession } from "../src/session-file";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// Casa de telhado como volume (B-77, docs/design/nevoa.md): ela se vê, mas não se vê através dela.
const { ctx, client } = useServer();
const game = () => ctx.server.store.game;

function idOf(result: ActionResult): string {
  assert.ok(result.ok, result.ok ? "" : result.error);
  const id = result.ids?.[0];
  assert.ok(id);
  return id;
}

/** Lote nas colunas 5 a 10 e linhas 5 a 8. */
const cottage: Pick<House, "model" | "col" | "row"> = { model: "house", col: 8, row: 7 };

let ipSeq = 1;
/** Ana numa rua (linha 11) e um mob na outra (linha 2), com a casa no meio e a visão dos personagens ligada. */
async function twoStreets() {
  const gm: Client = await client();
  await join(gm, "Mestre");
  const ana: Client = await client(`10.77.0.${ipSeq++}`);
  await join(ana, "Ana");
  const lia = idOf(await act(ana, "ally:create", { name: "Lia", hpMax: 10, dexMod: 0 }));
  await act(gm, "token:move", { id: lia, pos: { col: 8, row: 11 } });
  const mob = idOf(await act(gm, "mob:add", { name: "Bandido", hpMax: 10, dexMod: 0 }));
  await act(gm, "token:move", { id: mob, pos: { col: 8, row: 2 } });
  const house = idOf(await act(gm, "house:add", cottage));
  await act(gm, "fog:set", { enabled: true });
  await act(gm, "fog:vision", { enabled: true });
  return { gm, ana, lia, mob, house };
}

describe("casa de telhado tapa a visão: servidor", () => {
  it("o mob da rua de trás não chega ao jogador; sem a casa, chega", async () => {
    const { gm, ana, house } = await twoStreets();
    const hidden = stateWhere(ana, (state) => state.battle.fog.vision && state.battle.houses.length === 1);
    await act(gm, "chat:send", { text: "oi" });
    assert.deepEqual((await hidden).battle.mobs, []);
    const shown = stateWhere(ana, (state) => state.battle.houses.length === 0);
    await act(gm, "house:remove", { ids: [house] });
    assert.deepEqual(
      (await shown).battle.mobs.map((mob) => mob.name),
      ["Bandido"],
    );
  });

  it("com Atrapalha a visão desligada, vê-se por cima; mudar a opção vale na hora", async () => {
    const { gm, ana, house } = await twoStreets();
    const open = stateWhere(ana, (state) => state.battle.houses[0]?.blocks === false);
    assert.ok((await act(gm, "house:update", { id: house, blocks: false })).ok);
    assert.equal((await open).battle.mobs.length, 1);
    const closed = stateWhere(ana, (state) => state.battle.houses[0]?.blocks === true);
    assert.ok((await act(gm, "house:update", { id: house, blocks: true })).ok);
    assert.equal((await closed).battle.mobs.length, 0);
    assert.equal((await act(gm, "house:update", { id: house, blocks: "sim" as unknown as boolean })).ok, false);
  });

  it("de cima do telhado, a casa não tapa: vê as duas ruas", async () => {
    const { gm, ana, lia } = await twoStreets();
    const above = stateWhere(ana, (state) => state.allies[0]?.pos?.row === 7);
    await act(gm, "token:move", { id: lia, pos: { col: 8, row: 7 } });
    assert.equal((await above).battle.mobs.length, 1);
  });

  it("à noite, o mob na rua de trás acesa também não chega", async () => {
    const { gm, ana } = await twoStreets();
    await act(gm, "maptorch:add", { col: 8.5, row: 2.5, style: "stick" });
    const night = stateWhere(ana, (state) => state.battle.weather.light === "night");
    await act(gm, "weather:set", { light: "night" });
    assert.equal((await night).battle.mobs.length, 0);
  });

  it("sessão sem o campo (casa de teste antiga) entra tapando; desligada, continua desligada", async () => {
    const { gm, house } = await twoStreets();
    await act(gm, "house:update", { id: house, blocks: false });
    const master = [...ctx.server.store.players.values()].find((player) => player.role === "gm");
    assert.ok(master);
    const file = JSON.parse(JSON.stringify(exportSession(ctx.server.store)));
    importSession(ctx.server.store, master, file);
    assert.equal(game().battle.storeys[0].houses[0]?.blocks, false);
    const text = JSON.stringify(file);
    assert.ok(text.includes('"model":"house"'));
    const strip = (value: unknown): unknown =>
      Array.isArray(value)
        ? value.map(strip)
        : value !== null && typeof value === "object"
          ? Object.fromEntries(
              Object.entries(value).flatMap(([key, child]) => ("model" in value && "cover" in value && key === "blocks" ? [] : [[key, strip(child)]])),
            )
          : value;
    importSession(ctx.server.store, master, strip(file));
    assert.equal(game().battle.storeys[0].houses[0]?.blocks, true);
  });
});

/** Casas do grid vistas por alguém de uma casa em (col, row), de dia. */
function seenFrom(
  col: number,
  row: number,
  houses: Partial<House>[],
  options: { kind?: GridKind; walls?: Wall[]; props?: MapProp[]; feet?: number } = {},
): Set<string> {
  const volumes = sightVolumes(
    houses.map((house, index): House => ({ id: `h${index}`, ...cottage, cover: "clay", rotation: 0, seed: 1, blocks: true, ...house })),
    options.props ?? [],
  );
  const cells = sightCells([{ pos: { col, row }, span: 1, feet: options.feet ?? 120 }], options.walls ?? [], 5, [], undefined, options.kind, volumes);
  return new Set(cells.map((cell) => `${cell.col},${cell.row}`));
}
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);
const allSeen = (seen: Set<string>, cols: number[], rows: number[]) => cols.every((col) => rows.every((row) => seen.has(`${col},${row}`)));
const noneSeen = (seen: Set<string>, cols: number[], rows: number[]) => cols.every((col) => rows.every((row) => !seen.has(`${col},${row}`)));

describe("casa de telhado tapa a visão: contas", () => {
  it("vê-se o telhado inteiro, não o que está atrás", () => {
    const seen = seenFrom(8, 11, [{}]);
    assert.ok(allSeen(seen, range(5, 10), range(5, 8)));
    assert.ok(noneSeen(seen, range(6, 9), range(0, 4)));
  });

  it("de cima do telhado vê os dois lados, mas não por cima da casa vizinha", () => {
    const seen = seenFrom(8, 7, [{}, { row: 13 }]);
    assert.ok(seen.has("8,3") && seen.has("8,9"));
    assert.ok(!seen.has("8,17"));
  });

  it("casas encostadas não deixam fresta, e rente à fileira os telhados aparecem inteiros", () => {
    const street = [{}, { col: 14 }, { col: 20 }];
    for (const col of range(5, 22)) assert.ok(noneSeen(seenFrom(col, 9, street), range(6, 21), [3, 4]), `da coluna ${col}`);
    assert.ok(allSeen(seenFrom(6, 9, street), range(5, 22), range(5, 8)));
  });

  it("o telhado visto em parte não passa do alcance nem de uma parede", () => {
    const near = seenFrom(8, 9, [{}], { feet: 10 });
    assert.ok(near.has("8,8") && !near.has("8,5"));
    const wall: Wall = { id: "w", from: { col: 8, row: 0 }, to: { col: 8, row: 20 } };
    const split = seenFrom(6, 11, [{}], { walls: [wall] });
    assert.ok(allSeen(split, [5, 6, 7], range(5, 8)));
    assert.ok(noneSeen(split, [8, 9, 10], range(5, 8)));
  });

  it("em L, o canto de fora é rua: dali não se vê por cima da casa", () => {
    const ell = [{ model: "lshape", col: 10.5, row: 8 } as const];
    const corner = seenFrom(8, 9, ell);
    assert.ok(corner.has("8,13") && noneSeen(corner, range(8, 12), [2, 3]));
    assert.ok(noneSeen(seenFrom(9, 2, ell), [8, 9], [8, 9, 10]));
  });

  it("torta e no grid hex, a mesma regra", () => {
    for (const rotation of [20, 45, 90]) assert.ok(noneSeen(seenFrom(8, 13, [{ rotation }]), range(7, 9), [0, 1, 2]), `${rotation} graus`);
    for (const kind of ["hexRows", "hexCols"] as const) {
      const geometry = geometryOf(kind);
      const street = geometry.cellAt({ x: 8, y: 12 });
      const behind = geometry.cellAt({ x: 8, y: 2.5 });
      const roof = geometry.cellAt({ x: 8, y: 5.6 });
      const seen = seenFrom(street.col, street.row, [{}], { kind });
      assert.ok(!seen.has(`${behind.col},${behind.row}`), kind);
      assert.ok(seen.has(`${roof.col},${roof.row}`), kind);
    }
  });

  it("de cima de uma árvore ou pedra que atrapalha a visão também se enxerga", () => {
    const boulder: MapProp = { id: "p", kind: "boulder", col: 8.5, row: 8.5, size: 1, rotation: 0, seed: 1, above: false, blocks: true };
    assert.ok(seenFrom(8, 8, [], { props: [boulder] }).has("12,8"));
    assert.ok(!seenFrom(4, 8, [], { props: [boulder] }).has("12,8"), "de fora, continua tapando");
  });
});

describe("muralha dos Portões: a cidade só aparece pelo portão", () => {
  for (const ramparts of [0, 1, 2] as const) {
    it(`muralha no nível ${ramparts}`, () => {
      const scene = generateScene({ kind: "gates", size: "medium", levels: [ramparts, 1, 1, 1], seed: 1 }, "preview");
      const walls = scene.walls.map((wall, index): Wall => ({ ...wall, id: `w${index}` }));
      const isLeaf = (wall: Wall) => wall.style === "wood" && wall.door?.open === true && (wall.thickness ?? 0) > 0;
      const leaves = walls.filter(isLeaf);
      assert.equal(leaves.length, 2);
      const gateCol = leaves[0].from.col;
      const rows = leaves.flatMap((leaf) => [leaf.from.row, leaf.to.row]);
      const [top, bottom] = [Math.min(...rows), Math.max(...rows)];
      const middle = Math.floor((top + bottom) / 2);
      // a cidade fica à esquerda da grade de ferro
      const portcullis = walls.find((wall) => wall.style === "iron" && wall.door);
      assert.ok(portcullis);
      const volumes = sightVolumes(
        (scene.houses ?? []).map((house, index): House => ({ ...house, id: `h${index}` })),
        scene.props.map((prop, index): MapProp => ({ ...prop, id: `p${index}` })),
      );
      const cityFrom = (col: number, row: number, gate: Wall[]) =>
        sightCells([{ pos: { col, row }, span: 1, feet: 120 }], gate, 5, [], undefined, undefined, volumes).filter(
          (cell) => cell.col < portcullis.from.col - 1 && cell.col >= 0 && cell.row >= 0 && cell.row < scene.rows,
        );
      const eye = { col: gateCol + 3, row: middle };
      const cone = cityFrom(eye.col, eye.row, walls);
      assert.ok(cone.length > 0, "pelo portão aberto se vê a rua");
      for (const cell of cone) {
        const across = (eye.col - gateCol + 0.5) / (eye.col - cell.col);
        const crossing = eye.row + 0.5 + (cell.row - eye.row) * across;
        assert.ok(crossing > top - 0.5 && crossing < bottom + 0.5, `${cell.col},${cell.row} fora do cone`);
      }
      const shut = walls.map((wall) => (isLeaf(wall) ? { ...wall, door: { open: false } } : wall));
      assert.deepEqual(cityFrom(eye.col, eye.row, shut), []);
      assert.deepEqual(cityFrom(scene.arena.col + scene.arena.side - 1, 2, walls), [], "longe do portão, nada da cidade");
    });
  }
});
