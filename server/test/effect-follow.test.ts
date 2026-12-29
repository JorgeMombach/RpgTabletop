import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult, Area } from "@rpg/shared";
import { exportSession, importSession } from "../src/session-file";
import { act, join, stateWhere, useServer } from "./helpers";

// Efeitos que andam com o token: a área acompanha quem conjurou.
const { ctx, client } = useServer();

function idsOf(res: ActionResult): string[] {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.ids ?? [];
}

const sphere = (col: number, row: number): Area => ({ kind: "sphere", origin: { col, row }, angle: 0, feet: 15 });
const effectOf = (id: string) => ctx.server.store.game.battle.storeys[0].effects.find((e) => e.id === id)!;

describe("efeitos que andam com o token", () => {
  it("a área anda a mesma distância que o token; soltar deixa parada; sem conjurador não anda", async () => {
    const g = await client();
    await join(g, "Mestre");
    const ana = await client("10.48.0.1");
    await join(ana, "Ana");
    const [lia] = idsOf(await act(ana, "ally:create", { name: "Lia", hpMax: 20, dexMod: 0, ac: 14 }));
    assert.ok((await act(ana, "token:move", { id: lia, pos: { col: 2, row: 2 } })).ok);

    // Centrada na Lia (centro da casa 2,2 = 2,5).
    const [aura] = idsOf(await act(ana, "effect:add", { name: "Espíritos Guardiões", preset: "custom", area: sphere(2.5, 2.5), casterId: lia, follow: true }));
    assert.equal(effectOf(aura).followId, lia);
    const [parado] = idsOf(await act(ana, "effect:add", { name: "Teia", preset: "web", area: sphere(8, 8), casterId: lia }));

    assert.ok((await act(ana, "token:move", { id: lia, pos: { col: 5, row: 1 } })).ok);
    assert.deepEqual(effectOf(aura).area.origin, { col: 5.5, row: 1.5 });
    assert.deepEqual(effectOf(parado).area.origin, { col: 8, row: 8 }, "o que não está preso fica");

    // Sair do mapa e voltar não leva o efeito.
    await act(ana, "token:move", { id: lia, pos: null });
    await act(ana, "token:move", { id: lia, pos: { col: 0, row: 0 } });
    assert.deepEqual(effectOf(aura).area.origin, { col: 5.5, row: 1.5 });

    // Soltar e prender de novo pelo painel.
    assert.ok((await act(ana, "effect:follow", { id: aura, follow: false })).ok);
    await act(ana, "token:move", { id: lia, pos: { col: 1, row: 0 } });
    assert.deepEqual(effectOf(aura).area.origin, { col: 5.5, row: 1.5 });
    assert.ok((await act(ana, "effect:follow", { id: parado, follow: true })).ok);
    await act(ana, "token:move", { id: lia, pos: { col: 1, row: 2 } });
    assert.deepEqual(effectOf(parado).area.origin, { col: 8, row: 10 });

    // Sem conjurador (ambiente) não dá para prender.
    const [neblina] = idsOf(await act(g, "effect:add", { name: "Neblina", preset: "custom", area: sphere(4, 4), casterId: null }));
    assert.equal((await act(g, "effect:add", { name: "X", preset: "custom", area: sphere(4, 4), casterId: null, follow: true })).ok, false);
    assert.equal((await act(g, "effect:follow", { id: neblina, follow: true })).ok, false);
    // Jogador não prende efeito dos outros.
    assert.equal((await act(ana, "effect:follow", { id: neblina, follow: false })).ok, false);
  });
});

describe("efeito preso a quem o jogador não vê (B-84)", () => {
  /** A Naga fica na parte coberta; o efeito dela, na casa revelada. */
  async function setup() {
    const master = await client();
    await join(master, "Mestre");
    const ana = await client("10.48.0.2");
    await join(ana, "Ana");
    const [naga] = idsOf(await act(master, "mob:add", { name: "Naga", hpMax: 30, dexMod: 0 }));
    await act(master, "token:move", { id: naga, pos: { col: 20, row: 20 } });
    const [aura] = idsOf(
      await act(master, "effect:add", { name: "Aura", preset: "custom", area: sphere(2.5, 2.5), casterId: naga, follow: true, concentration: true, rounds: 5 }),
    );
    await act(master, "fog:paint", { rects: [{ col: 0, row: 0, w: 5, h: 5 }], reveal: true });
    return { master, ana, naga, aura };
  }

  it("o jogador recebe o efeito como do ambiente, sem nada que aponte para alguém; à vista, recebe tudo", async () => {
    const { master, ana, naga, aura } = await setup();
    await act(master, "effect:transform", { id: aura, name: "Aura negra", preset: "custom", casterId: naga, rounds: 3, revert: true });
    const covered = stateWhere(ana, (state) => state.battle.fog.enabled);
    await act(master, "fog:set", { enabled: true });
    const { battle } = await covered;
    const [effect] = battle.effects;
    assert.equal(effect.name, "Aura negra");
    assert.ok(!JSON.stringify(battle).includes(naga));
    assert.deepEqual([effect.casterId, effect.followId, effect.concentration], [null, undefined, false]);
    assert.deepEqual([effect.revertTo?.casterId, effect.revertTo?.concentration], [null, false]);
    assert.equal(effectOf(aura).followId, naga, "na mesa continua preso");

    const seen = stateWhere(ana, (state) => !state.battle.fog.enabled);
    await act(master, "fog:set", { enabled: false });
    const [whole] = (await seen).battle.effects;
    assert.deepEqual([whole.casterId, whole.followId], [naga, naga]);
  });

  it("remover quem segura solta o efeito, e *Desfazer* prende de novo", async () => {
    const { master, naga, aura } = await setup();
    // Sem concentração, para o efeito ficar no mapa depois da remoção.
    effectOf(aura).concentration = false;
    assert.ok((await act(master, "mob:remove", { id: naga })).ok);
    assert.equal(effectOf(aura).followId, undefined);
    assert.ok((await act(master, "effect:move", { id: aura, origin: { col: 4, row: 4 } })).ok, "solto, dá para arrastar");
    assert.ok((await act(master, "mob:restore", { id: naga })).ok);
    assert.equal(effectOf(aura).followId, naga);
  });

  it("aliado que sai solta também o efeito das cenas guardadas", async () => {
    const { master } = await setup();
    const [lia] = idsOf(await act(master, "ally:create", { name: "Lia", hpMax: 20, dexMod: 0 }));
    const [luz] = idsOf(await act(master, "effect:add", { name: "Luz", preset: "custom", area: sphere(1, 1), casterId: lia, follow: true }));
    const [other] = idsOf(await act(master, "scene:add", { name: "Outra" }));
    const first = ctx.server.store.game.sceneId;
    await act(master, "scene:switch", { id: other });
    assert.ok((await act(master, "ally:remove", { id: lia })).ok);
    await act(master, "scene:switch", { id: first });
    assert.equal(effectOf(luz).followId, undefined);
  });

  it("a sessão salva com efeito de quem já saiu abre de novo, com o efeito do ambiente", async () => {
    const { master, naga, aura } = await setup();
    effectOf(aura).concentration = false;
    await act(master, "mob:remove", { id: naga });
    const { store } = ctx.server;
    importSession(store, store.findGm()!, JSON.parse(JSON.stringify(exportSession(store))));
    assert.deepEqual([effectOf(aura).casterId, effectOf(aura).name], [null, "Aura"]);
  });
});
