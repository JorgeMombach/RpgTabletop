import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionName, ActionPayloads } from "@rpg/shared";
import { storeyBeside, storeyRows, weatherInside } from "../../client/src/map/storeys/storeyList";
import { viewFor } from "../src/view";
import { act, join, useServer } from "./helpers";

// B-88, fase 3: o que o seletor de andares mostra ao mestre, a partir do estado que ele recebe de verdade.
const { ctx, client } = useServer();
type Socket = Awaited<ReturnType<typeof client>>;

async function done<Name extends ActionName>(socket: Socket, name: Name, payload: ActionPayloads[Name]): Promise<string[]> {
  const result = await act(socket, name, payload);
  assert.ok(result.ok, `${name}: ${result.ok ? "" : result.error}`);
  return result.ids ?? [];
}

/** Térreo com Thorin e um orc oculto; porão (embaixo) com Lia e um esqueleto. O mestre vê o térreo. */
async function tavern() {
  const gm = await client();
  await join(gm, "Mestre");
  const { store } = ctx.server;
  const state = () => {
    const seat = [...store.players.values()].find(({ role }) => role === "gm") ?? assert.fail();
    return viewFor(store, seat, { port: 0, addresses: [], gmKey: "" });
  };
  const hall = store.game.battle.storeys[0].id;
  const [cellar] = await done(gm, "storey:add", { name: "Porão" });
  await done(gm, "storey:move", { id: cellar, to: 0 });
  const put = async (name: "ally:create" | "mob:add", who: string, col: number) => {
    const [id] = await done(gm, name, { name: who, hpMax: 10, dexMod: 1 });
    await done(gm, "token:move", { id, pos: { col, row: 3 } });
    return id;
  };
  const thorin = await put("ally:create", "Thorin", 2);
  const orc = await put("mob:add", "Orc", 4);
  await done(gm, "combatant:setHidden", { id: orc, hidden: true });
  await done(gm, "storey:view", { id: cellar });
  const lia = await put("ally:create", "Lia", 2);
  await put("mob:add", "Esqueleto", 4);
  await done(gm, "storey:view", { id: hall });
  return { gm, state, hall, cellar, thorin, lia };
}

describe("seletor de andares", () => {
  it("lista do mais alto ao mais baixo, com quem está em cada um, também no que não está à vista", async () => {
    const { gm, state, hall, cellar } = await tavern();
    const summary = () => storeyRows(state()).map(({ id, seen, characters, inside }) => [id, seen, characters.map(({ name }) => name), inside]);
    assert.deepEqual(summary(), [
      [hall, true, ["Thorin"], 2],
      [cellar, false, ["Lia"], 2],
    ]);
    await done(gm, "storey:view", { id: cellar });
    assert.deepEqual(summary(), [
      [hall, false, ["Thorin"], 2],
      [cellar, true, ["Lia"], 2],
    ]);
  });

  it("marca o andar da vez, só em combate", async () => {
    const { gm, state, cellar, thorin, lia } = await tavern();
    await done(gm, "init:set", { id: lia, value: 20 });
    await done(gm, "init:set", { id: thorin, value: 10 });
    const acting = () => storeyRows(state()).flatMap((row) => (row.acting ? [row.name] : []));
    assert.deepEqual(acting(), []);
    await done(gm, "combat:start", {});
    assert.deepEqual(acting(), ["Porão"]);
    await done(gm, "combat:next", {});
    assert.deepEqual(acting(), ["Térreo"]);
    assert.deepEqual([storeyBeside(state(), -1), storeyBeside(state(), 1)], [cellar, undefined]);
  });

  it("no andar fechado a chuva fica fora do mapa, e volta no aberto; com um andar só, nada muda", async () => {
    const { gm, state, cellar } = await tavern();
    await done(gm, "weather:set", { kind: "rain" });
    await done(gm, "storey:indoor", { id: cellar, indoor: true });
    assert.equal(weatherInside(state()).kind, "rain");
    await done(gm, "storey:view", { id: cellar });
    assert.deepEqual([weatherInside(state()).kind, state().battle.weather.kind], [null, "rain"], "o clima da cena continua escolhido");
    await done(gm, "battle:clear", { keepTemplates: true });
    await done(gm, "weather:set", { kind: "rain", indoor: true });
    assert.deepEqual([storeyRows(state()), weatherInside(state()).kind], [[], "rain"]);
  });
});
