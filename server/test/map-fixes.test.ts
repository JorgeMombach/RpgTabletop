import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { inRows, type ActionResult, type Wall } from "@rpg/shared";
import { openingAt } from "../../client/src/map/openingAt";
import { act, join, stateWhere, useServer } from "./helpers";

// Mapa e ambiente, do QA (B-84).
const { ctx, client } = useServer();
const game = () => ctx.server.store.game;

function idsOf(result: ActionResult): string[] {
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ids ?? [];
}

const wall = (id: string, from: [number, number], to: [number, number], extra: Partial<Wall> = {}): Wall => ({
  id,
  from: { col: from[0], row: from[1] },
  to: { col: to[0], row: to[1] },
  ...extra,
});

describe("porta com um clique", () => {
  it("na parede do grid, o vão é a casa clicada; na inclinada, fica centrado no clique; longe, nada", () => {
    assert.deepEqual(openingAt({ col: 3.7, row: 2.2 }, [wall("reta", [1, 2], [6, 2])]), { from: { col: 3, row: 2 }, to: { col: 4, row: 2 } });
    assert.deepEqual(openingAt({ col: 5.99, row: 2 }, [wall("reta", [6, 2], [1, 2])]), { from: { col: 6, row: 2 }, to: { col: 5, row: 2 } });
    assert.deepEqual(openingAt({ col: 0, row: 2 }, [wall("livre", [0.5, 0], [0.5, 5.5])]), { from: { col: 0.5, row: 1.5 }, to: { col: 0.5, row: 2.5 } });
    assert.equal(openingAt({ col: 3, row: 4 }, [wall("reta", [1, 2], [6, 2])]), null);
    assert.equal(openingAt({ col: 3, row: 2 }, [wall("porta", [1, 2], [6, 2], { door: { open: false } })]), null, "porta não recebe outra");
  });

  it("o vão encostado na ponta não passa da parede", () => {
    assert.deepEqual(openingAt({ col: 1, row: 2 }, [wall("reta", [1, 2], [6, 2])]), { from: { col: 1, row: 2 }, to: { col: 2, row: 2 } });
    assert.deepEqual(openingAt({ col: 6.3, row: 2 }, [wall("reta", [1, 2], [6, 2])]), { from: { col: 5, row: 2 }, to: { col: 6, row: 2 } });
  });
});

describe("tocha do mapa apagada", () => {
  it("fica no lugar, para de iluminar para os personagens e volta ao acender; jogador não mexe", async () => {
    const master = await client();
    await join(master, "Mestre");
    const bia = await client("10.61.0.1");
    await join(bia, "Bia");
    const [lia] = idsOf(await act(bia, "ally:create", { name: "Lia", hpMax: 10, dexMod: 0 }));
    await act(master, "token:move", { id: lia, pos: { col: 0, row: 0 } });
    await act(master, "weather:set", { light: "night" });
    const [torch] = idsOf(await act(master, "maptorch:add", { col: 15.5, row: 0.5, style: "stick" }));
    await act(master, "fog:set", { enabled: true });
    const lit = stateWhere(master, (state) => inRows(state.battle.sight, 15, 0));
    await act(master, "fog:vision", { enabled: true });
    await lit;

    assert.equal((await act(bia, "maptorch:light", { id: torch, lit: false })).ok, false);
    const dark = stateWhere(master, (state) => !inRows(state.battle.sight, 15, 0));
    idsOf(await act(master, "maptorch:light", { id: torch, lit: false }));
    assert.deepEqual((await dark).battle.torches, [{ id: torch, col: 15.5, row: 0.5, style: "stick", out: true }]);

    const again = stateWhere(master, (state) => inRows(state.battle.sight, 15, 0));
    idsOf(await act(master, "maptorch:light", { id: torch, lit: true }));
    assert.equal((await again).battle.torches[0].out, undefined);
  });
});

describe("desenho e grid", () => {
  it("sem imagem, a seta acompanha as casas ao mudar o tamanho e o deslocamento do grid", async () => {
    const master = await client();
    await join(master, "Mestre");
    await act(master, "battle:grid", { cellPx: 50, offsetX: 0, offsetY: 0 });
    idsOf(await act(master, "draw:add", { kind: "arrow", points: [100, 50, 200, 150], color: "#d8b47a", width: 4 }));
    idsOf(await act(master, "battle:grid", { cellPx: 100, offsetX: 10, offsetY: 20 }));
    assert.deepEqual(game().battle.storeys[0].drawings[0].points, [210, 120, 410, 320]);
  });
});

describe("efeito de quem saiu da batalha", () => {
  it("a duração passa a contar por rodada, em vez de não acabar nunca", async () => {
    const master = await client();
    await join(master, "Mestre");
    const [mage] = idsOf(await act(master, "mob:add", { name: "Mago", hpMax: 7, dexMod: 2 }));
    const [ogre] = idsOf(await act(master, "mob:add", { name: "Ogro", hpMax: 30, dexMod: 0 }));
    await act(master, "init:set", { id: mage, value: 20 });
    await act(master, "init:set", { id: ogre, value: 10 });
    idsOf(
      await act(master, "effect:add", {
        name: "Teia",
        preset: "web",
        area: { kind: "cube", origin: { col: 2, row: 2 }, angle: 0, feet: 20 },
        casterId: mage,
        rounds: 2,
      }),
    );
    idsOf(await act(master, "combat:start", {}));
    idsOf(await act(master, "mob:remove", { id: mage }));
    const left = game().battle.storeys[0].effects[0]?.rounds ?? 0;
    for (let turn = 0; turn < left; turn++) idsOf(await act(master, "combat:next", {}));
    assert.equal(game().battle.storeys[0].effects.length, 0);
  });
});
