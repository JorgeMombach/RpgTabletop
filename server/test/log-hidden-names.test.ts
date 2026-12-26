import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult, ClientState } from "@rpg/shared";
import { act, join, stateWhere, useServer } from "./helpers";

// O log não entrega o nome de quem o jogador não vê (B-84): nem no cabeçalho da vez, nem nos avisos da mesa.
const { ctx, client } = useServer();
const game = () => ctx.server.store.game;

function idsOf(result: ActionResult): string[] {
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ids ?? [];
}

type Table = Awaited<ReturnType<typeof setup>>;

/** Thorin (da Ana) à vista e a Naga na parte coberta pela névoa. */
async function setup() {
  const master = await client();
  await join(master, "Mestre");
  const ana = await client("10.42.0.1");
  await join(ana, "Ana");
  const [thorin] = idsOf(await act(ana, "ally:create", { name: "Thorin", hpMax: 20, dexMod: 0 }));
  await act(master, "token:move", { id: thorin, pos: { col: 0, row: 0 } });
  const [naga] = idsOf(await act(master, "mob:add", { name: "Naga", hpMax: 30, dexMod: 0 }));
  await act(master, "token:move", { id: naga, pos: { col: 10, row: 10 } });
  await act(master, "fog:set", { enabled: true });
  return { master, ana, thorin, naga };
}

/** Começa o combate com a Naga na vez. */
async function nagaTurn({ master, thorin, naga }: Table) {
  await act(master, "init:set", { id: naga, value: 20 });
  await act(master, "init:set", { id: thorin, value: 10 });
  assert.ok((await act(master, "combat:start", {})).ok);
  assert.equal(game().battle.combat.order[game().battle.combat.turnIndex], naga);
}

/** O log que a Ana recebe, já com a rolagem de agora. */
async function logOf({ master, ana }: Table): Promise<ClientState["log"]> {
  // Um número por rolagem: o estado esperado é o que já tem esta.
  const expr = `1d4+${game().log.length + 1}`;
  const next = stateWhere(ana, (state) => state.log.at(-1)?.roll?.expr === expr);
  assert.ok((await act(master, "dice:roll", { expr })).ok);
  return (await next).log;
}

describe("nomes escondidos no log", () => {
  it("a vez de quem está coberto aparece sem o nome; o mestre continua vendo", async () => {
    const table = await setup();
    await nagaTurn(table);
    const log = await logOf(table);
    assert.deepEqual(log.at(-1)?.turn, { seq: game().battle.combat.turn, round: 1, name: "" });
    assert.ok(!JSON.stringify(log).includes("Naga"));
    assert.equal(game().log.at(-1)?.turn?.name, "Naga");
  });

  it("vale o que se via na hora: revelar ou remover depois não muda a linha antiga", async () => {
    const table = await setup();
    await nagaTurn(table);
    await logOf(table);
    await act(table.master, "fog:set", { enabled: false });
    await act(table.master, "mob:remove", { id: table.naga });
    assert.ok(!JSON.stringify(await logOf(table)).includes("Naga"));
  });

  it("à vista, o nome aparece", async () => {
    const table = await setup();
    await act(table.master, "fog:set", { enabled: false });
    await nagaTurn(table);
    assert.equal((await logOf(table)).at(-1)?.turn?.name, "Naga");
  });

  it("condição, fase e efeito de quem está coberto só avisam o mestre", async () => {
    const table = await setup();
    const { master, naga } = table;
    await act(master, "condition:add", { id: naga, name: "Atordoado", rounds: 1 });
    await act(master, "effect:add", {
      name: "Névoa ácida",
      preset: "acid",
      rounds: 1,
      casterId: naga,
      area: { kind: "cube", origin: { col: 10, row: 10 }, angle: 0, feet: 5 },
    });
    await nagaTurn(table);
    const log = await logOf(table);
    assert.ok(!/Naga|Atordoado|ácida/.test(JSON.stringify(log)), JSON.stringify(log));
    const everything = game()
      .log.map((entry) => entry.text)
      .join("\n");
    assert.match(everything, /Atordoado acabou em Naga/);
    assert.match(everything, /Névoa ácida de Naga acabou/);
  });

  it("efeito à vista de quem está coberto avisa a mesa sem dizer de quem é", async () => {
    const table = await setup();
    const { master, naga } = table;
    await act(master, "fog:paint", { rects: [{ col: 0, row: 0, w: 2, h: 2 }], reveal: true });
    await act(master, "effect:add", {
      name: "Névoa ácida",
      preset: "acid",
      rounds: 1,
      casterId: naga,
      area: { kind: "cube", origin: { col: 0, row: 0 }, angle: 0, feet: 5 },
    });
    await nagaTurn(table);
    const texts = (await logOf(table)).map((entry) => entry.text);
    assert.ok(texts.includes("Névoa ácida acabou."), texts.join("\n"));
  });

  it("atrasar a vez não conta quem está coberto", async () => {
    const table = await setup();
    await act(table.master, "init:set", { id: table.thorin, value: 20 });
    await act(table.master, "init:set", { id: table.naga, value: 10 });
    await act(table.master, "combat:start", {});
    assert.ok((await act(table.master, "combat:delay", { afterId: table.naga })).ok);
    assert.ok(!JSON.stringify(await logOf(table)).includes("Naga"));
    assert.ok(game().log.some((entry) => entry.text === "Thorin vai agir depois de Naga."));
  });
});
