import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { freeSpotNear, freeSpotThisSide, type ActionResult, type GridPos, type Wall } from "@rpg/shared";
import { act, join, useServer } from "./helpers";

const { ctx, client } = useServer();

const wall = (id: string, fromCol: number, fromRow: number, toCol: number, toRow: number, door?: { open: boolean }): Wall => ({
  id,
  from: { col: fromCol, row: fromRow },
  to: { col: toCol, row: toRow },
  ...(door && { door }),
});
/** Corredor de uma casa de altura: linha 5, colunas 0 a 9. */
const corridor = [wall("cima", 0, 5, 10, 5), wall("baixo", 0, 6, 10, 6), wall("esquerda", 0, 5, 0, 6), wall("direita", 10, 5, 10, 6)];
const ana: GridPos = { col: 4, row: 5 };

describe("lugar livre do mesmo lado da parede (B-105)", () => {
  it("no jogo: levar a outro andar, invocar e chamar o grupo não põem ninguém fora do corredor", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    const idOf = (result: ActionResult) => {
      assert.ok(result.ok, result.ok ? "" : result.error);
      return result.ids?.[0] ?? assert.fail("sem id");
    };
    for (const { from, to } of corridor) idOf(await act(gm, "wall:add", { from, to }));
    const { store } = ctx.server;
    const here = store.game.battle.storeys[0].id;
    const goblin = idOf(await act(gm, "mob:add", { name: "Goblin", hpMax: 7, dexMod: 0 }));
    assert.ok((await act(gm, "token:move", { id: goblin, pos: ana })).ok);
    const cellar = idOf(await act(gm, "storey:add", { name: "Porão", below: true }));
    const theo = idOf(await act(gm, "ally:create", { name: "Theo", hpMax: 20, dexMod: 2 }));
    assert.ok((await act(gm, "storey:view", { id: cellar })).ok);
    assert.ok((await act(gm, "token:move", { id: theo, pos: { col: 0, row: 0 } })).ok);
    const rowOf = (name: string) => [...store.game.allies, ...store.game.battle.mobs].find((combatant) => combatant.name === name)?.pos?.row;

    assert.ok((await act(gm, "group:storey", { ids: [theo], storeyId: here, at: ana })).ok);
    assert.equal(rowOf("Theo"), 5, "levar a outro andar");
    idOf(await act(gm, "summon:add", { summonerId: theo, qty: 1, name: "Lobo", hpMax: 5, dexMod: 1 }));
    assert.equal(rowOf("Lobo"), 5, "invocar");
    assert.ok((await act(gm, "storey:view", { id: here })).ok);
    assert.ok((await act(gm, "allies:gather", { at: ana })).ok);
    assert.equal(rowOf("Theo"), 5, "chamar o grupo");
  });

  it("num corredor estreito, fica no corredor, e não na rocha", () => {
    assert.notEqual(freeSpotNear(ana, [ana], undefined, "square").row, 5, "a conta de antes atravessa a parede");
    assert.equal(freeSpotThisSide(ana, [ana], undefined, "square", corridor).row, 5);
  });

  it("porta fechada segura; aberta, dá passagem", () => {
    // um cubículo na ponta esquerda do corredor, só com a casa da Ana
    const withDoor = (open: boolean) => [...corridor, wall("fundo", 4, 5, 4, 6), wall("porta", 5, 5, 5, 6, { open })];
    assert.deepEqual(freeSpotThisSide(ana, [ana], undefined, "square", withDoor(true)), { col: 5, row: 5 });
    // fechada: não há lugar deste lado, vale o de antes
    assert.deepEqual(freeSpotThisSide(ana, [ana], undefined, "square", withDoor(false)), freeSpotNear(ana, [ana], undefined, "square"));
  });

  it("sem paredes, a mesma casa de antes; e o token grande cabe inteiro deste lado", () => {
    assert.deepEqual(freeSpotThisSide(ana, [ana], undefined, "square", []), freeSpotNear(ana, [ana], undefined, "square"));
    const line = [wall("muro", 5, -40, 5, 40)];
    assert.ok(freeSpotThisSide({ col: 3, row: 5 }, [{ col: 3, row: 5 }], "large", "square", line).col <= 3);
  });

  it("no hexágono também", () => {
    const line = [wall("muro", -40, 4.9, 40, 4.9)];
    const spot = freeSpotThisSide({ col: 4, row: 6 }, [{ col: 4, row: 6 }], undefined, "hexRows", line);
    assert.ok(spot.row >= 5, `${spot.row}`);
  });
});
