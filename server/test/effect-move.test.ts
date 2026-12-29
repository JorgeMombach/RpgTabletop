import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { combatantInEffect, harmfulEffectOn, type ActionResult, type Area, type MapEffect } from "@rpg/shared";
import { exportSession, importSession } from "../src/session-file";
import { act, join, useServer, type Client } from "./helpers";

// B-60: efeito de área em posição livre (sem prender na meia casa) e arrastado pelo mapa.
const { ctx, client } = useServer();
const battle = () => ctx.server.store.game.battle;
const effectOf = (id: string) => battle().storeys[0].effects.find((e) => e.id === id)!;

function idsOf(res: ActionResult): string[] {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.ids ?? [];
}
function errorOf(res: ActionResult): string {
  assert.equal(res.ok, false);
  return res.ok ? "" : res.error;
}

async function gm(): Promise<Client> {
  const socket = await client();
  await join(socket, "Mestre");
  return socket;
}
let ipSeq = 1;
async function player(name: string): Promise<Client> {
  const socket = await client(`10.60.0.${ipSeq++}`);
  await join(socket, name);
  return socket;
}

const sphere = (col: number, row: number, feet = 5): Area => ({ kind: "sphere", origin: { col, row }, angle: 0, feet });
const hazards = () => (battle().combat.hazards ?? []).map((warning) => warning.reason);

describe("efeito de área livre (B-60)", () => {
  it("a origem fora da meia casa é aceita e guardada em centésimos; fora do mapa ou sem número é recusada", async () => {
    const g = await gm();
    const [livre] = idsOf(await act(g, "effect:add", { name: "", preset: "fire", area: sphere(3.333, 2.817) }));
    assert.deepEqual(effectOf(livre).area.origin, { col: 3.33, row: 2.82 });
    // A meia casa de antes continua exata.
    const [meia] = idsOf(await act(g, "effect:add", { name: "", preset: "fire", area: sphere(3.5, 2) }));
    assert.deepEqual(effectOf(meia).area.origin, { col: 3.5, row: 2 });
    assert.match(errorOf(await act(g, "effect:add", { name: "", preset: "fire", area: sphere(Number.NaN, 2) })), /Área inválida/);
    assert.match(errorOf(await act(g, "effect:add", { name: "", preset: "fire", area: sphere(1e9, 2) })), /Área inválida/);
  });

  it("quem fica dentro segue a posição livre, casa a casa", () => {
    const map = { feetPerCell: 5, grid: undefined };
    // Esfera de 5 ft (raio de 1 casa): o centro da casa (4,2) fica a 1,6 casa de (2,9; 2,5), fora; a 0,9 de (3,6; 2,5), dentro.
    const token = { pos: { col: 4, row: 2 } };
    assert.equal(combatantInEffect({ area: sphere(2.9, 2.5) }, token, map), false);
    assert.equal(combatantInEffect({ area: sphere(3.6, 2.5) }, token, map), true);
    // Token grande: basta uma casa dele.
    assert.equal(combatantInEffect({ area: sphere(2.9, 2.5) }, { pos: { col: 3, row: 2 }, size: "large" }, map), true);
  });

  it("arrastar: o mestre e quem criou movem; outro jogador, pintura, névoa e efeito que anda com o token não", async () => {
    const g = await gm();
    const ana = await player("Ana");
    const bia = await player("Bia");
    const [lia] = idsOf(await act(ana, "ally:create", { name: "Lia", hpMax: 20, dexMod: 0 }));
    await act(ana, "token:move", { id: lia, pos: { col: 1, row: 1 } });
    const [esfera] = idsOf(await act(ana, "effect:add", { name: "Esfera flamejante", preset: "fire", area: sphere(4.5, 4.5), casterId: lia }));

    idsOf(await act(ana, "effect:move", { id: esfera, origin: { col: 6.27, row: 3.914 } }));
    assert.deepEqual(effectOf(esfera).area, { ...sphere(6.27, 3.91), feet: 5 }, "só a origem muda");
    idsOf(await act(g, "effect:move", { id: esfera, origin: { col: 2, row: 2 } }));
    assert.deepEqual(effectOf(esfera).area.origin, { col: 2, row: 2 });
    assert.match(errorOf(await act(bia, "effect:move", { id: esfera, origin: { col: 3, row: 3 } })), /Só quem criou/);
    assert.match(errorOf(await act(ana, "effect:move", { id: esfera, origin: { col: Number.POSITIVE_INFINITY, row: 3 } })), /Área inválida/);
    assert.match(errorOf(await act(ana, "effect:move", { id: "nada", origin: { col: 3, row: 3 } })), /não encontrado/);

    const [nevoa] = idsOf(await act(g, "effect:add", { name: "", preset: "fog", area: sphere(8, 8, 30) }));
    assert.match(errorOf(await act(g, "effect:move", { id: nevoa, origin: { col: 3, row: 3 } })), /não se move/);
    const [pintura] = idsOf(await act(g, "effect:paint", { cells: [10, 10, 11, 10], preset: "water" }));
    assert.match(errorOf(await act(g, "effect:move", { id: pintura, origin: { col: 3, row: 3 } })), /não se move/);
    const [aura] = idsOf(await act(ana, "effect:add", { name: "Aura", preset: "holy", area: sphere(1.5, 1.5), casterId: lia, follow: true }));
    assert.match(errorOf(await act(ana, "effect:move", { id: aura, origin: { col: 3, row: 3 } })), /não se move/);
  });

  it("levar um efeito com dano para cima de um token avisa como entrar; quem já estava dentro não", async () => {
    const g = await gm();
    const ana = await player("Ana");
    const [thorin] = idsOf(await act(ana, "ally:create", { name: "Thorin", hpMax: 30, dexMod: 1 }));
    const [goblin] = idsOf(await act(g, "mob:add", { name: "Goblin", hpMax: 10, dexMod: 0 }));
    await act(ana, "init:set", { id: thorin, value: 20 });
    await act(g, "init:set", { id: goblin, value: 5 });
    await act(g, "token:move", { id: thorin, pos: { col: 10, row: 10 } });
    await act(g, "token:move", { id: goblin, pos: { col: 2, row: 2 } });
    const [fogo] = idsOf(await act(g, "effect:add", { name: "", preset: "fire", area: sphere(2.5, 2.5), damage: { dice: "2d6", type: "fogo" } }));

    // Fora de combate, mover não avisa.
    idsOf(await act(g, "effect:move", { id: fogo, origin: { col: 2.6, row: 2.5 } }));
    assert.deepEqual(hazards(), []);

    await act(g, "combat:start", {}); // vez de Thorin; o Goblin já estava no fogo
    const startWarnings = hazards().length;
    idsOf(await act(g, "effect:move", { id: fogo, origin: { col: 10.4, row: 10.6 } }));
    const fresh = battle().combat.hazards!.slice(startWarnings);
    assert.deepEqual(
      fresh.map((warning) => [warning.combatantId, warning.reason]),
      [[thorin, "enter"]],
    );
    // Andar com o fogo por cima dele de novo, no mesmo turno, não repete.
    idsOf(await act(g, "effect:move", { id: fogo, origin: { col: 10.5, row: 10.5 } }));
    assert.equal(battle().combat.hazards!.length, startWarnings + 1);
  });

  it("marca do token (B-59): só efeito ligado e com dano; com vários, o de cima; fora do mapa, nenhum", () => {
    const map = { feetPerCell: 5, grid: undefined };
    const effect = (id: string, area: Area, extra: Partial<MapEffect> = {}): Pick<MapEffect, "id" | "area" | "cells" | "active" | "damage"> => ({
      id,
      area,
      active: true,
      ...extra,
    });
    const fire = { dice: "2d6", type: "fogo" };
    const effects = [
      effect("teia", sphere(2.5, 2.5, 10)),
      effect("fogo", sphere(2.5, 2.5, 10), { damage: fire }),
      effect("acido", sphere(3.5, 2.5), { damage: { dice: "1d4", type: "ácido" } }),
      effect("apagado", sphere(8.5, 8.5), { damage: fire, active: false }),
      effect("poça", sphere(0, 0), { damage: fire, cells: [6, 6] }),
    ];
    assert.equal(harmfulEffectOn({ pos: { col: 3, row: 2 } }, effects, map)?.id, "acido", "o de cima");
    assert.equal(harmfulEffectOn({ pos: { col: 1, row: 2 } }, effects, map)?.id, "fogo", "a teia não dá dano");
    assert.equal(harmfulEffectOn({ pos: { col: 8, row: 8 } }, effects, map), undefined, "desligado não marca");
    assert.equal(harmfulEffectOn({ pos: { col: 6, row: 6 } }, effects, map)?.id, "poça", "pintura por casa");
    assert.equal(harmfulEffectOn({ pos: null }, effects, map), undefined);
  });

  it("arquivo de sessão: a posição livre vai e volta; a meia casa de antes abre igual", async () => {
    const g = await gm();
    const [livre] = idsOf(await act(g, "effect:add", { name: "", preset: "ice", area: sphere(5.37, 1.04, 10) }));
    const [meia] = idsOf(await act(g, "effect:add", { name: "", preset: "web", area: { kind: "cone", origin: { col: 2.5, row: 3 }, angle: 0.5, feet: 15 } }));
    const store = ctx.server.store;
    const saved = battle().storeys[0].effects.map((effect) => ({ ...effect }));
    const file = JSON.parse(JSON.stringify(exportSession(store)));
    battle().storeys[0].effects = [];
    importSession(store, store.createPlayer("Mestre do arquivo", "gm"), file);
    assert.deepEqual(effectOf(livre).area, saved.find((effect) => effect.id === livre)!.area);
    assert.deepEqual(effectOf(meia).area, { kind: "cone", origin: { col: 2.5, row: 3 }, angle: 0.5, feet: 15 });
  });
});
