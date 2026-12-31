// B-71, casos 6 a 9: o que a tela do jogador no celular pede agora, e o ataque que *Rolar ataque* usa.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult, ClientState } from "@rpg/shared";
import { attackAtHand, fieldsAtHand } from "../../client/src/attackPick";
import { isMyTurn, playerNeed } from "../../client/src/playerNeed";
import { act, join, useServer } from "./helpers";
import { viewFor } from "../src/view";

const { ctx, client } = useServer();

function idOf(result: ActionResult): string {
  assert.ok(result.ok, result.ok ? "" : result.error);
  const [id] = result.ids ?? [];
  assert.ok(id);
  return id;
}

/** O que esta pessoa recebe agora. */
function seenBy(name: string): ClientState {
  const { store } = ctx.server;
  const player = [...store.players.values()].find((candidate) => candidate.name === name);
  assert.ok(player);
  return structuredClone(viewFor(store, player, { port: 0, addresses: [], gmKey: "" }));
}

/** O que a faixa pede a esta pessoa: no *Mapa* e fora dele. */
function needOf(name: string) {
  const state = seenBy(name);
  return { map: playerNeed(state, true)?.kind ?? null, elsewhere: playerNeed(state, false)?.kind ?? null };
}

async function setup() {
  const gm = await client();
  await join(gm, "Mestre");
  const ana = await client("10.53.0.1");
  await join(ana, "Ana");
  const lyra = idOf(await act(ana, "ally:create", { name: "Lyra", hpMax: 20, dexMod: 2 }));
  const goblin = idOf(await act(gm, "mob:add", { name: "Goblin", hpMax: 7, dexMod: 2 }));
  return { gm, ana, lyra, goblin };
}

describe("faixa do jogador no celular (B-71)", () => {
  it("fora da luta, lembra no mapa quem está fora dele", async () => {
    const { ana, lyra } = await setup();
    assert.deepEqual(needOf("Ana"), { map: "place", elsewhere: null });
    await act(ana, "token:move", { id: lyra, pos: { col: 2, row: 2 } });
    assert.deepEqual(needOf("Ana"), { map: null, elsewhere: null });
    assert.deepEqual(needOf("Mestre"), { map: null, elsewhere: null });
  });

  it("pede a iniciativa em qualquer aba assim que alguém tem a sua, antes de a luta começar", async () => {
    const { gm, ana, lyra, goblin } = await setup();
    await act(ana, "token:move", { id: lyra, pos: { col: 2, row: 2 } });
    await act(gm, "init:set", { id: goblin, value: 12 });
    assert.deepEqual(needOf("Ana"), { map: "initiative", elsewhere: "initiative" });
    await act(ana, "init:set", { id: lyra, value: 15 });
    assert.deepEqual(needOf("Ana"), { map: null, elsewhere: null });
  });

  it("na luta, pede a iniciativa e depois o lugar no mapa, em qualquer aba", async () => {
    const { gm, ana, lyra, goblin } = await setup();
    await act(gm, "init:set", { id: goblin, value: 12 });
    await act(gm, "combat:start", {});
    assert.deepEqual(needOf("Ana"), { map: "initiative", elsewhere: "initiative" });
    await act(ana, "init:set", { id: lyra, value: 5 });
    assert.deepEqual(needOf("Ana"), { map: "place", elsewhere: "place" });
  });

  it("os botões do mapa valem só na vez do próprio personagem", async () => {
    const { gm, ana, lyra, goblin } = await setup();
    await act(gm, "init:set", { id: goblin, value: 12 });
    await act(ana, "init:set", { id: lyra, value: 15 });
    assert.equal(isMyTurn(seenBy("Ana")), false);
    await act(gm, "combat:start", {});
    assert.equal(isMyTurn(seenBy("Ana")), true);
    await act(ana, "combat:pass", {});
    assert.equal(isMyTurn(seenBy("Ana")), false);
  });
});

describe("ataque do botão Rolar ataque (B-71)", () => {
  const bow = { name: "Arco", bonus: 4, damage: "1d6+2" };
  const sword = { name: "Espada", bonus: 5, damage: "1d8+3" };
  const burst = { name: "Sopro", damage: "3d6" };
  const pick = (attacks: Parameters<typeof attackAtHand>[0], bonus = 0, damage = "") => attackAtHand(attacks, { bonus, damage, picked: null });

  it("com os campos em branco, vem o primeiro com acerto", () => {
    assert.equal(pick([burst, bow, sword])?.name, "Arco");
    assert.equal(pick([burst]), null);
    assert.equal(pick([]), null);
  });

  it("reencontra o ataque pelo bônus e não troca o que foi digitado", () => {
    assert.equal(pick([bow, sword], 5)?.name, "Espada");
    assert.equal(pick([bow, sword], 5, "1d8+3")?.name, "Espada");
    assert.equal(pick([bow, sword], 7), null);
    assert.equal(pick([bow, sword], 5, "2d4"), null);
  });

  it("o escolhido acompanha a ficha, e sai se for apagado", () => {
    const picked = pick([bow]);
    const now = { bonus: 4, damage: "", picked };
    assert.equal(attackAtHand([bow, sword], now), picked);
    assert.equal(attackAtHand([{ ...bow, bonus: 6 }], now)?.bonus, 6);
    assert.equal(attackAtHand([sword], now)?.name, "Espada");
    assert.equal(attackAtHand([], now), null);
    // Bônus trocado à mão: fica como a pessoa deixou.
    assert.equal(attackAtHand([{ ...bow, bonus: 6 }], { ...now, bonus: 9 }), picked);
  });

  it("nos campos, o bônus e o dano do ataque seguem a ficha, e o dano digitado fica", () => {
    const kept = { attackMod: 4, damage: "1d6+2", quickName: pick([bow]) };
    const stronger = { ...bow, bonus: 6, damage: "1d6+4" };
    assert.equal(fieldsAtHand([bow], kept), kept);
    const { attackMod, damage } = fieldsAtHand([stronger], kept);
    assert.deepEqual({ attackMod, damage }, { attackMod: 6, damage: "1d6+4" });
    assert.equal(fieldsAtHand([stronger], { ...kept, damage: "2d4" }).damage, "2d4");
    assert.deepEqual(fieldsAtHand([], kept), { attackMod: 0, damage: "", quickName: null });
    // Em branco, o dano espera o ataque ser rolado.
    assert.equal(fieldsAtHand([bow], { attackMod: 0, damage: "", quickName: null }).damage, "");
  });
});
