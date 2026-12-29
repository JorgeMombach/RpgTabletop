import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult, RollShare } from "@rpg/shared";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// B-98, fase 3: desfazer a vida devolve também a escolha na linha do log (inteiro, metade ou nada).
const { ctx, client } = useServer();

const idsOf = (result: ActionResult) => (result.ok ? (result.ids ?? []) : assert.fail(result.error));
const errorOf = (result: ActionResult) => (result.ok ? assert.fail("deveria recusar") : result.error);
const game = () => ctx.server.store.game;
const entryOf = (logId: string) => game().log.find((entry) => entry.id === logId)!;
const combatant = (id: string) => [...game().allies, ...game().battle.mobs].find((found) => found.id === id)!;
const hpOf = (ids: string[]) => ids.map((id) => combatant(id).hp);

let ipSeq = 1;
async function player(name: string): Promise<Client> {
  const socket = await client(`10.9.0.${ipSeq++}`);
  await join(socket, name);
  return socket;
}

async function setup() {
  const gm = await client();
  await join(gm, "Mestre");
  const ana = await player("Ana");
  const [thorin] = idsOf(await act(ana, "ally:create", { name: "Thorin", hpMax: 30, dexMod: 1 }));
  const goblins: string[] = [];
  for (let index = 1; index <= 3; index++) goblins.push(...idsOf(await act(gm, "mob:add", { name: `Goblin ${index}`, hpMax: 20, dexMod: 2 })));
  return { gm, ana, thorin, goblins };
}

/** Rolagem com o total fixado em 9. */
async function rollOfNine(gm: Client, targetIds: string[], extra: { kind?: "damage" | "heal" } = {}): Promise<string> {
  const [logId] = idsOf(await act(gm, "dice:roll", { expr: "1d2+7", kind: "damage", targetIds, ...extra }));
  entryOf(logId).roll!.total = 9;
  return logId;
}
const apply = (socket: Client, logId: string, targetIds: string[], share?: RollShare) =>
  act(socket, "roll:apply", { logId, targetIds, ...(share && { share }) });

describe("desfazer a vida reabre a linha do log", () => {
  it("metade, desfazer, inteiro: a vida certa e a linha marcada de novo", async () => {
    const { gm, goblins } = await setup();
    const [goblin, other] = goblins;
    const logId = await rollOfNine(gm, [goblin, other]);
    idsOf(await apply(gm, logId, [goblin], "half"));
    idsOf(await apply(gm, logId, [other], "half"));
    idsOf(await act(gm, "hp:undo", { id: goblin }));
    assert.deepEqual(hpOf([goblin, other]), [20, 16]);
    assert.deepEqual(entryOf(logId).applied, [other], "só o desfeito reabre");
    assert.deepEqual(entryOf(logId).shares, { [other]: "half" });
    idsOf(await apply(gm, logId, [goblin]));
    assert.equal(combatant(goblin).hp, 11);
    assert.deepEqual(entryOf(logId).shares, { [other]: "half" });
  });

  it("sem mais ninguém resolvido, a linha volta a ser como saiu", async () => {
    const { gm, goblins } = await setup();
    const logId = await rollOfNine(gm, [goblins[0]]);
    const before = structuredClone(entryOf(logId));
    idsOf(await apply(gm, logId, [goblins[0]], "half"));
    idsOf(await act(gm, "hp:undo", { id: goblins[0] }));
    assert.deepEqual(entryOf(logId), before);
  });

  it("dano digitado depois da rolagem: o desfazer é dele, e a linha fica", async () => {
    const { gm, goblins } = await setup();
    const [goblin] = goblins;
    const logId = await rollOfNine(gm, [goblin]);
    idsOf(await apply(gm, logId, [goblin]));
    await act(gm, "hp:change", { id: goblin, delta: -2 });
    idsOf(await act(gm, "hp:undo", { id: goblin }));
    assert.equal(combatant(goblin).hp, 11);
    assert.deepEqual(entryOf(logId).applied, [goblin]);
  });

  it("no grupo: aplicado a todos numa ação, desfaz todos, até quem já estava com 0", async () => {
    const { gm, goblins } = await setup();
    await act(gm, "hp:set", { id: goblins[2], value: 0 });
    const logId = await rollOfNine(gm, goblins);
    idsOf(await apply(gm, logId, goblins, "half"));
    idsOf(await act(gm, "group:hpUndo", { ids: goblins }));
    assert.deepEqual(hpOf(goblins), [20, 20, 0]);
    assert.equal(entryOf(logId).applied, undefined);
    assert.equal(entryOf(logId).shares, undefined);
    idsOf(await apply(gm, logId, goblins));
    assert.deepEqual(hpOf(goblins), [11, 11, 0]);
  });

  it("cura também: volta o Aplicar", async () => {
    const { gm, goblins } = await setup();
    const [goblin] = goblins;
    await act(gm, "hp:set", { id: goblin, value: 5 });
    const logId = await rollOfNine(gm, [goblin], { kind: "heal" });
    idsOf(await apply(gm, logId, [goblin]));
    assert.equal(combatant(goblin).hp, 14);
    idsOf(await act(gm, "hp:undo", { id: goblin }));
    assert.equal(combatant(goblin).hp, 5);
    assert.equal(entryOf(logId).applied, undefined);
  });
});

describe("desfazer no selo da linha", () => {
  const reopen = (socket: Client, logId: string, targetId: string) => act(socket, "roll:reopen", { logId, targetId });

  it("devolve a vida e a escolha, só daquele alvo", async () => {
    const { gm, goblins } = await setup();
    const logId = await rollOfNine(gm, goblins);
    idsOf(await apply(gm, logId, goblins));
    idsOf(await reopen(gm, logId, goblins[1]));
    assert.deepEqual(hpOf(goblins), [11, 20, 11]);
    assert.deepEqual(entryOf(logId).applied, [goblins[0], goblins[2]]);
    assert.match(errorOf(await reopen(gm, logId, goblins[1])), /ainda não recebeu/);
  });

  it("Nada reabre sem mexer na vida, mesmo que ela tenha mudado depois", async () => {
    const { gm, goblins } = await setup();
    const [goblin] = goblins;
    const logId = await rollOfNine(gm, [goblin]);
    idsOf(await apply(gm, logId, [goblin], "none"));
    await act(gm, "hp:change", { id: goblin, delta: -3 });
    idsOf(await reopen(gm, logId, goblin));
    assert.equal(combatant(goblin).hp, 17);
    assert.equal(entryOf(logId).applied, undefined);
    idsOf(await act(gm, "hp:undo", { id: goblin }));
    assert.equal(combatant(goblin).hp, 20, "o desfazer da vida continua valendo");
  });

  it("dano em quem já estava com 0 não mexeu em nada: reabre", async () => {
    const { gm, goblins } = await setup();
    const [goblin] = goblins;
    await act(gm, "hp:set", { id: goblin, value: 0 });
    const logId = await rollOfNine(gm, [goblin]);
    idsOf(await apply(gm, logId, [goblin]));
    idsOf(await reopen(gm, logId, goblin));
    assert.equal(combatant(goblin).hp, 0);
    assert.equal(entryOf(logId).applied, undefined);
  });

  it("a mesma rolagem aplicada de novo, depois de abrir uma sessão anterior: vale a mudança de agora", async () => {
    const { gm, goblins } = await setup();
    const [goblin] = goblins;
    await act(gm, "hp:set", { id: goblin, value: 0 });
    const logId = await rollOfNine(gm, [goblin]);
    idsOf(await apply(gm, logId, [goblin]));
    // O arquivo de antes volta a linha e a vida; o que o servidor lembra continua.
    delete entryOf(logId).applied;
    combatant(goblin).hp = 20;
    idsOf(await apply(gm, logId, [goblin]));
    idsOf(await reopen(gm, logId, goblin));
    assert.equal(combatant(goblin).hp, 20);
  });

  it("vida que mudou depois recusa, e o selo fica", async () => {
    const { gm, goblins } = await setup();
    const [goblin] = goblins;
    const logId = await rollOfNine(gm, [goblin]);
    idsOf(await apply(gm, logId, [goblin], "half"));
    await act(gm, "hp:change", { id: goblin, delta: -2 });
    assert.match(errorOf(await reopen(gm, logId, goblin)), /mudou depois/);
    assert.equal(combatant(goblin).hp, 14);
    assert.deepEqual(entryOf(logId).applied, [goblin]);
    assert.deepEqual(entryOf(logId).shares, { [goblin]: "half" });
  });

  it("duas rolagens no mesmo alvo: só a última se desfaz", async () => {
    const { gm, goblins } = await setup();
    const [goblin] = goblins;
    const first = await rollOfNine(gm, [goblin]);
    const second = await rollOfNine(gm, [goblin]);
    idsOf(await apply(gm, first, [goblin]));
    idsOf(await apply(gm, second, [goblin], "half"));
    assert.match(errorOf(await reopen(gm, first, goblin)), /mudou depois/);
    idsOf(await reopen(gm, second, goblin));
    assert.equal(combatant(goblin).hp, 11);
    assert.deepEqual(entryOf(first).applied, [goblin]);
  });

  it("o jogador reabre o próprio aliado, e não o de outro nem um mob", async () => {
    const { gm, ana, thorin, goblins } = await setup();
    const bia = await player("Bia");
    const logId = await rollOfNine(gm, [thorin, goblins[0]]);
    idsOf(await apply(gm, logId, [thorin, goblins[0]]));
    errorOf(await reopen(bia, logId, thorin));
    errorOf(await reopen(ana, logId, goblins[0]));
    assert.deepEqual(hpOf([thorin, goblins[0]]), [21, 11]);
    idsOf(await reopen(ana, logId, thorin));
    assert.equal(combatant(thorin).hp, 30);
    assert.deepEqual(entryOf(logId).applied, [goblins[0]]);
  });

  it("rolagem secreta: só o mestre reabre", async () => {
    const { gm, ana, thorin } = await setup();
    const [logId] = idsOf(await act(ana, "dice:roll", { expr: "1d2+7", kind: "damage", targetIds: [thorin], secret: true }));
    idsOf(await apply(gm, logId, [thorin], "half"));
    assert.match(errorOf(await reopen(ana, logId, thorin)), /secreta/);
    idsOf(await reopen(gm, logId, thorin));
    assert.equal(combatant(thorin).hp, 30);
  });

  it("recusa rolagem que não existe e alvo de fora", async () => {
    const { gm, goblins } = await setup();
    const logId = await rollOfNine(gm, [goblins[0]]);
    assert.match(errorOf(await reopen(gm, "nada", goblins[0])), /não encontrada/);
    assert.match(errorOf(await reopen(gm, logId, goblins[1])), /ainda não recebeu/);
  });

  it("o jogador vê a linha reaberta, sem saber do mob escondido", async () => {
    const { gm, ana, thorin, goblins } = await setup();
    const [hiddenMob] = goblins;
    await act(gm, "group:hidden", { ids: [hiddenMob], hidden: true });
    const logId = await rollOfNine(gm, [thorin, hiddenMob]);
    idsOf(await apply(gm, logId, [thorin, hiddenMob], "half"));
    idsOf(await reopen(gm, logId, thorin));
    const seen = await stateWhere(ana, (state) => state.log.some((entry) => entry.id === logId && !entry.applied));
    assert.ok(!JSON.stringify(seen.log.find((entry) => entry.id === logId)).includes(hiddenMob));
  });
});
