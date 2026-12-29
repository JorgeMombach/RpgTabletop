import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Area, ClientState } from "@rpg/shared";
import { between, focusOf, frameOf, stillInView, underTrack, viewOn } from "../../client/src/bigscreen/camera";
import { act, join, stateWhere, useServer } from "./helpers";

// B-94: para onde o telão olha sozinho.
const { client } = useServer();
const grid = { cellPx: 50, offsetX: 0, offsetY: 0 };
const TV = { width: 1920, height: 1080 };
const inFogOf = (state: ClientState): ClientState => ({ ...state, battle: { ...state.battle, mobs: [] } });

describe("câmera do telão", () => {
  it("fora do combate, o grupo; em combate, quem está na vez; mob que ninguém vê não puxa a câmera", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    const screen = await client();
    await screen.timeout(2000).emitWithAck("screen:join", {});
    const add = async (type: "ally:create" | "mob:add", name: string, col: number) => {
      const added = await act(gm, type, { name, hpMax: 10, dexMod: 0 });
      assert.ok(added.ok);
      const id = added.ids?.[0] ?? "";
      await act(gm, "token:move", { id, pos: { col, row: 2 } });
      return id;
    };
    const names = (state: ClientState) => focusOf(state)?.members.map(({ name }) => name);
    const seen = async (test: (state: ClientState) => boolean, change: () => Promise<unknown>) => {
      const arrived = stateWhere(screen, test);
      await change();
      return arrived;
    };

    const empty = await seen(
      () => true,
      () => act(gm, "pause:set", { paused: false }),
    );
    assert.equal(focusOf(empty), null, "ninguém no mapa: a cena inteira");

    const thorin = await add("ally:create", "Thorin", 2);
    await add("ally:create", "Lia", 12);
    const orc = await add("mob:add", "Orc", 20);
    const spy = await add("mob:add", "Espreitador", 30);
    const exploring = await seen(
      ({ battle }) => battle.mobs.length === 1,
      () => act(gm, "combatant:setHidden", { id: spy, hidden: true }),
    );
    assert.deepEqual(names(exploring), ["Thorin", "Lia"]);

    const turnOf =
      (id: string) =>
      ({ battle }: ClientState) =>
        battle.combat.active && battle.combat.order[battle.combat.turnIndex] === id;
    const values: [string, number][] = [
      [thorin, 20],
      [orc, 15],
    ];
    for (const [id, value] of values) assert.ok((await act(gm, "init:set", { id, value })).ok);
    const first = await seen(turnOf(thorin), () => act(gm, "combat:start", {}));
    assert.deepEqual(names(first), ["Thorin"]);
    const second = await seen(turnOf(orc), () => act(gm, "combat:next", {}));
    assert.deepEqual(names(second), ["Orc"]);
    assert.notEqual(focusOf(first)?.key, focusOf(second)?.key);
    // B-98: a luta inteira, até um limite.
    const areaGrid = { ...first.battle.map, ...grid };
    const frame = (state: ClientState, areas: Area[] = []) => {
      const focus = focusOf(state);
      assert.ok(focus);
      const { x, y, width, height } = frameOf(focus, state, areas, areaGrid, TV);
      return { from: x / 50, to: (x + width) / 50, top: y / 50, rows: height / 50, seen: TV.height / viewOn({ x, y, width, height }, 50, TV).scale / 50 };
    };
    const orcAt = (col: number, row = 2, more = {}): ClientState => ({
      ...first,
      battle: { ...first.battle, mobs: first.battle.mobs.map((mob) => ({ ...mob, pos: { col, row }, ...more })) },
    });
    const only = { from: 2, to: 3 };
    const span = ({ from, to }: { from: number; to: number }) => ({ from, to });
    assert.deepEqual(span(frame(first)), only, "o Orc a 18 casas fica de fora");
    assert.deepEqual(span(frame(orcAt(14))), { from: 2, to: 15 }, "a 12 casas, entra");
    assert.deepEqual(span(frame(orcAt(15))), only, "a 13, não");
    assert.deepEqual(span(frame(orcAt(14, 2, { down: true }))), only, "caído não conta");
    assert.deepEqual(span(frame(second)), { from: 12, to: 21 }, "na vez do Orc, a Lia, a 8 casas; o Thorin, a 18, não");
    assert.deepEqual(span(frame(inFogOf(second))), { from: 2, to: 13 }, "fora da vez, só o grupo");

    const sphere: Area = { kind: "sphere", origin: { col: 10, row: 5 }, angle: 0, feet: 20 };
    const withArea = frame(first, [sphere]);
    assert.deepEqual([withArea.from, withArea.to, withArea.top, withArea.rows], [2, 14, 1, 8]);
    const line: Area = { kind: "line", origin: { col: 3, row: 2.5 }, angle: 0, feet: 60 };
    assert.deepEqual(span(frame(first, [line])), { from: 2, to: 15 });
    const far: Area = { ...sphere, origin: { col: 80, row: 40 } };
    assert.deepEqual(span(frame(first, [far])), only, "longe demais: quem está na vez continua no quadro");
    for (const areas of [[], [sphere], [far, line]])
      for (const row of [2, 8, 14]) assert.ok(frame(orcAt(9, row), areas).seen <= 24 + 1e-9, "nunca mais de 24 casas de altura");

    // Na névoa, o jogador nem recebe o mob: a vez dele não diz onde ele está.
    assert.deepEqual(names(inFogOf(second)), ["Thorin", "Lia"]);
  });

  it("um só: no meio da tela, com 16 casas de altura; espalhados, cabem todos com folga", () => {
    const alone = { x: 500, y: 500, width: 50, height: 50 };
    const close = viewOn(alone, grid.cellPx, TV);
    assert.equal(close.scale, 1080 / (16 * 50));
    assert.ok(Math.abs(525 * close.scale + close.x - 960) < 1e-6);

    const spread = { x: 0, y: 0, width: 4000, height: 50 };
    const wide = viewOn(spread, grid.cellPx, TV);
    assert.ok(wide.x > 0 && 4000 * wide.scale + wide.x < TV.width);
  });

  it("passo curto não mexe a câmera; chegar perto da borda, sim, e juntar o grupo de novo também", () => {
    const at = (col: number) => ({ x: col * 50, y: 500, width: 50, height: 50 });
    const view = viewOn(at(20), grid.cellPx, TV);
    assert.equal(stillInView(at(20), view, grid.cellPx, TV), true);
    assert.equal(stillInView(at(23), view, grid.cellPx, TV), true);
    assert.equal(stillInView(at(31), view, grid.cellPx, TV), false);
    const apart = viewOn({ x: 0, y: 500, width: 4000, height: 50 }, grid.cellPx, TV);
    assert.equal(stillInView(at(40), apart, grid.cellPx, TV), false);
    // Quadro largo: a folga ideal é menor que a borda, e a câmera não pode ficar mexendo sem ninguém andar.
    const wide = { x: 0, y: 500, width: 1800, height: 50 };
    assert.equal(stillInView(wide, viewOn(wide, grid.cellPx, TV), grid.cellPx, TV), true);
  });

  it("a faixa da iniciativa não cobre quem está na vez", () => {
    for (const size of [TV, { width: 1280, height: 720 }, { width: 800, height: 400 }]) {
      const screen = underTrack(size, true);
      const covered = screen.top ?? 0;
      assert.ok(covered > 0 && covered <= size.height * 0.3);
      for (const height of [50, 400, 900]) {
        const box = { x: 500, y: 500, width: 300, height };
        const view = viewOn(box, grid.cellPx, screen);
        assert.ok(box.y * view.scale + view.y > covered);
        assert.ok((box.y + height) * view.scale + view.y < size.height);
        assert.equal(stillInView(box, view, grid.cellPx, screen), true);
      }
    }
    assert.equal(underTrack(TV, false).top, 0);
  });

  it("o deslize começa numa visão e termina na outra", () => {
    const from = { x: 10, y: 20, scale: 0.5 };
    const to = { x: -300, y: -90, scale: 2 };
    for (const [progress, expected] of [
      [0, from],
      [1, to],
    ] as const) {
      const view = between(from, to, progress, TV);
      for (const side of ["x", "y", "scale"] as const) assert.ok(Math.abs(view[side] - expected[side]) < 1e-6);
    }
    assert.equal(between(from, to, 0.5, TV).scale, 1);
  });
});
