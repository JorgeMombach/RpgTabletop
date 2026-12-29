import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { inRows, type ActionResult, type ClientState, type Wall } from "@rpg/shared";
import { disguiseSecretDoors } from "../src/secretDoors";
import { act, join, stateWhere, useServer } from "./helpers";

// Porta secreta (B-84): para o jogador é a parede inteira, sem nada que a diferencie das outras.
const { ctx, client } = useServer();
const game = () => ctx.server.store.game;

function idsOf(result: ActionResult): string[] {
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ids ?? [];
}

function wall(id: string, from: [number, number], to: [number, number], extra: Partial<Wall> = {}): Wall {
  return { id, from: { col: from[0], row: from[1] }, to: { col: to[0], row: to[1] }, ...extra };
}

const secret = (open = false): Partial<Wall> => ({ door: { open, secret: true } });

describe("porta secreta disfarçada de parede", () => {
  it("emenda com os dois lados numa parede só, com o desenho e a espessura deles", () => {
    const look = { style: "brick", thickness: 0.3 } as const;
    const disguised = disguiseSecretDoors([
      wall("esquerda", [0, 0], [4, 0], look),
      wall("direita", [5, 0], [9, 0], look),
      wall("porta", [4, 0], [5, 0], { ...secret(), style: "wood" }),
    ]);
    assert.deepEqual(disguised, [wall("esquerda", [0, 0], [9, 0], look)]);
  });

  it("mantém o sentido do traço da parede vizinha, também na vertical e na diagonal", () => {
    assert.deepEqual(disguiseSecretDoors([wall("a", [2, 8], [2, 4]), wall("p", [2, 3], [2, 4], secret())]), [wall("a", [2, 8], [2, 3])]);
    assert.deepEqual(disguiseSecretDoors([wall("a", [0, 0], [3, 3]), wall("p", [3, 3], [4, 4], secret())]), [wall("a", [0, 0], [4, 4])]);
  });

  it("vizinhas de desenhos diferentes não viram uma só", () => {
    const disguised = disguiseSecretDoors([
      wall("a", [0, 0], [4, 0], { style: "brick" }),
      wall("b", [5, 0], [9, 0], { style: "wood" }),
      wall("p", [4, 0], [5, 0], secret()),
    ]);
    assert.deepEqual(disguised, [wall("a", [0, 0], [5, 0], { style: "brick" }), wall("b", [5, 0], [9, 0], { style: "wood" })]);
  });

  it("sozinha, ou só com esquina, porta e janela por perto, vira uma parede simples", () => {
    const around = [
      wall("esquina", [4, 0], [4, 5]),
      wall("janela", [5, 0], [6, 0], { window: {} }),
      wall("comum", [3, 0], [4, 0], { door: { open: false } }),
      wall("longe", [8, 0], [9, 0]),
    ];
    const disguised = disguiseSecretDoors([...around, wall("p", [4, 0], [5, 0], secret(true))]);
    assert.deepEqual(disguised, [...around, wall("p", [4, 0], [5, 0])]);
  });

  it("duas secretas seguidas somem na mesma parede", () => {
    const disguised = disguiseSecretDoors([
      wall("p1", [5, 0], [6, 0], secret()),
      wall("p2", [4, 0], [5, 0], secret()),
      wall("a", [0, 0], [4, 0], { style: "wood" }),
    ]);
    assert.deepEqual(disguised, [wall("a", [0, 0], [6, 0], { style: "wood" })]);
  });

  it("sem porta secreta, devolve a mesma lista", () => {
    const walls = [wall("a", [0, 0], [4, 0]), wall("p", [4, 0], [5, 0], { door: { open: true } })];
    assert.equal(disguiseSecretDoors(walls), walls);
  });
});

describe("porta secreta na mesa", () => {
  async function setup() {
    const master = await client();
    await join(master, "Mestre");
    const ana = await client("10.41.0.1");
    await join(ana, "Ana");
    idsOf(await act(master, "wall:add", { from: { col: 0, row: 4 }, to: { col: 10, row: 4 } }));
    const [door] = idsOf(await act(master, "wall:add", { from: { col: 4, row: 4 }, to: { col: 5, row: 4 }, door: true }));
    return { master, ana, door };
  }

  it("o jogador recebe a parede inteira, e nada no estado dele cita a porta", async () => {
    const { master, ana, door } = await setup();
    const hidden = stateWhere(ana, (state) => state.battle.walls.every((w) => !w.door));
    await act(master, "door:set", { id: door, secret: true });
    const { battle } = await hidden;
    assert.equal(battle.walls.length, 1);
    assert.deepEqual(
      [battle.walls[0].from, battle.walls[0].to],
      [
        { col: 0, row: 4 },
        { col: 10, row: 4 },
      ],
    );
    assert.ok(!JSON.stringify(battle).includes(door));
    // O mestre continua com a porta e os dois pedaços.
    assert.equal(game().battle.storeys[0].walls.length, 3);

    const revealed = stateWhere(ana, (state) => state.battle.walls.some((w) => w.door));
    await act(master, "door:set", { id: door, secret: false });
    assert.equal((await revealed).battle.walls.length, 3);
  });

  it("tentar abrir dá a mesma resposta de uma parede comum", async () => {
    const { master, ana, door } = await setup();
    await act(master, "door:set", { id: door, secret: true });
    const plain = game().battle.storeys[0].walls.find((w) => !w.door)!.id;
    for (const change of [{ open: true }, { locked: true }, { secret: false }])
      assert.deepEqual(await act(ana, "door:set", { id: door, ...change }), await act(ana, "door:set", { id: plain, ...change }));
  });

  it("aberta em segredo, a visão dos personagens para nela até o mestre revelar", async () => {
    const { master, ana, door } = await setup();
    await act(master, "door:set", { id: door, secret: true, open: true });
    const [thorin] = idsOf(await act(ana, "ally:create", { name: "Thorin", hpMax: 10, dexMod: 0 }));
    await act(master, "token:move", { id: thorin, pos: { col: 4, row: 6 } });
    const sees = (state: ClientState) => inRows(state.battle.sight, 4, 2);
    const inside = stateWhere(ana, (state) => inRows(state.battle.sight, 4, 6));
    await act(master, "fog:set", { enabled: true });
    await act(master, "fog:vision", { enabled: true });
    assert.equal(sees(await inside), false, "a porta secreta aberta não mostra o outro lado");
    const beyond = stateWhere(ana, sees);
    await act(master, "door:set", { id: door, secret: false });
    await beyond;
  });
});
