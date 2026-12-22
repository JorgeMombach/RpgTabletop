import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult } from "@rpg/shared";
import { exportSession, importSession } from "../src/session-file";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// B-67: rolar cura num alvo, aplicar pelo log (só quem edita o alvo, uma vez) e usar item de cura.
const { ctx, client } = useServer();

function idsOf(res: ActionResult): string[] {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.ids ?? [];
}

function errorOf(res: ActionResult): string {
  assert.equal(res.ok, false, "deveria recusar");
  return res.ok ? "" : res.error;
}

let ipSeq = 1;
async function player(name: string): Promise<Client> {
  const s = await client(`10.9.0.${ipSeq++}`);
  await join(s, name);
  return s;
}

const game = () => ctx.server.store.game;
const lastLog = () => game().log.at(-1)!;
const rolled = (logId: string) => game().log.find((e) => e.id === logId)!.roll!.total;
const combatant = (id: string) => [...game().allies, ...game().battle.mobs].find((c) => c.id === id)!;

/** Mestre, Ana com Thorin (20 de vida, 8 de dano), Bia com Lia (15, cheia) e um Goblin do mestre. */
async function setup() {
  const g = await client();
  await join(g, "Mestre");
  const ana = await player("Ana");
  const bia = await player("Bia");
  const [thorin] = idsOf(await act(ana, "ally:create", { name: "Thorin", hpMax: 20, dexMod: 1 }));
  const [lia] = idsOf(await act(bia, "ally:create", { name: "Lia", hpMax: 15, dexMod: 3 }));
  const [goblin] = idsOf(await act(g, "mob:add", { name: "Goblin", hpMax: 7, dexMod: 2 }));
  await act(ana, "hp:change", { id: thorin, delta: -8 });
  return { g, ana, bia, thorin, lia, goblin };
}

describe("rolar cura", () => {
  it("sai como cura, com o rótulo Cura, sem crítico", async () => {
    const { bia, thorin } = await setup();
    assert.ok((await act(bia, "dice:roll", { expr: "1d8+3", kind: "heal", crit: true, name: "Curar ferimentos", targetIds: [thorin], fx: { element: "cura", form: "feixe" } })).ok);
    const entry = lastLog();
    assert.equal(entry.kind, "heal");
    assert.equal(entry.crit, undefined);
    assert.deepEqual(entry.targetIds, [thorin]);
    assert.match(entry.label ?? "", /Curar ferimentos · Cura/);
    assert.equal(entry.applied, undefined);
  });

  it("não marca acertou no ataque anterior, como o dano faz", async () => {
    const { ana, goblin } = await setup();
    const [attackId] = idsOf(await act(ana, "dice:roll", { expr: "1d20", kind: "attack", targetIds: [goblin] }));
    await act(ana, "dice:roll", { expr: "1d4", kind: "heal", targetIds: [goblin] });
    assert.equal(game().log.find((e) => e.id === attackId)!.outcome, undefined);
  });
});

describe("aplicar a cura", () => {
  it("o dono do alvo aplica a cura de outro jogador; a vida sobe e o alvo fica marcado", async () => {
    const { ana, bia, thorin } = await setup();
    const [logId] = idsOf(await act(bia, "dice:roll", { expr: "1d2+4", kind: "heal", targetIds: [thorin] }));
    assert.ok((await act(ana, "roll:apply", { logId, targetId: thorin })).ok);
    assert.equal(combatant(thorin).hp, 12 + rolled(logId));
    assert.deepEqual(game().log.find((e) => e.id === logId)!.applied, [thorin]);
  });

  it("não passa do máximo", async () => {
    const { ana, thorin } = await setup();
    const [logId] = idsOf(await act(ana, "dice:roll", { expr: "1d2+29", kind: "heal", targetIds: [thorin] }));
    assert.ok((await act(ana, "roll:apply", { logId, targetId: thorin })).ok);
    assert.equal(combatant(thorin).hp, 20);
  });

  it("cada alvo recebe uma vez só", async () => {
    const { ana, thorin } = await setup();
    const [logId] = idsOf(await act(ana, "dice:roll", { expr: "1d2+1", kind: "heal", targetIds: [thorin] }));
    assert.ok((await act(ana, "roll:apply", { logId, targetId: thorin })).ok);
    assert.match(errorOf(await act(ana, "roll:apply", { logId, targetId: thorin })), /já recebeu/);
    assert.equal(combatant(thorin).hp, 12 + rolled(logId));
  });

  it("quem não edita o alvo não aplica; o mestre aplica em qualquer um", async () => {
    const { g, ana, bia, thorin, goblin } = await setup();
    const [logId] = idsOf(await act(bia, "dice:roll", { expr: "1d2+3", kind: "heal", targetIds: [thorin, goblin] }));
    assert.match(errorOf(await act(bia, "roll:apply", { logId, targetId: thorin })), /Sem permissão/);
    assert.match(errorOf(await act(ana, "roll:apply", { logId, targetId: goblin })), /Sem permissão/);
    assert.equal(combatant(thorin).hp, 12);
    assert.ok((await act(g, "roll:apply", { logId, targetId: thorin })).ok);
    assert.ok((await act(g, "roll:apply", { logId, targetId: goblin })).ok);
    assert.equal(combatant(thorin).hp, 12 + rolled(logId));
    assert.deepEqual(game().log.find((e) => e.id === logId)!.applied, [thorin, goblin]);
  });

  it("recusa linha que não é cura, alvo fora da linha e rolagem que não existe", async () => {
    const { ana, thorin, lia } = await setup();
    const [damageId] = idsOf(await act(ana, "dice:roll", { expr: "1d2+3", kind: "damage", targetIds: [thorin] }));
    assert.match(errorOf(await act(ana, "roll:apply", { logId: damageId, targetId: thorin })), /Só dá para aplicar uma cura/);
    const [healId] = idsOf(await act(ana, "dice:roll", { expr: "1d2+3", kind: "heal", targetIds: [lia] }));
    assert.match(errorOf(await act(ana, "roll:apply", { logId: healId, targetId: thorin })), /não foi alvo/);
    assert.match(errorOf(await act(ana, "roll:apply", { logId: "nao-existe", targetId: thorin })), /Rolagem não encontrada/);
    assert.equal(combatant(thorin).hp, 12);
  });

  it("rolagem secreta do jogador: só o mestre aplica (quem rolou não sabe o total)", async () => {
    const { g, ana, thorin } = await setup();
    const [logId] = idsOf(await act(ana, "dice:roll", { expr: "1d2+3", kind: "heal", secret: true, targetIds: [thorin] }));
    assert.match(errorOf(await act(ana, "roll:apply", { logId, targetId: thorin })), /secreta/);
    assert.ok((await act(g, "roll:apply", { logId, targetId: thorin })).ok);
    assert.equal(combatant(thorin).hp, 12 + rolled(logId));
  });
});

describe("usar item de cura", () => {
  async function withPotion() {
    const base = await setup();
    const [potion] = idsOf(await act(base.ana, "item:upsert", { id: base.thorin, name: "Poção de cura", qty: 2, damage: "1d2+2" }));
    return { ...base, potion };
  }
  const item = (ownerId: string, itemId: string) => combatant(ownerId).inventory!.find((i) => i.id === itemId)!;

  it("rola a cura no próprio dono e tira 1 da quantidade", async () => {
    const { ana, thorin, potion } = await withPotion();
    const [logId] = idsOf(await act(ana, "item:use", { id: thorin, itemId: potion }));
    assert.equal(item(thorin, potion).qty, 1);
    const entry = game().log.find((e) => e.id === logId)!;
    assert.equal(entry.kind, "heal");
    assert.deepEqual(entry.targetIds, [thorin]);
    assert.equal(entry.byId, thorin);
    assert.ok((entry.roll?.total ?? 0) >= 3, "rolou o dano do item");
    assert.match(entry.label ?? "", /Poção de cura · Cura/);
    assert.equal(combatant(thorin).hp, 12, "a vida só sobe ao aplicar");
  });

  it("dá a poção a outro: o alvo é ele, e o dono dele é quem aplica", async () => {
    const { ana, bia, thorin, lia, potion } = await withPotion();
    const [logId] = idsOf(await act(ana, "item:use", { id: thorin, itemId: potion, targetIds: [lia] }));
    assert.deepEqual(game().log.find((e) => e.id === logId)!.targetIds, [lia]);
    assert.match(errorOf(await act(ana, "roll:apply", { logId, targetId: lia })), /Sem permissão/);
    assert.ok((await act(bia, "roll:apply", { logId, targetId: lia })).ok);
  });

  it("com 0, sem cura ou de outro jogador, recusa sem rolar nem gastar", async () => {
    const { ana, bia, thorin, potion } = await withPotion();
    const [sword] = idsOf(await act(ana, "item:upsert", { id: thorin, name: "Espada longa", qty: 1, damage: "1d8" }));
    const [fireFlask] = idsOf(await act(ana, "item:upsert", { id: thorin, name: "Poção de cura", qty: 1, damage: "2d6", element: "fogo" }));
    const [rope] = idsOf(await act(ana, "item:upsert", { id: thorin, name: "Corda", qty: 1 }));
    const before = game().log.length;
    assert.match(errorOf(await act(bia, "item:use", { id: thorin, itemId: potion })), /Sem permissão/);
    assert.match(errorOf(await act(ana, "item:use", { id: thorin, itemId: sword })), /não cura/);
    assert.match(errorOf(await act(ana, "item:use", { id: thorin, itemId: fireFlask })), /não cura/, "o efeito escolhido vale mais que o nome");
    assert.match(errorOf(await act(ana, "item:use", { id: thorin, itemId: rope })), /não cura/);
    await act(ana, "item:use", { id: thorin, itemId: potion });
    await act(ana, "item:use", { id: thorin, itemId: potion });
    assert.equal(item(thorin, potion).qty, 0);
    assert.match(errorOf(await act(ana, "item:use", { id: thorin, itemId: potion })), /Acabou/);
    assert.equal(item(thorin, potion).qty, 0, "o item com 0 fica na lista");
    assert.equal(game().log.length, before + 2);
  });

  it("item de cura não se empunha (não é arma)", async () => {
    const { ana, thorin, potion } = await withPotion();
    assert.match(errorOf(await act(ana, "item:wield", { id: thorin, itemId: potion, wielded: true })), /não se empunha/);
  });

  it("fora da vez, recusa como qualquer rolagem, sem gastar", async () => {
    const { g, ana, thorin, potion } = await withPotion();
    await act(g, "roll:outside", { mode: "locked" });
    assert.match(errorOf(await act(ana, "item:use", { id: thorin, itemId: potion })), /travou/);
    assert.equal(item(thorin, potion).qty, 2);
  });
});

describe("o que o jogador recebe e o arquivo de sessão", () => {
  it("o jogador não recebe o id de um mob escondido que já recebeu a cura", async () => {
    const { g, ana, thorin, goblin } = await setup();
    await act(g, "combatant:setHidden", { id: goblin, hidden: true });
    const [logId] = idsOf(await act(g, "dice:roll", { expr: "1d2+3", kind: "heal", targetIds: [thorin, goblin] }));
    await act(g, "roll:apply", { logId, targetId: goblin });
    const seen = stateWhere(ana, (s) => s.log.some((e) => e.id === logId && e.applied !== undefined));
    await act(g, "roll:apply", { logId, targetId: thorin });
    const entry = (await seen).log.find((e) => e.id === logId)!;
    assert.deepEqual(entry.applied, [thorin]);
    assert.deepEqual(entry.targetIds, [thorin]);
  });

  it("a cura e quem já recebeu vão e voltam no arquivo de sessão", async () => {
    const { ana, thorin } = await setup();
    const [logId] = idsOf(await act(ana, "dice:roll", { expr: "1d2+3", kind: "heal", targetIds: [thorin] }));
    await act(ana, "roll:apply", { logId, targetId: thorin });
    const store = ctx.server.store;
    const gm = [...store.players.values()].find((p) => p.role === "gm")!;
    importSession(store, gm, JSON.parse(JSON.stringify(exportSession(store))));
    const entry = store.game.log.find((e) => e.id === logId)!;
    assert.equal(entry.kind, "heal");
    assert.deepEqual(entry.applied, [thorin]);
  });
});
